/**
 * Luta online: two phones, one room, its own cast of generic fighters (roster.ts; the biblical
 * characters stay in the tournament). Whoever creates the room is P1, whoever joins is P2. Both
 * move a cursor over the same grid of portraits, see each other's choice live, and tap "Pronto";
 * the host draws the stage and starts the fight. The host keeps the lobby state and sends it whole.
 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, Share2, Users, Wifi, WifiOff, Zap } from 'lucide-react';
import { engine } from '../../audio/engine';
import { cleanCode, newCode, Room, hasTurn } from '../../net/room';
import { cx } from '../../ui/kit';
import { useMsg, useRoomStatus } from '../david/coop/link';
import { STAGE_NAMES, type Fighter, type StageId } from './fighters';
import { ONLINE } from './roster';
import { FightView, PortraitTile, Sprite, TopButton, warmArt } from './Arena';
import { warmSheet } from './px/sheet';
import { loadSfx } from './sfx';
import { ARENA_PREFIX, ARENA_V, type Side } from './net';

const byId = (id: string) => ONLINE.find((f) => f.id === id);
const COLS = 8;
const STAGES = Object.keys(STAGE_NAMES) as StageId[];

/** Code from an invite link (?luta=CODE), read once. */
export const arenaInvite = () => cleanCode(new URLSearchParams(location.search).get('luta') ?? '');
const inviteLink = (code: string) => `${location.origin}${location.pathname}?luta=${code}`;

/** Lobby kept by the host: both picks, who is ready, the fight number (0 = choosing) and the stage. */
interface Lobby {
  pa: string;
  pb: string;
  ra: boolean;
  rb: boolean;
  n: number;
  st: StageId;
}
const START: Lobby = { pa: ONLINE[0].id, pb: ONLINE[6].id, ra: false, rb: false, n: 0, st: 'jerusalem' };

export function Online({ join, onExit }: { join?: string; onExit: () => void }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [code, setCode] = useState(join ?? '');
  const [lobby, setLobby] = useState<Lobby>(START);
  const [copied, setCopied] = useState(false);
  const status = useRoomStatus(room);

  useEffect(() => {
    if (!room) return;
    const bye = () => room.send({ t: 'bye' });
    window.addEventListener('pagehide', bye);
    return () => {
      window.removeEventListener('pagehide', bye);
      room.close();
    };
  }, [room]);
  useEffect(() => {
    // Clean the invite from the address bar so a reload does not join again.
    if (join) history.replaceState(null, '', location.pathname);
  }, [join]);

  const isHost = room?.role === 'host';
  // P1 creates the room and plays side a; P2 joins and plays side b.
  const me: Side = isHost ? 'a' : 'b';

  // Host: change the lobby and send it to the guest.
  const update = (fn: (l: Lobby) => Lobby) => {
    setLobby((l) => {
      const n = fn(l);
      room?.send({ t: 'lobby', ...n });
      return n;
    });
  };
  // The other player left or dropped: back to the choosing screen once someone joins again.
  useEffect(() => {
    if (isHost && status === 'waiting') setLobby((l) => ({ ...l, n: 0, ra: false, rb: false }));
  }, [isHost, status]);
  // A fresh connection gets the whole lobby.
  useEffect(() => {
    if (isHost && status === 'open') room!.send({ t: 'lobby', ...lobby });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, isHost]);
  useMsg(room && !isHost ? room : null, 'lobby', (m) => setLobby({ pa: m.pa as string, pb: m.pb as string, ra: !!m.ra, rb: !!m.rb, n: m.n as number, st: m.st as StageId }));
  // P2 → host: a pick, ready, or a rematch request.
  useMsg(isHost ? room : null, 'pick', (m) => {
    const id = m.id as string;
    if (!byId(id)) return;
    update((l) => (l.rb ? l : { ...l, pb: id }));
  });
  useMsg(isHost ? room : null, 'ready', (m) => update((l) => ({ ...l, rb: !!m.on })));
  useMsg(isHost ? room : null, 'again', () => update((l) => ({ ...l, n: 0, ra: false, rb: false })));

  // Both ready: the host draws the stage and starts the fight.
  useEffect(() => {
    if (!isHost || lobby.n || !lobby.ra || !lobby.rb) return;
    if (!byId(lobby.pa) || !byId(lobby.pb)) return;
    const st = STAGES[Math.floor(Math.random() * STAGES.length)];
    const t = window.setTimeout(() => update((l) => (l.ra && l.rb && !l.n ? { ...l, st, n: (Date.now() % 1_000_000) + 1 } : l)), 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lobby, isHost]);

  const p1 = byId(lobby.pa) ?? ONLINE[0];
  const p2 = byId(lobby.pb) ?? ONLINE[6];
  useEffect(() => {
    warmSheet(p1.id);
    warmSheet(p2.id);
    void loadSfx();
    // The 3D art is heavier: wait until the choice settles.
    const id = window.setTimeout(() => warmArt([p1.id, p2.id]), 700);
    return () => window.clearTimeout(id);
  }, [p1, p2]);
  useEffect(() => {
    if (lobby.n) engine.sfx('power');
  }, [lobby.n]);

  const host = () => {
    engine.init();
    setLobby(START);
    setRoom(new Room('host', newCode(), ARENA_PREFIX, ARENA_V).host());
  };
  const enter = () => {
    const c = cleanCode(code);
    if (c.length !== 5) return;
    engine.init();
    setLobby(START);
    setRoom(new Room('guest', c, ARENA_PREFIX, ARENA_V).join());
  };
  const leave = () => {
    room?.close();
    setRoom(null);
    setLobby(START);
  };
  const myReady = me === 'a' ? lobby.ra : lobby.rb;
  const theirReady = me === 'a' ? lobby.rb : lobby.ra;
  const myPick = me === 'a' ? p1 : p2;
  const pick = (f: Fighter) => {
    if (myReady || f.id === myPick.id) return;
    engine.drum('hat', 0, 0.7);
    if (isHost) update((l) => ({ ...l, pa: f.id }));
    else {
      room?.send({ t: 'pick', id: f.id });
      setLobby((l) => ({ ...l, pb: f.id }));
    }
  };
  const toggleReady = () => {
    engine.drum('clap', 0, 0.8);
    if (!myReady) engine.sfx('power');
    if (isHost) update((l) => ({ ...l, ra: !l.ra }));
    else {
      room?.send({ t: 'ready', on: !myReady });
      setLobby((l) => ({ ...l, rb: !myReady }));
    }
  };
  const again = () => {
    if (isHost) update((l) => ({ ...l, n: 0, ra: false, rb: false }));
    else room?.send({ t: 'again' });
  };
  const share = async () => {
    const url = inviteLink(room!.code);
    try {
      if (navigator.share) await navigator.share({ title: 'Jogos IEQ — Arena do Bem contra o Mal', text: `Vem lutar comigo na Arena! Código da sala: ${room!.code}`, url });
      else throw new Error('no share');
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      } catch {
        /* the code is on screen anyway */
      }
    }
  };
  if (import.meta.env.DEV) (window as unknown as { __arenaRoom: unknown }).__arenaRoom = room;

  const open = status === 'open';
  if (room && open && lobby.n)
    return (
      <FightView
        key={lobby.n}
        hero={p1}
        foe={p2}
        level={0}
        diff={1}
        net={{ room, me }}
        stageId={lobby.st}
        onEnd={() => undefined}
        onRetry={again}
        onQuit={() => (leave(), onExit())}
      />
    );

  return (
    <div className="arena-bg flex h-full flex-col gap-2 overflow-y-auto p-2 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))]">
      <header className="flex items-center gap-2">
        <TopButton onClick={() => (leave(), onExit())} label="Voltar">
          <ArrowLeft size={18} />
        </TopButton>
        <h2 className="flex-1 text-lg leading-none text-[#ffe08a]">Luta online</h2>
        {room && open && (
          <span className="flex items-center gap-1.5 text-xs text-[#f4e4c0]/85">
            <Wifi size={14} className="text-[#8af06a]" aria-hidden /> {room.rtt ? `Sala ${room.code} · ${room.rtt} ms` : `Sala ${room.code}`}
          </span>
        )}
      </header>

      {!room && (
        <div className="m-auto flex w-full max-w-2xl flex-col gap-2">
          <p className="arena-panel p-2 text-center text-sm leading-snug">
            Lute contra um amigo, cada um no seu celular, com os 16 lutadores do modo online. Quem cria a sala é o P1; quem entra é o P2.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button onClick={host} className="rpg-wood flex flex-col items-center gap-1 p-3 text-lg">
              <Users size={22} aria-hidden /> Criar sala
              <span className="text-xs opacity-80">Você será o P1</span>
            </button>
            <div className="arena-panel flex flex-col gap-1.5 p-2">
              <span className="text-sm">Entrar numa sala (você será o P2)</span>
              <div className="flex gap-1.5">
                <input
                  value={code}
                  onChange={(e) => setCode(cleanCode(e.target.value))}
                  onKeyDown={(e) => e.key === 'Enter' && enter()}
                  placeholder="CÓDIGO"
                  aria-label="Código da sala"
                  maxLength={5}
                  className="min-w-0 flex-1 rounded-sm border-2 border-[#5b3a1e] bg-[#f4e4c0] px-2 py-1 text-center text-xl tracking-[0.3em] text-[#3a2414] uppercase"
                />
                <button onClick={enter} disabled={cleanCode(code).length !== 5} className={cx('rpg-wood px-3 text-base', cleanCode(code).length !== 5 && 'opacity-50')}>
                  Entrar
                </button>
              </div>
            </div>
          </div>
          {!hasTurn() && <p className="px-1 text-center text-xs opacity-70">Dica: se não conectar pelo 4G, tentem os dois no mesmo Wi‑Fi.</p>}
        </div>
      )}

      {room && !open && (
        <div className="arena-panel m-auto flex w-full max-w-md flex-col items-center gap-2 p-3 text-center">
          {status === 'error' || status === 'closed' ? (
            <>
              <WifiOff size={26} aria-hidden />
              <p className="text-base">{room.error || 'A conexão foi encerrada.'}</p>
              <button className="rpg-wood px-4 py-1.5 text-base" onClick={leave}>
                Voltar
              </button>
            </>
          ) : status === 'lost' ? (
            <p className="animate-pulse text-base">A conexão está instável... tentando continuar.</p>
          ) : isHost ? (
            <>
              <p className="text-sm">
                {status === 'waiting' ? (room.error ? `${room.error} Ele pode entrar de novo com o mesmo código:` : 'Sala criada! Passe este código para o seu amigo:') : 'Criando a sala...'}
              </p>
              {status === 'waiting' && (
                <>
                  <p className="rounded-sm bg-black/40 px-4 py-1 text-4xl tracking-[0.35em] text-[#ffe08a]" aria-label="Código da sala">
                    {room.code}
                  </p>
                  <button className="rpg-wood flex items-center gap-2 px-3 py-1.5 text-base" onClick={share}>
                    {copied ? <Check size={18} /> : navigator.share ? <Share2 size={18} /> : <Copy size={18} />} {copied ? 'Link copiado!' : 'Enviar convite'}
                  </button>
                  <p className="animate-pulse text-sm">Esperando o adversário entrar...</p>
                </>
              )}
            </>
          ) : (
            <p className="animate-pulse text-base">Entrando na sala {room.code}...</p>
          )}
        </div>
      )}

      {room && open && <SelectGrid p1={p1} p2={p2} lobby={lobby} me={me} onPick={pick} onReady={toggleReady} myReady={myReady} theirReady={theirReady} />}
    </div>
  );
}

/**
 * The selection screen: P1's fighter on the left, the grid of portraits in the middle with both
 * players' cursors, P2's fighter on the right. Arrow keys move this phone's cursor, Enter confirms.
 */
function SelectGrid({ p1, p2, lobby, me, onPick, onReady, myReady, theirReady }: { p1: Fighter; p2: Fighter; lobby: Lobby; me: Side; onPick: (f: Fighter) => void; onReady: () => void; myReady: boolean; theirReady: boolean }) {
  const mine = me === 'a' ? p1 : p2;
  const keys = useRef({ onPick, onReady, mine, myReady });
  keys.current = { onPick, onReady, mine, myReady };
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const { onPick, onReady, mine, myReady } = keys.current;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        return onReady();
      }
      if (myReady) return;
      const i = ONLINE.findIndex((f) => f.id === mine.id);
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key];
      if (d === undefined) return;
      e.preventDefault();
      onPick(ONLINE[(i + d + ONLINE.length) % ONLINE.length]);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-1.5">
      <h3 className="arena-select-title text-center text-lg leading-none text-[#ffe08a] short:text-base">Escolha o seu lutador</h3>
      <div className="flex min-h-0 w-full flex-1 items-stretch justify-center gap-2 portrait:flex-none portrait:flex-wrap portrait:gap-6">
        <Champion f={p1} player="P1" ready={lobby.ra} you={me === 'a'} />
        <div className="arena-grid grid shrink-0 self-center portrait:order-3 portrait:w-full" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }} role="radiogroup" aria-label="Lutadores">
          {ONLINE.map((f) => {
            const a = f.id === p1.id;
            const b = f.id === p2.id;
            return (
              <button
                key={f.id}
                role="radio"
                aria-checked={f.id === mine.id}
                aria-label={f.name}
                onClick={() => onPick(f)}
                className={cx('arena-tile', a && 'arena-tile-p1', b && 'arena-tile-p2', a && b && 'arena-tile-both', ((a && lobby.ra) || (b && lobby.rb)) && 'arena-tile-lock')}
              >
                <PortraitTile f={f} />
                {a && <span className="arena-tile-tag arena-tag-p1">P1</span>}
                {b && <span className="arena-tile-tag arena-tag-p2">P2</span>}
              </button>
            );
          })}
        </div>
        <Champion f={p2} player="P2" ready={lobby.rb} you={me === 'b'} right />
      </div>
      <div className="flex w-full max-w-xl items-center gap-2">
        <p className="min-w-0 flex-1 text-xs leading-snug text-[#f4e4c0]/85">
          <Zap size={11} className="mr-1 inline text-[#ffe08a]" aria-hidden />
          <span className="text-[#ffe08a]">{mine.special.name}:</span> {mine.ability}
        </p>
        <button onClick={onReady} className={cx('rpg-wood rpg-plaque shrink-0 px-4 py-1.5 text-base', !myReady && 'arena-cta')}>
          {myReady ? (theirReady ? 'Começando...' : 'Cancelar') : 'Pronto!'}
        </button>
      </div>
      <p className="text-[11px] text-[#f4e4c0]/60">{myReady ? (theirReady ? 'Os dois estão prontos! O cenário é sorteado.' : 'Esperando o outro jogador...') : theirReady ? 'O outro jogador já escolheu.' : 'Toque num lutador e depois em Pronto.'}</p>
    </div>
  );
}

/** The chosen fighter in full, beside the grid. */
function Champion({ f, player, ready, you, right = false }: { f: Fighter; player: 'P1' | 'P2'; ready: boolean; you: boolean; right?: boolean }) {
  return (
    <div className={cx('arena-champ flex w-32 shrink-0 flex-col items-center justify-end sm:w-44', right && 'arena-champ-r')}>
      <span className={cx('arena-player text-xl leading-none', player === 'P1' ? 'text-[#ff6a5a]' : 'text-[#5ab0ff]')}>
        {player}
        {you && <span className="ml-1 align-middle text-[10px] text-[#f4e4c0]/80">(você)</span>}
      </span>
      <Sprite key={f.id + ready} f={f} anim={ready ? 'victory' : 'brave'} left={right} className="arena-pop h-36 w-auto short:h-32 sm:h-44" />
      <span className="w-full text-center text-sm leading-tight">{f.name}</span>
      <span className="w-full truncate text-center text-[10px] leading-tight text-[#f4e4c0]/65">{f.title}</span>
      {ready && (
        <span className="mt-0.5 flex items-center gap-0.5 text-[11px] text-[#8af06a]">
          <Check size={12} aria-hidden /> Pronto
        </span>
      )}
    </div>
  );
}
