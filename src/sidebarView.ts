import * as vscode from 'vscode';
import { ChatMessage, Participant } from './protocol';

export interface SidebarState {
  mode: 'idle' | 'host' | 'guest';
  displayName: string;
  cursorColor: string;
  workspaceName: string;
  readOnly: boolean;
  inviteLocal?: string;
  inviteLan?: string[];
  port?: number;
  selfId?: string;
  followingId: string | null;
  freeHandAllowed: boolean;
  liveKeystrokeSync: boolean;
  participants: Participant[];
  chat: ChatMessage[];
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
    participants: [],
    chat: [],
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
    padding: 4px 6px;
    border-radius: 4px;
    background: var(--vscode-textCodeBlock-background, rgba(128,128,128,0.08));
  }
  .chat-sender {
    font-weight: 600;
    font-size: 11px;
    margin-right: 6px;
  }
  .hidden { display: none !important; }
</style>
</head>
<body>
  <div id="idle-view" class="card">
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

  <div id="active-view" class="hidden" style="display: flex; flex-direction: column; gap: 12px;">
    <div class="card">
      <div class="title-row">
        <span id="session-mode-label" class="title">Hosting</span>
        <span id="session-ro-badge" class="badge">Read-Write</span>
      </div>
      <div class="muted" id="session-ws-name"></div>

      <div id="invite-section" class="hidden" style="display: flex; flex-direction: column; gap: 6px;">
        <span class="muted">Share this invite link (LAN / Tailscale / Tunnel):</span>
        <div id="invite-text" class="invite-box"></div>
        <div class="row">
          <button id="btn-copy" class="secondary" style="flex: 1;">Copy Invite</button>
          <button id="btn-ro" class="secondary" style="flex: 1;">Switch to Read-Only</button>
        </div>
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
      </div>
      <div id="chat-list" class="chat-list">
        <div class="muted">No messages yet.</div>
      </div>
      <form id="chat-form" class="row">
        <input id="chat-input" type="text" placeholder="Message teammates..." />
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
    const inviteText = document.getElementById('invite-text');
    const modeLabel = document.getElementById('session-mode-label');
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

    freeHandBtn.addEventListener('click', () => {
      vscode.postMessage({ type: 'setFreeHand' });
    });

    syncModeBtn.addEventListener('click', () => {
      vscode.postMessage({ type: 'toggleSyncMode' });
    });

    document.getElementById('btn-stop').addEventListener('click', () => {
      vscode.postMessage({ type: 'stopSession' });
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
        .replace(/>/g, '&gt;');
    }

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
        return;
      }

      idleView.classList.add('hidden');
      activeView.classList.remove('hidden');

      modeLabel.textContent = st.mode === 'host' ? 'Hosting • Unlimited' : 'Connected • Unlimited';
      roBadge.textContent = st.readOnly ? 'Read-Only' : 'Read-Write';
      btnRo.textContent = st.readOnly ? 'Switch to Read-Write' : 'Switch to Read-Only';
      wsName.textContent = 'Workspace: ' + (st.workspaceName || 'Session');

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
        const primary = (st.inviteLan && st.inviteLan[0]) || st.inviteLocal || '';
        inviteText.textContent = primary;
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
        left.innerHTML =
          '<span class="dot" style="background:' + escapeHtml(p.color) + '"></span>' +
          '<div style="min-width:0;">' +
            '<div class="p-name">' + escapeHtml(p.name) + (p.isHost ? ' (Host)' : '') + (isSelf ? ' (You)' : '') + '</div>' +
            '<div class="p-file">' + escapeHtml(p.activeFile || 'Idle') + '</div>' +
          '</div>';

        row.appendChild(left);

        if (!isSelf) {
          const actions = document.createElement('div');
          actions.className = 'row';
          if (st.freeHandAllowed) {
            const followBtn = document.createElement('button');
            followBtn.className = 'small ' + (isFollowing ? '' : 'secondary');
            followBtn.textContent = isFollowing ? 'Following' : 'Follow';
            followBtn.onclick = () => vscode.postMessage({ type: 'followUser', payload: p.id });
            actions.appendChild(followBtn);
          }

          if (st.mode === 'host') {
            const fhBtn = document.createElement('button');
            fhBtn.className = 'small ' + (p.canFreeHand ? 'secondary' : '');
            fhBtn.textContent = p.canFreeHand ? 'Lock Free Hand' : 'Allow Free Hand';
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
          const div = document.createElement('div');
          div.className = 'chat-msg';
          div.innerHTML =
            '<span class="chat-sender" style="color:' + escapeHtml(c.color) + '">' +
            escapeHtml(c.senderName) +
            '</span>' +
            '<span>' + escapeHtml(c.text) + '</span>';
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
