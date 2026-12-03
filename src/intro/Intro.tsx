/**
 * Opening screen "Guardiões da Palavra": the title and the whole cast (heroes, villains and
 * animals of the games) appear as dark silhouettes, light up in full colour, and wait for a tap.
 * Then a mosaic wipe hands over to the game selector.
 */
import { useEffect, useRef, useState } from 'react';
import * as ART from '../games/pixel/art';
import { lion, sheep } from '../games/david/scenes';
import { drawChar, FH, FW, PIVOT_X, PIVOT_Y, type CastId } from '../games/platform/rig';
import { useStage } from '../games/pixel/stage';
import { Mosaic } from './Mosaic';

type Phase = 'dark' | 'color' | 'ready' | 'out';

/** Who stands in the line-up: x as a fraction of the width, scale, and whether it faces left. */
const CAST: { id: CastId; x: number; k?: number }[] = [
  { id: 'soldado', x: 0.07, k: 2 }, // Golias
  { id: 'tentador', x: 0.2 },
  { id: 'sansao', x: 0.28 },
  { id: 'davi', x: 0.35 },
  { id: 'ester', x: 0.42 },
  { id: 'jesus', x: 0.5 },
  { id: 'pedro', x: 0.58 },
  { id: 'jose', x: 0.65 },
  { id: 'noe', x: 0.72 },
  { id: 'hama', x: 0.8 },
  { id: 'romano', x: 0.88 },
];

let layer: HTMLCanvasElement | null = null;
let big: HTMLCanvasElement | null = null;

export function Intro({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<Phase>('dark');
  const phaseRef = useRef<Phase>('dark');
  phaseRef.current = phase;
  const flash = useRef(0);

  useEffect(() => {
    const a = window.setTimeout(() => {
      flash.current = performance.now();
      setPhase('color');
    }, 1900);
    const b = window.setTimeout(() => setPhase((p) => (p === 'color' ? 'ready' : p)), 3200);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, []);

  const cv = useStage((ctx, w, _dt, t) => {
    const H = 180;
    const floor = 132;
    const dark = phaseRef.current === 'dark';
    ART.skyBands(ctx, w, floor, '#0a2a78', '#7ab8f0', 9);
    ART.checkerFloor(ctx, w, H, floor);
    // Cast on its own layer so it can be drawn as a silhouette.
    if (!layer) layer = document.createElement('canvas');
    if (layer.width !== w || layer.height !== H) {
      layer.width = w;
      layer.height = H;
    }
    const g = layer.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, H);
    const f = Math.floor(t * 5);
    for (const [i, c] of CAST.entries()) {
      const x = Math.round(c.x * w);
      const feet = floor + 14 + (i % 2) * 6;
      if (c.k && c.k > 1) {
        // Goliath: the soldier drawn twice as big.
        if (!big) {
          big = document.createElement('canvas');
          big.width = FW;
          big.height = FH;
        }
        const bg = big.getContext('2d')!;
        bg.clearRect(0, 0, FW, FH);
        drawChar(bg, c.id, 'idleFront', f + i, PIVOT_X, PIVOT_Y + 1);
        g.drawImage(big, x - PIVOT_X * c.k, feet - (PIVOT_Y + 1) * c.k, FW * c.k, FH * c.k);
      } else drawChar(g, c.id, 'idleFront', f + i, x, feet);
    }
    // Animals in front.
    lion(g, w * 0.16, floor + 40, f, false);
    sheep(g, w * 0.44, floor + 42, f, true);
    sheep(g, w * 0.56, floor + 40, f + 1, false);
    lion(g, w * 0.84, floor + 40, f, true, false, true);
    ART.dove(g, w * 0.63 + Math.sin(t * 1.3) * 12, floor - 52 + Math.sin(t * 2.6) * 3, Math.floor(t * 6));
    if (dark) {
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#04060e';
      g.fillRect(0, 0, w, H);
    }
    ctx.drawImage(layer, 0, 0);
    if (!dark) for (let i = 0; i < 14; i++) ART.sparkle(ctx, w * 0.12 + ((i * 61) % Math.round(w * 0.76)), 8 + ((i * 29) % 70), 1 + (i % 3), t * (2 + (i % 3)) + i * 1.9);
    // White flash when the colours come on.
    const since = performance.now() - flash.current;
    if (flash.current && since < 350) {
      ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - since / 350)})`;
      ctx.fillRect(0, 0, w, H);
    }
  });

  const go = () => {
    if (phaseRef.current === 'dark') {
      flash.current = performance.now();
      setPhase('ready');
      return;
    }
    if (phaseRef.current !== 'out') setPhase('out');
  };

  useEffect(() => {
    // Capture phase: the key is the intro's alone, so it never reaches the selector underneath.
    const k = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go();
      }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });

  const lit = phase !== 'dark';
  return (
    <div className="fixed inset-0 z-50 select-none overflow-hidden bg-[#0a2a78]" onPointerDown={go} role="button" tabIndex={0} aria-label="Guardiões da Palavra. Toque para começar.">
      <canvas ref={cv} className="pixelated absolute inset-0 h-full w-full" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 top-[6%] flex flex-col items-center px-4 text-center">
        <h1 className={lit ? 'intro-logo intro-logo-lit' : 'intro-logo'}>
          <span className="intro-big block">GUARDIÕES</span>
          <span className="intro-small block">DA PALAVRA</span>
        </h1>
      </div>
      {phase === 'ready' && <p className="intro-tap rpg-text pointer-events-none absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-xl">Toque para começar</p>}
      {phase === 'out' && <Mosaic mode="out" onEnd={onDone} />}
    </div>
  );
}
