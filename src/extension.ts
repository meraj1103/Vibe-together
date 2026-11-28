import * as os from 'os';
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
import { ChatMessage, Participant } from './protocol';

let hostServer: HostServer | null = null;
let guestClient: GuestClient | null = null;
let hostWatcher: vscode.FileSystemWatcher | null = null;
let statusBar: vscode.StatusBarItem;
let chatHistory: ChatMessage[] = [];

export function activate(context: vscode.ExtensionContext): void {
  const fsProvider = new PairFileSystemProvider();
  const editorSync = new EditorSyncManager();
  const cursorManager = new CursorManager(editorSync);

  const output = vscode.window.createOutputChannel('VibeTogether');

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
    count: number
  ): void {
    if (mode === 'idle') {
      statusBar.text = '$(broadcast) VibeTogether';
      statusBar.tooltip = 'Start or join an unlimited live coding session';
    } else if (mode === 'host') {
      statusBar.text = `$(radio-tower) Hosting (${count})`;
      statusBar.tooltip = 'VibeTogether Host Session active (no time limit)';
    } else {
      statusBar.text = `$(plug) Connected (${count})`;
      statusBar.tooltip = 'VibeTogether Guest Session active (no time limit)';
    }
  }

  function appendChat(msg: ChatMessage): void {
    chatHistory = [...chatHistory.slice(-99), msg];
    sidebar.updateState({ chat: chatHistory });
  }

  async function startHostSession(): Promise<void> {
    if (hostServer || guestClient) {
      vscode.window.showWarningMessage(
        'A VibeTogether session is already active. Stop it first.'
      );
      return;
    }

    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder || folder.uri.scheme !== 'file') {
      vscode.window.showErrorMessage(
        'Open a local workspace folder before hosting a VibeTogether session.'
      );
      return;
    }

    const cfg = vscode.workspace.getConfiguration('vibetogether');
    const preferredPort = cfg.get<number>('port', 48231);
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
      }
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
      await vscode.env.clipboard.writeText(primaryInvite);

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
        participants: server.getParticipants(),
        chat: [],
      });

      updateStatusBar('host', 1);
      vscode.window.showInformationMessage(
        `VibeTogether session started on port ${port}! Invite link copied to clipboard.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      vscode.window.showErrorMessage(`Failed to start VibeTogether host: ${msg}`);
    }
  }

  async function joinSession(prefilledUrl?: string): Promise<void> {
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
          participants: info.participants,
          chat: [],
        });

        updateStatusBar('guest', info.participants.length);
        vscode.window.showInformationMessage(
          `Joined VibeTogether workspace "${info.workspaceName}"!`
        );
      },
      onDisconnected: (reason) => {
        cleanupSession();
        vscode.window.showInformationMessage(
          `VibeTogether session ended: ${reason}`
        );
      },
      onParticipantsChanged: (participants) => {
        cursorManager.setParticipants(participants, client.participantId);
        updateStatusBar('guest', participants.length);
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
      await client.connect(inviteUrl, displayName, cursorColor);
      guestClient = client;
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
      selfId: undefined,
      followingId: null,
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
      const link = invites.lan[0] || invites.local;
      await vscode.env.clipboard.writeText(link);
      vscode.window.showInformationMessage('Invite link copied to clipboard!');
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
    )
  );
}

export function deactivate(): void {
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
