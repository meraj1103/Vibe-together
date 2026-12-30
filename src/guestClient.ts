import * as crypto from 'crypto';
import * as dns from 'dns';
import { WebSocket } from 'ws';
import {
  ChatMessage,
  CodeRef,
  CompanionInvite,
  FsOp,
  FsStatResult,
  Participant,
  ProtocolMessage,
  SelectionRange,
  TextEditOp,
} from './protocol';

const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 15000, 15000];

export interface GuestClientCallbacks {
  onConnected: (info: {
    participantId: string;
    sessionId: string;
    workspaceName: string;
    readOnly: boolean;
    participants: Participant[];
  }) => void;
  onDisconnected: (reason: string) => void;
  onReconnecting?: (attempt: number, maxAttempts: number, delayMs: number) => void;
  onReconnected?: (info: {
    participantId: string;
    sessionId: string;
    workspaceName: string;
    readOnly: boolean;
    participants: Participant[];
  }) => void;
  onLatencyChanged?: (latencyMs: number) => void;
  onCompanionInvite?: (invite: CompanionInvite) => void;
  onParticipantsChanged: (participants: Participant[]) => void;
  onReadOnlyChanged: (readOnly: boolean) => void;
  onFsEvents: (changes: Array<{ type: number; path: string }>) => void;
  onDocSnapshot: (relPath: string, version: number, text: string) => void;
  onRemoteDocChange: (relPath: string, version: number, edits: TextEditOp[]) => void;
  onRemoteCursor: (participantId: string, relPath: string | null, selections: SelectionRange[]) => void;
  onChatMessage: (msg: ChatMessage) => void;
  onLog: (line: string) => void;
}

interface PendingFsRequest {
  resolve: (res: Extract<ProtocolMessage, { type: 'fs_res' }>) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

export class GuestClient {
  private ws: WebSocket | null = null;
  private pendingFs = new Map<string, PendingFsRequest>();
  private docVersions = new Map<string, number>();
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private reconnectAttempt = 0;
  private manualDisconnect = false;
  private hasConnectedOnce = false;
  private lastInviteUrl = '';
  private lastDisplayName = '';
  private lastColor?: string;
  private lastCompanionId?: string;

  public participantId = '';
  public sessionId = '';
  public workspaceName = '';
  public readOnly = false;
  public participants: Participant[] = [];
  public latencyMs: number | null = null;

  constructor(private readonly callbacks: GuestClientCallbacks) {}

  public async connect(
    inviteUrl: string,
    displayName: string,
    color?: string,
    isReconnect = false,
    companionId?: string
  ): Promise<void> {
    const parsed = parseInviteUrl(inviteUrl);
    if (!parsed) {
      throw new Error(
        'Invalid invite link. Expected format: ws://host:port?token=...'
      );
    }

    this.lastInviteUrl = inviteUrl;
    this.lastDisplayName = displayName;
    this.lastColor = color;
    if (companionId !== undefined) {
      this.lastCompanionId = companionId;
    }
    if (!isReconnect) {
      this.manualDisconnect = false;
      this.reconnectAttempt = 0;
    }

    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(parsed.wsUrl, {
        lookup: resilientLookup,
      });
      this.ws = ws;

      ws.on('open', () => {
        this.send({
          type: 'hello',
          token: parsed.token,
          name: displayName,
          color,
          ...(this.lastCompanionId ? { companionId: this.lastCompanionId } : {}),
        });

        this.heartbeatTimer = setInterval(() => {
          this.send({ type: 'ping', ts: Date.now() });
        }, 10000);
      });

      ws.on('message', (raw) => {
        let msg: ProtocolMessage;
        try {
          msg = JSON.parse(raw.toString('utf8')) as ProtocolMessage;
        } catch {
          return;
        }

        if (msg.type === 'welcome') {
          const wasReconnect = this.hasConnectedOnce;
          this.hasConnectedOnce = true;
          this.reconnectAttempt = 0;
          this.participantId = msg.participantId;
          this.sessionId = msg.sessionId;
          this.workspaceName = msg.workspaceName;
          this.readOnly = msg.readOnly;
          this.participants = msg.participants;
          this.send({ type: 'ping', ts: Date.now() });
          if (!settled) {
            settled = true;
            resolve();
          }
          const info = {
            participantId: msg.participantId,
            sessionId: msg.sessionId,
            workspaceName: msg.workspaceName,
            readOnly: msg.readOnly,
            participants: msg.participants,
          };
          if (wasReconnect && this.callbacks.onReconnected) {
            this.callbacks.onReconnected(info);
          } else {
            this.callbacks.onConnected(info);
          }
          return;
        }

        if (msg.type === 'error' && !settled) {
          settled = true;
          reject(new Error(msg.message));
          ws.close();
          return;
        }

        this.handleMessage(msg);
      });

      ws.on('error', (err) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      });

      ws.on('close', (_code, reason) => {
        this.cleanupSocket();
        const reasonText = reason?.toString() || 'Connection closed';
        if (!settled) {
          settled = true;
          reject(new Error(reasonText));
        } else if (this.hasConnectedOnce && !this.manualDisconnect) {
          this.scheduleReconnect(reasonText);
        } else if (this.hasConnectedOnce) {
          this.callbacks.onDisconnected(reasonText);
        }
      });
    });
  }

  private scheduleReconnect(reasonText: string): void {
    if (this.manualDisconnect) return;
    const maxAttempts = RECONNECT_DELAYS_MS.length;
    if (this.reconnectAttempt >= maxAttempts) {
      this.callbacks.onDisconnected(
        `${reasonText} (failed to reconnect after ${maxAttempts} attempts)`
      );
      return;
    }
    const delayMs = RECONNECT_DELAYS_MS[this.reconnectAttempt];
    this.reconnectAttempt += 1;
    this.callbacks.onLog(
      `Connection lost (${reasonText}). Reconnecting in ${Math.round(delayMs / 1000)}s (attempt ${this.reconnectAttempt}/${maxAttempts})...`
    );
    this.callbacks.onReconnecting?.(this.reconnectAttempt, maxAttempts, delayMs);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.manualDisconnect) return;
      void this.connect(
        this.lastInviteUrl,
        this.lastDisplayName,
        this.lastColor,
        true
      ).catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        this.scheduleReconnect(msg);
      });
    }, delayMs);
  }

  public disconnect(): void {
    this.manualDisconnect = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close(1000, 'Guest left session');
    }
    this.cleanupSocket();
  }

  private cleanupSocket(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const [reqId, pending] of this.pendingFs) {
      clearTimeout(pending.timer);
      pending.reject(new Error('Disconnected'));
      this.pendingFs.delete(reqId);
    }
    this.ws = null;
  }

  public async fsRequest(
    op: FsOp,
    relPath: string,
    extra?: {
      targetPath?: string;
      dataBase64?: string;
      overwrite?: boolean;
      recursive?: boolean;
    }
  ): Promise<Extract<ProtocolMessage, { type: 'fs_res' }>> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('Not connected to host');
    }
    const reqId = crypto.randomBytes(6).toString('hex');
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingFs.delete(reqId);
        reject(new Error(`Filesystem request timed out (${op} ${relPath})`));
      }, 15000);

      this.pendingFs.set(reqId, { resolve, reject, timer });
      this.send({
        type: 'fs_req',
        reqId,
        op,
        path: relPath,
        ...extra,
      });
    });
  }

  public async stat(relPath: string): Promise<FsStatResult> {
    const res = await this.fsRequest('stat', relPath);
    if (!res.ok || !res.stat) throw new Error(res.error || 'stat failed');
    return res.stat;
  }

  public async readdir(relPath: string): Promise<Array<[string, number]>> {
    const res = await this.fsRequest('readdir', relPath);
    if (!res.ok || !res.entries) throw new Error(res.error || 'readdir failed');
    return res.entries;
  }

  public async readfile(relPath: string): Promise<Uint8Array> {
    const res = await this.fsRequest('readfile', relPath);
    if (!res.ok) throw new Error(res.error || 'readfile failed');
    return Buffer.from(res.dataBase64 || '', 'base64');
  }

  public async writefile(relPath: string, content: Uint8Array): Promise<void> {
    const res = await this.fsRequest('writefile', relPath, {
      dataBase64: Buffer.from(content).toString('base64'),
    });
    if (!res.ok) throw new Error(res.error || 'writefile failed');
  }

  public async mkdir(relPath: string): Promise<void> {
    const res = await this.fsRequest('mkdir', relPath);
    if (!res.ok) throw new Error(res.error || 'mkdir failed');
  }

  public async delete(relPath: string, recursive: boolean): Promise<void> {
    const res = await this.fsRequest('delete', relPath, { recursive });
    if (!res.ok) throw new Error(res.error || 'delete failed');
  }

  public async rename(oldPath: string, newPath: string): Promise<void> {
    const res = await this.fsRequest('rename', oldPath, { targetPath: newPath });
    if (!res.ok) throw new Error(res.error || 'rename failed');
  }

  public openDoc(relPath: string): void {
    this.send({ type: 'doc_open', path: relPath });
  }

  public sendDocChange(relPath: string, edits: TextEditOp[]): void {
    const baseVersion = this.docVersions.get(relPath) ?? 1;
    this.send({
      type: 'doc_change',
      path: relPath,
      senderId: this.participantId,
      baseVersion,
      edits,
    });
  }

  public sendDocSave(relPath: string): void {
    this.send({ type: 'doc_save', path: relPath });
  }

  public sendCursor(relPath: string | null, selections: SelectionRange[]): void {
    this.send({
      type: 'cursor_update',
      participantId: this.participantId,
      path: relPath,
      selections,
    });
  }

  public sendChat(text: string, codeRef?: CodeRef): void {
    const me = this.participants.find((p) => p.id === this.participantId);
    this.send({
      type: 'chat',
      id: crypto.randomBytes(6).toString('hex'),
      senderId: this.participantId,
      senderName: me?.name || 'Guest',
      color: me?.color || '#61AFEF',
      text,
      timestamp: Date.now(),
      kind: 'chat',
      ...(codeRef ? { codeRef } : {}),
    });
  }

  private handleMessage(msg: ProtocolMessage): void {
    switch (msg.type) {
      case 'ping':
        this.send({ type: 'pong', ts: msg.ts });
        break;

      case 'pong':
        if (typeof msg.ts === 'number') {
          this.latencyMs = Math.max(0, Date.now() - msg.ts);
          this.callbacks.onLatencyChanged?.(this.latencyMs);
        }
        break;

      case 'fs_res': {
        const pending = this.pendingFs.get(msg.reqId);
        if (pending) {
          clearTimeout(pending.timer);
          this.pendingFs.delete(msg.reqId);
          pending.resolve(msg);
        }
        break;
      }

      case 'fs_event':
        this.callbacks.onFsEvents(msg.changes);
        break;

      case 'participants_sync':
        this.participants = msg.participants;
        this.callbacks.onParticipantsChanged(msg.participants);
        break;

      case 'set_readonly':
        this.readOnly = msg.readOnly;
        this.callbacks.onReadOnlyChanged(msg.readOnly);
        break;

      case 'kick':
        this.manualDisconnect = true;
        this.callbacks.onLog(msg.reason || 'You were removed by the host');
        this.disconnect();
        break;

      case 'doc_snapshot':
        this.docVersions.set(msg.path, msg.version);
        this.callbacks.onDocSnapshot(msg.path, msg.version, msg.text);
        break;

      case 'doc_change':
        if (msg.version !== undefined) {
          this.docVersions.set(msg.path, msg.version);
        }
        if (msg.senderId !== this.participantId) {
          this.callbacks.onRemoteDocChange(
            msg.path,
            msg.version ?? (this.docVersions.get(msg.path) ?? 1),
            msg.edits
          );
        }
        break;

      case 'cursor_update':
        if (msg.participantId !== this.participantId) {
          const p = this.participants.find((x) => x.id === msg.participantId);
          if (p) {
            p.activeFile = msg.path;
            p.selections = msg.selections;
          }
          this.callbacks.onRemoteCursor(
            msg.participantId,
            msg.path,
            msg.selections
          );
        }
        break;

      case 'chat':
        this.callbacks.onChatMessage({
          id: msg.id,
          senderId: msg.senderId,
          senderName: msg.senderName,
          color: msg.color,
          text: msg.text,
          timestamp: msg.timestamp,
          kind: msg.kind,
          codeRef: msg.codeRef,
        });
        break;

      case 'companion_invite':
        this.callbacks.onCompanionInvite?.(msg.invite);
        break;
    }
  }

  private send(msg: ProtocolMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }
}

export function resilientLookup(
  hostname: string,
  options: dns.LookupOptions,
  callback: (
    err: NodeJS.ErrnoException | null,
    address: string | dns.LookupAddress[],
    family?: number
  ) => void
): void {
  // Fast path: IP literals
  if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
    if (options.all) callback(null, [{ address: hostname, family: 4 }]);
    else callback(null, hostname, 4);
    return;
  }

  // First try system DNS preferring IPv4 (avoids IPv6-only hotspot failures)
  dns.lookup(hostname, { ...options, family: 4 }, (err4, addr4, fam4) => {
    if (!err4 && addr4) {
      callback(null, addr4, fam4);
      return;
    }

    // Fallback: public DNS (Cloudflare 1.1.1.1 & Google 8.8.8.8) for *.trycloudflare.com etc.
    const resolver = new dns.Resolver();
    resolver.setServers(['1.1.1.1', '8.8.8.8']);
    resolver.resolve4(hostname, (rErr, addresses) => {
      if (!rErr && addresses && addresses.length > 0) {
        if (options.all) {
          callback(
            null,
            addresses.map((address) => ({ address, family: 4 }))
          );
        } else {
          callback(null, addresses[0], 4);
        }
        return;
      }

      // Final fallback: default system lookup (IPv6 / hosts file / LAN mDNS)
      dns.lookup(hostname, options, callback);
    });
  });
}

export function parseInviteUrl(
  raw: string
): { wsUrl: string; token: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let normalized = trimmed;
  if (!/^wss?:\/\//i.test(normalized)) {
    normalized = `ws://${normalized}`;
  }

  try {
    const url = new URL(normalized);
    const token = url.searchParams.get('token') || '';
    if (!token || !url.hostname) return null;
    url.searchParams.delete('token');
    return {
      wsUrl: url.toString(),
      token,
    };
  } catch {
    return null;
  }
}
