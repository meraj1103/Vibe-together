import * as vscode from 'vscode';
import { ChatMessage, Participant } from './protocol';
import type {
  GuestCompanionView,
  HostCompanionWorkspace,
} from './companionStore';

export interface SidebarState {
  mode: 'idle' | 'host' | 'guest';
  displayName: string;
  cursorColor: string;
  workspaceName: string;
  readOnly: boolean;
  inviteLocal?: string;
  inviteLan?: string[];
  publicInviteUrl?: string;
  tunnelBusy?: boolean;
  port?: number;
  selfId?: string;
  followingId: string | null;
  freeHandAllowed: boolean;
  liveKeystrokeSync: boolean;
  latencyMs: number | null;
  reconnecting: { attempt: number; maxAttempts: number } | null;
  participants: Participant[];
  chat: ChatMessage[];
  guestCompanions: GuestCompanionView[];
  hostCompanions: HostCompanionWorkspace[];
}

export class SidebarViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'vibetogether.panel';

  private view?: vscode.WebviewView;
  private state: SidebarState = {
    mode: 'idle',
    displayName: '',
    cursorColor: '#61AFEF',
    workspaceName: '',
    readOnly: false,
    followingId: null,
    freeHandAllowed: true,
    liveKeystrokeSync: true,
    latencyMs: null,
    reconnecting: null,
    participants: [],
    chat: [],
    guestCompanions: [],
    hostCompanions: [],
  };

  constructor(
    private readonly onAction: (action: {
      type: string;
      payload?: string;
    }) => void
  ) {}

  public resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
    };

    webviewView.webview.onDidReceiveMessage((msg) => {
      if (msg && typeof msg.type === 'string') {
        this.onAction(msg);
      }
    });

    webviewView.webview.html = this.getHtml();
    this.postState();
  }

  public updateState(partial: Partial<SidebarState>): void {
    this.state = { ...this.state, ...partial };
    this.postState();
  }

  private postState(): void {
    if (this.view) {
      void this.view.webview.postMessage({
        type: 'state',
        state: this.state,
      });
    }
  }

  private getHtml(): string {
    return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  :root {
    --radius: 6px;
  }
  * { box-sizing: border-box; }
  body {
    font-family: var(--vscode-font-family);
    font-size: var(--vscode-font-size);
    color: var(--vscode-foreground);
    background: transparent;
    margin: 0;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .card {
    background: var(--vscode-sideBar-background);
    border: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.2));
    border-radius: var(--radius);
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .title {
    font-weight: 600;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    opacity: 0.85;
  }
  .badge {
    font-size: 10px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 999px;
    background: var(--vscode-badge-background);
    color: var(--vscode-badge-foreground);
  }
  .muted {
    font-size: 11px;
    color: var(--vscode-descriptionForeground);
    line-height: 1.4;
  }
  button {
    border: none;
    border-radius: 4px;
    padding: 7px 10px;
    font-family: inherit;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    background: var(--vscode-button-background);
    color: var(--vscode-button-foreground);
    transition: opacity 0.12s ease;
  }
  button:hover {
    background: var(--vscode-button-hoverBackground);
  }
  button.secondary {
    background: var(--vscode-button-secondaryBackground);
    color: var(--vscode-button-secondaryForeground);
  }
  button.secondary:hover {
    background: var(--vscode-button-secondaryHoverBackground);
  }
  button.danger {
    background: var(--vscode-inputValidation-errorBackground, #5a1d1d);
    color: var(--vscode-errorForeground, #f48771);
    border: 1px solid var(--vscode-inputValidation-errorBorder, #be1100);
  }
  button.small {
    padding: 3px 7px;
    font-size: 11px;
  }
  input {
    width: 100%;
    padding: 6px 8px;
    border-radius: 4px;
    border: 1px solid var(--vscode-input-border, rgba(128,128,128,0.3));
    background: var(--vscode-input-background);
    color: var(--vscode-input-foreground);
    font-family: inherit;
    font-size: 12px;
  }
  input:focus {
    outline: 1px solid var(--vscode-focusBorder);
  }
  .row {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .invite-box {
    font-family: var(--vscode-editor-font-family, monospace);
    font-size: 11px;
    padding: 6px 8px;
    border-radius: 4px;
    background: var(--vscode-textCodeBlock-background, rgba(0,0,0,0.2));
    word-break: break-all;
    border: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.2));
  }
  .participant {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 0;
    border-bottom: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.12));
  }
  .participant:last-child { border-bottom: none; }
  .p-info {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .p-name {
    font-weight: 500;
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .p-file {
    font-size: 10px;
    color: var(--vscode-descriptionForeground);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .chat-list {
    max-height: 200px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .chat-msg {
    font-size: 12px;
    line-height: 1.35;
    padding: 5px 7px;
    border-radius: 4px;
    background: var(--vscode-textCodeBlock-background, rgba(128,128,128,0.08));
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .chat-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .chat-sender {
    font-weight: 600;
    font-size: 11px;
  }
  .chat-time {
    font-size: 10px;
    color: var(--vscode-descriptionForeground);
    opacity: 0.8;
  }
  .chat-system {
    font-size: 10.5px;
    font-style: italic;
    color: var(--vscode-descriptionForeground);
    text-align: center;
    padding: 2px 4px;
    opacity: 0.9;
  }
  .file-link {
    color: var(--vscode-textLink-foreground, #3794ff);
    text-decoration: underline;
    text-underline-offset: 2px;
    cursor: pointer;
    font-family: var(--vscode-editor-font-family, monospace);
    font-size: 11px;
  }
  .file-link:hover {
    color: var(--vscode-textLink-activeForeground, #4fa8ff);
  }
  .code-ref {
    margin-top: 2px;
    border: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.25));
    border-radius: 4px;
    padding: 5px 6px;
    background: var(--vscode-editor-background, rgba(0,0,0,0.18));
    cursor: pointer;
    transition: border-color 0.12s ease;
  }
  .code-ref:hover {
    border-color: var(--vscode-focusBorder, #007acc);
  }
  .code-ref-loc {
    font-family: var(--vscode-editor-font-family, monospace);
    font-size: 10.5px;
    color: var(--vscode-textLink-foreground, #3794ff);
    font-weight: 600;
    margin-bottom: 2px;
  }
  .code-ref-snippet {
    font-family: var(--vscode-editor-font-family, monospace);
    font-size: 10px;
    white-space: pre-wrap;
    word-break: break-word;
    margin: 0;
    opacity: 0.9;
    max-height: 78px;
    overflow: hidden;
  }
  .latency-pill {
    font-size: 10px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 999px;
    background: var(--vscode-textCodeBlock-background, rgba(128,128,128,0.18));
    color: var(--vscode-foreground);
  }
  .latency-pill.good { color: #73c991; }
  .latency-pill.warn { color: #e2c08d; }
  .latency-pill.bad { color: #f48771; }
  .reconnect-banner {
    font-size: 11px;
    padding: 6px 8px;
    border-radius: 4px;
    background: var(--vscode-inputValidation-warningBackground, rgba(204,167,0,0.16));
    border: 1px solid var(--vscode-inputValidation-warningBorder, #cca700);
    color: var(--vscode-foreground);
  }
  .companion-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 0;
    border-bottom: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.12));
  }
  .companion-item:last-child { border-bottom: none; }
  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--vscode-descriptionForeground);
    opacity: 0.45;
  }
  .status-dot.online {
    background: #73c991;
    opacity: 1;
    box-shadow: 0 0 0 2px rgba(115, 201, 145, 0.22);
  }
  .companion-tag {
    font-size: 9.5px;
    font-weight: 600;
    padding: 1px 5px;
    border-radius: 999px;
    background: rgba(229, 192, 123, 0.18);
    color: #e5c07b;
    margin-left: 4px;
  }
  .hidden { display: none !important; }
</style>
</head>
<body>
  <div id="idle-view" style="display: flex; flex-direction: column; gap: 12px;">
    <div class="card">
      <div class="title-row">
        <span class="title">VibeTogether</span>
        <span class="badge">No Time Limit</span>
      </div>
      <p class="muted">
        Host your workspace directly from Antigravity or join a teammate's session. Peer-hosted, zero accounts, unlimited duration.
      </p>
      <div style="display: flex; flex-direction: column; gap: 6px;">
        <label class="muted" for="name-input">Your Name &amp; Cursor Color</label>
        <div class="row">
          <input id="name-input" type="text" placeholder="Enter name" style="flex: 1;" />
          <input id="color-input" type="color" value="#61AFEF" title="Choose your cursor color" style="width: 36px; height: 28px; padding: 2px; cursor: pointer;" />
        </div>
      </div>
      <button id="btn-host">Start Hosting Session</button>
      <div style="border-top: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.2)); padding-top: 10px; display: flex; flex-direction: column; gap: 6px;">
        <label class="muted" for="join-input">Have an invite link?</label>
        <div class="row">
          <input id="join-input" type="text" placeholder="ws://192.168.1.10:48231?token=..." />
          <button id="btn-join" class="secondary">Join</button>
        </div>
      </div>
    </div>

    <div id="guest-companions-card" class="card hidden">
      <div class="title-row">
        <span class="title">Companion Workspaces</span>
        <button id="btn-refresh-companions" class="secondary small" title="Check online status">Refresh</button>
      </div>
      <div id="guest-companions-list"></div>
    </div>

    <div id="host-companions-card" class="card hidden">
      <div class="title-row">
        <span class="title">Hosted Companions</span>
        <span id="host-comp-count" class="badge">0</span>
      </div>
      <div id="host-companions-list"></div>
    </div>
  </div>

  <div id="active-view" class="hidden" style="display: flex; flex-direction: column; gap: 12px;">
    <div class="card">
      <div class="title-row">
        <span id="session-mode-label" class="title">Hosting</span>
        <div class="row" style="gap: 4px;">
          <span id="latency-badge" class="latency-pill hidden"></span>
          <span id="session-ro-badge" class="badge">Read-Write</span>
        </div>
      </div>
      <div id="reconnect-banner" class="reconnect-banner hidden"></div>
      <div class="muted" id="session-ws-name"></div>

      <div id="invite-section" class="hidden" style="display: flex; flex-direction: column; gap: 6px;">
        <div class="title-row">
          <span id="invite-label" class="muted">Share this invite link (Same Wi-Fi / LAN):</span>
          <span id="public-badge" class="badge hidden" style="background: rgba(115,201,145,0.2); color: #73c991;">Public • Internet</span>
        </div>
        <div id="invite-text" class="invite-box"></div>
        <div class="row">
          <button id="btn-copy" class="secondary" style="flex: 1;">Copy Invite</button>
          <button id="btn-ro" class="secondary" style="flex: 1;">Switch to Read-Only</button>
        </div>
        <button id="btn-tunnel" class="secondary">Share over Internet (Anywhere)</button>
      </div>

      <div class="row">
        <button id="btn-freehand" class="secondary" style="flex: 1;">Free Hand</button>
        <button id="btn-syncmode" class="secondary" style="flex: 1;">Sync: Live</button>
      </div>
      <div class="muted" id="freehand-hint">Free Hand: work on any file independently without switching teammates' editors.</div>

      <button id="btn-stop" class="danger">Stop / Leave Session</button>
    </div>

    <div class="card">
      <div class="title-row">
        <span class="title">Participants</span>
        <span id="p-count" class="badge">0</span>
      </div>
      <div id="participants-list"></div>
    </div>

    <div class="card">
      <div class="title-row">
        <span class="title">Session Chat</span>
        <button id="btn-share-sel" class="secondary small" title="Share active editor selection to chat">Share Selection</button>
      </div>
      <div id="chat-list" class="chat-list">
        <div class="muted">No messages yet.</div>
      </div>
      <form id="chat-form" class="row">
        <input id="chat-input" type="text" placeholder="Message teammates or file.ts:42..." />
        <button type="submit" class="secondary">Send</button>
      </form>
    </div>
  </div>

  <script>
    const vscode = acquireVsCodeApi();

    const idleView = document.getElementById('idle-view');
    const activeView = document.getElementById('active-view');
    const nameInput = document.getElementById('name-input');
    const colorInput = document.getElementById('color-input');
    const joinInput = document.getElementById('join-input');
    const inviteSection = document.getElementById('invite-section');
    const inviteLabel = document.getElementById('invite-label');
    const publicBadge = document.getElementById('public-badge');
    const inviteText = document.getElementById('invite-text');
    const btnTunnel = document.getElementById('btn-tunnel');
    const modeLabel = document.getElementById('session-mode-label');
    const latencyBadge = document.getElementById('latency-badge');
    const reconnectBanner = document.getElementById('reconnect-banner');
    const roBadge = document.getElementById('session-ro-badge');
    const wsName = document.getElementById('session-ws-name');
    const btnRo = document.getElementById('btn-ro');
    const freeHandBtn = document.getElementById('btn-freehand');
    const syncModeBtn = document.getElementById('btn-syncmode');
    const freeHandHint = document.getElementById('freehand-hint');
    const pCount = document.getElementById('p-count');
    const pList = document.getElementById('participants-list');
    const chatList = document.getElementById('chat-list');
    const chatInput = document.getElementById('chat-input');
    const guestCompCard = document.getElementById('guest-companions-card');
    const guestCompList = document.getElementById('guest-companions-list');
    const hostCompCard = document.getElementById('host-companions-card');
    const hostCompList = document.getElementById('host-companions-list');
    const hostCompCount = document.getElementById('host-comp-count');

    document.getElementById('btn-refresh-companions').addEventListener('click', () => {
      vscode.postMessage({ type: 'refreshCompanions' });
    });

    function syncProfile() {
      vscode.postMessage({
        type: 'updateProfile',
        payload: JSON.stringify({
          name: nameInput.value.trim(),
          color: colorInput.value,
        }),
      });
    }

    nameInput.addEventListener('change', syncProfile);
    colorInput.addEventListener('change', syncProfile);

    document.getElementById('btn-host').addEventListener('click', () => {
      syncProfile();
      vscode.postMessage({ type: 'startHost' });
    });

    document.getElementById('btn-join').addEventListener('click', () => {
      syncProfile();
      vscode.postMessage({ type: 'joinGuest', payload: joinInput.value.trim() });
    });

    document.getElementById('btn-copy').addEventListener('click', () => {
      vscode.postMessage({ type: 'copyInvite' });
    });

    document.getElementById('btn-ro').addEventListener('click', () => {
      vscode.postMessage({ type: 'toggleReadOnly' });
    });

    btnTunnel.addEventListener('click', () => {
      vscode.postMessage({ type: 'toggleTunnel' });
    });

    freeHandBtn.addEventListener('click', () => {
      vscode.postMessage({ type: 'setFreeHand' });
    });

    syncModeBtn.addEventListener('click', () => {
      vscode.postMessage({ type: 'toggleSyncMode' });
    });

    document.getElementById('btn-stop').addEventListener('click', () => {
      vscode.postMessage({ type: 'stopSession' });
    });

    document.getElementById('btn-share-sel').addEventListener('click', () => {
      const note = chatInput.value.trim();
      vscode.postMessage({ type: 'shareSelection', payload: note });
      chatInput.value = '';
    });

    document.getElementById('chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = chatInput.value.trim();
      if (!text) return;
      vscode.postMessage({ type: 'sendChat', payload: text });
      chatInput.value = '';
    });

    function escapeHtml(s) {
      return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function formatTime(ts) {
      if (!ts) return '';
      const d = new Date(ts);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return hh + ':' + mm;
    }

    function renderChatText(text) {
      const escaped = escapeHtml(text);
      const re = /([A-Za-z0-9_./\\\\-]+\\.[A-Za-z0-9]{1,10}):(\\d+)(?:-(\\d+))?/g;
      return escaped.replace(re, (match, filePath, startLine, endLine) => {
        const end = endLine || startLine;
        return (
          '<span class="file-link" data-path="' +
          filePath.replace(/\\\\/g, '/') +
          '" data-start="' +
          startLine +
          '" data-end="' +
          end +
          '">' +
          match +
          '</span>'
        );
      });
    }

    chatList.addEventListener('click', (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const el = target.closest('.file-link, .code-ref');
      if (!el) return;
      const p = el.getAttribute('data-path');
      const s = Number(el.getAttribute('data-start') || '1');
      const end = Number(el.getAttribute('data-end') || String(s));
      if (p) {
        vscode.postMessage({
          type: 'openCodeRef',
          payload: JSON.stringify({ path: p, startLine: s, endLine: end }),
        });
      }
    });

    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (msg.type !== 'state') return;
      const st = msg.state;

      if (st.mode === 'idle') {
        idleView.classList.remove('hidden');
        activeView.classList.add('hidden');
        if (document.activeElement !== nameInput) {
          nameInput.value = st.displayName || '';
        }
        if (st.cursorColor) {
          colorInput.value = st.cursorColor;
        }

        const gComps = st.guestCompanions || [];
        guestCompCard.classList.toggle('hidden', gComps.length === 0);
        guestCompList.innerHTML = '';
        for (const c of gComps) {
          const item = document.createElement('div');
          item.className = 'companion-item';
          const statusText = c.online
            ? 'Online · ' + (c.participants || 1) + ' active'
            : 'Offline';
          item.innerHTML =
            '<div class="p-info">' +
              '<span class="status-dot ' + (c.online ? 'online' : '') + '"></span>' +
              '<div style="min-width:0;">' +
                '<div class="p-name">' + escapeHtml(c.workspaceName) + '</div>' +
                '<div class="p-file">' + escapeHtml(c.hostName + ' • ' + statusText) + '</div>' +
              '</div>' +
            '</div>';
          const acts = document.createElement('div');
          acts.className = 'row';
          const connBtn = document.createElement('button');
          connBtn.className = 'small ' + (c.online ? '' : 'secondary');
          connBtn.disabled = !c.online;
          connBtn.textContent = c.online ? 'Connect' : 'Offline';
          connBtn.onclick = () =>
            vscode.postMessage({ type: 'connectCompanion', payload: c.sessionId });
          acts.appendChild(connBtn);

          const rmBtn = document.createElement('button');
          rmBtn.className = 'small secondary';
          rmBtn.textContent = '×';
          rmBtn.title = 'Remove companion workspace';
          rmBtn.onclick = () =>
            vscode.postMessage({ type: 'removeGuestCompanion', payload: c.sessionId });
          acts.appendChild(rmBtn);
          item.appendChild(acts);
          guestCompList.appendChild(item);
        }

        const hComps = st.hostCompanions || [];
        hostCompCard.classList.toggle('hidden', hComps.length === 0);
        hostCompCount.textContent = String(hComps.length);
        hostCompList.innerHTML = '';
        for (const hw of hComps) {
          const item = document.createElement('div');
          item.className = 'companion-item';
          item.innerHTML =
            '<div class="p-info" style="min-width:0;">' +
              '<div style="min-width:0;">' +
                '<div class="p-name">' + escapeHtml(hw.workspaceName) + '</div>' +
                '<div class="p-file">' +
                  escapeHtml(hw.members.length + ' companion(s) • Port ' + hw.port) +
                '</div>' +
              '</div>' +
            '</div>';
          const acts = document.createElement('div');
          acts.className = 'row';
          const autoBtn = document.createElement('button');
          autoBtn.className = 'small ' + (hw.autoHost ? '' : 'secondary');
          autoBtn.textContent = hw.autoHost ? 'Auto-Host: On' : 'Auto-Host: Off';
          autoBtn.onclick = () =>
            vscode.postMessage({ type: 'toggleAutoHost', payload: hw.workspaceRoot });
          acts.appendChild(autoBtn);

          const rmBtn = document.createElement('button');
          rmBtn.className = 'small secondary';
          rmBtn.textContent = '×';
          rmBtn.title = 'Remove hosted companion workspace';
          rmBtn.onclick = () =>
            vscode.postMessage({ type: 'removeHostCompanion', payload: hw.workspaceRoot });
          acts.appendChild(rmBtn);
          item.appendChild(acts);
          hostCompList.appendChild(item);
        }
        return;
      }

      idleView.classList.add('hidden');
      activeView.classList.remove('hidden');

      modeLabel.textContent = st.mode === 'host' ? 'Hosting • Unlimited' : 'Connected • Unlimited';
      roBadge.textContent = st.readOnly ? 'Read-Only' : 'Read-Write';
      btnRo.textContent = st.readOnly ? 'Switch to Read-Write' : 'Switch to Read-Only';
      wsName.textContent = 'Workspace: ' + (st.workspaceName || 'Session');

      if (st.reconnecting) {
        reconnectBanner.classList.remove('hidden');
        reconnectBanner.textContent =
          'Connection lost. Reconnecting (attempt ' +
          st.reconnecting.attempt +
          '/' +
          st.reconnecting.maxAttempts +
          ')...';
      } else {
        reconnectBanner.classList.add('hidden');
      }

      if (st.mode === 'guest' && st.latencyMs !== null && !st.reconnecting) {
        latencyBadge.classList.remove('hidden', 'good', 'warn', 'bad');
        latencyBadge.textContent = st.latencyMs + ' ms';
        if (st.latencyMs < 80) latencyBadge.classList.add('good');
        else if (st.latencyMs < 200) latencyBadge.classList.add('warn');
        else latencyBadge.classList.add('bad');
      } else {
        latencyBadge.classList.add('hidden');
      }

      if (!st.freeHandAllowed) {
        freeHandBtn.disabled = true;
        freeHandBtn.classList.add('secondary');
        freeHandBtn.textContent = 'Free Hand (Locked)';
        freeHandHint.textContent = 'Host locked your editor to follow the Host.';
      } else if (st.followingId === null) {
        freeHandBtn.disabled = false;
        freeHandBtn.classList.remove('secondary');
        freeHandBtn.textContent = 'Free Hand (On)';
        freeHandHint.textContent = 'Free Hand: you can open and edit any file independently.';
      } else {
        freeHandBtn.disabled = false;
        freeHandBtn.classList.add('secondary');
        freeHandBtn.textContent = 'Switch to Free Hand';
        freeHandHint.textContent = 'Following teammate. Switch any tab or click Free Hand to work independently.';
      }

      syncModeBtn.textContent = st.liveKeystrokeSync ? 'Edits: Live' : 'Edits: On Save';

      if (st.mode === 'host') {
        inviteSection.classList.remove('hidden');
        if (st.publicInviteUrl) {
          inviteLabel.textContent = 'Public link (works from anywhere):';
          publicBadge.classList.remove('hidden');
          inviteText.textContent = st.publicInviteUrl;
          btnTunnel.disabled = false;
          btnTunnel.textContent = 'Stop Internet Tunnel';
        } else if (st.tunnelBusy) {
          inviteLabel.textContent = 'Starting encrypted public tunnel...';
          publicBadge.classList.add('hidden');
          const primary = (st.inviteLan && st.inviteLan[0]) || st.inviteLocal || '';
          inviteText.textContent = primary;
          btnTunnel.disabled = true;
          btnTunnel.textContent = 'Starting Tunnel...';
        } else {
          inviteLabel.textContent = 'Same Wi-Fi / LAN link (click below for anywhere):';
          publicBadge.classList.add('hidden');
          const primary = (st.inviteLan && st.inviteLan[0]) || st.inviteLocal || '';
          inviteText.textContent = primary;
          btnTunnel.disabled = false;
          btnTunnel.textContent = 'Share over Internet (Anywhere)';
        }
      } else {
        inviteSection.classList.add('hidden');
      }

      pCount.textContent = String(st.participants.length);
      pList.innerHTML = '';
      for (const p of st.participants) {
        const isSelf = p.id === st.selfId;
        const isFollowing = st.followingId === p.id;
        const row = document.createElement('div');
        row.className = 'participant';

        const left = document.createElement('div');
        left.className = 'p-info';
        const latencySuffix =
          !p.isHost && typeof p.latencyMs === 'number'
            ? ' • ' + p.latencyMs + ' ms'
            : '';
        const compBadge = p.isCompanion
          ? '<span class="companion-tag">Companion ★</span>'
          : '';
        left.innerHTML =
          '<span class="dot" style="background:' + escapeHtml(p.color) + '"></span>' +
          '<div style="min-width:0;">' +
            '<div class="p-name">' + escapeHtml(p.name) + (p.isHost ? ' (Host)' : '') + (isSelf ? ' (You)' : '') + compBadge + '</div>' +
            '<div class="p-file">' + escapeHtml((p.activeFile || 'Idle') + latencySuffix) + '</div>' +
          '</div>';

        row.appendChild(left);

        if (!isSelf) {
          const actions = document.createElement('div');
          actions.className = 'row';
          actions.style.flexWrap = 'wrap';
          actions.style.justifyContent = 'flex-end';
          if (st.freeHandAllowed) {
            const followBtn = document.createElement('button');
            followBtn.className = 'small ' + (isFollowing ? '' : 'secondary');
            followBtn.textContent = isFollowing ? 'Following' : 'Follow';
            followBtn.onclick = () => vscode.postMessage({ type: 'followUser', payload: p.id });
            actions.appendChild(followBtn);
          }

          if (st.mode === 'host') {
            if (!p.isCompanion) {
              const compBtn = document.createElement('button');
              compBtn.className = 'small secondary';
              compBtn.textContent = 'Make Companion';
              compBtn.title = 'Save this folder as a Companion Workspace so this guest sees when you are online and can tap to connect';
              compBtn.onclick = () => vscode.postMessage({ type: 'makeCompanion', payload: p.id });
              actions.appendChild(compBtn);
            } else if (p.companionId) {
              const revBtn = document.createElement('button');
              revBtn.className = 'small secondary';
              revBtn.textContent = 'Unlink';
              revBtn.title = 'Remove companion status';
              revBtn.onclick = () => vscode.postMessage({ type: 'revokeCompanion', payload: p.companionId });
              actions.appendChild(revBtn);
            }

            const fhBtn = document.createElement('button');
            fhBtn.className = 'small ' + (p.canFreeHand ? 'secondary' : '');
            fhBtn.textContent = p.canFreeHand ? 'Lock' : 'Unlock';
            fhBtn.title = p.canFreeHand ? 'Lock guest to follow Host' : 'Allow guest to use Free Hand';
            fhBtn.onclick = () => vscode.postMessage({ type: 'toggleFreeHand', payload: p.id });
            actions.appendChild(fhBtn);

            const kickBtn = document.createElement('button');
            kickBtn.className = 'small danger';
            kickBtn.textContent = 'Kick';
            kickBtn.onclick = () => vscode.postMessage({ type: 'kickUser', payload: p.id });
            actions.appendChild(kickBtn);
          }
          row.appendChild(actions);
        }

        pList.appendChild(row);
      }

      if (st.chat.length === 0) {
        chatList.innerHTML = '<div class="muted">No messages yet.</div>';
      } else {
        chatList.innerHTML = '';
        for (const c of st.chat) {
          if (c.kind === 'system') {
            const sys = document.createElement('div');
            sys.className = 'chat-system';
            sys.textContent = c.text + (c.timestamp ? ' · ' + formatTime(c.timestamp) : '');
            chatList.appendChild(sys);
            continue;
          }

          const div = document.createElement('div');
          div.className = 'chat-msg';
          let html =
            '<div class="chat-header">' +
              '<span class="chat-sender" style="color:' + escapeHtml(c.color) + '">' +
              escapeHtml(c.senderName) +
              '</span>' +
              '<span class="chat-time">' + escapeHtml(formatTime(c.timestamp)) + '</span>' +
            '</div>';

          if (c.text) {
            html += '<div>' + renderChatText(c.text) + '</div>';
          }

          if (c.codeRef) {
            const loc =
              c.codeRef.path +
              ':' +
              c.codeRef.startLine +
              (c.codeRef.endLine > c.codeRef.startLine ? '-' + c.codeRef.endLine : '');
            html +=
              '<div class="code-ref" data-path="' + escapeHtml(c.codeRef.path) +
              '" data-start="' + escapeHtml(c.codeRef.startLine) +
              '" data-end="' + escapeHtml(c.codeRef.endLine) + '">' +
                '<div class="code-ref-loc">' + escapeHtml(loc) + '</div>' +
                (c.codeRef.snippet
                  ? '<pre class="code-ref-snippet">' + escapeHtml(c.codeRef.snippet) + '</pre>'
                  : '') +
              '</div>';
          }

          div.innerHTML = html;
          chatList.appendChild(div);
        }
        chatList.scrollTop = chatList.scrollHeight;
      }
    });
  </script>
</body>
</html>`;
  }
}
