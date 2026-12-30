export interface TextEditOp {
  offset: number;
  length: number;
  text: string;
}

export interface SelectionRange {
  startLine: number;
  startCol: number;
  endLine: number;
  endCol: number;
}

export interface CodeRef {
  path: string;
  startLine: number;
  endLine: number;
  snippet?: string;
}

export interface CompanionInvite {
  companionId: string;
  sessionId: string;
  workspaceName: string;
  hostName: string;
  hostColor: string;
  wsUrls: string[];
  token: string;
  port: number;
}

export interface CompanionStatusPayload {
  ok: true;
  sessionId: string;
  workspaceName: string;
  hostName: string;
  hostColor: string;
  participants: number;
}

export interface Participant {
  id: string;
  name: string;
  color: string;
  isHost: boolean;
  canFreeHand: boolean;
  activeFile: string | null;
  selections: SelectionRange[];
  latencyMs?: number;
  companionId?: string;
  isCompanion?: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  color: string;
  text: string;
  timestamp: number;
  kind?: 'chat' | 'system';
  codeRef?: CodeRef;
}

export type FsOp =
  | 'stat'
  | 'readdir'
  | 'readfile'
  | 'writefile'
  | 'mkdir'
  | 'delete'
  | 'rename';

export interface FsStatResult {
  type: number; // vscode.FileType (1=File, 2=Directory, 64=SymbolicLink)
  ctime: number;
  mtime: number;
  size: number;
}

export type ProtocolMessage =
  | {
      type: 'hello';
      token: string;
      name: string;
      color?: string;
      companionId?: string;
    }
  | {
      type: 'welcome';
      participantId: string;
      sessionId: string;
      workspaceName: string;
      readOnly: boolean;
      participants: Participant[];
    }
  | {
      type: 'error';
      message: string;
    }
  | {
      type: 'participants_sync';
      participants: Participant[];
    }
  | {
      type: 'set_readonly';
      readOnly: boolean;
    }
  | {
      type: 'kick';
      reason?: string;
    }
  | {
      type: 'fs_req';
      reqId: string;
      op: FsOp;
      path: string;
      targetPath?: string;
      dataBase64?: string;
      overwrite?: boolean;
      recursive?: boolean;
    }
  | {
      type: 'fs_res';
      reqId: string;
      ok: boolean;
      error?: string;
      stat?: FsStatResult;
      entries?: Array<[string, number]>;
      dataBase64?: string;
    }
  | {
      type: 'fs_event';
      changes: Array<{ type: number; path: string }>;
    }
  | {
      type: 'doc_open';
      path: string;
    }
  | {
      type: 'doc_snapshot';
      path: string;
      version: number;
      text: string;
    }
  | {
      type: 'doc_change';
      path: string;
      senderId: string;
      baseVersion: number;
      version?: number;
      edits: TextEditOp[];
    }
  | {
      type: 'doc_save';
      path: string;
    }
  | {
      type: 'cursor_update';
      participantId: string;
      path: string | null;
      selections: SelectionRange[];
    }
  | {
      type: 'chat';
      id: string;
      senderId: string;
      senderName: string;
      color: string;
      text: string;
      timestamp: number;
      kind?: 'chat' | 'system';
      codeRef?: CodeRef;
    }
  | {
      type: 'ping';
      ts: number;
    }
  | {
      type: 'pong';
      ts: number;
    }
  | {
      type: 'companion_invite';
      invite: CompanionInvite;
    };

export const PARTICIPANT_COLORS = [
  '#E06C75',
  '#61AFEF',
  '#98C379',
  '#E5C07B',
  '#C678DD',
  '#56B6C2',
  '#D19A66',
  '#F07178',
];
