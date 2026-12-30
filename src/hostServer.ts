import * as http from 'http';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import {
  ChatMessage,
  CodeRef,
  CompanionInvite,
  CompanionStatusPayload,
  PARTICIPANT_COLORS,
  Participant,
  ProtocolMessage,
  SelectionRange,
  TextEditOp,
} from './protocol';
import { applyEditsToText, transformEdits } from './ot';

export interface HostServerCallbacks {
  onParticipantsChanged: (participants: Participant[]) => void;
  onChatMessage: (msg: ChatMessage) => void;
  onRemoteDocChange: (relPath: string, version: number, edits: TextEditOp[]) => void;
  onReadDocumentText: (relPath: string) => Promise<string | null>;
  onSaveDocument: (relPath: string) => Promise<void>;
  onRemoteCursor: (participantId: string, relPath: string | null, selections: SelectionRange[]) => void;
  onLog: (line: string) => void;
}

interface DocHistoryEntry {
  version: number;
  edits: TextEditOp[];
}

interface DocSyncState {
  version: number;
  history: DocHistoryEntry[];
  buffer: string | null;
}

export interface HostServerOptions {
  fixedSessionId?: string;
  fixedToken?: string;
  companionIds?: string[];
}

export class HostServer {
  private httpServer: http.Server | null = null;
  private wss: WebSocketServer | null = null;
  private clients = new Map<WebSocket, Participant>();
  private docStates = new Map<string, DocSyncState>();
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private readonly companionIds: Set<string>;

  public readonly sessionId: string;
  public readonly token: string;
  public port = 0;
  public readOnly: boolean;
  public readonly hostParticipant: Participant;

  constructor(
    private readonly workspaceRoot: string,
    private readonly workspaceName: string,
    hostName: string,
    hostColor: string,
    initialReadOnly: boolean,
    private readonly callbacks: HostServerCallbacks,
    options?: HostServerOptions
  ) {
    this.sessionId = options?.fixedSessionId || crypto.randomBytes(6).toString('hex');
    this.token = options?.fixedToken || crypto.randomBytes(4).toString('hex');
    this.companionIds = new Set(options?.companionIds ?? []);
    this.readOnly = initialReadOnly;
    this.hostParticipant = {
      id: 'host',
      name: hostName || 'Host',
      color: hostColor || PARTICIPANT_COLORS[0],
      isHost: true,
      canFreeHand: true,
      activeFile: null,
      selections: [],
    };
  }

  public async start(preferredPort: number): Promise<number> {
    return new Promise((resolve, reject) => {
      const server = http.createServer((req, res) => {
        const reqPath = (req.url || '/').split('?')[0];
        if (reqPath === '/vibetogether/status') {
          const payload: CompanionStatusPayload = {
            ok: true,
            sessionId: this.sessionId,
            workspaceName: this.workspaceName,
            hostName: this.hostParticipant.name,
            hostColor: this.hostParticipant.color,
            participants: this.getParticipants().length,
          };
          res.writeHead(200, {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify(payload));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end(`VibeTogether Live Server (${this.workspaceName})\n`);
      });

      const wss = new WebSocketServer({ server });

      wss.on('connection', (ws) => {
        this.handleConnection(ws);
      });

      server.on('error', (err) => {
        reject(err);
      });

      server.listen(preferredPort, '0.0.0.0', () => {
        const addr = server.address();
        this.port = typeof addr === 'object' && addr ? addr.port : preferredPort;
        this.httpServer = server;
        this.wss = wss;

        this.heartbeatTimer = setInterval(() => {
          this.broadcast({ type: 'ping', ts: Date.now() });
        }, 10000);

        this.callbacks.onLog(`Host server started on port ${this.port}`);
        this.callbacks.onParticipantsChanged(this.getParticipants());
        resolve(this.port);
      });
    });
  }

  public stop(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const [ws] of this.clients) {
      try {
        ws.close(1000, 'Host ended session');
      } catch {
        // ignore
      }
    }
    this.clients.clear();
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
    if (this.httpServer) {
      this.httpServer.close();
      this.httpServer = null;
    }
    this.docStates.clear();
  }

  public getParticipants(): Participant[] {
    return [this.hostParticipant, ...Array.from(this.clients.values())];
  }

  public getInviteLinks(): { local: string; lan: string[] } {
    const interfaces = os.networkInterfaces();
    const lan: string[] = [];
    for (const iface of Object.values(interfaces)) {
      if (!iface) continue;
      for (const info of iface) {
        if (info.family === 'IPv4' && !info.internal) {
          lan.push(`ws://${info.address}:${this.port}?token=${this.token}`);
        }
      }
    }
    return {
      local: `ws://127.0.0.1:${this.port}?token=${this.token}`,
      lan,
    };
  }

  public getCompanionWsUrls(): string[] {
    const interfaces = os.networkInterfaces();
    const urls: string[] = [];
    for (const iface of Object.values(interfaces)) {
      if (!iface) continue;
      for (const info of iface) {
        if (info.family === 'IPv4' && !info.internal) {
          urls.push(`ws://${info.address}:${this.port}`);
        }
      }
    }
    urls.push(`ws://127.0.0.1:${this.port}`);
    return urls;
  }

  public makeParticipantCompanion(
    participantId: string,
    companionId?: string
  ): { invite: CompanionInvite; participant: Participant } | null {
    for (const [ws, p] of this.clients) {
      if (p.id === participantId) {
        const cid = companionId || p.companionId || crypto.randomBytes(6).toString('hex');
        p.companionId = cid;
        p.isCompanion = true;
        this.companionIds.add(cid);

        const invite: CompanionInvite = {
          companionId: cid,
          sessionId: this.sessionId,
          workspaceName: this.workspaceName,
          hostName: this.hostParticipant.name,
          hostColor: this.hostParticipant.color,
          wsUrls: this.getCompanionWsUrls(),
          token: this.token,
          port: this.port,
        };

        this.send(ws, { type: 'companion_invite', invite });
        this.broadcastParticipants();
        this.emitSystemNotice(`${p.name} was added as a Companion for "${this.workspaceName}"`);
        this.callbacks.onLog(`Added ${p.name} as a Companion (${cid})`);
        return { invite, participant: { ...p } };
      }
    }
    return null;
  }

  public revokeCompanion(companionId: string): void {
    this.companionIds.delete(companionId);
    let changed = false;
    for (const [, p] of this.clients) {
      if (p.companionId === companionId) {
        p.isCompanion = false;
        changed = true;
      }
    }
    if (changed) {
      this.broadcastParticipants();
    }
  }

  public setReadOnly(readOnly: boolean): void {
    this.readOnly = readOnly;
    this.broadcast({ type: 'set_readonly', readOnly });
    const label = readOnly ? 'Read-Only' : 'Read-Write';
    this.emitSystemNotice(`Host switched session to ${label}`);
    this.callbacks.onLog(`Guest mode set to ${label}`);
  }

  public setParticipantFreeHand(participantId: string, canFreeHand: boolean): void {
    for (const [, p] of this.clients) {
      if (p.id === participantId) {
        p.canFreeHand = canFreeHand;
        this.broadcastParticipants();
        this.callbacks.onLog(
          `${p.name} Free Hand ${canFreeHand ? 'enabled' : 'locked to host'}`
        );
        break;
      }
    }
  }

  public kickParticipant(participantId: string): void {
    for (const [ws, p] of this.clients) {
      if (p.id === participantId) {
        this.send(ws, { type: 'kick', reason: 'Removed by host' });
        ws.close(4001, 'Kicked by host');
        this.clients.delete(ws);
        this.broadcastParticipants();
        this.emitSystemNotice(`${p.name} was removed by the host`);
        this.callbacks.onLog(`Removed ${p.name}`);
        break;
      }
    }
  }

  public emitSystemNotice(text: string): void {
    const msg: ChatMessage = {
      id: crypto.randomBytes(6).toString('hex'),
      senderId: 'system',
      senderName: 'System',
      color: '#888888',
      text,
      timestamp: Date.now(),
      kind: 'system',
    };
    this.callbacks.onChatMessage(msg);
    this.broadcast({ type: 'chat', ...msg });
  }

  public sendHostChat(text: string, codeRef?: CodeRef): void {
    const msg: ChatMessage = {
      id: crypto.randomBytes(6).toString('hex'),
      senderId: this.hostParticipant.id,
      senderName: this.hostParticipant.name,
      color: this.hostParticipant.color,
      text,
      timestamp: Date.now(),
      kind: 'chat',
      ...(codeRef ? { codeRef } : {}),
    };
    this.callbacks.onChatMessage(msg);
    this.broadcast({ type: 'chat', ...msg });
  }

  public broadcastHostDocChange(relPath: string, edits: TextEditOp[]): number {
    const state = this.getOrCreateDocState(relPath);
    state.version += 1;
    state.history.push({ version: state.version, edits });
    if (state.history.length > 200) {
      state.history.shift();
    }
    if (state.buffer !== null) {
      state.buffer = applyEditsToText(state.buffer, edits);
    }
    this.broadcast({
      type: 'doc_change',
      path: relPath,
      senderId: this.hostParticipant.id,
      baseVersion: state.version - 1,
      version: state.version,
      edits,
    });
    return state.version;
  }

  public broadcastHostCursor(relPath: string | null, selections: SelectionRange[]): void {
    this.hostParticipant.activeFile = relPath;
    this.hostParticipant.selections = selections;
    this.broadcast({
      type: 'cursor_update',
      participantId: this.hostParticipant.id,
      path: relPath,
      selections,
    });
  }

  public broadcastFsEvents(changes: Array<{ type: number; path: string }>): void {
    if (changes.length === 0) return;
    this.broadcast({ type: 'fs_event', changes });
  }

  public getDocVersion(relPath: string): number {
    return this.getOrCreateDocState(relPath).version;
  }

  private getOrCreateDocState(relPath: string): DocSyncState {
    let state = this.docStates.get(relPath);
    if (!state) {
      state = { version: 1, history: [], buffer: null };
      this.docStates.set(relPath, state);
    }
    return state;
  }

  private handleConnection(ws: WebSocket): void {
    let authenticated = false;
    const authTimeout = setTimeout(() => {
      if (!authenticated) {
        this.send(ws, { type: 'error', message: 'Authentication timeout' });
        ws.close(4000, 'Auth timeout');
      }
    }, 10000);

    ws.on('message', async (raw) => {
      let msg: ProtocolMessage;
      try {
        msg = JSON.parse(raw.toString('utf8')) as ProtocolMessage;
      } catch {
        return;
      }

      if (!authenticated) {
        if (msg.type !== 'hello') {
          this.send(ws, { type: 'error', message: 'Expected hello handshake' });
          ws.close(4002, 'Invalid handshake');
          return;
        }
        if (msg.token !== this.token) {
          this.send(ws, { type: 'error', message: 'Invalid session token' });
          ws.close(4003, 'Invalid token');
          return;
        }
        authenticated = true;
        clearTimeout(authTimeout);

        const idx = this.clients.size + 1;
        const customColor =
          msg.color && /^#[0-9a-fA-F]{6}$/.test(msg.color)
            ? msg.color
            : PARTICIPANT_COLORS[idx % PARTICIPANT_COLORS.length];
        const incomingCompanionId =
          typeof msg.companionId === 'string' && msg.companionId.trim()
            ? msg.companionId.trim()
            : undefined;
        const isKnownCompanion = Boolean(
          incomingCompanionId && this.companionIds.has(incomingCompanionId)
        );
        const participant: Participant = {
          id: crypto.randomBytes(5).toString('hex'),
          name: msg.name?.trim() || `Guest ${idx}`,
          color: customColor,
          isHost: false,
          canFreeHand: true,
          activeFile: null,
          selections: [],
          ...(incomingCompanionId ? { companionId: incomingCompanionId } : {}),
          ...(isKnownCompanion ? { isCompanion: true } : {}),
        };
        this.clients.set(ws, participant);

        this.send(ws, {
          type: 'welcome',
          participantId: participant.id,
          sessionId: this.sessionId,
          workspaceName: this.workspaceName,
          readOnly: this.readOnly,
          participants: this.getParticipants(),
        });

        this.send(ws, { type: 'ping', ts: Date.now() });
        this.broadcastParticipants();
        this.emitSystemNotice(`${participant.name} joined the session`);
        this.callbacks.onLog(`${participant.name} joined the session`);
        return;
      }

      const participant = this.clients.get(ws);
      if (!participant) return;

      await this.handleMessage(ws, participant, msg);
    });

    ws.on('close', () => {
      clearTimeout(authTimeout);
      const participant = this.clients.get(ws);
      if (participant) {
        this.clients.delete(ws);
        this.broadcastParticipants();
        this.callbacks.onRemoteCursor(participant.id, null, []);
        this.emitSystemNotice(`${participant.name} left the session`);
        this.callbacks.onLog(`${participant.name} left the session`);
      }
    });
  }

  private async handleMessage(
    ws: WebSocket,
    participant: Participant,
    msg: ProtocolMessage
  ): Promise<void> {
    switch (msg.type) {
      case 'ping':
        this.send(ws, { type: 'pong', ts: msg.ts });
        break;

      case 'pong': {
        if (typeof msg.ts === 'number') {
          const rtt = Math.max(0, Date.now() - msg.ts);
          const prev = participant.latencyMs;
          participant.latencyMs = rtt;
          if (prev === undefined || Math.abs(rtt - prev) >= 5) {
            this.broadcastParticipants();
          }
        }
        break;
      }

      case 'fs_req':
        await this.handleFsReq(ws, msg);
        break;

      case 'doc_open': {
        const state = this.getOrCreateDocState(msg.path);
        const text =
          (await this.callbacks.onReadDocumentText(msg.path)) ?? state.buffer;
        if (text !== null) {
          state.buffer = text;
          this.send(ws, {
            type: 'doc_snapshot',
            path: msg.path,
            version: state.version,
            text,
          });
        }
        break;
      }

      case 'doc_change': {
        if (this.readOnly) {
          // Resync guest back to authoritative state
          const state = this.getOrCreateDocState(msg.path);
          const text = await this.callbacks.onReadDocumentText(msg.path);
          if (text !== null) {
            this.send(ws, {
              type: 'doc_snapshot',
              path: msg.path,
              version: state.version,
              text,
            });
          }
          return;
        }

        const state = this.getOrCreateDocState(msg.path);
        let edits = msg.edits;

        if (msg.baseVersion < state.version) {
          const missed = state.history.filter((h) => h.version > msg.baseVersion);
          if (missed.length === 0 && state.history.length > 0) {
            // Too far behind; send full snapshot
            const text = await this.callbacks.onReadDocumentText(msg.path);
            if (text !== null) {
              this.send(ws, {
                type: 'doc_snapshot',
                path: msg.path,
                version: state.version,
                text,
              });
            }
            return;
          }
          const concurrentEdits = missed.flatMap((h) => h.edits);
          edits = transformEdits(edits, concurrentEdits, false);
        }

        state.version += 1;
        state.history.push({ version: state.version, edits });
        if (state.history.length > 200) {
          state.history.shift();
        }
        if (state.buffer === null) {
          state.buffer = await this.callbacks.onReadDocumentText(msg.path);
        }
        if (state.buffer !== null) {
          state.buffer = applyEditsToText(state.buffer, edits);
        }

        // Apply to host editor (if open on host)
        this.callbacks.onRemoteDocChange(msg.path, state.version, edits);

        // Broadcast to all guests (including sender for version ack, or others)
        this.broadcast(
          {
            type: 'doc_change',
            path: msg.path,
            senderId: participant.id,
            baseVersion: state.version - 1,
            version: state.version,
            edits,
          },
          ws
        );
        break;
      }

      case 'doc_save': {
        if (!this.readOnly) {
          await this.callbacks.onSaveDocument(msg.path);
        }
        break;
      }

      case 'cursor_update': {
        participant.activeFile = msg.path;
        participant.selections = msg.selections;
        this.callbacks.onRemoteCursor(participant.id, msg.path, msg.selections);
        this.broadcast(
          {
            type: 'cursor_update',
            participantId: participant.id,
            path: msg.path,
            selections: msg.selections,
          },
          ws
        );
        break;
      }

      case 'chat': {
        const sanitizedRef =
          msg.codeRef &&
          typeof msg.codeRef.path === 'string' &&
          typeof msg.codeRef.startLine === 'number' &&
          typeof msg.codeRef.endLine === 'number'
            ? {
                path: msg.codeRef.path,
                startLine: Math.max(1, Math.floor(msg.codeRef.startLine)),
                endLine: Math.max(1, Math.floor(msg.codeRef.endLine)),
                ...(typeof msg.codeRef.snippet === 'string'
                  ? { snippet: msg.codeRef.snippet.slice(0, 400) }
                  : {}),
              }
            : undefined;
        const chatMsg: ChatMessage = {
          id: msg.id || crypto.randomBytes(6).toString('hex'),
          senderId: participant.id,
          senderName: participant.name,
          color: participant.color,
          text: msg.text,
          timestamp: Date.now(),
          kind: 'chat',
          ...(sanitizedRef ? { codeRef: sanitizedRef } : {}),
        };
        this.callbacks.onChatMessage(chatMsg);
        this.broadcast({ type: 'chat', ...chatMsg });
        break;
      }
    }
  }

  private resolveSafePath(relPath: string): string {
    const clean = relPath.replace(/^\/+/, '');
    const resolved = path.resolve(this.workspaceRoot, clean);
    const rootResolved = path.resolve(this.workspaceRoot);
    if (
      resolved !== rootResolved &&
      !resolved.startsWith(rootResolved + path.sep)
    ) {
      throw new Error('Access denied: path outside workspace');
    }
    return resolved;
  }

  private async handleFsReq(
    ws: WebSocket,
    req: Extract<ProtocolMessage, { type: 'fs_req' }>
  ): Promise<void> {
    try {
      const target = this.resolveSafePath(req.path);
      switch (req.op) {
        case 'stat': {
          const st = await fs.promises.stat(target);
          const type = st.isDirectory() ? 2 : st.isFile() ? 1 : 64;
          this.send(ws, {
            type: 'fs_res',
            reqId: req.reqId,
            ok: true,
            stat: {
              type,
              ctime: Math.floor(st.ctimeMs),
              mtime: Math.floor(st.mtimeMs),
              size: st.size,
            },
          });
          break;
        }
        case 'readdir': {
          const dirents = await fs.promises.readdir(target, { withFileTypes: true });
          const entries: Array<[string, number]> = dirents
            .filter((d) => d.name !== '.git' && d.name !== 'node_modules')
            .map((d) => [d.name, d.isDirectory() ? 2 : d.isFile() ? 1 : 64]);
          this.send(ws, {
            type: 'fs_res',
            reqId: req.reqId,
            ok: true,
            entries,
          });
          break;
        }
        case 'readfile': {
          const buf = await fs.promises.readFile(target);
          this.send(ws, {
            type: 'fs_res',
            reqId: req.reqId,
            ok: true,
            dataBase64: buf.toString('base64'),
          });
          break;
        }
        case 'writefile': {
          if (this.readOnly) {
            throw new Error('Session is read-only');
          }
          await fs.promises.mkdir(path.dirname(target), { recursive: true });
          const buf = Buffer.from(req.dataBase64 || '', 'base64');
          await fs.promises.writeFile(target, buf);
          this.send(ws, { type: 'fs_res', reqId: req.reqId, ok: true });
          this.broadcastFsEvents([{ type: 1, path: req.path }]);
          break;
        }
        case 'mkdir': {
          if (this.readOnly) {
            throw new Error('Session is read-only');
          }
          await fs.promises.mkdir(target, { recursive: true });
          this.send(ws, { type: 'fs_res', reqId: req.reqId, ok: true });
          this.broadcastFsEvents([{ type: 2, path: req.path }]);
          break;
        }
        case 'delete': {
          if (this.readOnly) {
            throw new Error('Session is read-only');
          }
          await fs.promises.rm(target, { recursive: !!req.recursive, force: true });
          this.send(ws, { type: 'fs_res', reqId: req.reqId, ok: true });
          this.broadcastFsEvents([{ type: 3, path: req.path }]);
          break;
        }
        case 'rename': {
          if (this.readOnly) {
            throw new Error('Session is read-only');
          }
          if (!req.targetPath) throw new Error('Missing targetPath');
          const dest = this.resolveSafePath(req.targetPath);
          await fs.promises.mkdir(path.dirname(dest), { recursive: true });
          await fs.promises.rename(target, dest);
          this.send(ws, { type: 'fs_res', reqId: req.reqId, ok: true });
          this.broadcastFsEvents([
            { type: 3, path: req.path },
            { type: 2, path: req.targetPath },
          ]);
          break;
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.send(ws, {
        type: 'fs_res',
        reqId: req.reqId,
        ok: false,
        error: message,
      });
    }
  }

  private broadcastParticipants(): void {
    const participants = this.getParticipants();
    this.callbacks.onParticipantsChanged(participants);
    this.broadcast({ type: 'participants_sync', participants });
  }

  private send(ws: WebSocket, msg: ProtocolMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  private broadcast(msg: ProtocolMessage, exclude?: WebSocket): void {
    const payload = JSON.stringify(msg);
    for (const [ws] of this.clients) {
      if (ws !== exclude && ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
  }
}
