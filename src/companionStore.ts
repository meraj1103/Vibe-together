import * as http from 'http';
import * as https from 'https';
import type { CompanionInvite, CompanionStatusPayload } from './protocol';

export interface HostCompanionMember {
  companionId: string;
  name: string;
  color: string;
  addedAt: number;
}

export interface HostCompanionWorkspace {
  workspaceRoot: string;
  workspaceName: string;
  sessionId: string;
  token: string;
  port: number;
  autoHost: boolean;
  members: HostCompanionMember[];
  createdAt: number;
}

export interface GuestCompanionWorkspace {
  companionId: string;
  sessionId: string;
  workspaceName: string;
  hostName: string;
  hostColor: string;
  wsUrls: string[];
  token: string;
  port: number;
  addedAt: number;
  lastConnectedAt?: number;
}

export interface GuestCompanionView extends GuestCompanionWorkspace {
  online: boolean;
  activeUrl?: string;
  participants?: number;
}

export interface KeyValueStorage {
  get<T>(key: string): T | undefined;
  update(key: string, value: unknown): Thenable<void> | Promise<void> | void;
}

const HOST_STORAGE_KEY = 'vibetogether.hostCompanions';
const GUEST_STORAGE_KEY = 'vibetogether.guestCompanions';

function normalizeRoot(p: string): string {
  return p.replace(/[\\/]+$/, '').toLowerCase();
}

export class CompanionStore {
  constructor(private readonly storage: KeyValueStorage) {}

  public getHostWorkspaces(): HostCompanionWorkspace[] {
    return this.storage.get<HostCompanionWorkspace[]>(HOST_STORAGE_KEY) ?? [];
  }

  public getHostWorkspace(workspaceRoot: string): HostCompanionWorkspace | undefined {
    const key = normalizeRoot(workspaceRoot);
    return this.getHostWorkspaces().find((w) => normalizeRoot(w.workspaceRoot) === key);
  }

  public async upsertHostWorkspace(ws: HostCompanionWorkspace): Promise<void> {
    const list = this.getHostWorkspaces();
    const key = normalizeRoot(ws.workspaceRoot);
    const idx = list.findIndex((w) => normalizeRoot(w.workspaceRoot) === key);
    if (idx === -1) {
      list.push(ws);
    } else {
      list[idx] = ws;
    }
    await this.storage.update(HOST_STORAGE_KEY, list);
  }

  public async addHostMember(
    workspaceRoot: string,
    member: HostCompanionMember
  ): Promise<HostCompanionWorkspace | undefined> {
    const ws = this.getHostWorkspace(workspaceRoot);
    if (!ws) return undefined;
    const existing = ws.members.find((m) => m.companionId === member.companionId);
    if (!existing) {
      ws.members.push(member);
      await this.upsertHostWorkspace(ws);
    }
    return ws;
  }

  public async removeHostMember(
    workspaceRoot: string,
    companionId: string
  ): Promise<void> {
    const ws = this.getHostWorkspace(workspaceRoot);
    if (!ws) return;
    ws.members = ws.members.filter((m) => m.companionId !== companionId);
    await this.upsertHostWorkspace(ws);
  }

  public async setHostAutoHost(
    workspaceRoot: string,
    autoHost: boolean
  ): Promise<void> {
    const ws = this.getHostWorkspace(workspaceRoot);
    if (!ws) return;
    ws.autoHost = autoHost;
    await this.upsertHostWorkspace(ws);
  }

  public async removeHostWorkspace(workspaceRoot: string): Promise<void> {
    const key = normalizeRoot(workspaceRoot);
    const next = this.getHostWorkspaces().filter(
      (w) => normalizeRoot(w.workspaceRoot) !== key
    );
    await this.storage.update(HOST_STORAGE_KEY, next);
  }

  public getGuestWorkspaces(): GuestCompanionWorkspace[] {
    return this.storage.get<GuestCompanionWorkspace[]>(GUEST_STORAGE_KEY) ?? [];
  }

  public async saveGuestInvite(invite: CompanionInvite): Promise<void> {
    const list = this.getGuestWorkspaces();
    const idx = list.findIndex((w) => w.sessionId === invite.sessionId);
    const entry: GuestCompanionWorkspace = {
      companionId: invite.companionId,
      sessionId: invite.sessionId,
      workspaceName: invite.workspaceName,
      hostName: invite.hostName,
      hostColor: invite.hostColor,
      wsUrls: Array.from(new Set(invite.wsUrls.filter(Boolean))),
      token: invite.token,
      port: invite.port,
      addedAt: idx === -1 ? Date.now() : list[idx].addedAt,
      lastConnectedAt: Date.now(),
    };
    if (idx === -1) {
      list.push(entry);
    } else {
      list[idx] = entry;
    }
    await this.storage.update(GUEST_STORAGE_KEY, list);
  }

  public async markGuestConnected(sessionId: string): Promise<void> {
    const list = this.getGuestWorkspaces();
    const found = list.find((w) => w.sessionId === sessionId);
    if (found) {
      found.lastConnectedAt = Date.now();
      await this.storage.update(GUEST_STORAGE_KEY, list);
    }
  }

  public async removeGuestWorkspace(sessionId: string): Promise<void> {
    const next = this.getGuestWorkspaces().filter((w) => w.sessionId !== sessionId);
    await this.storage.update(GUEST_STORAGE_KEY, next);
  }
}

export function wsUrlToStatusUrl(wsUrl: string): string | null {
  try {
    const parsed = new URL(wsUrl.trim());
    parsed.protocol = parsed.protocol === 'wss:' ? 'https:' : 'http:';
    parsed.search = '';
    parsed.pathname = '/vibetogether/status';
    return parsed.toString();
  } catch {
    return null;
  }
}

function fetchStatusJson(
  url: string,
  timeoutMs: number
): Promise<CompanionStatusPayload | null> {
  return new Promise((resolve) => {
    const lib = url.startsWith('https:') ? https : http;
    let settled = false;
    const finish = (val: CompanionStatusPayload | null) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    const req = lib.get(url, { timeout: timeoutMs }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        finish(null);
        return;
      }
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(
            Buffer.concat(chunks).toString('utf8')
          ) as Partial<CompanionStatusPayload>;
          if (parsed && parsed.ok === true && typeof parsed.sessionId === 'string') {
            finish(parsed as CompanionStatusPayload);
          } else {
            finish(null);
          }
        } catch {
          finish(null);
        }
      });
    });

    req.on('timeout', () => {
      req.destroy();
      finish(null);
    });
    req.on('error', () => finish(null));
  });
}

export async function checkCompanionOnline(
  companion: GuestCompanionWorkspace,
  timeoutMs = 1500
): Promise<GuestCompanionView> {
  for (const wsUrl of companion.wsUrls) {
    const statusUrl = wsUrlToStatusUrl(wsUrl);
    if (!statusUrl) continue;
    const status = await fetchStatusJson(statusUrl, timeoutMs);
    if (status && status.sessionId === companion.sessionId) {
      return {
        ...companion,
        workspaceName: status.workspaceName || companion.workspaceName,
        hostName: status.hostName || companion.hostName,
        hostColor: status.hostColor || companion.hostColor,
        online: true,
        activeUrl: wsUrl,
        participants: status.participants,
      };
    }
  }
  return {
    ...companion,
    online: false,
  };
}
