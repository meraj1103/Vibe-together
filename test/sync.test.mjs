import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyEditsToText, transformEdits } from '../dist-test/ot.js';
import { HostServer } from '../dist-test/hostServer.js';
import { GuestClient, parseInviteUrl } from '../dist-test/guestClient.js';
import { CompanionStore, checkCompanionOnline } from '../dist-test/companionStore.js';
import { getCloudflaredAssetInfo, parseTunnelUrl } from '../dist-test/tunnelManager.js';

test('OT transforms concurrent edits to identical text', () => {
  const initial = 'hello world';
  // User A inserts "beautiful " at offset 6
  const editA = [{ offset: 6, length: 0, text: 'beautiful ' }];
  // User B appends "!" at offset 11
  const editB = [{ offset: 11, length: 0, text: '!' }];

  const afterA = applyEditsToText(initial, editA);
  const transformedB = transformEdits(editB, editA, false);
  const finalAB = applyEditsToText(afterA, transformedB);

  const afterB = applyEditsToText(initial, editB);
  const transformedA = transformEdits(editA, editB, true);
  const finalBA = applyEditsToText(afterB, transformedA);

  assert.equal(finalAB, 'hello beautiful world!');
  assert.equal(finalBA, 'hello beautiful world!');
});

test('parseInviteUrl normalizes ws URL and extracts token', () => {
  const parsed = parseInviteUrl('192.168.1.50:48231?token=abcd1234');
  assert.ok(parsed);
  assert.equal(parsed.token, 'abcd1234');
  assert.equal(parsed.wsUrl, 'ws://192.168.1.50:48231/');
  assert.equal(parseInviteUrl('invalid-no-token'), null);
});

test('HostServer and GuestClient sync files, block traversal, and exchange chat', async () => {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ct-test-'));
  await fs.promises.writeFile(path.join(tmpDir, 'hello.txt'), 'line 1\n', 'utf8');

  const receivedHostEdits = [];
  const receivedHostChats = [];

  const host = new HostServer(tmpDir, 'test-ws', 'Alice', '#FF5500', false, {
    onParticipantsChanged: () => {},
    onChatMessage: (m) => receivedHostChats.push(m),
    onRemoteDocChange: (relPath, version, edits) => {
      receivedHostEdits.push({ relPath, version, edits });
    },
    onReadDocumentText: async (relPath) => {
      try {
        return await fs.promises.readFile(path.join(tmpDir, relPath), 'utf8');
      } catch {
        return null;
      }
    },
    onSaveDocument: async () => {},
    onRemoteCursor: () => {},
    onLog: () => {},
  });

  const port = await host.start(0);
  const invite = host.getInviteLinks().local;

  // Reject invalid token
  const badGuest = new GuestClient({
    onConnected: () => {},
    onDisconnected: () => {},
    onParticipantsChanged: () => {},
    onReadOnlyChanged: () => {},
    onFsEvents: () => {},
    onDocSnapshot: () => {},
    onRemoteDocChange: () => {},
    onRemoteCursor: () => {},
    onChatMessage: () => {},
    onLog: () => {},
  });
  await assert.rejects(
    badGuest.connect(`ws://127.0.0.1:${port}?token=wrong`, 'Eve'),
    /Invalid session token/
  );

  // Valid guest connects
  const guestChats = [];
  const guest = new GuestClient({
    onConnected: () => {},
    onDisconnected: () => {},
    onParticipantsChanged: () => {},
    onReadOnlyChanged: () => {},
    onFsEvents: () => {},
    onDocSnapshot: () => {},
    onRemoteDocChange: () => {},
    onRemoteCursor: () => {},
    onChatMessage: (m) => guestChats.push(m),
    onLog: () => {},
  });

  await guest.connect(invite, 'Bob', '#00CC88');
  const bob = host.getParticipants().find((p) => p.name === 'Bob');
  assert.ok(bob);
  assert.equal(bob.color, '#00CC88');
  assert.equal(bob.canFreeHand, true);

  host.setParticipantFreeHand(bob.id, false);
  await new Promise((r) => setTimeout(r, 50));
  const updatedBob = guest.participants.find((p) => p.id === bob.id);
  assert.equal(updatedBob?.canFreeHand, false);

  // Readdir & readfile
  const entries = await guest.readdir('');
  assert.deepEqual(entries, [['hello.txt', 1]]);

  const content = await guest.readfile('hello.txt');
  assert.equal(Buffer.from(content).toString('utf8'), 'line 1\n');

  // Path traversal must be rejected
  await assert.rejects(guest.readfile('../../etc/passwd'), /Access denied/);

  // Writefile & read-only enforcement
  await guest.writefile('new.txt', Buffer.from('created by guest', 'utf8'));
  const diskText = await fs.promises.readFile(path.join(tmpDir, 'new.txt'), 'utf8');
  assert.equal(diskText, 'created by guest');

  host.setReadOnly(true);
  await assert.rejects(
    guest.writefile('blocked.txt', Buffer.from('nope', 'utf8')),
    /read-only/i
  );

  // Chat round-trip
  guest.sendChat('Hey Alice!');
  await new Promise((r) => setTimeout(r, 80));
  const userHostChats = receivedHostChats.filter((m) => m.kind !== 'system');
  assert.equal(userHostChats.length, 1);
  assert.equal(userHostChats[0].text, 'Hey Alice!');
  assert.ok(guestChats.some((m) => m.kind !== 'system' && m.text === 'Hey Alice!'));

  // System notices for join and read-only changes
  assert.ok(
    receivedHostChats.some((m) => m.kind === 'system' && /joined the session/i.test(m.text))
  );
  assert.ok(
    guestChats.some((m) => m.kind === 'system' && /Read-Only/i.test(m.text))
  );

  // CodeRef round-trip in chat
  guest.sendChat('Check this line', {
    path: 'hello.txt',
    startLine: 1,
    endLine: 1,
    snippet: 'line 1',
  });
  await new Promise((r) => setTimeout(r, 80));
  const refMsg = receivedHostChats.find((m) => m.codeRef);
  assert.ok(refMsg);
  assert.equal(refMsg.codeRef.path, 'hello.txt');
  assert.equal(refMsg.codeRef.startLine, 1);
  assert.equal(refMsg.codeRef.snippet, 'line 1');

  // Latency measurement (ping/pong ran right after welcome)
  assert.equal(typeof guest.latencyMs, 'number');
  assert.ok(guest.latencyMs >= 0);

  // Guest edits a different file in-memory when host is read-write
  host.setReadOnly(false);
  guest.openDoc('hello.txt');
  await new Promise((r) => setTimeout(r, 50));
  guest.sendDocChange('hello.txt', [{ offset: 7, length: 0, text: 'line 2\n' }]);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(receivedHostEdits.length, 1);
  assert.equal(receivedHostEdits[0].relPath, 'hello.txt');

  guest.disconnect();
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(
    receivedHostChats.some((m) => m.kind === 'system' && /left the session/i.test(m.text))
  );
  host.stop();
  await fs.promises.rm(tmpDir, { recursive: true, force: true });
});

test('GuestClient auto-reconnects after unexpected host disconnect', async () => {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ct-reconn-'));
  const makeHost = () =>
    new HostServer(tmpDir, 'reconn-ws', 'Host', '#FF5500', false, {
      onParticipantsChanged: () => {},
      onChatMessage: () => {},
      onRemoteDocChange: () => {},
      onReadDocumentText: async () => null,
      onSaveDocument: async () => {},
      onRemoteCursor: () => {},
      onLog: () => {},
    });

  const host1 = makeHost();
  const port = await host1.start(0);
  const token = host1.token;
  const invite = `ws://127.0.0.1:${port}?token=${token}`;

  let reconnectingEvents = 0;
  let reconnected = false;
  let latencyUpdates = 0;

  const guest = new GuestClient({
    onConnected: () => {},
    onDisconnected: () => {},
    onReconnecting: () => {
      reconnectingEvents += 1;
    },
    onReconnected: () => {
      reconnected = true;
    },
    onLatencyChanged: () => {
      latencyUpdates += 1;
    },
    onParticipantsChanged: () => {},
    onReadOnlyChanged: () => {},
    onFsEvents: () => {},
    onDocSnapshot: () => {},
    onRemoteDocChange: () => {},
    onRemoteCursor: () => {},
    onChatMessage: () => {},
    onLog: () => {},
  });

  await guest.connect(invite, 'Bob', '#00CC88');
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(latencyUpdates >= 1);

  // Stop host1 abruptly and start host2 with the same port & token
  host1.stop();
  await new Promise((r) => setTimeout(r, 150));
  assert.ok(reconnectingEvents >= 1);

  const host2 = new HostServer(tmpDir, 'reconn-ws', 'Host', '#FF5500', false, {
    onParticipantsChanged: () => {},
    onChatMessage: () => {},
    onRemoteDocChange: () => {},
    onReadDocumentText: async () => null,
    onSaveDocument: async () => {},
    onRemoteCursor: () => {},
    onLog: () => {},
  });
  Object.defineProperty(host2, 'token', { value: token });
  await host2.start(port);

  // Wait for first reconnect attempt (1s backoff)
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(reconnected, true);

  guest.disconnect();
  host2.stop();
  await fs.promises.rm(tmpDir, { recursive: true, force: true });
});

test('Companion Workspaces: invite, live status presence, offline detection, and 1-tap reconnect', async () => {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ct-comp-'));
  const mem = new Map();
  const store = new CompanionStore({
    get: (k) => mem.get(k),
    update: (k, v) => { mem.set(k, v); },
  });

  const makeHost = (opts) =>
    new HostServer(tmpDir, 'team-app', 'Alice', '#FF5500', false, {
      onParticipantsChanged: () => {},
      onChatMessage: () => {},
      onRemoteDocChange: () => {},
      onReadDocumentText: async () => null,
      onSaveDocument: async () => {},
      onRemoteCursor: () => {},
      onLog: () => {},
    }, opts);

  const host1 = makeHost();
  const port = await host1.start(0);
  const invite = host1.getInviteLinks().local;

  let receivedInvite = null;
  const guest1 = new GuestClient({
    onConnected: () => {},
    onDisconnected: () => {},
    onCompanionInvite: (inv) => { receivedInvite = inv; },
    onParticipantsChanged: () => {},
    onReadOnlyChanged: () => {},
    onFsEvents: () => {},
    onDocSnapshot: () => {},
    onRemoteDocChange: () => {},
    onRemoteCursor: () => {},
    onChatMessage: () => {},
    onLog: () => {},
  });

  await guest1.connect(invite, 'Bob', '#00CC88');
  const bob = host1.getParticipants().find((p) => p.name === 'Bob');
  assert.ok(bob);

  // Host promotes Bob to Companion
  const created = host1.makeParticipantCompanion(bob.id);
  assert.ok(created);
  await new Promise((r) => setTimeout(r, 80));
  assert.ok(receivedInvite);
  assert.equal(receivedInvite.workspaceName, 'team-app');
  assert.equal(receivedInvite.sessionId, host1.sessionId);

  // Guest saves Companion Workspace
  await store.saveGuestInvite(receivedInvite);
  await store.upsertHostWorkspace({
    workspaceRoot: tmpDir,
    workspaceName: 'team-app',
    sessionId: host1.sessionId,
    token: host1.token,
    port,
    autoHost: true,
    members: [{ companionId: created.invite.companionId, name: 'Bob', color: '#00CC88', addedAt: Date.now() }],
    createdAt: Date.now(),
  });

  const savedGuest = store.getGuestWorkspaces()[0];
  const onlineCheck = await checkCompanionOnline(savedGuest, 1000);
  assert.equal(onlineCheck.online, true);
  assert.equal(onlineCheck.participants, 2);

  // Host closes folder -> guest sees Offline
  guest1.disconnect();
  host1.stop();
  const offlineCheck = await checkCompanionOnline(savedGuest, 400);
  assert.equal(offlineCheck.online, false);

  // Host reopens folder (auto-host with persistent sessionId, token & companionIds)
  const hw = store.getHostWorkspace(tmpDir);
  const host2 = makeHost({
    fixedSessionId: hw.sessionId,
    fixedToken: hw.token,
    companionIds: hw.members.map((m) => m.companionId),
  });
  await host2.start(hw.port);

  const onlineAgain = await checkCompanionOnline(savedGuest, 1000);
  assert.equal(onlineAgain.online, true);
  assert.equal(onlineAgain.participants, 1);

  // Guest 1-tap connects using saved companion URL, token & companionId
  const guest2 = new GuestClient({
    onConnected: () => {},
    onDisconnected: () => {},
    onParticipantsChanged: () => {},
    onReadOnlyChanged: () => {},
    onFsEvents: () => {},
    onDocSnapshot: () => {},
    onRemoteDocChange: () => {},
    onRemoteCursor: () => {},
    onChatMessage: () => {},
    onLog: () => {},
  });
  await guest2.connect(`${onlineAgain.activeUrl}?token=${savedGuest.token}`, 'Bob', '#00CC88', false, savedGuest.companionId);
  const returningBob = host2.getParticipants().find((p) => p.name === 'Bob');
  assert.equal(returningBob?.isCompanion, true);

  guest2.disconnect();
  host2.stop();
  await fs.promises.rm(tmpDir, { recursive: true, force: true });
});

test('TunnelManager parses public trycloudflare URLs and resolves platform assets', () => {
  const sampleLog = '2026-12-30T07:40:00Z INF |  https://warm-sky-1234.trycloudflare.com  |';
  assert.equal(parseTunnelUrl(sampleLog), 'wss://warm-sky-1234.trycloudflare.com');
  assert.equal(parseTunnelUrl('no url here'), null);

  const win = getCloudflaredAssetInfo('win32', 'x64');
  assert.equal(win?.localBinaryName, 'cloudflared.exe');
  assert.equal(win?.isTarGz, false);

  const mac = getCloudflaredAssetInfo('darwin', 'arm64');
  assert.equal(mac?.filename, 'cloudflared-darwin-arm64.tgz');
  assert.equal(mac?.isTarGz, true);

  const linux = getCloudflaredAssetInfo('linux', 'x64');
  assert.equal(linux?.filename, 'cloudflared-linux-amd64');
});
