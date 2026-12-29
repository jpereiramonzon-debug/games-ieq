/**
 * What is on the screen during a fight: life bars with the portraits, the clock (which is also the
 * pause button), the combo counter, name plates, titles, the supreme's own frame and the controls.
 * Everything hugs the edges, so the fighters keep the middle of the screen.
 */
import { useRef, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { BicepsFlexed, CircleDot, Crown, Droplet, Feather, Fish, Flame, Footprints, Grab, HandFist, Moon, MoonStar, Mountain, Pause, ScrollText, Shield, Sparkles, Sun, Sword, Tornado, TrendingUp, Volume2, Waves, Wheat, Wind, type LucideIcon } from 'lucide-react';
import { cx } from '../../ui/kit';
import { FLOOR, ROUNDS_TO_WIN, SPECIAL_COST, type Fight, type Input } from './engine';
import type { Fighter } from './fighters';
import { CINE_WIND, kitOf } from './kits';
import { movesOf, type FxStyle } from './moves';
import type { Side } from './net';
import { PortraitTile } from './Arena';
import './hud.css';

interface SideHud {
  hp: number;
  max: number;
  en: number;
  rounds: number;
}
export interface HudState {
  a: SideHud;
  b: SideHud;
  clock: number;
  banner: { text: string; sub?: string } | null;
  phase: string;
  /** Who is alone in the picture during the entrance. */
  entrance: Side | null;
  /** A supreme with its scene: who called it, whether it landed and the quick taps so far (0..1). */
  cine: { by: Side; t: number; hit: boolean; taps: number } | null;
}

export function readHud(f: Fight): HudState {
  const side = (s: Fight['a']): SideHud => ({ hp: s.hp, max: s.max, en: s.en, rounds: s.rounds });
  const alone = f.phase === 'intro' && f.phaseT < f.entrance;
  return {
    a: side(f.a),
    b: side(f.b),
    clock: Math.max(0, Math.ceil(f.clock)),
    banner: f.banner && f.banner.t < 2.4 ? { text: f.banner.text, sub: f.banner.sub } : null,
    phase: f.phase,
    entrance: alone ? (f.phaseT > f.entrance / 2 ? 'b' : 'a') : null,
    cine: f.cine ? { by: f.cine.by, t: f.cine.t, hit: f.cine.res === 'hit', taps: Math.min(1, f.cine.taps / 12) } : null,
  };
}

// ------------------------------------------------------------------ bars

function Bar({ f, s, side, you }: { f: Fighter; s: SideHud; side: Side; you?: boolean }) {
  const hp = Math.max(0, s.hp / s.max);
  const en = Math.min(1, s.en / 100);
  return (
    <div className={cx('ah-side', side === 'b' && 'ah-side-r', f.side === 'mal' && 'ah-mal')}>
      <div className="ah-face">
        <div className="ah-face-in">
          <PortraitTile f={f} />
        </div>
      </div>
      <div className="ah-bars">
        <div className="ah-name">
          <b>{f.name}</b>
          {you && <span className="ah-you">Você</span>}
          <span className="ah-pips" aria-label={`Rounds vencidos: ${s.rounds}`}>
            {Array.from({ length: ROUNDS_TO_WIN }, (_, k) => (
              <i key={k} className={cx(k < s.rounds && 'on')} />
            ))}
          </span>
        </div>
        <div className={cx('ah-hp', hp < 0.3 && 'ah-hp-low')} role="meter" aria-label={`Vida de ${f.name}`} aria-valuenow={Math.round(hp * 100)} aria-valuemin={0} aria-valuemax={100}>
          <span className="ah-hp-trail" style={{ width: `${hp * 100}%` }} />
          <span className="ah-hp-fill" style={{ width: `${hp * 100}%` }} />
        </div>
        <div className={cx('ah-en', en >= 1 && 'ah-en-full')} role="meter" aria-label={`Energia de ${f.name}`} aria-valuenow={Math.round(en * 100)} aria-valuemin={0} aria-valuemax={100}>
          {[0, 1, 2].map((k) => (
            <i key={k}>
              <span style={{ width: `${Math.max(0, Math.min(1, en * 3 - k)) * 100}%` }} />
            </i>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The combo of a side: written to straight from the game loop, so counting costs no render. */
export class ComboCounter {
  private el: Record<Side, HTMLDivElement | null> = { a: null, b: null };
  private shown: Record<Side, number> = { a: 0, b: 0 };
  private n: Record<Side, number> = { a: 0, b: 0 };
  private at: Record<Side, number> = { a: -9, b: -9 };
  readonly refA = (e: HTMLDivElement | null) => void (this.el.a = e);
  readonly refB = (e: HTMLDivElement | null) => void (this.el.b = e);
  /** A blow landed by `side`; the count starts again when the other side strikes or time passes. */
  hit(side: Side) {
    const now = performance.now() / 1000;
    this.n[side] = now - this.at[side] < 1.15 ? this.n[side] + 1 : 1;
    this.at[side] = now;
    this.n[side === 'a' ? 'b' : 'a'] = 0;
  }
  draw() {
    const now = performance.now() / 1000;
    for (const s of ['a', 'b'] as const) {
      const n = this.n[s] >= 2 && now - this.at[s] < 1.3 ? this.n[s] : 0;
      const el = this.el[s];
      if (!el || n === this.shown[s]) continue;
      this.shown[s] = n;
      el.classList.toggle('on', n > 0);
      if (!n) continue;
      el.firstElementChild!.textContent = String(n);
      // Restart the little punch of the number.
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    }
  }
}

function Combo({ side, set }: { side: Side; set: (e: HTMLDivElement | null) => void }) {
  return (
    <div ref={set} className={cx('ah-combo', side === 'b' && 'ah-combo-r')} aria-hidden>
      <b />
      <span>golpes</span>
    </div>
  );
}

export function FightHud({ a, b, hud, you, combo, over, menu, onPause }: { a: Fighter; b: Fighter; hud: HudState; you: Side | null; combo: ComboCounter; over: boolean; menu: string; onPause: () => void }) {
  const { cine, entrance } = hud;
  const wide = !!entrance || (!!cine && (cine.hit || cine.t < CINE_WIND));
  const who = cine?.by === 'b' ? b : a;
  const enter = entrance === 'b' ? b : a;
  return (
    <div className={cx('ah', wide && !over && 'ah-wide')}>
      <span className="ah-film ah-film-t" aria-hidden />
      <span className="ah-film ah-film-b" aria-hidden />
      <div className="ah-top">
        <Bar f={a} s={hud.a} side="a" you={you === 'a'} />
        <button className="ah-clock" onClick={onPause} aria-label={menu}>
          <span className="ah-clock-in">
            <b aria-label={`Tempo: ${hud.clock}`} className={cx(hud.clock <= 10 && 'ah-late')}>
              {hud.clock}
            </b>
            <Pause size={9} fill="currentColor" strokeWidth={0} aria-hidden />
          </span>
        </button>
        <Bar f={b} s={hud.b} side="b" you={you === 'b'} />
      </div>
      <Combo side="a" set={combo.refA} />
      <Combo side="b" set={combo.refB} />
      {entrance && (
        <div key={entrance} className={cx('ah-plate', entrance === 'b' && 'ah-plate-r', enter.side === 'mal' && 'ah-mal')}>
          <b>{enter.name}</b>
          <span>{enter.title}</span>
        </div>
      )}
      {cine && cine.t < 1.7 && (
        <div className={cx('ah-plate ah-plate-ult', cine.by === 'b' && 'ah-plate-r', who.side === 'mal' && 'ah-mal')}>
          <b>{kitOf(who.id)?.u.name}</b>
          <span>{who.name}</span>
        </div>
      )}
      {cine?.hit && cine.t > 1.1 && (!you || you === cine.by) && (
        <div className="ah-tap" aria-hidden>
          <span>Toque rápido!</span>
          <i>
            <u style={{ width: `${cine.taps * 100}%` }} />
          </i>
        </div>
      )}
      {hud.banner && !over && (
        <div key={hud.banner.text} className={cx('ah-banner', (hud.phase === 'ko' || hud.phase === 'over') && 'ah-banner-low')} role="status">
          <b>{hud.banner.text}</b>
          {hud.banner.sub && <span>{hud.banner.sub}</span>}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ numbers and words over the fighters

/** Damage numbers and short words, at the sharpness of the screen. */
export function drawWords(cv: HTMLCanvasElement, f: Fight, at: (x: number, y: number) => [number, number], crop = 1) {
  const k = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.round(cv.clientWidth * k);
  const H = Math.round(cv.clientHeight * k);
  const ctx = cv.getContext('2d');
  if (!ctx || !W) return;
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  } else ctx.clearRect(0, 0, W, H);
  const u = H / 180;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // Two words said at once are written one above the other.
  const lines: { x: number; y: number }[] = [];
  for (const p of f.pops) {
    const life = p.num ? 0.75 : 1.1;
    if (p.t > life) continue;
    let [x, y0] = at(p.x, p.num ? p.y : Math.min(p.y, FLOOR - 78));
    let y = y0;
    if (!p.num) {
      while (lines.some((l) => Math.abs(l.x - x) < 60 && Math.abs(l.y - y) < 11)) y += 11;
      lines.push({ x, y });
    }
    const grow = p.num ? 1 + Math.max(0, 0.14 - p.t) * 5 : p.t < 0.1 ? 0.6 + p.t * 4 : 1;
    const size = (p.num ? (p.big ? 15 : 10.5) : p.big ? 11 : 8.5) * u * grow;
    ctx.globalAlpha = Math.min(1, (life - p.t) / 0.25);
    ctx.font = `italic 700 ${size}px "Barlow Condensed", sans-serif`;
    ctx.lineWidth = size * 0.2;
    ctx.strokeStyle = '#0a0608e0';
    const text = p.num ? p.text : p.text.toUpperCase();
    // Long words stay whole near the edge.
    const half = ctx.measureText(text).width / u / 2 + 3;
    const mid = W / u / 2;
    const room = Math.max(0, mid * crop - half);
    x = Math.max(mid - room, Math.min(mid + room, x));
    ctx.strokeText(text, x * u, y * u);
    ctx.fillStyle = p.color;
    ctx.fillText(text, x * u, y * u);
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ controls

const ICON: Partial<Record<FxStyle, LucideIcon>> = {
  light: Sun,
  stone: CircleDot,
  rock: Mountain,
  water: Waves,
  surf: Waves,
  fire: Flame,
  torch: Flame,
  furnace: Flame,
  jar: Flame,
  pillar: Flame,
  sound: Volume2,
  lion: Volume2,
  net: Fish,
  grain: Wheat,
  sheaf: Wheat,
  prayer: Sparkles,
  veil: Sparkles,
  wisdom: Crown,
  gold: Crown,
  shield: Shield,
  poison: Droplet,
  serpent: Droplet,
  hands: Grab,
  claw: Grab,
  whisper: Moon,
  dark: Moon,
  dream: MoonStar,
  seal: ScrollText,
  word: ScrollText,
  hail: Mountain,
  spear: TrendingUp,
  spears: TrendingUp,
  feather: Feather,
  sand: Tornado,
  wind: Wind,
  blade: Sword,
};

type Press = (k: keyof Input, on: boolean) => void;
type SkillSlot = 'n' | 'f' | 'd';

/** A power on the screen: its picture, its colour and how charged it is. */
function skillsOf(f: Fighter, en: number) {
  const kit = kitOf(f.id);
  const full = en >= 100;
  const one = (slot: SkillSlot, name: string, style: FxStyle, color: string, cost: number, keys: string) => ({ slot, name, color, keys, Icon: ICON[style] ?? Sparkles, k: Math.min(1, en / cost), ready: en >= cost, full: false });
  const m = movesOf(f.id).special;
  const list = [
    full && kit
      ? { ...one('n', kit.u.name, m.style, '#ffd75a', 100, '⚡'), Icon: Crown, full: true }
      : one('n', f.special.name, m.style, f.special.color, SPECIAL_COST, '⚡'),
  ];
  if (kit) list.push(one('f', kit.f.name, kit.f.style, kit.f.color, kit.f.cost, '▶⚡'), one('d', kit.d.name, kit.d.style, kit.d.color, kit.d.cost, '▼⚡'));
  return list;
}

/** The controls: a joystick and round buttons under the thumbs; on computers, the powers and their keys. */
export function Pad({ f, en, touch, press, cast }: { f: Fighter; en: number; touch: boolean; press: Press; cast: (slot: SkillSlot) => void }) {
  const skills = skillsOf(f, en);
  const ring = (s: { k: number; color: string }) => ({ '--k': `${s.k * 360}deg`, '--c': s.color }) as CSSProperties;
  if (!touch)
    return (
      <div className="ah-keys">
        {skills.map((s) => (
          <span key={s.slot} className={cx('ah-key', s.ready && 'on', s.full && 'full')} style={ring(s)}>
            <i>
              <s.Icon size={15} aria-hidden />
            </i>
            <span>
              <b>{s.name}</b>
              {s.keys.replace('⚡', s.keys === '⚡' ? 'L' : ' L')}
            </span>
          </span>
        ))}
        <p>← → mover · ↑ pular · ↓ defender · J leve · K forte · L especial · Shift esquiva · Esc pausa</p>
      </div>
    );
  const hold = (k: keyof Input) => ({
    onPointerDown: (e: ReactPointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      press(k, true);
    },
    onPointerUp: () => press(k, false),
    onPointerCancel: () => press(k, false),
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  });
  const btn = (k: keyof Input, icon: ReactNode, cls: string, aria: string) => (
    <button aria-label={aria} className={cx('ah-btn', cls)} {...hold(k)}>
      {icon}
    </button>
  );
  const blade = movesOf(f.id).hit === 'blade';
  return (
    <>
      <Joystick press={press} />
      <div className="ah-pad">
        {btn('light', blade ? <Sword /> : <HandFist />, 'ah-light', 'Golpe leve')}
        {btn('heavy', <BicepsFlexed />, 'ah-heavy', 'Golpe forte')}
        {btn('block', <Shield />, 'ah-block', 'Defender')}
        {btn('dodge', <Footprints />, 'ah-dodge', 'Esquivar')}
        {skills.map((s) => (
          <button
            key={s.slot}
            aria-label={s.name}
            className={cx('ah-btn ah-skill', `ah-skill-${s.slot}`, s.ready && 'on', s.full && 'full')}
            style={ring(s)}
            onPointerDown={(e) => {
              e.preventDefault();
              cast(s.slot);
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <s.Icon />
          </button>
        ))}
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
