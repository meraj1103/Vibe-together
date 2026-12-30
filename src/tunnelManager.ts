import { ChildProcess, execFile, spawn } from 'child_process';
import * as fs from 'fs';
import * as https from 'https';
import * as path from 'path';

export interface CloudflaredAssetInfo {
  filename: string;
  downloadUrl: string;
  isTarGz: boolean;
  localBinaryName: string;
}

export function getCloudflaredAssetInfo(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch
): CloudflaredAssetInfo | null {
  const base = 'https://github.com/cloudflare/cloudflared/releases/latest/download';

  if (platform === 'win32') {
    const filename =
      arch === 'ia32'
        ? 'cloudflared-windows-386.exe'
        : 'cloudflared-windows-amd64.exe';
    return {
      filename,
      downloadUrl: `${base}/${filename}`,
      isTarGz: false,
      localBinaryName: 'cloudflared.exe',
    };
  }

  if (platform === 'linux') {
    const filename =
      arch === 'arm64' ? 'cloudflared-linux-arm64' : 'cloudflared-linux-amd64';
    return {
      filename,
      downloadUrl: `${base}/${filename}`,
      isTarGz: false,
      localBinaryName: 'cloudflared',
    };
  }

  if (platform === 'darwin') {
    const filename =
      arch === 'arm64'
        ? 'cloudflared-darwin-arm64.tgz'
        : 'cloudflared-darwin-amd64.tgz';
    return {
      filename,
      downloadUrl: `${base}/${filename}`,
      isTarGz: true,
      localBinaryName: 'cloudflared',
    };
  }

  return null;
}

/**
 * Extract the public `https://*.trycloudflare.com` URL from cloudflared output
 * and convert it to a `wss://` WebSocket origin URL.
 */
export function parseTunnelUrl(output: string): string | null {
  const match = output.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
  if (!match) return null;
  return match[0].replace(/^https:\/\//i, 'wss://');
}

function checkBinaryWorks(cmd: string): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(cmd, ['--version'], { timeout: 5000 }, (err) => {
      resolve(!err);
    });
  });
}

function downloadWithRedirects(
  url: string,
  destPath: string,
  redirectsLeft = 5
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (redirectsLeft <= 0) {
      reject(new Error('Too many redirects while downloading cloudflared.'));
      return;
    }
    const req = https.get(
      url,
      { headers: { 'User-Agent': 'VibeTogether-Extension' } },
      (res) => {
        if (
          res.statusCode &&
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location
        ) {
          res.resume();
          const nextUrl = new URL(res.headers.location, url).toString();
          downloadWithRedirects(nextUrl, destPath, redirectsLeft - 1).then(
            resolve,
            reject
          );
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(
            new Error(`Failed to download cloudflared (HTTP ${res.statusCode}).`)
          );
          return;
        }
        const file = fs.createWriteStream(destPath);
        res.pipe(file);
        file.on('finish', () => {
          file.close(() => resolve());
        });
        file.on('error', (err) => {
          file.close(() => {
            fs.unlink(destPath, () => {});
            reject(err);
          });
        });
      }
    );
    req.on('error', (err) => {
      fs.unlink(destPath, () => {});
      reject(err);
    });
  });
}

function extractTarGz(archivePath: string, outDir: string): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile('tar', ['-xzf', archivePath, '-C', outDir], (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

export class TunnelManager {
  private proc: ChildProcess | null = null;
  public publicWsUrl: string | null = null;

  constructor(private readonly storageBinDir: string) {}

  public async findBinary(): Promise<string | null> {
    const asset = getCloudflaredAssetInfo();
    const localPath = asset
      ? path.join(this.storageBinDir, asset.localBinaryName)
      : path.join(
          this.storageBinDir,
          process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared'
        );

    if (fs.existsSync(localPath) && (await checkBinaryWorks(localPath))) {
      return localPath;
    }

    if (await checkBinaryWorks('cloudflared')) {
      return 'cloudflared';
    }

    return null;
  }

  public async downloadBinary(): Promise<string> {
    const asset = getCloudflaredAssetInfo();
    if (!asset) {
      throw new Error(
        `Automatic tunnel download is not supported on ${process.platform}/${process.arch}.`
      );
    }

    await fs.promises.mkdir(this.storageBinDir, { recursive: true });
    const finalPath = path.join(this.storageBinDir, asset.localBinaryName);

    if (asset.isTarGz) {
      const archivePath = path.join(this.storageBinDir, asset.filename);
      await downloadWithRedirects(asset.downloadUrl, archivePath);
      await extractTarGz(archivePath, this.storageBinDir);
      await fs.promises.rm(archivePath, { force: true });
    } else {
      await downloadWithRedirects(asset.downloadUrl, finalPath);
    }

    if (process.platform !== 'win32') {
      await fs.promises.chmod(finalPath, 0o755);
    }

    return finalPath;
  }

  public async start(
    localPort: number,
    onLog?: (line: string) => void,
    onExit?: () => void,
    timeoutMs = 25000
  ): Promise<string> {
    this.stop();

    const bin = await this.findBinary();
    if (!bin) {
      throw new Error('CLOUDFLARED_NOT_FOUND');
    }

    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.stop();
          reject(new Error('Timed out waiting for public tunnel URL.'));
        }
      }, timeoutMs);

      const child = spawn(
        bin,
        [
          'tunnel',
          '--url',
          `http://127.0.0.1:${localPort}`,
          '--protocol',
          'http2',
          '--no-autoupdate',
        ],
        { windowsHide: true }
      );
      this.proc = child;

      let candidateUrl: string | null = null;
      let registered = false;

      const tryResolve = () => {
        if (!settled && candidateUrl && registered) {
          settled = true;
          clearTimeout(timer);
          this.publicWsUrl = candidateUrl;
          resolve(candidateUrl);
        }
      };

      const handleOutput = (chunk: Buffer) => {
        const text = chunk.toString('utf8');
        onLog?.(text.trim());
        if (!settled) {
          const wsUrl = parseTunnelUrl(text);
          if (wsUrl) {
            candidateUrl = wsUrl;
          }
          if (/Registered tunnel connection/i.test(text)) {
            registered = true;
          }
          tryResolve();
        }
      };

      child.stdout?.on('data', handleOutput);
      child.stderr?.on('data', handleOutput);

      child.on('error', (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.proc = null;
          reject(err);
        }
      });

      child.on('close', () => {
        const wasActive = this.publicWsUrl !== null;
        this.proc = null;
        this.publicWsUrl = null;
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error('Tunnel process exited before providing a URL.'));
        } else if (wasActive) {
          onExit?.();
        }
      });
    });
  }

  public stop(): void {
    this.publicWsUrl = null;
    if (this.proc) {
      try {
        this.proc.kill();
      } catch {
        // ignore
      }
      this.proc = null;
    }
  }
}
