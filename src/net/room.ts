/**
 * Two-player rooms over WebRTC (PeerJS). The host's peer id carries the room
 * code; the guest connects to it. Messages are small JSON objects; see
 * docs/multiplayer.md for the protocol.
 */
import Peer, { type DataConnection, type PeerOptions } from 'peerjs';

export const PROTOCOL = 1;
export type Role = 'host' | 'guest';
export type Status = 'starting' | 'waiting' | 'connecting' | 'open' | 'lost' | 'closed' | 'error';
export type Msg = { t: string; [k: string]: unknown };

const PREFIX = 'jogosieq-davi-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

const STUN: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];

/**
 * ICE servers: Google STUN always, plus a TURN relay when one is configured at build time. TURN
 * carries the game when a direct connection is impossible (common on 4G, where carriers put
 * phones behind symmetric NAT). Two ways to configure it (Vercel → Settings → Environment
 * Variables):
 *  - VITE_TURN_API: a URL that answers with a JSON list of ICE servers, e.g. Metered's
 *    https://<app>.metered.live/api/v1/turn/credentials?apiKey=<key> (fresh credentials per call);
 *  - or fixed credentials: VITE_TURN_URLS (comma separated turn:/turns: URLs), VITE_TURN_USER, VITE_TURN_PASS.
 */
let ice: Promise<RTCIceServer[]> | null = null;
export function iceServers(): Promise<RTCIceServer[]> {
  if (ice) return ice;
  const env = import.meta.env;
  const fixed: RTCIceServer[] = env.VITE_TURN_URLS
    ? [{ urls: String(env.VITE_TURN_URLS).split(',').map((u: string) => u.trim()).filter(Boolean), username: env.VITE_TURN_USER, credential: env.VITE_TURN_PASS }]
    : [];
  const api = env.VITE_TURN_API as string | undefined;
  ice = (async () => {
    if (!api) return [...STUN, ...fixed];
    try {
      const ctl = new AbortController();
      const timer = window.setTimeout(() => ctl.abort(), 4000);
      const res = await fetch(api, { signal: ctl.signal });
      window.clearTimeout(timer);
      const list = (await res.json()) as RTCIceServer[];
      if (!Array.isArray(list)) throw new Error('bad TURN answer');
      return [...STUN, ...fixed, ...list];
    } catch {
      // Without the relay the game still works on Wi-Fi and most networks.
      ice = null;
      return [...STUN, ...fixed];
    }
  })();
  return ice;
}
/** True when a TURN relay is configured (the lobby tip changes). */
export const hasTurn = () => !!(import.meta.env.VITE_TURN_API || import.meta.env.VITE_TURN_URLS);

async function options(): Promise<PeerOptions> {
  // Tests point PeerJS at a local server; the ICE servers still come from the build settings unless given.
  const test = (window as unknown as { __peerConfig?: PeerOptions }).__peerConfig;
  if (test) return { ...test, config: { ...test.config, iceServers: test.config?.iceServers ?? (await iceServers()) } };
  return { debug: 0, config: { iceServers: await iceServers() } };
}

type Listener = (m: Msg) => void;

export class Room {
  readonly role: Role;
  readonly code: string;
  status: Status = 'starting';
  error = '';
  rtt = 0;
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private listeners = new Map<string, Set<Listener>>();
  private statusListeners = new Set<() => void>();
  private lastSeen = 0;
  private timer = 0;

  /** Peer id prefix: each game has its own rooms (the default is the David duo mode). */
  readonly prefix: string;
  /** Protocol version of the game using the room (both phones must match). */
  readonly v: number;

  constructor(role: Role, code: string, prefix = PREFIX, v = PROTOCOL) {
    this.role = role;
    this.code = code;
    this.prefix = prefix;
    this.v = v;
  }

  /** Subscribe to one message type ('*' for all); returns the unsubscribe function. */
  on(type: string, fn: Listener) {
    let set = this.listeners.get(type);
    if (!set) this.listeners.set(type, (set = new Set()));
    set.add(fn);
    return () => void set!.delete(fn);
  }
  onStatus(fn: () => void) {
    this.statusListeners.add(fn);
    return () => void this.statusListeners.delete(fn);
  }
  send(m: Msg) {
    if (this.conn?.open) this.conn.send(m);
  }
  /**
   * True while earlier messages are still queued to go out. Frequent updates (the fight's
   * snapshots) skip a turn then instead of piling up: a growing queue would make the game lag
   * further and further behind and finally freeze, with the pings stuck behind it.
   */
  get congested() {
    const c = this.conn as (DataConnection & { bufferSize?: number; dataChannel?: RTCDataChannel }) | null;
    if (!c?.open) return true;
    return (c.bufferSize ?? 0) > 0 || (c.dataChannel?.bufferedAmount ?? 0) > 24_000;
  }
  close() {
    this.send({ t: 'bye' });
    window.clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.wake);
    window.setTimeout(() => {
      this.conn?.close();
      this.peer?.destroy();
    }, 50);
    this.setStatus('closed');
  }

  private setStatus(s: Status, error = '') {
    if (this.status === 'closed' && s !== 'closed') return;
    this.status = s;
    this.error = error;
    this.statusListeners.forEach((f) => f());
  }
  private emit(m: Msg) {
    this.listeners.get(m.t)?.forEach((f) => f(m));
    this.listeners.get('*')?.forEach((f) => f(m));
  }
  /** Back from another app (sharing the code on WhatsApp, say): reconnect to the room server. */
  private wake = () => {
    if (document.visibilityState !== 'visible' || !this.peer || this.peer.destroyed) return;
    if (this.peer.disconnected) this.peer.reconnect();
    this.lastSeen = Math.max(this.lastSeen, performance.now() - 2000);
  };
  /** Host: the guest left; the room stays open with the same code for them (or someone else) to come back. */
  private dropGuest(conn: DataConnection, why: string) {
    if (conn !== this.conn) return;
    this.conn = null;
    window.clearInterval(this.timer);
    window.setTimeout(() => conn.close(), 100);
    this.setStatus('waiting', why);
  }
  private attach(conn: DataConnection) {
    this.conn = conn;
    conn.on('data', (raw) => {
      // Messages from a connection that was replaced are ignored.
      if (conn !== this.conn) return;
      const m = raw as Msg;
      if (!m || typeof m.t !== 'string') return;
      this.lastSeen = performance.now();
      if (this.status === 'lost') this.setStatus('open');
      if (m.t === 'ping') return this.send({ t: 'pong', at: m.at });
      if (m.t === 'pong') {
        this.rtt = Math.round(performance.now() - (m.at as number));
        return;
      }
      if (m.t === 'hello' && this.role === 'host') {
        if (m.v !== this.v) {
          this.send({ t: 'refuse', reason: 'version' });
          return;
        }
        this.send({ t: 'welcome', v: this.v });
        this.setStatus('open');
      }
      if (m.t === 'welcome' && this.role === 'guest') this.setStatus('open');
      if (m.t === 'refuse') this.setStatus('error', m.reason === 'full' ? 'Essa sala já tem dois jogadores.' : 'As duas telas estão com versões diferentes do jogo. Atualizem a página.');
      if (m.t === 'bye') {
        if (this.role === 'host') return this.dropGuest(conn, 'O outro jogador saiu da sala.');
        this.setStatus('closed', 'O outro jogador saiu da sala.');
      }
      this.emit(m);
    });
    conn.on('close', () => {
      if (conn !== this.conn) return;
      if (this.role === 'host') this.dropGuest(conn, 'A conexão com o outro jogador caiu.');
      else this.setStatus('closed', 'A conexão foi encerrada.');
    });
    conn.on('error', () => conn === this.conn && this.setStatus('lost'));
    const opened = () => {
      this.lastSeen = performance.now();
      if (this.role === 'guest') this.send({ t: 'hello', v: this.v });
    };
    if (conn.open) opened();
    else conn.on('open', opened);
    window.clearInterval(this.timer);
    this.timer = window.setInterval(() => {
      this.send({ t: 'ping', at: performance.now() });
      if (this.status === 'open' && performance.now() - this.lastSeen > 8000) this.setStatus('lost');
      // A guest gone silent for a long time is let go, so they (or someone else) can join again.
      if (this.role === 'host' && this.conn && performance.now() - this.lastSeen > 30000) this.dropGuest(this.conn, 'A conexão com o outro jogador caiu.');
    }, 1500);
  }

  /** Host: register the room code and wait for the guest. */
  host() {
    void options().then((o) => this.status !== 'closed' && this.startHost(o));
    return this;
  }
  private startHost(o: PeerOptions) {
    const peer = new Peer(this.prefix + this.code, o);
    this.peer = peer;
    document.addEventListener('visibilitychange', this.wake);
    peer.on('open', () => this.status === 'starting' && this.setStatus('waiting'));
    peer.on('connection', (conn) => {
      if (this.conn?.open && this.status === 'open') {
        conn.on('open', () => {
          conn.send({ t: 'refuse', reason: 'full' });
          window.setTimeout(() => conn.close(), 200);
        });
        return;
      }
      // A half-open old connection gives way to the new one.
      const old = this.conn;
      if (old && old !== conn) window.setTimeout(() => old.close(), 100);
      this.attach(conn);
    });
    peer.on('disconnected', () => !peer.destroyed && window.setTimeout(() => !peer.destroyed && peer.disconnected && peer.reconnect(), 1000));
    peer.on('error', (e: { type?: string }) => {
      if (e.type === 'unavailable-id') this.setStatus('error', 'Esse código já está em uso. Crie outra sala.');
      else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error') this.setStatus('error', 'Sem acesso ao servidor de salas. Verifique a internet.');
      else if (this.status !== 'open') this.setStatus('error', 'Não foi possível criar a sala.');
    });
  }

  /** Guest: connect to the host's room code. */
  join() {
    this.setStatus('connecting');
    void options().then((o) => this.status !== 'closed' && this.startJoin(o));
    return this;
  }
  private startJoin(o: PeerOptions) {
    const peer = new Peer(o);
    this.peer = peer;
    document.addEventListener('visibilitychange', this.wake);
    peer.on('open', () => {
      const conn = peer.connect(this.prefix + this.code, { reliable: true, serialization: 'json' });
      this.attach(conn);
      window.setTimeout(() => {
        if (this.status === 'connecting') this.setStatus('error', 'Não foi possível conectar. Confira o código, ou tentem os dois no mesmo Wi‑Fi.');
      }, 15000);
    });
    peer.on('error', (e: { type?: string }) => {
      if (e.type === 'peer-unavailable') this.setStatus('error', 'Sala não encontrada. Confira o código com quem criou a sala.');
      else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error') this.setStatus('error', 'Sem acesso ao servidor de salas. Verifique a internet.');
      else this.setStatus('error', 'Não foi possível conectar.');
    });
  }
}

/** Deterministic random numbers from a shared seed (same draws on both phones). */
export function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1_000_000) / 1_000_000;
  };
}
