import * as path from 'path';
import * as vscode from 'vscode';
import { TextEditOp } from './protocol';
import { PAIR_FS_SCHEME, relPathToPairUri, uriToRelPath } from './pairFsProvider';

export class EditorSyncManager implements vscode.Disposable {
  private readonly suppressingUris = new Set<string>();
  private readonly disposables: vscode.Disposable[] = [];
  private mode: 'none' | 'host' | 'guest' = 'none';
  private workspaceRoot = '';
  private liveKeystrokeSync = true;

  private onLocalDocChangeCb?: (relPath: string, edits: TextEditOp[]) => void;
  private onGuestOpenDocCb?: (relPath: string) => void;
  private onGuestSaveDocCb?: (relPath: string) => void;

  constructor() {
    this.disposables.push(
      vscode.workspace.onDidChangeTextDocument((e) => {
        if (this.mode === 'none' || !this.liveKeystrokeSync || e.contentChanges.length === 0) return;
        const uriStr = e.document.uri.toString();
        if (this.suppressingUris.has(uriStr)) return;

        const relPath = this.toRelPath(e.document.uri);
        if (!relPath) return;

        const edits: TextEditOp[] = e.contentChanges.map((c) => ({
          offset: c.rangeOffset,
          length: c.rangeLength,
          text: c.text,
        }));
        this.onLocalDocChangeCb?.(relPath, edits);
      }),

      vscode.workspace.onDidOpenTextDocument((doc) => {
        if (this.mode !== 'guest') return;
        if (doc.uri.scheme !== PAIR_FS_SCHEME) return;
        const relPath = uriToRelPath(doc.uri);
        if (relPath) {
          this.onGuestOpenDocCb?.(relPath);
        }
      }),

      vscode.workspace.onDidSaveTextDocument((doc) => {
        if (this.mode !== 'guest') return;
        if (doc.uri.scheme !== PAIR_FS_SCHEME) return;
        const relPath = uriToRelPath(doc.uri);
        if (relPath) {
          this.onGuestSaveDocCb?.(relPath);
        }
      })
    );
  }

  public setHostMode(
    workspaceRoot: string,
    onLocalDocChange: (relPath: string, edits: TextEditOp[]) => void
  ): void {
    this.mode = 'host';
    this.workspaceRoot = workspaceRoot;
    this.onLocalDocChangeCb = onLocalDocChange;
  }

  public setGuestMode(
    onLocalDocChange: (relPath: string, edits: TextEditOp[]) => void,
    onGuestOpenDoc: (relPath: string) => void,
    onGuestSaveDoc: (relPath: string) => void
  ): void {
    this.mode = 'guest';
    this.onLocalDocChangeCb = onLocalDocChange;
    this.onGuestOpenDocCb = onGuestOpenDoc;
    this.onGuestSaveDocCb = onGuestSaveDoc;
  }

  public setLiveKeystrokeSync(enabled: boolean): void {
    this.liveKeystrokeSync = enabled;
  }

  public isLiveKeystrokeSync(): boolean {
    return this.liveKeystrokeSync;
  }

  public clearMode(): void {
    this.mode = 'none';
    this.workspaceRoot = '';
    this.onLocalDocChangeCb = undefined;
    this.onGuestOpenDocCb = undefined;
    this.onGuestSaveDocCb = undefined;
    this.suppressingUris.clear();
  }

  public toRelPath(uri: vscode.Uri): string | null {
    if (this.mode === 'guest') {
      if (uri.scheme !== PAIR_FS_SCHEME) return null;
      return uriToRelPath(uri);
    }
    if (this.mode === 'host') {
      if (uri.scheme !== 'file') return null;
      const rel = path.relative(this.workspaceRoot, uri.fsPath);
      if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
      return rel.split(path.sep).join('/');
    }
    return null;
  }

  public toUri(relPath: string): vscode.Uri {
    if (this.mode === 'guest') {
      return relPathToPairUri(relPath);
    }
    return vscode.Uri.file(path.join(this.workspaceRoot, relPath));
  }

  public async readHostDocumentText(relPath: string): Promise<string | null> {
    const uri = this.toUri(relPath);
    const openDoc = vscode.workspace.textDocuments.find(
      (d) => d.uri.toString() === uri.toString()
    );
    if (openDoc) {
      return openDoc.getText();
    }
    try {
      const bytes = await vscode.workspace.fs.readFile(uri);
      return Buffer.from(bytes).toString('utf8');
    } catch {
      return null;
    }
  }

  public async saveHostDocument(relPath: string): Promise<void> {
    const uri = this.toUri(relPath);
    const openDoc = vscode.workspace.textDocuments.find(
      (d) => d.uri.toString() === uri.toString()
    );
    if (openDoc && openDoc.isDirty) {
      await openDoc.save();
    }
  }

  public async applyRemoteEdits(
    relPath: string,
    edits: TextEditOp[]
  ): Promise<void> {
    if (edits.length === 0) return;
    const uri = this.toUri(relPath);
    const doc = vscode.workspace.textDocuments.find(
      (d) => d.uri.toString() === uri.toString()
    );
    if (!doc) return;

    const uriStr = uri.toString();
    this.suppressingUris.add(uriStr);
    try {
      for (const edit of edits) {
        const wsEdit = new vscode.WorkspaceEdit();
        const start = doc.positionAt(
          Math.max(0, Math.min(edit.offset, doc.getText().length))
        );
        const end = doc.positionAt(
          Math.max(0, Math.min(edit.offset + edit.length, doc.getText().length))
        );
        wsEdit.replace(uri, new vscode.Range(start, end), edit.text);
        await vscode.workspace.applyEdit(wsEdit);
      }
    } finally {
      this.suppressingUris.delete(uriStr);
    }
  }

  public async applySnapshot(relPath: string, text: string): Promise<void> {
    const uri = this.toUri(relPath);
    const doc = vscode.workspace.textDocuments.find(
      (d) => d.uri.toString() === uri.toString()
    );
    if (!doc) return;
    if (doc.getText() === text) return;

    const uriStr = uri.toString();
    this.suppressingUris.add(uriStr);
    try {
      const fullRange = new vscode.Range(
        doc.positionAt(0),
        doc.positionAt(doc.getText().length)
      );
      const wsEdit = new vscode.WorkspaceEdit();
      wsEdit.replace(uri, fullRange, text);
      await vscode.workspace.applyEdit(wsEdit);
    } finally {
      this.suppressingUris.delete(uriStr);
    }
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
