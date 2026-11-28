import * as vscode from 'vscode';
import { Participant, SelectionRange } from './protocol';
import { EditorSyncManager } from './editorSync';

interface CursorDecorationSet {
  caret: vscode.TextEditorDecorationType;
  selection: vscode.TextEditorDecorationType;
  name: string;
  color: string;
}

export class CursorManager implements vscode.Disposable {
  private readonly decorations = new Map<string, CursorDecorationSet>();
  private readonly remoteStates = new Map<
    string,
    { path: string | null; selections: SelectionRange[] }
  >();
  private readonly disposables: vscode.Disposable[] = [];

  private participants = new Map<string, Participant>();
  private followingId: string | null = null;
  private freeHandAllowed = true;
  private isProgrammaticReveal = false;
  private onLocalCursorCb?: (
    relPath: string | null,
    selections: SelectionRange[]
  ) => void;
  private onFollowChangedCb?: (followingId: string | null) => void;

  constructor(private readonly editorSync: EditorSyncManager) {
    this.disposables.push(
      vscode.window.onDidChangeTextEditorSelection((e) => {
        this.emitLocalCursor(e.textEditor);
      }),
      vscode.window.onDidChangeActiveTextEditor((editor) => {
        if (editor) {
          if (!this.isProgrammaticReveal && this.followingId && this.freeHandAllowed) {
            const followedState = this.remoteStates.get(this.followingId);
            const activeRel = this.editorSync.toRelPath(editor.document.uri);
            if (activeRel && followedState?.path && activeRel !== followedState.path) {
              this.followingId = null;
              this.onFollowChangedCb?.(null);
            }
          }
          this.emitLocalCursor(editor);
          this.renderAllInEditor(editor);
        } else {
          this.onLocalCursorCb?.(null, []);
        }
      })
    );
  }

  public start(
    onLocalCursor: (relPath: string | null, selections: SelectionRange[]) => void,
    onFollowChanged: (followingId: string | null) => void
  ): void {
    this.onLocalCursorCb = onLocalCursor;
    this.onFollowChangedCb = onFollowChanged;
    if (vscode.window.activeTextEditor) {
      this.emitLocalCursor(vscode.window.activeTextEditor);
    }
  }

  public stop(): void {
    this.onLocalCursorCb = undefined;
    this.onFollowChangedCb = undefined;
    this.followingId = null;
    this.freeHandAllowed = true;
    this.remoteStates.clear();
    this.participants.clear();
    for (const dec of this.decorations.values()) {
      dec.caret.dispose();
      dec.selection.dispose();
    }
    this.decorations.clear();
  }

  public setParticipants(list: Participant[], selfId: string): void {
    const self = list.find((p) => p.id === selfId);
    if (self) {
      this.setFreeHandAllowed(self.canFreeHand);
    }

    const activeIds = new Set<string>();
    for (const p of list) {
      if (p.id === selfId) continue;
      activeIds.add(p.id);
      this.participants.set(p.id, p);
      if (!this.decorations.has(p.id)) {
        this.decorations.set(p.id, this.createDecorationSet(p.name, p.color));
      }
      if (p.activeFile !== undefined) {
        this.remoteStates.set(p.id, {
          path: p.activeFile,
          selections: p.selections || [],
        });
      }
    }

    for (const [id, dec] of this.decorations) {
      if (!activeIds.has(id)) {
        dec.caret.dispose();
        dec.selection.dispose();
        this.decorations.delete(id);
        this.remoteStates.delete(id);
        this.participants.delete(id);
        if (this.followingId === id) {
          this.followingId = null;
          this.onFollowChangedCb?.(null);
        }
      }
    }

    this.renderVisibleEditors();
  }

  public updateRemoteCursor(
    participantId: string,
    relPath: string | null,
    selections: SelectionRange[]
  ): void {
    this.remoteStates.set(participantId, { path: relPath, selections });
    this.renderVisibleEditors();

    if (this.followingId === participantId && relPath) {
      void this.revealFollowedCursor(relPath, selections);
    }
  }

  public toggleFollow(participantId: string): string | null {
    if (!this.freeHandAllowed) {
      this.followingId = 'host';
      this.onFollowChangedCb?.(this.followingId);
      return this.followingId;
    }
    if (this.followingId === participantId) {
      this.followingId = null;
    } else {
      this.followingId = participantId;
      const state = this.remoteStates.get(participantId);
      if (state?.path) {
        void this.revealFollowedCursor(state.path, state.selections);
      }
    }
    this.onFollowChangedCb?.(this.followingId);
    return this.followingId;
  }

  public getFollowingId(): string | null {
    return this.followingId;
  }

  public isFreeHandAllowed(): boolean {
    return this.freeHandAllowed;
  }

  public setFreeHandAllowed(allowed: boolean): void {
    this.freeHandAllowed = allowed;
    if (!allowed) {
      this.followingId = 'host';
      const state = this.remoteStates.get('host');
      if (state?.path) {
        void this.revealFollowedCursor(state.path, state.selections);
      }
      this.onFollowChangedCb?.(this.followingId);
    }
  }

  public setFreeHand(): void {
    if (!this.freeHandAllowed) return;
    if (this.followingId !== null) {
      this.followingId = null;
      this.onFollowChangedCb?.(null);
    }
  }

  private async revealFollowedCursor(
    relPath: string,
    selections: SelectionRange[]
  ): Promise<void> {
    this.isProgrammaticReveal = true;
    try {
      const uri = this.editorSync.toUri(relPath);
      const doc = await vscode.workspace.openTextDocument(uri);
      const editor = await vscode.window.showTextDocument(doc, {
        preserveFocus: true,
        preview: true,
      });
      if (selections.length > 0) {
        const s = selections[0];
        const range = new vscode.Range(
          new vscode.Position(s.startLine, s.startCol),
          new vscode.Position(s.endLine, s.endCol)
        );
        editor.revealRange(
          range,
          vscode.TextEditorRevealType.InCenterIfOutsideViewport
        );
      }
    } catch {
      // Ignore if file cannot be opened
    } finally {
      this.isProgrammaticReveal = false;
    }
  }

  private emitLocalCursor(editor: vscode.TextEditor): void {
    if (!this.onLocalCursorCb) return;
    const relPath = this.editorSync.toRelPath(editor.document.uri);
    if (!relPath) {
      this.onLocalCursorCb(null, []);
      return;
    }
    const selections: SelectionRange[] = editor.selections.map((sel) => ({
      startLine: sel.start.line,
      startCol: sel.start.character,
      endLine: sel.end.line,
      endCol: sel.end.character,
    }));
    this.onLocalCursorCb(relPath, selections);
  }

  private renderVisibleEditors(): void {
    for (const editor of vscode.window.visibleTextEditors) {
      this.renderAllInEditor(editor);
    }
  }

  private renderAllInEditor(editor: vscode.TextEditor): void {
    const editorRelPath = this.editorSync.toRelPath(editor.document.uri);

    for (const [id, dec] of this.decorations) {
      const state = this.remoteStates.get(id);
      if (!editorRelPath || !state || state.path !== editorRelPath) {
        editor.setDecorations(dec.caret, []);
        editor.setDecorations(dec.selection, []);
        continue;
      }

      const caretRanges: vscode.Range[] = [];
      const selectionRanges: vscode.Range[] = [];

      for (const s of state.selections) {
        const pos = new vscode.Position(s.endLine, s.endCol);
        caretRanges.push(new vscode.Range(pos, pos));
        if (s.startLine !== s.endLine || s.startCol !== s.endCol) {
          selectionRanges.push(
            new vscode.Range(
              new vscode.Position(s.startLine, s.startCol),
              new vscode.Position(s.endLine, s.endCol)
            )
          );
        }
      }

      editor.setDecorations(dec.caret, caretRanges);
      editor.setDecorations(dec.selection, selectionRanges);
    }
  }

  private createDecorationSet(
    name: string,
    color: string
  ): CursorDecorationSet {
    const caret = vscode.window.createTextEditorDecorationType({
      borderWidth: '0 0 0 2px',
      borderStyle: 'solid',
      borderColor: color,
      after: {
        contentText: ` ${name} `,
        backgroundColor: color,
        color: '#ffffff',
        fontWeight: '600',
        margin: '0 0 0 2px',
      },
    });

    const selection = vscode.window.createTextEditorDecorationType({
      backgroundColor: `${color}33`,
      borderRadius: '2px',
    });

    return { caret, selection, name, color };
  }

  public dispose(): void {
    this.stop();
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
