import * as vscode from 'vscode';
import { GuestClient } from './guestClient';

export const PAIR_FS_SCHEME = 'pairfs';

export function uriToRelPath(uri: vscode.Uri): string {
  return uri.path.replace(/^\/+/, '');
}

export function relPathToPairUri(relPath: string): vscode.Uri {
  const clean = relPath.replace(/^\/+/, '');
  return vscode.Uri.from({
    scheme: PAIR_FS_SCHEME,
    path: `/${clean}`,
  });
}

export class PairFileSystemProvider implements vscode.FileSystemProvider {
  private readonly _onDidChangeFile = new vscode.EventEmitter<
    vscode.FileChangeEvent[]
  >();
  public readonly onDidChangeFile = this._onDidChangeFile.event;

  private client: GuestClient | null = null;

  public setClient(client: GuestClient | null): void {
    this.client = client;
  }

  public emitRemoteChanges(changes: Array<{ type: number; path: string }>): void {
    const events: vscode.FileChangeEvent[] = changes.map((c) => {
      let type = vscode.FileChangeType.Changed;
      if (c.type === 2) type = vscode.FileChangeType.Created;
      else if (c.type === 3) type = vscode.FileChangeType.Deleted;
      return {
        type,
        uri: relPathToPairUri(c.path),
      };
    });
    if (events.length > 0) {
      this._onDidChangeFile.fire(events);
    }
  }

  watch(): vscode.Disposable {
    return new vscode.Disposable(() => {});
  }

  async stat(uri: vscode.Uri): Promise<vscode.FileStat> {
    if (!this.client) {
      throw vscode.FileSystemError.Unavailable(uri);
    }
    const relPath = uriToRelPath(uri);
    try {
      const st = await this.client.stat(relPath);
      return {
        type: st.type as vscode.FileType,
        ctime: st.ctime,
        mtime: st.mtime,
        size: st.size,
      };
    } catch {
      throw vscode.FileSystemError.FileNotFound(uri);
    }
  }

  async readDirectory(uri: vscode.Uri): Promise<[string, vscode.FileType][]> {
    if (!this.client) {
      return [];
    }
    const relPath = uriToRelPath(uri);
    try {
      const entries = await this.client.readdir(relPath);
      return entries.map(([name, t]) => [name, t as vscode.FileType]);
    } catch {
      throw vscode.FileSystemError.FileNotFound(uri);
    }
  }

  async createDirectory(uri: vscode.Uri): Promise<void> {
    if (!this.client) {
      throw vscode.FileSystemError.Unavailable(uri);
    }
    await this.client.mkdir(uriToRelPath(uri));
    this._onDidChangeFile.fire([
      { type: vscode.FileChangeType.Created, uri },
    ]);
  }

  async readFile(uri: vscode.Uri): Promise<Uint8Array> {
    if (!this.client) {
      throw vscode.FileSystemError.Unavailable(uri);
    }
    try {
      return await this.client.readfile(uriToRelPath(uri));
    } catch {
      throw vscode.FileSystemError.FileNotFound(uri);
    }
  }

  async writeFile(
    uri: vscode.Uri,
    content: Uint8Array,
    _options: { create: boolean; overwrite: boolean }
  ): Promise<void> {
    if (!this.client) {
      throw vscode.FileSystemError.Unavailable(uri);
    }
    if (this.client.readOnly) {
      throw vscode.FileSystemError.NoPermissions(
        'Session is in read-only mode'
      );
    }
    await this.client.writefile(uriToRelPath(uri), content);
    this._onDidChangeFile.fire([
      { type: vscode.FileChangeType.Changed, uri },
    ]);
  }

  async delete(
    uri: vscode.Uri,
    options: { recursive: boolean }
  ): Promise<void> {
    if (!this.client) {
      throw vscode.FileSystemError.Unavailable(uri);
    }
    if (this.client.readOnly) {
      throw vscode.FileSystemError.NoPermissions(
        'Session is in read-only mode'
      );
    }
    await this.client.delete(uriToRelPath(uri), options.recursive);
    this._onDidChangeFile.fire([
      { type: vscode.FileChangeType.Deleted, uri },
    ]);
  }

  async rename(
    oldUri: vscode.Uri,
    newUri: vscode.Uri,
    _options: { overwrite: boolean }
  ): Promise<void> {
    if (!this.client) {
      throw vscode.FileSystemError.Unavailable(oldUri);
    }
    if (this.client.readOnly) {
      throw vscode.FileSystemError.NoPermissions(
        'Session is in read-only mode'
      );
    }
    await this.client.rename(uriToRelPath(oldUri), uriToRelPath(newUri));
    this._onDidChangeFile.fire([
      { type: vscode.FileChangeType.Deleted, uri: oldUri },
      { type: vscode.FileChangeType.Created, uri: newUri },
    ]);
  }
}
