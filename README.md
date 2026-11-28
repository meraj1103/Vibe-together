# CodeTogether — Unlimited Live Coding for Antigravity

Peer-hosted, zero-time-limit collaborative coding extension for **Antigravity** and **VS Code**.

## Features
- **No Time Limit & Zero Accounts**: Runs an embedded WebSocket relay directly inside the host's IDE. No cloud servers, no 60-minute cutoffs, no sign-in.
- **Instant Virtual Workspace (`pairfs://`)**: Guests browse and edit the host's project tree without cloning or overwriting local files.
- **Real-Time Collaborative Editing**: Versioned Operational Transformation (OT) syncs concurrent edits smoothly.
- **Live Remote Cursors & Follow Mode**: See teammates' colored carets, selections, and active files. Click **Follow** on any participant to jump to their file and cursor.
- **Host Controls**: Toggle **Read-Only** mode anytime, kick participants, and chat in the built-in **Session Chat**.

## Install in Antigravity
1. Build or locate `codetogether-antigravity-1.0.0.vsix`.
2. In Antigravity, open the Extensions view (`Ctrl+Shift+X`), click `...` -> **Install from VSIX...**, and select `codetogether-antigravity-1.0.0.vsix`.

## How to Use
- **Host**: Open any local folder, click **CodeTogether** in the Activity Bar (or Status Bar) -> **Start Hosting Session**. Your invite link (`ws://<ip>:48231?token=...`) is copied to your clipboard.
- **Guest**: Open **CodeTogether** in the Activity Bar -> paste the invite link -> click **Join**.
- **Over the Internet**: Use Tailscale, ZeroTier, port forwarding, or `cloudflared tunnel --url http://localhost:48231` (replace `https://` with `wss://` in the invite link).
