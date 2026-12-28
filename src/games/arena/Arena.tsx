/**
 * Arena do Bem contra o Mal: an arcade fighting tournament inside Guardiões da Palavra. The player
 * picks a hero of the good; the tournament puts only villains in front of them, ending with the
 * final boss. Screens: title, fighter select, tournament tower, fight, champion.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BookOpen, Lock, Shield, Swords, Users, WifiOff, X, Zap } from 'lucide-react';
import { engine } from '../../audio/engine';
import { get, set, submitScore, useStore } from '../../store';
import { cx, Segmented, useMedia } from '../../ui/kit';
import { PixelTitle } from '../../ui/PixelTitle';
import { enterFullscreen } from '../../ui/fullscreen';
import { useBgm } from '../bgm';
import { useStage } from '../pixel/stage';
import { WinScene } from '../pixel/WinScene';
import { ALL, BOSS, buildTournament, EVIL, GOOD, LADDER, STAGE_NAMES, assertMatch, type Fighter, type StageId } from './fighters';
import { Fight, noInput, ROUNDS_TO_WIN, SPECIAL_COST, type FightEvent, type FState, type Input } from './engine';
import { drawDarken, drawEffects, drawFighter, drawPops, drawStage, pixelSheet } from './draw';
import { loadSfx, play } from './sfx';
import { hasGL, keepOnly, loadSheet, picture } from './hd/assets';
import { FightScene } from './hd/scene';
import { movesOf } from './moves';
import { kitOf, specOf } from './kits';
import { UI_CELL, useArt } from './hd/ui';
import { sheetFor, warmSheet } from './px/sheet';
import { ANIM_DEFS, type AnimName } from './px/anims';
import type { Room } from '../../net/room';
import { useMsg, useRoomStatus } from '../david/coop/link';
import { packInput, Playback, RemotePad, Snapper, type Side, type Snap } from './net';
import { Online, arenaInvite } from './Online';
import { STORY_SEEN, Story } from './Story';

type Screen = 'story' | 'title' | 'select' | 'ladder' | 'fight' | 'champion' | 'online';

export default function Arena({ onBack }: { onBack: () => void }) {
  // An invite link (?luta=CODE) opens the online mode ready to join.
  const [invite] = useState(arenaInvite);
  // The story plays the first time the Arena opens (an invite goes straight to the room).
  const [screen, setScreen] = useState<Screen>(() => (invite ? 'online' : seenStory() ? 'title' : 'story'));
  const [hero, setHero] = useState<Fighter>(GOOD[0]);
  const [foes, setFoes] = useState<Fighter[]>([]);
  const [idx, setIdx] = useState(0);
  const diff = useStore((s) => s.storyDiff);
  const foe = foes[idx];
  // The story has its own epic score (two CC0 orchestral pieces, see public/music/CREDITS.txt).
  useBgm(screen === 'story' ? 'epico' : screen === 'fight' ? (foe?.boss ? 'noite' : 'sansao') : screen === 'champion' || screen === 'online' ? null : 'davi', 1);

  const start = () => {
    const list = buildTournament(hero);
    setFoes(list);
    setIdx(0);
    setScreen('ladder');
    engine.sfx('power');
  };

  return createPortal(
    <div className="arena fixed inset-0 z-50 select-none overflow-hidden bg-[#0a0612] font-pixel text-white" role="dialog" aria-modal="true" aria-label="Arena do Bem contra o Mal">
      {screen === 'story' && <Story onDone={() => setScreen('title')} />}
      {screen === 'title' && (
        <Title
          onPlay={() => {
            enterFullscreen();
            setScreen('select');
          }}
          onOnline={() => {
            enterFullscreen();
            setScreen('online');
          }}
          onStory={() => setScreen('story')}
          onBack={onBack}
        />
      )}
      {screen === 'online' && <Online join={invite || undefined} onExit={() => setScreen('title')} />}
      {screen === 'select' && <Select hero={hero} setHero={setHero} diff={diff} onStart={start} onBack={() => setScreen('title')} />}
      {screen === 'ladder' && foe && <Ladder hero={hero} foes={foes} idx={idx} onFight={() => setScreen('fight')} onBack={() => setScreen('select')} />}
      {screen === 'fight' && foe && (
        <FightView
          key={`${idx}-${foe.id}`}
          hero={hero}
          foe={foe}
          level={idx}
          diff={diff}
          onEnd={(won) => {
            if (!won) return;
            submitScore('arena', idx + 1);
            if (foe.boss) setScreen('champion');
            else {
              setIdx(idx + 1);
              setScreen('ladder');
            }
          }}
          onRetry={() => setScreen('ladder')}
          onQuit={() => setScreen('select')}
        />
      )}
      {screen === 'champion' && <Champion hero={hero} onAgain={() => setScreen('select')} onBack={onBack} />}
    </div>,
    document.body,
  );
}

// ------------------------------------------------------------------ shared bits

/** Animated fighter: the photographed 3D frames, or the pixel sheet until they arrive. */
export function Sprite({ f, anim = 'idle', className, left = false, still = false }: { f: Fighter; anim?: 'idle' | 'victory' | 'brave' | 'special'; className?: string; left?: boolean; still?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const meta = sheetFor(f.id)?.meta;
  const big = meta ? meta.h / (112 * meta.res) : 1;
  const res = meta?.res ?? 1;
  const art = useArt(f.id, 'ui');
  const W = art ? Math.round(70 * UI_CELL.ppu) : Math.round(70 * big * res);
  const H = art ? Math.round(88 * UI_CELL.ppu) : Math.round(88 * big * res);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx || (!meta && !art)) return;
    const name: AnimName = anim === 'special' ? 'power' : anim === 'victory' ? 'win' : 'idle';
    const def = ANIM_DEFS[name];
    let i = 0;
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      if (art) {
        const c = UI_CELL;
        const k = still ? 0 : name === 'idle' ? i % 8 : Math.min(3, i % 8);
        const [col, row] = name === 'idle' ? [k, 0] : name === 'win' ? [k, 1] : [4, 1];
        ctx.save();
        if (left) {
          ctx.translate(W, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(art, col * c.size + (c.size - W) / 2, (row + 1) * c.size - H, W, H, 0, 0, W, H);
        ctx.restore();
        i++;
        return;
      }
      const sheet = pixelSheet(f, name);
      if (!sheet || !meta) return;
      const row = meta.anims[name].row;
      const k = still ? 0 : def.loop ? i % def.frames : Math.min(def.frames - 1, i % (def.frames + 4));
      ctx.save();
      if (left) {
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(sheet.img, k * meta.w + meta.ox - W / 2, row * meta.h + meta.oy - H + 2 * res, W, H, 0, 0, W, H);
      ctx.restore();
      i++;
    };
    draw();
    const id = window.setInterval(draw, still ? 500 : 1000 / def.fps);
    return () => window.clearInterval(id);
  }, [f, anim, left, still, meta, W, H, res, art]);
  return <canvas ref={ref} width={W} height={H} className={cx(!art && 'pixelated', className)} aria-hidden />;
}

/** Draws a fighter's head and shoulders, from the first idle frame, onto a square canvas. */
export function pixelPortrait(f: Fighter, c: HTMLCanvasElement) {
  const ctx = c.getContext('2d');
  const sheet = pixelSheet(f, 'idle');
  if (!ctx || !sheet) return;
  const { img, meta } = sheet;
  const big = meta.h / (112 * meta.res);
  const res = meta.res;
  // The body is about 70 units tall: take the top 30 units, centred on the head.
  const side = 32 * big * res;
  const sx = meta.ox - side / 2 + 2 * res;
  const sy = meta.anims.idle.row * meta.h + meta.oy - 76 * big * res;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, c.width, c.height);
}

export function SideTag({ side }: { side: 'bem' | 'mal' | 'livre' }) {
  if (side === 'livre') return null;
  return <span className={cx('arena-tag', side === 'bem' ? 'arena-tag-bem' : 'arena-tag-mal')}>{side === 'bem' ? 'Bem' : 'Mal'}</span>;
}

function Stat({ label, v }: { label: string; v: number }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-20 shrink-0 text-[#f4e4c0]/80">{label}</span>
      <span className="flex flex-1 gap-0.5" aria-label={`${label}: ${v} de 5`}>
        {[1, 2, 3, 4, 5].map((k) => (
          <span key={k} className={cx('h-2 flex-1 rounded-[1px]', k <= v ? 'bg-[#e8b830]' : 'bg-white/10')} />
        ))}
      </span>
    </div>
  );
}

export function TopButton({ onClick, label, children }: { onClick: () => void; label: string; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} className="rpg-wood rpg-text grid h-10 w-10 shrink-0 place-items-center">
      {children}
    </button>
  );
}

// ------------------------------------------------------------------ title

function seenStory() {
  try {
    return !!localStorage.getItem(STORY_SEEN);
  } catch {
    return true;
  }
}

function Title({ onPlay, onOnline, onStory, onBack }: { onPlay: () => void; onOnline: () => void; onStory: () => void; onBack: () => void }) {
  return (
    <div className="arena-bg flex h-full flex-col items-center justify-center gap-3 overflow-y-auto p-4">
      <div className="absolute left-[max(0.5rem,env(safe-area-inset-left))] top-2">
        <TopButton onClick={onBack} label="Voltar">
          <ArrowLeft size={18} />
        </TopButton>
      </div>
      <div className="flex items-end justify-center gap-2 sm:gap-6">
        <Sprite f={GOOD[0]} anim="brave" className="arena-hero-l h-24 w-auto short:h-16 sm:h-36" />
        <div className="w-[min(70vw,520px)]">
          <PixelTitle lines={[{ text: 'Arena do Bem' }, { text: 'contra o Mal', k: 1 }]} maxH={Math.min(120, window.innerHeight * 0.26)} sparkles />
        </div>
        <Sprite f={BOSS} anim="brave" left className="arena-hero-r h-24 w-auto short:h-16 sm:h-36" />
      </div>
      <p className="max-w-lg text-center text-sm leading-snug text-[#f4e4c0]/85 short:text-xs">
        Escolha um herói da Bíblia e enfrente os inimigos do bem até o rei das trevas. Aqui o bem só luta contra o mal.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button onClick={onPlay} className="rpg-wood rpg-plaque arena-cta px-8 py-2 text-xl">
          Jogar
        </button>
        <button onClick={onOnline} className="rpg-wood rpg-plaque flex items-center gap-2 px-5 py-2 text-lg">
          <Users size={18} aria-hidden /> Luta online
        </button>
        <button onClick={onStory} className="rpg-wood flex items-center gap-1.5 px-3 py-1.5 text-sm">
          <BookOpen size={15} aria-hidden /> História
        </button>
      </div>
      <p className="text-center text-[11px] text-white/50">“Não te deixes vencer do mal, mas vence o mal com o bem.” (Romanos 12:21)</p>
    </div>
  );
}

// ------------------------------------------------------------------ select

function Select({ hero, setHero, diff, onStart, onBack }: { hero: Fighter; setHero: (f: Fighter) => void; diff: number; onStart: () => void; onBack: () => void }) {
  const COLS = 7;
  const pick = (f: Fighter) => {
    if (f.id === hero.id) return;
    setHero(f);
    engine.drum('hat', 0, 0.7);
  };
  // Arrow keys move the cursor over the grid; Enter starts the tournament.
  const keys = useRef({ hero, pick, onStart });
  keys.current = { hero, pick, onStart };
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const { hero, pick, onStart } = keys.current;
      if (e.key === 'Enter') {
        e.preventDefault();
        return onStart();
      }
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key];
      if (d === undefined) return;
      e.preventDefault();
      const i = GOOD.findIndex((f) => f.id === hero.id);
      pick(GOOD[(i + d + GOOD.length) % GOOD.length]);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);
  return (
    <div className="arena-bg flex h-full flex-col gap-1.5 overflow-y-auto p-2 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))]">
      <header className="flex flex-wrap items-center gap-2">
        <TopButton onClick={onBack} label="Voltar">
          <ArrowLeft size={18} />
        </TopButton>
        <h2 className="arena-select-title flex-1 text-lg leading-none text-[#ffe08a]">Escolha o seu herói</h2>
        <Segmented
          className="w-56 shrink-0 portrait:w-full"
          label="Dificuldade"
          value={diff}
          onChange={(v) => set({ storyDiff: v })}
          options={[
            { value: 0, label: 'Fácil' },
            { value: 1, label: 'Normal' },
            { value: 2, label: 'Difícil' },
          ]}
        />
      </header>
      <div className="flex min-h-0 flex-1 items-stretch justify-center gap-2 portrait:flex-none portrait:flex-col portrait:items-center">
        <div className="arena-champ flex w-32 shrink-0 flex-col items-center justify-end sm:w-44">
          <span className="arena-player text-xl leading-none text-[#ff6a5a]">P1</span>
          <Sprite key={hero.id} f={hero} anim="special" className="arena-pop h-36 w-auto short:h-32 sm:h-44" />
          <span className="w-full text-center text-sm leading-tight">{hero.name}</span>
          <span className="w-full truncate text-center text-[10px] leading-tight text-[#f4e4c0]/65">{hero.title}</span>
          <SideTag side="bem" />
        </div>
        <div className="flex min-w-0 flex-col items-center justify-center gap-1.5">
          <div className="arena-grid arena-grid-w grid" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }} role="radiogroup" aria-label="Heróis do bem">
            {GOOD.map((f) => (
              <button
                key={f.id}
                role="radio"
                aria-checked={f.id === hero.id}
                aria-label={f.name}
                onClick={() => pick(f)}
                className={cx('arena-tile', f.id === hero.id && 'arena-tile-p1')}
              >
                <PortraitTile f={f} />
                {f.id === hero.id && <span className="arena-tile-tag arena-tag-p1">P1</span>}
              </button>
            ))}
          </div>
          <section className="flex items-center gap-1.5" aria-label="Adversários do mal">
            <Lock size={11} className="shrink-0 text-[#ff9a8a]" aria-hidden />
            <span className="text-[10px] leading-tight text-[#ff9a8a]">Adversários:</span>
            <div className="flex flex-wrap gap-0.5">
              {[...EVIL, BOSS].map((f) => (
                <span key={f.id} className={cx('arena-foe-mini', f.boss && 'arena-foe-boss')} title={f.name}>
                  <PortraitTile f={f} />
                </span>
              ))}
            </div>
          </section>
        </div>
        <aside className="arena-panel flex w-52 shrink-0 flex-col gap-1 overflow-y-auto p-2 sm:w-72 portrait:w-full portrait:max-w-md portrait:overflow-visible">
          <Stat label="Força" v={hero.forca} />
          <Stat label="Velocidade" v={hero.velocidade} />
          <Stat label="Resistência" v={hero.resistencia} />
          <Moves f={hero} />
          <p className="hidden text-[11px] leading-snug text-[#f4e4c0]/65 sm:block">{hero.bio}</p>
          <button onClick={onStart} className="rpg-wood rpg-plaque arena-cta sticky bottom-0 mt-auto py-1.5 text-base">
            Começar torneio
          </button>
        </aside>
      </div>
    </div>
  );
}

/** The powers of a fighter and how to call each; heroes with a kit have four. */
export function Moves({ f, full = false }: { f: Fighter; full?: boolean }) {
  const kit = kitOf(f.id);
  const row = (keys: string, name: string, text: string) => (
    <li key={name} className="leading-snug">
      <span className="arena-move mr-1">{keys}</span>
      <span className="text-[#ffe08a]">{name}</span>
      {(full || !kit) && <span className="block text-[11px] text-[#f4e4c0]/80">{text}</span>}
    </li>
  );
  return (
    <ul className="arena-moves grid gap-0.5 text-left text-xs">
      {kit && <li className="pb-0.5 text-[11px] leading-snug text-[#f4e4c0]/85">{kit.style}</li>}
      {row('⚡', f.special.name, f.ability)}
      {kit && row('▶ + ⚡', kit.f.name, kit.f.hint)}
      {kit && row('▼ + ⚡', kit.d.name, kit.d.hint)}
      {kit && row('⚡ 100%', kit.u.name, kit.u.hint)}
    </ul>
  );
}

/** Head-and-shoulders portrait of a fighter. */
export function PortraitTile({ f }: { f: Fighter }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const art = useArt(f.id, 'face');
  useEffect(() => {
    const c = ref.current;
    if (c && !art) pixelPortrait(f, c);
  }, [f, art]);
  if (art) return <img src={art.src} alt="" className="arena-face h-full w-full object-cover" draggable={false} />;
  return <canvas ref={ref} width={64} height={64} className="pixelated h-full w-full" aria-hidden />;
}

// ------------------------------------------------------------------ tournament tower

function Ladder({ hero, foes, idx, onFight, onBack }: { hero: Fighter; foes: Fighter[]; idx: number; onFight: () => void; onBack: () => void }) {
  const foe = foes[idx];
  // Draw both fighters' full sheets in the background while the player looks at the match.
  useEffect(() => {
    warmSheet(hero.id);
    warmSheet(foe.id);
    warmArt([hero.id, foe.id], foe.stage ?? 'sombras');
    void loadSfx();
  }, [hero, foe]);
  // The rule is checked again before the button even shows up.
  const ok = useMemo(() => {
    try {
      assertMatch(hero, foe);
      return true;
    } catch {
      return false;
    }
  }, [hero, foe]);
  return (
    <div className="arena-bg flex h-full gap-2 overflow-y-auto p-2 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] portrait:flex-col-reverse portrait:justify-end">
      <div className="absolute left-[max(0.5rem,env(safe-area-inset-left))] top-2 z-10">
        <TopButton onClick={onBack} label="Sair do torneio">
          <X size={18} />
        </TopButton>
      </div>
      <ol className="arena-panel flex w-40 shrink-0 flex-col-reverse gap-1 self-center p-1.5 pt-1 sm:w-48 portrait:w-full portrait:max-w-sm" aria-label="Torneio">
        {foes.map((f, i) => (
          <li key={f.id} className={cx('arena-rung flex items-center gap-1.5 px-1', i < idx && 'arena-rung-done', i === idx && 'arena-rung-now', f.boss && 'arena-rung-boss')}>
            <Sprite f={f} still className="h-8 w-auto" left />
            <span className="min-w-0 flex-1 truncate text-xs leading-tight">
              {f.name}
              <span className="block text-[10px] opacity-60">{f.boss ? 'Chefe final' : `Luta ${i + 1}`}</span>
            </span>
            {i < idx && <span className="text-[#8af06a]">✓</span>}
          </li>
        ))}
      </ol>
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-2 portrait:flex-none portrait:py-3">
        <p className="text-sm text-[#ffe08a]">{foe.boss ? 'Chefe final' : `Luta ${idx + 1} de ${foes.length}`} · {STAGE_NAMES[foe.stage ?? 'sombras']}</p>
        <div className="flex items-end justify-center gap-3 sm:gap-8">
          <div className="flex flex-col items-center">
            <Sprite f={hero} anim="brave" className="arena-hero-l h-28 w-auto short:h-20" />
            <span className="text-lg leading-none">{hero.name}</span>
            <SideTag side="bem" />
          </div>
          <span className="arena-vs pb-8 text-4xl">VS</span>
          <div className="flex flex-col items-center">
            <Sprite f={foe} anim="brave" left className="arena-hero-r h-28 w-auto short:h-20" />
            <span className="text-lg leading-none">{foe.name}</span>
            <SideTag side="mal" />
          </div>
        </div>
        <p className="max-w-md text-center text-xs leading-snug text-[#f4e4c0]/75">{foe.bio}</p>
        {ok ? (
          <button onClick={onFight} className="rpg-wood rpg-plaque arena-cta px-8 py-2 text-xl">
            <Swords size={18} className="mr-2 inline" aria-hidden />
            Lutar!
          </button>
        ) : (
          <p className="text-sm text-[#ff8a7a]">Combate inválido: os dois são do mesmo lado.</p>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ fight

const KEYS: Record<string, keyof Input> = {
  arrowleft: 'left',
  a: 'left',
  arrowright: 'right',
  d: 'right',
  arrowup: 'jump',
  w: 'jump',
  ' ': 'jump',
  arrowdown: 'block',
  s: 'block',
  j: 'light',
  z: 'light',
  k: 'heavy',
  x: 'heavy',
  l: 'special',
  c: 'special',
  i: 'dodge',
  shift: 'dodge',
};
const HELD: (keyof Input)[] = ['left', 'right', 'block'];

interface Hud {
  a: { hp: number; max: number; en: number; rounds: number };
  b: { hp: number; max: number; en: number; rounds: number };
  clock: number;
  banner: { text: string; sub?: string } | null;
  phase: string;
  result: 'win' | 'lose' | null;
}

/** Online fight: the room, which side this phone plays and whether it runs the fight (host). */
export interface NetFight {
  room: Room;
  me: Side;
}

/** Starts loading the 3D art of a fight ahead of time (nothing happens without WebGL2). */
export function warmArt(ids: string[], stage?: StageId) {
  if (!hasGL()) return;
  keepOnly(ids);
  for (const id of ids) void loadSheet(id);
  void picture('props');
  if (stage) for (const l of ['far', 'mid', 'floor']) void picture(`places/${stage}-${l}`);
}

/** The 3D view of a fight, on its own canvas inside `host`; null where the pixel art is used. */
function useScene(host: React.RefObject<HTMLDivElement | null>, a: string, b: string, stage: StageId) {
  const scene = useRef<FightScene | null>(null);
  useEffect(() => {
    if (!hasGL()) return;
    const cv = document.createElement('canvas');
    cv.className = 'absolute inset-0 h-full w-full';
    try {
      scene.current = new FightScene(cv, [a, b], stage);
      host.current!.append(cv);
    } catch {
      return;
    }
    return () => {
      scene.current?.dispose();
      scene.current = null;
      cv.remove();
    };
  }, [host, a, b, stage]);
  return scene;
}

export function FightView({
  hero,
  foe,
  level,
  diff,
  net,
  stageId,
  onEnd,
  onRetry,
  onQuit,
}: {
  hero: Fighter;
  foe: Fighter;
  level: number;
  diff: number;
  net?: NetFight;
  /** Stage of the fight (online it is drawn by lot); the foe's own stage otherwise. */
  stageId?: StageId;
  onEnd: (won: boolean) => void;
  onRetry: () => void;
  onQuit: () => void;
}) {
  const fight = useRef<Fight | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(hasGL);
  const waited = useRef(0);
  const isHost = net?.room.role === 'host';
  const isGuest = net?.room.role === 'guest';
  const me: Side = net?.me ?? 'a';
  const pad = useRef(new RemotePad());
  const snapper = useRef(new Snapper());
  const sentAt = useRef(0);
  const lastIn = useRef({ h: -1, at: 0 });
  const status = useRoomStatus(net?.room ?? null);
  const held = useRef<Record<string, boolean>>({});
  const edge = useRef<Partial<Input>>({});
  const [hud, setHud] = useState<Hud | null>(null);
  const [over, setOver] = useState<'win' | 'lose' | null>(null);
  const [paused, setPaused] = useState(false);
  const touch = useMedia('(pointer: coarse)');
  const stage: StageId = stageId ?? foe.stage ?? 'sombras';
  const scene = useScene(host, hero.id, foe.id, stage);
  const font = useMemo(() => getComputedStyle(document.documentElement).getPropertyValue('--font-pixel') || 'monospace', []);
  useEffect(() => void loadSfx(), []);
  /** Sounds of the fight: recorded blows and spells (sfx.ts), the bells of the rounds synthesised. */
  const sound = (e: FightEvent, s?: FState) => {
    const f = fight.current;
    const at = s && f ? s.x / f.w : 0.5;
    // Hit events name who was hit; the sound depends on who struck.
    const striker = s && f ? (s === f.a ? f.b : f.a) : null;
    const style = striker ? movesOf(striker.f.id).hit : 'punch';
    const mine = s ? specOf(s) : null;
    const supreme = s?.skill === 'u' ? kitOf(s.f.id)?.u : null;
    if (e === 'hit') {
      if (!play(style === 'blade' ? 'blade' : style === 'staff' ? 'thud' : 'punch', 0.9, at)) engine.drum('kick', 0, 0.9);
      if (style === 'claw') play('swing', 0.4, at);
    } else if (e === 'heavy') {
      if (!play('heavy', 1, at)) {
        engine.drum('kick', 0, 1);
        engine.fx('impact');
      }
      if (style === 'blade') play('clash', 0.5, at);
      else if (style === 'staff') play('thud', 0.7, at);
    } else if (e === 'block') {
      if (!play(style === 'blade' ? 'clash' : 'block', 0.8, at)) engine.drum('hat', 0, 1);
    } else if (e === 'swing') play('swing', 0.45, at);
    else if (e === 'hswing') play('whoosh', 0.55, at);
    else if (e === 'special' || e === 'super') {
      const cast = supreme?.cast ?? mine?.cast ?? [];
      cast.forEach((c, i) => play(c, i ? 0.7 : 1, at));
      if (e === 'super' && !supreme && !play('super', 0.9, at)) {
        engine.fx('riser');
        engine.fx('thunder');
      }
      if (!cast.length) engine.sfx('power');
    } else if (e === 'sphit') {
      const hit = supreme?.end ?? mine?.impact ?? [];
      if (!hit.length || !hit.map((c, i) => play(c, i ? 0.7 : 1, at)).some(Boolean)) engine.drum('kick', 0, 1);
    } else if (e === 'cine') supreme?.tick.forEach((c, i) => play(c, i ? 0.6 : 0.9, at));
    else if (e === 'reflect') play('shield', 0.9, at);
    else if (e === 'counter') play('holy', 0.9, at);
    else if (e === 'ko') {
      if (!play('ko', 1, 0.5)) {
        engine.drum('crash', 0, 1);
        engine.fx('subdrop');
      }
    } else if (e === 'round') engine.playNote(64, 'bell', 0, 0.3);
    else if (e === 'fight') {
      engine.drum('clap', 0, 1);
      engine.playNote(71, 'bell', 0, 0.35);
    } else if (e === 'dodge') {
      if (!play('dodge', 0.7, at)) engine.sfx('jump');
    } else if (e === 'jump') play('dodge', 0.25, at);
    else if (e === 'land') play('land', 0.5, at);
    else if (e === 'time') engine.playNote(57, 'bell', 0, 0.3);
  };
  const playback = useRef<Playback | null>(null);
  if (isGuest && !playback.current) playback.current = new Playback((e, side) => sound(e, side && fight.current ? fight.current[side] : undefined));
  // Host: the guest's buttons. Guest: the host's snapshots.
  useMsg(isHost ? net!.room : null, 'in', (m) => pad.current.set(m.h as number, m.e as number));
  useMsg(isGuest ? net!.room : null, 's', (m) => playback.current?.push(m as unknown as Snap));
  const cv = useStage((ctx, w, dt, t) => {
    if (!fight.current)
      fight.current = new Fight(
        hero,
        foe,
        w,
        level,
        diff,
        isHost
          ? (e, s) => {
              sound(e);
              snapper.current.event(fight.current, e, s);
            }
          : isGuest
            ? () => undefined
            : sound,
        { pvp: !!net },
      );
    const f = fight.current;
    if (import.meta.env.DEV) (window as unknown as { __fight: Fight }).__fight = f;
    if (f.w !== w) f.resize(w);
    const inp = noInput();
    for (const k of HELD) inp[k] = !!held.current[k];
    Object.assign(inp, edge.current);
    edge.current = {};
    // The 3D art is shown as soon as it is on the graphics card; a fight alone waits for it a little.
    const sc = scene.current;
    const hd = !!sc && sc.warm();
    if (loading) {
      waited.current += dt;
      if (!sc || hd || sc.settled || waited.current > (net ? 3 : 12)) setLoading(false);
    }
    if (!net) {
      if (!paused && !loading) f.update(dt, inp);
    } else if (isHost) {
      const other = pad.current.take();
      if (me === 'a') f.update(dt, inp, other);
      else f.update(dt, other, inp);
      const now = performance.now();
      // Up to 30 snapshots a second, and only when the previous ones have gone out (no queue builds up).
      if (now - sentAt.current > 32 && !net.room.congested) {
        sentAt.current = now;
        net.room.send(snapper.current.take(f, now / 1000) as unknown as { t: string });
      }
    } else {
      // Guest: send the buttons when they change (and a heartbeat), then show the host's fight.
      const h = packInput(inp) & 0b111;
      const e = packInput(inp) & ~0b111;
      const now = performance.now();
      if (e || h !== lastIn.current.h || now - lastIn.current.at > 120) {
        lastIn.current = { h, at: now };
        net.room.send({ t: 'in', h, e });
      }
      playback.current!.step(f, dt);
    }
    if (hd) {
      const cam = sc.draw(f, w, t, paused || loading ? 0 : dt, dt * 1000, w < 300);
      ctx.clearRect(0, 0, w, 180);
      drawPops(ctx, f, font, (x, y) => [Math.max(24, Math.min(w - 24, (x - cam.x) * cam.z + w / 2)), Math.max(34, (y - cam.y) * cam.z + 90)]);
      return;
    }
    ctx.save();
    if (f.shake > 0) ctx.translate((Math.random() - 0.5) * f.shake, (Math.random() - 0.5) * f.shake);
    drawStage(ctx, w, stage, t, Math.max(-1, Math.min(1, ((f.a.x + f.b.x) / 2 / w - 0.5) * 2)));
    drawDarken(ctx, f, w);
    const order = [f.a, f.b].sort((x, y) => (x.mode === 'attack' || x.mode === 'special' ? 1 : 0) - (y.mode === 'attack' || y.mode === 'special' ? 1 : 0));
    for (const s of order) drawFighter(ctx, f, s, t);
    drawEffects(ctx, f, t);
    drawPops(ctx, f, font);
    ctx.restore();
    if (f.screenFlash > 0) {
      ctx.globalAlpha = Math.min(0.85, f.screenFlash);
      ctx.fillStyle = f.screenColor;
      ctx.fillRect(0, 0, w, 180);
      ctx.globalAlpha = 1;
    }
  });
  // The HUD reads the engine a dozen times a second.
  useEffect(() => {
    const id = window.setInterval(() => {
      const f = fight.current;
      if (!f) return;
      setHud({
        a: { hp: f.a.hp, max: f.a.max, en: f.a.en, rounds: f.a.rounds },
        b: { hp: f.b.hp, max: f.b.max, en: f.b.en, rounds: f.b.rounds },
        clock: Math.max(0, Math.ceil(f.clock)),
        banner: f.banner && f.banner.t < 2.4 ? { text: f.banner.text, sub: f.banner.sub } : null,
        phase: f.phase,
        result: f.result,
      });
      if (f.phase === 'over' && f.phaseT > 2.2 && !over) {
        // Online, the result is from this phone's side.
        const won = net ? f.winner === (me === 'a' ? f.a : f.b) : f.result === 'win';
        setOver(won ? 'win' : 'lose');
        engine.sfx(won ? 'yay' : 'sad');
      }
    }, 80);
    return () => window.clearInterval(id);
  }, [over, net, me]);
  // Keyboard.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return setPaused((p) => !p);
      const k = KEYS[e.key.toLowerCase()];
      if (!k) return;
      e.preventDefault();
      if (HELD.includes(k)) held.current[k] = true;
      else if (!e.repeat) edge.current[k] = true;
    };
    const up = (e: KeyboardEvent) => {
      const k = KEYS[e.key.toLowerCase()];
      if (k) held.current[k] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);
  const press = (k: keyof Input, on: boolean) => {
    if (HELD.includes(k)) held.current[k] = on;
    else if (on) edge.current[k] = true;
  };
  const mine = hud ? hud[me] : null;
  const ready = (mine?.en ?? 0) >= SPECIAL_COST;
  const full = (mine?.en ?? 0) >= 100;
  const foeName = me === 'a' ? foe.name : hero.name;
  const myName = me === 'a' ? hero.name : foe.name;

  return (
    <>
      <div className="arena-view">
        <div ref={host} className="absolute inset-0" aria-hidden />
        <canvas ref={cv} className="pixelated absolute inset-0 h-full w-full" aria-hidden />
        {loading && (
          <div className="absolute inset-0 grid place-items-center bg-[#0a0612]" role="status">
            <p className="animate-pulse text-lg text-[#ffe08a]">Preparando a arena...</p>
          </div>
        )}
      </div>
      {hud && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-2 px-[max(3.25rem,calc(env(safe-area-inset-left)+2.75rem))] pt-1.5">
          <Bar f={hero} s={hud.a} you={net && me === 'a'} />
          <div className="arena-clock grid h-9 w-11 shrink-0 place-items-center text-xl tabular-nums" aria-label={`Tempo: ${hud.clock}`}>
            {hud.clock}
          </div>
          <Bar f={foe} s={hud.b} right you={net && me === 'b'} />
        </div>
      )}
      <div className="absolute left-[max(0.5rem,env(safe-area-inset-left))] top-1.5 z-10">
        <TopButton onClick={() => setPaused(true)} label={net ? 'Menu' : 'Pausar'}>
          <span className="text-base leading-none">{net ? '☰' : 'II'}</span>
        </TopButton>
      </div>
      {hud?.banner && !over && (
        <div key={hud.banner.text} className="arena-banner pointer-events-none absolute inset-x-0 top-[34%] flex flex-col items-center">
          <PixelTitle lines={[{ text: hud.banner.text, k: 2 }]} maxH={Math.min(90, window.innerHeight * 0.2)} animate={false} />
          {hud.banner.sub && <p className="mt-1 text-sm text-[#ffe9c0] drop-shadow-[0_2px_0_#000]">{hud.banner.sub}</p>}
        </div>
      )}
      {!over && (
        <>
          <div className="arena-under">
            <Moves f={me === 'a' ? hero : foe} />
          </div>
          <Pad touch={touch} press={press} ready={ready} full={full} />
        </>
      )}
      {paused && !over && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-black/60 p-4 backdrop-blur-[2px]">
          <div className="rpg-frame rpg-text retry-card flex w-full max-w-sm flex-col gap-2 p-3 text-center">
            <p className="text-xl">{net ? 'Luta online' : 'Pausa'}</p>
            {net && <p className="text-xs leading-snug">A luta continua enquanto este menu está aberto.</p>}
            <div className="grid max-h-[46dvh] gap-2 overflow-y-auto">
              <Moves f={me === 'a' ? hero : foe} full />
              <Controls />
            </div>
            <button className="rpg-wood py-2 text-lg" onClick={() => setPaused(false)}>
              {net ? 'Voltar para a luta' : 'Continuar'}
            </button>
            <button className="rpg-wood py-1.5 text-sm" onClick={onQuit}>
              {net ? 'Sair da sala' : 'Sair do torneio'}
            </button>
          </div>
        </div>
      )}
      {net && status !== 'open' && (
        <div className="absolute inset-x-0 top-14 z-20 flex justify-center px-4">
          <div className="rpg-frame rpg-text flex max-w-sm flex-col items-center gap-1.5 p-2 text-center">
            <WifiOff size={20} aria-hidden />
            <p className="text-sm leading-snug">{status === 'lost' ? 'A conexão está instável... tentando continuar.' : net.room.error || 'A conexão foi encerrada.'}</p>
            {status !== 'lost' && (
              <button className="rpg-wood px-4 py-1.5 text-sm" onClick={onQuit}>
                Voltar
              </button>
            )}
          </div>
        </div>
      )}
      {over && net && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-black/55 p-4 backdrop-blur-[2px]">
          <div className="rpg-frame rpg-text retry-card flex w-full max-w-sm flex-col items-center gap-2 p-3 text-center">
            <p className={cx('text-2xl', over === 'win' ? 'text-[#3a6a2a]' : 'text-[#a8321f]')}>{over === 'win' ? 'Vitória!' : 'Derrota'}</p>
            <p className="text-sm leading-snug">{over === 'win' ? `${myName} venceu ${foeName}. Boa luta!` : `${foeName} venceu desta vez. Peça uma revanche!`}</p>
            <button className="rpg-wood w-full py-2 text-lg" onClick={onRetry}>
              Revanche
            </button>
            <button className="rpg-wood w-full py-1.5 text-sm" onClick={onQuit}>
              Sair da sala
            </button>
          </div>
        </div>
      )}
      {over && !net && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-black/55 p-4 backdrop-blur-[2px]">
          <div className="rpg-frame rpg-text retry-card flex w-full max-w-sm flex-col items-center gap-2 p-3 text-center">
            {over === 'win' ? (
              <>
                <p className="text-2xl text-[#3a6a2a]">Vitória!</p>
                <p className="text-sm leading-snug">
                  {`${hero.name} venceu ${foe.name}.`} {foe.boss ? 'As trevas não prevaleceram contra a luz!' : 'O próximo adversário espera no torneio.'}
                </p>
                <button className="rpg-wood w-full py-2 text-lg" onClick={() => onEnd(true)}>
                  {foe.boss ? 'Ver a vitória final' : 'Próxima luta'}
                </button>
              </>
            ) : (
              <>
                <p className="text-2xl text-[#a8321f]">Derrota</p>
                <p className="text-sm leading-snug">
                  {`${foe.name} venceu desta vez.`} Dica: segure Defesa quando o adversário atacar e responda logo depois. Guarde a energia cheia para o golpe supremo.
                </p>
                <button className="rpg-wood w-full py-2 text-lg" onClick={onRetry}>
                  Tentar de novo
                </button>
                <button className="rpg-wood w-full py-1.5 text-sm" onClick={onQuit}>
                  Sair do torneio
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Bar({ f, s, right = false, you = false }: { f: Fighter; s: Hud['a']; right?: boolean; you?: boolean }) {
  const hp = Math.max(0, s.hp / s.max);
  const en = s.en / 100;
  return (
    <div className={cx('flex min-w-0 flex-1 flex-col gap-0.5', right && 'items-end')}>
      <span className={cx('flex items-center gap-1 text-xs leading-none drop-shadow-[0_1px_0_#000]', right && 'flex-row-reverse')}>
        <span className="truncate">{f.name}</span>
        <SideTag side={f.side} />
        {you && <span className="rounded-sm bg-[#ffe08a] px-1 text-[10px] leading-tight text-[#2a1a10]">Você</span>}
        <span className="flex gap-0.5" aria-label={`Rounds vencidos: ${s.rounds}`}>
          {Array.from({ length: ROUNDS_TO_WIN }, (_, k) => (
            <span key={k} className={cx('arena-pip', k < s.rounds && 'arena-pip-on')} />
          ))}
        </span>
      </span>
      <div className={cx('arena-hp', right && 'arena-hp-r')} role="meter" aria-label={`Vida de ${f.name}`} aria-valuenow={Math.round(hp * 100)} aria-valuemin={0} aria-valuemax={100}>
        <span className="arena-hp-trail" style={{ width: `${hp * 100}%` }} />
        <span className={cx('arena-hp-fill', hp < 0.3 && 'arena-hp-low')} style={{ width: `${hp * 100}%` }} />
      </div>
      <div className={cx('arena-en', right && 'arena-hp-r', en >= 1 && 'arena-en-full')} aria-label={`Energia de ${f.name}`}>
        <span style={{ width: `${en * 100}%` }} />
        <i style={{ left: right ? `${100 - SPECIAL_COST}%` : `${SPECIAL_COST}%` }} />
      </div>
    </div>
  );
}

/** On-screen buttons on phones and tablets; a short key guide on computers. */
function Pad({ touch, press, ready, full }: { touch: boolean; press: (k: keyof Input, on: boolean) => void; ready: boolean; full: boolean }) {
  if (!touch)
    return (
      <p className="pointer-events-none absolute inset-x-0 bottom-1 text-center text-[10px] text-white/55">
        ← → mover · ↑ pular · ↓ defender · J leve · K forte · L especial · Shift esquiva · Esc pausa
      </p>
    );
  const btn = (k: keyof Input, label: ReactNode, cls: string, aria: string) => (
    <button
      aria-label={aria}
      className={cx('arena-btn grid touch-none place-items-center', cls)}
      onPointerDown={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        press(k, true);
      }}
      onPointerUp={() => press(k, false)}
      onPointerCancel={() => press(k, false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );
  return (
    <>
      <Joystick press={press} />
      <div className="arena-pad absolute bottom-3 right-[max(0.75rem,env(safe-area-inset-right))] grid grid-cols-3 grid-rows-2 gap-1.5">
        {btn('dodge', 'Esquiva', 'col-start-1 row-start-1 h-11 w-16 text-[10px]', 'Esquivar')}
        {btn('special', <Zap size={20} />, cx('col-start-2 row-start-1 h-12 w-14', ready ? 'arena-btn-ready' : 'opacity-50', full && 'arena-btn-full'), 'Golpe especial')}
        {btn('heavy', 'Forte', 'col-start-3 row-start-1 h-12 w-14 text-xs arena-btn-heavy', 'Golpe forte')}
        {btn('block', <Shield size={18} />, 'col-start-1 row-start-2 h-12 w-16', 'Defender')}
        {btn('light', 'Leve', 'col-start-2 col-span-2 row-start-2 h-12 text-sm arena-btn-light', 'Golpe leve')}
      </div>
    </>
  );
}

/**
 * Virtual joystick for phones: drag the knob sideways to walk, up to jump and down to block.
 * The knob follows the finger (up to the rim) and springs back when released.
 */
function Joystick({ press }: { press: (k: keyof Input, on: boolean) => void }) {
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const st = useRef({ id: -1, left: false, right: false, up: false, down: false });
  const set = (k: 'left' | 'right' | 'up' | 'down', on: boolean) => {
    const s = st.current;
    if (s[k] === on) return;
    s[k] = on;
    if (k === 'up') {
      // Jumping is a single press: pushing up again jumps again.
      if (on) press('jump', true);
    } else press(k === 'down' ? 'block' : k, on);
    base.current?.classList.toggle(`arena-joy-${k}`, on);
  };
  const move = (e: ReactPointerEvent) => {
    const b = base.current;
    if (!b || e.pointerId !== st.current.id) return;
    const r = b.getBoundingClientRect();
    const rad = r.width / 2;
    let dx = (e.clientX - (r.left + rad)) / rad;
    let dy = (e.clientY - (r.top + rad)) / rad;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    if (knob.current) knob.current.style.transform = `translate(${dx * rad * 0.55}px, ${dy * rad * 0.55}px)`;
    // Dead zone in the middle; diagonals walk and jump (or block) at once.
    set('right', dx > 0.35);
    set('left', dx < -0.35);
    set('up', dy < -0.55);
    set('down', dy > 0.6 && Math.abs(dx) < 0.6);
  };
  const end = (e: ReactPointerEvent) => {
    if (e.pointerId !== st.current.id) return;
    st.current.id = -1;
    if (knob.current) knob.current.style.transform = '';
    (['left', 'right', 'up', 'down'] as const).forEach((k) => set(k, false));
    base.current?.classList.remove('arena-joy-on');
  };
  return (
    <div
      ref={base}
      role="group"
      aria-label="Direcional: arraste para andar, para cima para pular e para baixo para defender"
      className="arena-joy absolute bottom-3 left-[max(0.75rem,env(safe-area-inset-left))] touch-none"
      onPointerDown={(e) => {
        e.preventDefault();
        if (st.current.id !== -1) return;
        st.current.id = e.pointerId;
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        base.current?.classList.add('arena-joy-on');
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="arena-joy-arrow arena-joy-a-up" aria-hidden>▲</span>
      <span className="arena-joy-arrow arena-joy-a-down" aria-hidden>▼</span>
      <span className="arena-joy-arrow arena-joy-a-left" aria-hidden>◀</span>
      <span className="arena-joy-arrow arena-joy-a-right" aria-hidden>▶</span>
      <span ref={knob} className="arena-joy-knob" aria-hidden />
    </div>
  );
}

function Controls() {
  return (
    <ul className="grid gap-0.5 text-left text-xs leading-snug">
      <li>Golpe leve, leve, forte: combo (o 3º golpe vale mais).</li>
      <li>Defesa: segure para bloquear quase todo o dano.</li>
      <li>Esquiva: um passo para trás sem levar golpe.</li>
      <li>Especial ⚡: gasta um terço da energia. Com a barra cheia vira o golpe supremo.</li>
      <li>▶ é na direção do rival e ▼ é defesa (ou para trás): junto com ⚡ saem as outras técnicas.</li>
      <li>Leve, leve, forte e leve, leve, leve terminam de jeitos diferentes.</li>
      <li>A energia enche quando você bate, apanha ou defende.</li>
    </ul>
  );
}

// ------------------------------------------------------------------ champion

function Champion({ hero, onAgain, onBack }: { hero: Fighter; onAgain: () => void; onBack: () => void }) {
  useEffect(() => {
    engine.sfx('yay');
    engine.fx('chimes');
    set({ best: { ...get().best, arenaChampion: (get().best.arenaChampion ?? 0) + 1 } });
  }, []);
  return (
    <div className="absolute inset-0 overflow-hidden">
      <WinScene />
      <div className="relative flex h-full flex-col items-center justify-center gap-2 overflow-y-auto p-4 text-center">
        <PixelTitle as="h2" lines={[{ text: 'O bem venceu!', k: 2 }]} maxH={Math.min(100, window.innerHeight * 0.2)} sparkles />
        <Sprite f={hero} anim="victory" className="h-28 w-auto short:h-20" />
        <div className="rpg-frame rpg-text flex w-full max-w-md flex-col items-center gap-2 p-3">
          <p className="text-base leading-snug">
            {`${hero.name} venceu todos os inimigos do torneio, até ${BOSS.name}, o rei das trevas.`}
          </p>
          <p className="text-sm italic leading-snug">“A luz resplandece nas trevas, e as trevas não prevaleceram contra ela.” (João 1:5)</p>
          <div className="flex w-full gap-2">
            <button className="rpg-wood flex-1 py-2 text-base" onClick={onAgain}>
              Jogar de novo
            </button>
            <button className="rpg-wood flex-1 py-2 text-base" onClick={onBack}>
              Sair
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Everyone in the roster is on one side only (checked once at load in development).
if (import.meta.env.DEV) {
  const ids = new Set<string>();
  for (const f of ALL) {
    if (ids.has(f.id)) throw new Error(`Lutador repetido: ${f.id}`);
    ids.add(f.id);
  }
  if (EVIL.length < LADDER) throw new Error('Faltam personagens do mal para o torneio.');
}
