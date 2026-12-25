/**
 * Luta online: two phones, one room. The host creates the room and chooses whether it fights for
 * the good or the evil side; the guest gets the other side (the rule of the arena holds online
 * too: good only fights evil). Each one picks a fighter of its side and taps "Pronto"; the host
 * starts the fight when both are ready. The host keeps the lobby state and sends it whole.
 */
import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Copy, Share2, Users, Wifi, WifiOff } from 'lucide-react';
import { engine } from '../../audio/engine';
import { cleanCode, newCode, Room, hasTurn } from '../../net/room';
import { cx, Segmented } from '../../ui/kit';
import { useMsg, useRoomStatus } from '../david/coop/link';
import { BOSS, EVIL, GOOD, STAGE_NAMES, assertMatch, type Fighter } from './fighters';
import { FightView, SideTag, Sprite, TopButton } from './Arena';
import { warmSheet } from './px/sheet';
import { ARENA_PREFIX, ARENA_V, type Side } from './net';

const EVIL_ALL = [...EVIL, BOSS];
const byId = (id: string) => [...GOOD, ...EVIL_ALL].find((f) => f.id === id);

/** Code from an invite link (?luta=CODE), read once. */
export const arenaInvite = () => cleanCode(new URLSearchParams(location.search).get('luta') ?? '');
const inviteLink = (code: string) => `${location.origin}${location.pathname}?luta=${code}`;

/** Lobby kept by the host: its side, both picks, who is ready and the fight number (0 = lobby). */
interface Lobby {
  hs: Side;
  pa: string;
  pb: string;
  ra: boolean;
  rb: boolean;
  n: number;
}
const START: Lobby = { hs: 'a', pa: GOOD[0].id, pb: EVIL[0].id, ra: false, rb: false, n: 0 };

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
  const me: Side = isHost ? lobby.hs : lobby.hs === 'a' ? 'b' : 'a';

  // Host: change the lobby and send it to the guest.
  const update = (fn: (l: Lobby) => Lobby) => {
    setLobby((l) => {
      const n = fn(l);
      room?.send({ t: 'lobby', ...n });
      return n;
    });
  };
  // A fresh connection gets the whole lobby.
  useEffect(() => {
    if (isHost && status === 'open') room!.send({ t: 'lobby', ...lobby });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, isHost]);
  useMsg(room && !isHost ? room : null, 'lobby', (m) => setLobby({ hs: m.hs as Side, pa: m.pa as string, pb: m.pb as string, ra: !!m.ra, rb: !!m.rb, n: m.n as number }));
  // Guest → host: a pick, ready, or a rematch request.
  useMsg(isHost ? room : null, 'pick', (m) => {
    const id = m.id as string;
    const f = byId(id);
    const side: Side = lobby.hs === 'a' ? 'b' : 'a';
    if (!f || (side === 'a') !== (f.side === 'bem')) return;
    update((l) => ({ ...l, [side === 'a' ? 'pa' : 'pb']: id, [side === 'a' ? 'ra' : 'rb']: false }));
  });
  useMsg(isHost ? room : null, 'ready', (m) => {
    const side = lobby.hs === 'a' ? 'rb' : 'ra';
    update((l) => ({ ...l, [side]: !!m.on }));
  });
  useMsg(isHost ? room : null, 'again', () => update((l) => ({ ...l, n: 0, ra: false, rb: false })));

  // Host starts the fight when both are ready (the rule is checked once more).
  useEffect(() => {
    if (!isHost || lobby.n || !lobby.ra || !lobby.rb) return;
    const a = byId(lobby.pa);
    const b = byId(lobby.pb);
    if (!a || !b) return;
    try {
      assertMatch(a, b);
    } catch {
      return;
    }
    update((l) => ({ ...l, n: Date.now() % 1_000_000 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lobby, isHost]);

  const hero = byId(lobby.pa) ?? GOOD[0];
  const foe = byId(lobby.pb) ?? EVIL[0];
  useEffect(() => {
    warmSheet(hero.id);
    warmSheet(foe.id);
  }, [hero, foe]);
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
  const pick = (f: Fighter) => {
    engine.drum('hat', 0, 0.7);
    if (isHost) update((l) => ({ ...l, [me === 'a' ? 'pa' : 'pb']: f.id, [me === 'a' ? 'ra' : 'rb']: false }));
    else {
      room?.send({ t: 'pick', id: f.id });
      setLobby((l) => ({ ...l, [me === 'a' ? 'pa' : 'pb']: f.id, [me === 'a' ? 'ra' : 'rb']: false }));
    }
  };
  const myReady = me === 'a' ? lobby.ra : lobby.rb;
  const theirReady = me === 'a' ? lobby.rb : lobby.ra;
  const toggleReady = () => {
    engine.drum('clap', 0, 0.8);
    if (isHost) update((l) => ({ ...l, [me === 'a' ? 'ra' : 'rb']: !myReady }));
    else {
      room?.send({ t: 'ready', on: !myReady });
      setLobby((l) => ({ ...l, [me === 'a' ? 'ra' : 'rb']: !myReady }));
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
        hero={hero}
        foe={foe}
        level={0}
        diff={1}
        net={{ room, me }}
        onEnd={() => undefined}
        onRetry={again}
        onQuit={() => (leave(), onExit())}
      />
    );

  const mine = me === 'a' ? GOOD : EVIL_ALL;
  const myPick = me === 'a' ? hero : foe;
  const theirPick = me === 'a' ? foe : hero;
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
            Lute contra um amigo, cada um no seu celular. Quem cria a sala escolhe o lado: um luta pelo bem e o outro pelo mal.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button onClick={host} className="rpg-wood flex flex-col items-center gap-1 p-3 text-lg">
              <Users size={22} aria-hidden /> Criar sala
              <span className="text-xs opacity-80">Você escolhe o lado</span>
            </button>
            <div className="arena-panel flex flex-col gap-1.5 p-2">
              <span className="text-sm">Entrar numa sala</span>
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
              <p className="text-sm">{status === 'waiting' ? 'Sala criada! Passe este código para o seu amigo:' : 'Criando a sala...'}</p>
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

      {room && open && (
        <div className="flex min-h-0 flex-1 flex-col gap-2 sm:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">Você luta pelo</span>
              {isHost ? (
                <Segmented
                  className="w-40 shrink-0"
                  label="Seu lado"
                  value={lobby.hs}
                  onChange={(v) => update((l) => ({ ...l, hs: v, ra: false, rb: false }))}
                  options={[
                    { value: 'a' as Side, label: 'Bem' },
                    { value: 'b' as Side, label: 'Mal' },
                  ]}
                />
              ) : (
                <SideTag side={me === 'a' ? 'bem' : 'mal'} />
              )}
              {!isHost && <span className="text-xs text-[#f4e4c0]/70">Quem criou a sala escolhe o lado.</span>}
            </div>
            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-5" role="radiogroup" aria-label="Escolha o seu lutador">
              {mine.map((f) => (
                <button
                  key={f.id}
                  role="radio"
                  aria-checked={f.id === myPick.id}
                  onClick={() => pick(f)}
                  className={cx('arena-card flex flex-col items-center gap-0.5 p-1', f.id === myPick.id && 'arena-card-on', f.boss && 'arena-foe-boss')}
                >
                  <Sprite f={f} still={f.id !== myPick.id} anim={f.id === myPick.id ? 'brave' : 'idle'} className="h-11 w-auto short:h-9" left={me === 'b'} />
                  <span className="w-full truncate text-center text-[11px] leading-none">{f.name}</span>
                </button>
              ))}
            </div>
          </div>
          <aside className="arena-panel flex w-full flex-col gap-2 p-2 sm:w-[44%] sm:max-w-sm">
            <p className="text-center text-xs text-[#ffe08a]">{`Arena: ${STAGE_NAMES[foe.stage ?? 'sombras']}`}</p>
            <div className="flex items-end justify-center gap-3">
              <Pick f={hero} label={me === 'a' ? 'Você' : 'Adversário'} ready={lobby.ra} />
              <span className="arena-vs pb-8 text-3xl">VS</span>
              <Pick f={foe} label={me === 'b' ? 'Você' : 'Adversário'} ready={lobby.rb} left />
            </div>
            <p className="text-center text-xs leading-snug text-[#f4e4c0]/80">
              {theirReady ? `O adversário está pronto com ${theirPick.name}.` : 'O adversário ainda está escolhendo.'}
            </p>
            <button onClick={toggleReady} className={cx('rpg-wood rpg-plaque mt-auto py-2 text-lg', !myReady && 'arena-cta')}>
              {myReady ? 'Esperando o adversário... (cancelar)' : 'Pronto!'}
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}

function Pick({ f, label, ready, left = false }: { f: Fighter; label: string; ready: boolean; left?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col items-center">
      <span className="text-[11px] text-[#f4e4c0]/70">{label}</span>
      <Sprite key={f.id} f={f} anim="brave" left={left} className="arena-pop h-24 w-auto short:h-16" />
      <span className="max-w-28 truncate text-base leading-none">{f.name}</span>
      <span className="mt-0.5 flex items-center gap-1">
        <SideTag side={f.side} />
        {ready && (
          <span className="flex items-center gap-0.5 text-[11px] text-[#8af06a]">
            <Check size={12} aria-hidden /> Pronto
          </span>
        )}
      </span>
    </div>
  );
}
