import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { HostServer } from './hostServer';
import { GuestClient } from './guestClient';
import {
  PAIR_FS_SCHEME,
  PairFileSystemProvider,
} from './pairFsProvider';
import { EditorSyncManager } from './editorSync';
import { CursorManager } from './cursorManager';
import { SidebarViewProvider } from './sidebarView';
import { ChatMessage, CodeRef, CompanionInvite, Participant } from './protocol';
import {
  CompanionStore,
  GuestCompanionView,
  checkCompanionOnline,
} from './companionStore';
import { TunnelManager } from './tunnelManager';

let hostServer: HostServer | null = null;
let guestClient: GuestClient | null = null;
let hostWatcher: vscode.FileSystemWatcher | null = null;
let presenceTimer: NodeJS.Timeout | null = null;
let tunnelManager: TunnelManager | null = null;
let publicInviteUrl: string | null = null;
let statusBar: vscode.StatusBarItem;
let chatHistory: ChatMessage[] = [];
let activeHostRoot: string | null = null;

export function activate(context: vscode.ExtensionContext): void {
  const companionStore = new CompanionStore(context.globalState);
  tunnelManager = new TunnelManager(
    path.join(context.globalStorageUri.fsPath, 'bin')
  );
  const fsProvider = new PairFileSystemProvider();
  const editorSync = new EditorSyncManager();
  const cursorManager = new CursorManager(editorSync);

  const output = vscode.window.createOutputChannel('VibeTogether');

  let guestCompanionViews: GuestCompanionView[] = [];
  let presenceCheckInFlight = false;

  async function refreshCompanionsPresence(): Promise<void> {
    const savedHost = companionStore.getHostWorkspaces();
    const savedGuest = companionStore.getGuestWorkspaces();

    if (savedGuest.length === 0) {
      guestCompanionViews = [];
      sidebar.updateState({
        hostCompanions: savedHost,
        guestCompanions: [],
      });
      return;
    }

    if (presenceCheckInFlight) return;
    presenceCheckInFlight = true;
    try {
      guestCompanionViews = await Promise.all(
        savedGuest.map((c) => checkCompanionOnline(c, 1500))
      );
      sidebar.updateState({
        hostCompanions: savedHost,
        guestCompanions: guestCompanionViews,
      });
    } finally {
      presenceCheckInFlight = false;
    }
  }

  async function handleToggleTunnel(): Promise<void> {
    if (!hostServer || !tunnelManager) {
      vscode.window.showWarningMessage('Start hosting a session first.');
      return;
    }

    if (publicInviteUrl) {
      tunnelManager.stop();
      publicInviteUrl = null;
      sidebar.updateState({ publicInviteUrl: undefined, tunnelBusy: false });
      vscode.window.showInformationMessage('Public internet tunnel stopped.');
      return;
    }

    let bin = await tunnelManager.findBinary();
    if (!bin) {
      const choice = await vscode.window.showInformationMessage(
        "To share outside your Wi-Fi, VibeTogether uses Cloudflare's free Quick Tunnel (no account required). Download it automatically once?",
        { modal: true },
        'Download Automatically'
      );
      if (choice !== 'Download Automatically') return;

      try {
        sidebar.updateState({ tunnelBusy: true });
        await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: 'VibeTogether: Downloading Cloudflare Quick Tunnel...',
            cancellable: false,
          },
          async () => {
            bin = await tunnelManager!.downloadBinary();
          }
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        sidebar.updateState({ tunnelBusy: false });
        vscode.window.showErrorMessage(`Could not download tunnel helper: ${msg}`);
        return;
      }
    }

    sidebar.updateState({ tunnelBusy: true });
    try {
      const wsOrigin = await tunnelManager.start(
        hostServer.port,
        (line) => output.appendLine(`[Tunnel] ${line}`),
        () => {
          publicInviteUrl = null;
          sidebar.updateState({ publicInviteUrl: undefined, tunnelBusy: false });
          output.appendLine('[Tunnel] Exited unexpectedly.');
        }
      );
      publicInviteUrl = `${wsOrigin}?token=${hostServer.token}`;
      await vscode.env.clipboard.writeText(publicInviteUrl);
      sidebar.updateState({ publicInviteUrl, tunnelBusy: false });
      vscode.window.showInformationMessage(
        'Public internet link copied! Teammates anywhere in the world can join.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      publicInviteUrl = null;
      sidebar.updateState({ publicInviteUrl: undefined, tunnelBusy: false });
      vscode.window.showErrorMessage(`Failed to start internet tunnel: ${msg}`);
    }
  }

  async function handleMakeCompanion(participantId: string): Promise<void> {
    if (!hostServer || !activeHostRoot) return;
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) return;

    let hw = companionStore.getHostWorkspace(activeHostRoot);
    if (!hw) {
      hw = {
        workspaceRoot: activeHostRoot,
        workspaceName: folder.name,
        sessionId: hostServer.sessionId,
        token: hostServer.token,
        port: hostServer.port,
        autoHost: true,
        members: [],
        createdAt: Date.now(),
      };
      await companionStore.upsertHostWorkspace(hw);
    }

    const res = hostServer.makeParticipantCompanion(participantId);
    if (!res) return;

    await companionStore.addHostMember(activeHostRoot, {
      companionId: res.invite.companionId,
      name: res.participant.name,
      color: res.participant.color,
      addedAt: Date.now(),
    });
    sidebar.updateState({ hostCompanions: companionStore.getHostWorkspaces() });
    vscode.window.showInformationMessage(
      `${res.participant.name} is now a Companion for "${folder.name}". Auto-host is enabled when you open this folder.`
    );
  }

  const sidebar = new SidebarViewProvider((action) => {
    switch (action.type) {
      case 'startHost':
        void vscode.commands.executeCommand('vibetogether.startSession');
        break;
      case 'joinGuest':
        void joinSession(action.payload);
        break;
      case 'stopSession':
        void vscode.commands.executeCommand('vibetogether.stopSession');
        break;
      case 'copyInvite':
        void vscode.commands.executeCommand('vibetogether.copyInvite');
        break;
      case 'toggleReadOnly':
        void vscode.commands.executeCommand('vibetogether.toggleReadOnly');
        break;
      case 'toggleTunnel':
        void handleToggleTunnel();
        break;
      case 'followUser':
        if (action.payload) {
          const followingId = cursorManager.toggleFollow(action.payload);
          sidebar.updateState({ followingId });
        }
        break;
      case 'setFreeHand':
        cursorManager.setFreeHand();
        sidebar.updateState({ followingId: null });
        break;
      case 'toggleSyncMode': {
        const next = !editorSync.isLiveKeystrokeSync();
        editorSync.setLiveKeystrokeSync(next);
        sidebar.updateState({ liveKeystrokeSync: next });
        vscode.window.showInformationMessage(
          next
            ? 'VibeTogether: Edits now sync live as you type.'
            : 'VibeTogether: Edits now sync only when you save (Free Hand).'
        );
        break;
      }
      case 'kickUser':
        if (hostServer && action.payload) {
          hostServer.kickParticipant(action.payload);
        }
        break;
      case 'toggleFreeHand':
        if (hostServer && action.payload) {
          const target = hostServer
            .getParticipants()
            .find((p) => p.id === action.payload);
          if (target) {
            hostServer.setParticipantFreeHand(target.id, !target.canFreeHand);
          }
        }
        break;
      case 'updateProfile':
        if (action.payload) {
          try {
            const parsed = JSON.parse(action.payload) as {
              name?: string;
              color?: string;
            };
            const cfg = vscode.workspace.getConfiguration('vibetogether');
            if (typeof parsed.name === 'string') {
              void cfg.update(
                'displayName',
                parsed.name,
                vscode.ConfigurationTarget.Global
              );
            }
            if (typeof parsed.color === 'string') {
              void cfg.update(
                'cursorColor',
                parsed.color,
                vscode.ConfigurationTarget.Global
              );
            }
            sidebar.updateState({
              displayName: parsed.name || getDisplayName(),
              cursorColor: parsed.color || getCursorColor(),
            });
          } catch {
            // ignore
          }
        }
        break;
      case 'sendChat':
        if (action.payload) {
          if (hostServer) hostServer.sendHostChat(action.payload);
          else if (guestClient) guestClient.sendChat(action.payload);
        }
        break;
      case 'shareSelection':
        void shareSelectionToChat(action.payload);
        break;
      case 'openCodeRef':
        void openCodeRef(action.payload);
        break;
      case 'makeCompanion':
        if (action.payload) {
          void handleMakeCompanion(action.payload);
        }
        break;
      case 'revokeCompanion':
        if (action.payload && activeHostRoot) {
          hostServer?.revokeCompanion(action.payload);
          void companionStore
            .removeHostMember(activeHostRoot, action.payload)
            .then(() => {
              sidebar.updateState({
                hostCompanions: companionStore.getHostWorkspaces(),
              });
            });
        }
        break;
      case 'refreshCompanions':
        void refreshCompanionsPresence();
        break;
      case 'connectCompanion':
        if (action.payload) {
          const target = guestCompanionViews.find(
            (c) => c.sessionId === action.payload
          );
          if (target && target.online && target.activeUrl) {
            const url = `${target.activeUrl}?token=${target.token}`;
            void joinSession(url, target.companionId);
          } else {
            vscode.window.showWarningMessage(
              'That companion workspace appears offline right now.'
            );
          }
        }
        break;
      case 'removeGuestCompanion':
        if (action.payload) {
          void companionStore
            .removeGuestWorkspace(action.payload)
            .then(() => refreshCompanionsPresence());
        }
        break;
      case 'removeHostCompanion':
        if (action.payload) {
          void companionStore.removeHostWorkspace(action.payload).then(() => {
            sidebar.updateState({
              hostCompanions: companionStore.getHostWorkspaces(),
            });
          });
        }
        break;
      case 'toggleAutoHost':
        if (action.payload) {
          const existing = companionStore.getHostWorkspace(action.payload);
          if (existing) {
            void companionStore
              .setHostAutoHost(action.payload, !existing.autoHost)
              .then(() => {
                sidebar.updateState({
                  hostCompanions: companionStore.getHostWorkspaces(),
                });
              });
          }
        }
        break;
    }
  });

  statusBar = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Left,
    100
  );
  statusBar.command = 'vibetogether.panel.focus';
  updateStatusBar('idle', 0);
  statusBar.show();

  context.subscriptions.push(
    vscode.workspace.registerFileSystemProvider(PAIR_FS_SCHEME, fsProvider, {
      isCaseSensitive: process.platform !== 'win32',
    }),
    vscode.window.registerWebviewViewProvider(
      SidebarViewProvider.viewType,
      sidebar,
      { webviewOptions: { retainContextWhenHidden: true } }
    ),
    editorSync,
    cursorManager,
    statusBar,
    output
  );

  function getDisplayName(): string {
    const cfg = vscode.workspace.getConfiguration('vibetogether');
    return cfg.get<string>('displayName', '').trim();
  }

  function getCursorColor(): string {
    const cfg = vscode.workspace.getConfiguration('vibetogether');
    const configured = cfg.get<string>('cursorColor', '#61AFEF').trim();
    return /^#[0-9a-fA-F]{6}$/.test(configured) ? configured : '#61AFEF';
  }

  sidebar.updateState({
    displayName: getDisplayName(),
    cursorColor: getCursorColor(),
  });

  function updateStatusBar(
    mode: 'idle' | 'host' | 'guest',
    count: number,
    opts?: { latencyMs?: number | null; reconnecting?: boolean }
  ): void {
    if (mode === 'idle') {
      statusBar.text = '$(broadcast) VibeTogether';
      statusBar.tooltip = 'Start or join an unlimited live coding session';
    } else if (mode === 'host') {
      statusBar.text = `$(radio-tower) Hosting (${count})`;
      statusBar.tooltip = 'VibeTogether Host Session active (no time limit)';
    } else if (opts?.reconnecting) {
      statusBar.text = '$(sync~spin) Reconnecting...';
      statusBar.tooltip = 'VibeTogether lost connection and is reconnecting...';
    } else {
      const rtt =
        typeof opts?.latencyMs === 'number' ? ` · ${opts.latencyMs}ms` : '';
      statusBar.text = `$(plug) Connected (${count})${rtt}`;
      statusBar.tooltip = `VibeTogether Guest Session active${rtt} (no time limit)`;
    }
  }

  async function shareSelectionToChat(note?: string): Promise<void> {
    if (!hostServer && !guestClient) {
      vscode.window.showWarningMessage(
        'Start or join a VibeTogether session before sharing code.'
      );
      return;
    }
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showWarningMessage('Open a file to share a code selection.');
      return;
    }
    const relPath = editorSync.toRelPath(editor.document.uri);
    if (!relPath) {
      vscode.window.showWarningMessage(
        'Active file is outside the shared VibeTogether workspace.'
      );
      return;
    }

    const sel = editor.selection;
    const startLine = sel.start.line + 1;
    const endLine = sel.isEmpty ? startLine : sel.end.line + 1;
    const rawText = sel.isEmpty
      ? editor.document.lineAt(sel.start.line).text
      : editor.document.getText(sel);
    const snippetLines = rawText.split(/\r?\n/).slice(0, 6);
    const snippet = snippetLines.join('\n').slice(0, 300);

    const codeRef: CodeRef = {
      path: relPath,
      startLine,
      endLine,
      snippet,
    };
    const text = note?.trim() || '';
    if (hostServer) hostServer.sendHostChat(text, codeRef);
    else if (guestClient) guestClient.sendChat(text, codeRef);
  }

  async function openCodeRef(payload?: string): Promise<void> {
    if (!payload) return;
    try {
      const ref = JSON.parse(payload) as {
        path: string;
        startLine: number;
        endLine?: number;
      };
      if (!ref.path) return;
      const uri = editorSync.toUri(ref.path);
      const doc = await vscode.workspace.openTextDocument(uri);
      const editor = await vscode.window.showTextDocument(doc, {
        preview: true,
      });
      const startIdx = Math.max(0, (ref.startLine || 1) - 1);
      const endIdx = Math.max(startIdx, (ref.endLine || ref.startLine || 1) - 1);
      const clampedStart = Math.min(startIdx, Math.max(0, doc.lineCount - 1));
      const clampedEnd = Math.min(endIdx, Math.max(0, doc.lineCount - 1));
      const startPos = new vscode.Position(clampedStart, 0);
      const endPos = doc.lineAt(clampedEnd).range.end;
      const range = new vscode.Range(startPos, endPos);
      editor.selection = new vscode.Selection(startPos, startPos);
      editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
    } catch {
      vscode.window.showWarningMessage('Could not open the referenced file.');
    }
  }

  function appendChat(msg: ChatMessage): void {
    chatHistory = [...chatHistory.slice(-99), msg];
    sidebar.updateState({ chat: chatHistory });
  }

  async function startHostSession(isAutoHost = false): Promise<void> {
    if (hostServer || guestClient) {
      if (!isAutoHost) {
        vscode.window.showWarningMessage(
          'A VibeTogether session is already active. Stop it first.'
        );
      }
      return;
    }

    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder || folder.uri.scheme !== 'file') {
      if (!isAutoHost) {
        vscode.window.showErrorMessage(
          'Open a local workspace folder before hosting a VibeTogether session.'
        );
      }
      return;
    }

    const savedCompanion = companionStore.getHostWorkspace(folder.uri.fsPath);
    const cfg = vscode.workspace.getConfiguration('vibetogether');
    const preferredPort = savedCompanion?.port || cfg.get<number>('port', 48231);
    const readOnlyByDefault = cfg.get<boolean>('readOnlyByDefault', false);
    const displayName = getDisplayName() || 'Host';
    const cursorColor = getCursorColor();
    chatHistory = [];

    const server = new HostServer(
      folder.uri.fsPath,
      folder.name,
      displayName,
      cursorColor,
      readOnlyByDefault,
      {
        onParticipantsChanged: (participants: Participant[]) => {
          cursorManager.setParticipants(participants, 'host');
          updateStatusBar('host', participants.length);
          sidebar.updateState({ participants });
        },
        onChatMessage: (msg) => appendChat(msg),
        onRemoteDocChange: (relPath, _version, edits) => {
          void editorSync.applyRemoteEdits(relPath, edits);
        },
        onReadDocumentText: (relPath) =>
          editorSync.readHostDocumentText(relPath),
        onSaveDocument: (relPath) => editorSync.saveHostDocument(relPath),
        onRemoteCursor: (participantId, relPath, selections) => {
          cursorManager.updateRemoteCursor(participantId, relPath, selections);
        },
        onLog: (line) => output.appendLine(`[Host] ${line}`),
      },
      savedCompanion
        ? {
            fixedSessionId: savedCompanion.sessionId,
            fixedToken: savedCompanion.token,
            companionIds: savedCompanion.members.map((m) => m.companionId),
          }
        : undefined
    );

    try {
      let port: number;
      try {
        port = await server.start(preferredPort);
      } catch {
        // Fallback to any available port if preferredPort is busy
        port = await server.start(0);
      }

      hostServer = server;
      activeHostRoot = folder.uri.fsPath;
      editorSync.setHostMode(folder.uri.fsPath, (relPath, edits) => {
        server.broadcastHostDocChange(relPath, edits);
      });
      cursorManager.start(
        (relPath, selections) => server.broadcastHostCursor(relPath, selections),
        (followingId) => sidebar.updateState({ followingId })
      );

      hostWatcher = vscode.workspace.createFileSystemWatcher('**/*');
      const pushFs = (type: number, uri: vscode.Uri) => {
        const rel = editorSync.toRelPath(uri);
        if (rel && !rel.startsWith('.git/') && !rel.startsWith('node_modules/')) {
          server.broadcastFsEvents([{ type, path: rel }]);
        }
      };
      hostWatcher.onDidCreate((uri) => pushFs(2, uri));
      hostWatcher.onDidChange((uri) => pushFs(1, uri));
      hostWatcher.onDidDelete((uri) => pushFs(3, uri));

      const invites = server.getInviteLinks();
      const primaryInvite = invites.lan[0] || invites.local;
      if (!isAutoHost) {
        await vscode.env.clipboard.writeText(primaryInvite);
      }

      sidebar.updateState({
        mode: 'host',
        displayName,
        cursorColor,
        workspaceName: folder.name,
        readOnly: server.readOnly,
        inviteLocal: invites.local,
        inviteLan: invites.lan,
        port,
        selfId: 'host',
        followingId: null,
        freeHandAllowed: true,
        liveKeystrokeSync: editorSync.isLiveKeystrokeSync(),
        latencyMs: null,
        reconnecting: null,
        participants: server.getParticipants(),
        chat: [],
        hostCompanions: companionStore.getHostWorkspaces(),
      });

      updateStatusBar('host', 1);
      if (isAutoHost) {
        vscode.window.showInformationMessage(
          `VibeTogether auto-hosted companion workspace "${folder.name}" on port ${port}.`
        );
      } else {
        vscode.window.showInformationMessage(
          `VibeTogether session started on port ${port}! Invite link copied to clipboard.`
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!isAutoHost) {
        vscode.window.showErrorMessage(`Failed to start VibeTogether host: ${msg}`);
      }
    }
  }

  async function joinSession(
    prefilledUrl?: string,
    companionId?: string
  ): Promise<void> {
    if (hostServer || guestClient) {
      vscode.window.showWarningMessage(
        'A VibeTogether session is already active. Stop it first.'
      );
      return;
    }

    const inviteUrl =
      prefilledUrl ||
      (await vscode.window.showInputBox({
        prompt: 'Paste the VibeTogether invite link from your host',
        placeHolder: 'ws://192.168.1.10:48231?token=...',
        ignoreFocusOut: true,
      }));

    if (!inviteUrl) return;

    const displayName = getDisplayName() || 'Guest';
    const cursorColor = getCursorColor();
    chatHistory = [];

    const client = new GuestClient({
      onConnected: (info) => {
        fsProvider.setClient(client);
        editorSync.setGuestMode(
          (relPath, edits) => client.sendDocChange(relPath, edits),
          (relPath) => client.openDoc(relPath),
          (relPath) => client.sendDocSave(relPath)
        );
        cursorManager.start(
          (relPath, selections) => client.sendCursor(relPath, selections),
          (followingId) => sidebar.updateState({ followingId })
        );
        cursorManager.setParticipants(info.participants, info.participantId);

        // Mount pairfs:/ workspace folder if not already mounted
        const pairRoot = vscode.Uri.parse(`${PAIR_FS_SCHEME}:/`);
        const existing = vscode.workspace.workspaceFolders || [];
        const hasPair = existing.some((f) => f.uri.scheme === PAIR_FS_SCHEME);
        if (!hasPair) {
          vscode.workspace.updateWorkspaceFolders(0, 0, {
            uri: pairRoot,
            name: `VibeTogether: ${info.workspaceName}`,
          });
        }

        sidebar.updateState({
          mode: 'guest',
          displayName,
          cursorColor,
          workspaceName: info.workspaceName,
          readOnly: info.readOnly,
          selfId: info.participantId,
          followingId: null,
          freeHandAllowed: cursorManager.isFreeHandAllowed(),
          liveKeystrokeSync: editorSync.isLiveKeystrokeSync(),
          latencyMs: client.latencyMs,
          reconnecting: null,
          participants: info.participants,
          chat: [],
        });

        updateStatusBar('guest', info.participants.length, {
          latencyMs: client.latencyMs,
        });
        vscode.window.showInformationMessage(
          `Joined VibeTogether workspace "${info.workspaceName}"!`
        );
      },
      onReconnecting: (attempt, maxAttempts) => {
        sidebar.updateState({ reconnecting: { attempt, maxAttempts } });
        updateStatusBar('guest', client.participants.length, {
          reconnecting: true,
        });
      },
      onReconnected: (info) => {
        cursorManager.setParticipants(info.participants, info.participantId);
        sidebar.updateState({
          readOnly: info.readOnly,
          selfId: info.participantId,
          reconnecting: null,
          participants: info.participants,
        });
        updateStatusBar('guest', info.participants.length, {
          latencyMs: client.latencyMs,
        });
        // Re-sync currently active document if it belongs to pairfs
        const activeEditor = vscode.window.activeTextEditor;
        if (activeEditor) {
          const relPath = editorSync.toRelPath(activeEditor.document.uri);
          if (relPath) client.openDoc(relPath);
        }
        vscode.window.showInformationMessage('Reconnected to VibeTogether session!');
      },
      onLatencyChanged: (latencyMs) => {
        sidebar.updateState({ latencyMs });
        updateStatusBar('guest', client.participants.length, { latencyMs });
      },
      onCompanionInvite: (invite: CompanionInvite) => {
        void (async () => {
          const choice = await vscode.window.showInformationMessage(
            `${invite.hostName} made you a Companion for "${invite.workspaceName}". Save it for 1-tap connect whenever they're online?`,
            'Save Companion',
            'Not Now'
          );
          if (choice === 'Save Companion') {
            await companionStore.saveGuestInvite(invite);
            await refreshCompanionsPresence();
            vscode.window.showInformationMessage(
              `Saved Companion Workspace "${invite.workspaceName}".`
            );
          }
        })();
      },
      onDisconnected: (reason) => {
        cleanupSession();
        vscode.window.showInformationMessage(
          `VibeTogether session ended: ${reason}`
        );
      },
      onParticipantsChanged: (participants) => {
        cursorManager.setParticipants(participants, client.participantId);
        updateStatusBar('guest', participants.length, {
          latencyMs: client.latencyMs,
        });
        sidebar.updateState({
          participants,
          freeHandAllowed: cursorManager.isFreeHandAllowed(),
        });
      },
      onReadOnlyChanged: (readOnly) => {
        sidebar.updateState({ readOnly });
        vscode.window.showInformationMessage(
          `Host switched session to ${readOnly ? 'Read-Only' : 'Read-Write'}`
        );
      },
      onFsEvents: (changes) => fsProvider.emitRemoteChanges(changes),
      onDocSnapshot: (relPath, _version, text) => {
        void editorSync.applySnapshot(relPath, text);
      },
      onRemoteDocChange: (relPath, _version, edits) => {
        void editorSync.applyRemoteEdits(relPath, edits);
      },
      onRemoteCursor: (participantId, relPath, selections) => {
        cursorManager.updateRemoteCursor(participantId, relPath, selections);
      },
      onChatMessage: (msg) => appendChat(msg),
      onLog: (line) => output.appendLine(`[Guest] ${line}`),
    });

    try {
      await client.connect(inviteUrl, displayName, cursorColor, false, companionId);
      guestClient = client;
      if (companionId && client.sessionId) {
        await companionStore.markGuestConnected(client.sessionId);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      vscode.window.showErrorMessage(`Could not join session: ${msg}`);
      client.disconnect();
    }
  }

  function cleanupSession(): void {
    if (hostWatcher) {
      hostWatcher.dispose();
      hostWatcher = null;
    }
    if (hostServer) {
      hostServer.stop();
      hostServer = null;
    }
    if (tunnelManager) {
      tunnelManager.stop();
    }
    publicInviteUrl = null;
    activeHostRoot = null;
    if (guestClient) {
      guestClient.disconnect();
      guestClient = null;
    }

    fsProvider.setClient(null);
    editorSync.clearMode();
    cursorManager.stop();
    chatHistory = [];

    // Remove mounted pairfs:/ workspace folder if present
    const existing = vscode.workspace.workspaceFolders || [];
    const pairIdx = existing.findIndex((f) => f.uri.scheme === PAIR_FS_SCHEME);
    if (pairIdx !== -1) {
      vscode.workspace.updateWorkspaceFolders(pairIdx, 1);
    }

    updateStatusBar('idle', 0);
    sidebar.updateState({
      mode: 'idle',
      workspaceName: '',
      readOnly: false,
      inviteLocal: undefined,
      inviteLan: undefined,
      publicInviteUrl: undefined,
      tunnelBusy: false,
      selfId: undefined,
      followingId: null,
      latencyMs: null,
      reconnecting: null,
      participants: [],
      chat: [],
    });
  }

  context.subscriptions.push(
    vscode.commands.registerCommand('vibetogether.startSession', () =>
      startHostSession()
    ),
    vscode.commands.registerCommand('vibetogether.joinSession', () =>
      joinSession()
    ),
    vscode.commands.registerCommand('vibetogether.stopSession', () => {
      cleanupSession();
      vscode.window.showInformationMessage('VibeTogether session stopped.');
    }),
    vscode.commands.registerCommand('vibetogether.copyInvite', async () => {
      if (!hostServer) {
        vscode.window.showWarningMessage('You are not hosting a session.');
        return;
      }
      const invites = hostServer.getInviteLinks();
      const link = publicInviteUrl || invites.lan[0] || invites.local;
      await vscode.env.clipboard.writeText(link);
      vscode.window.showInformationMessage(
        publicInviteUrl
          ? 'Public internet invite link copied!'
          : 'Invite link copied to clipboard!'
      );
    }),
    vscode.commands.registerCommand('vibetogether.toggleReadOnly', () => {
      if (!hostServer) {
        vscode.window.showWarningMessage(
          'Only the host can toggle read-only mode.'
        );
        return;
      }
      hostServer.setReadOnly(!hostServer.readOnly);
      sidebar.updateState({ readOnly: hostServer.readOnly });
    }),
    vscode.commands.registerCommand(
      'vibetogether.followUser',
      (participantId?: string) => {
        if (participantId) {
          const followingId = cursorManager.toggleFollow(participantId);
          sidebar.updateState({ followingId });
        }
      }
    ),
    vscode.commands.registerCommand('vibetogether.shareSelection', () =>
      shareSelectionToChat()
    )
  );

  // Initial companion load & background presence check (idle guest mode)
  sidebar.updateState({
    hostCompanions: companionStore.getHostWorkspaces(),
  });
  void refreshCompanionsPresence();

  presenceTimer = setInterval(() => {
    if (!hostServer && !guestClient && companionStore.getGuestWorkspaces().length > 0) {
      void refreshCompanionsPresence();
    }
  }, 8000);

  context.subscriptions.push({
    dispose: () => {
      if (presenceTimer) {
        clearInterval(presenceTimer);
        presenceTimer = null;
      }
    },
  });

  // Auto-host when opening a saved Companion Workspace folder
  const activeFolder = vscode.workspace.workspaceFolders?.[0];
  if (activeFolder && activeFolder.uri.scheme === 'file') {
    const saved = companionStore.getHostWorkspace(activeFolder.uri.fsPath);
    if (saved && saved.autoHost) {
      void startHostSession(true);
    }
  }
}

export function deactivate(): void {
  if (presenceTimer) {
    clearInterval(presenceTimer);
    presenceTimer = null;
  }
  if (tunnelManager) {
    tunnelManager.stop();
  }
  publicInviteUrl = null;
  if (hostWatcher) {
    hostWatcher.dispose();
    hostWatcher = null;
  }
  if (hostServer) {
    hostServer.stop();
    hostServer = null;
  }
  if (guestClient) {
    guestClient.disconnect();
    guestClient = null;
  }
}
