/**
 * The little story shown when the Arena opens for the first time (and from the title screen):
 * five scenes over the arena's own 3D places (the pixel-art stage until they load), with the camera panning slowly, the fighters
 * stepping in and the narration typed out like an RPG. Tap to speed up the text or go on; "Pular"
 * skips the whole story.
 */
import { useEffect, useRef, useState } from 'react';
import { ChevronsRight } from 'lucide-react';
import { engine } from '../../audio/engine';
import { cx } from '../../ui/kit';
import { useStage } from '../pixel/stage';
import { drawStage } from './draw';
import { ALL, type StageId } from './fighters';
import { Sprite } from './Arena';
import { warmSheet } from './px/sheet';
import { ART, ROOT } from './hd/assets';
import { usePicture } from './hd/ui';

interface Scene {
  stage: StageId;
  /** Fighters walking in from the left (facing right) and from the right (facing left). */
  left: string[];
  right: string[];
  text: string;
  ref?: string;
  /** A darker scene (the reign of darkness). */
  dark?: boolean;
}

const SCENES: Scene[] = [
  {
    stage: 'sombras',
    left: [],
    right: ['malakor'],
    dark: true,
    text: 'Desde a antiguidade, as trevas tentam apagar a luz de Deus no mundo.',
  },
  {
    stage: 'ela',
    left: ['davi', 'sansao', 'moises'],
    right: [],
    text: 'Mas, em cada geração, Deus levantou heróis da fé: gente simples que confiou no Senhor.',
  },
  {
    stage: 'carmelo',
    left: ['elias', 'ester', 'daniel', 'gideao'],
    right: [],
    text: 'Pela fé venceram reinos, fecharam a boca de leões e apagaram a força do fogo.',
    ref: 'Hebreus 11:33-34',
  },
  {
    stage: 'abismo',
    left: [],
    right: ['golias', 'farao', 'jezabel', 'malakor'],
    dark: true,
    text: 'Agora Malakor, o rei das trevas, reuniu os inimigos do bem na Arena dos Guardiões.',
  },
  {
    stage: 'jerusalem',
    left: ['pedro', 'jesus', 'gabriel'],
    right: [],
    text: 'Os guardiões da Palavra foram chamados. Escolha o seu herói e vença o mal com o bem!',
    ref: 'Romanos 12:21',
  },
];

/** Seconds of camera pan per scene (the text usually ends sooner). */
const PAN = 9;
const byId = (id: string) => ALL.find((f) => f.id === id)!;
export const STORY_SEEN = 'arena-story-v1';

/** The 3D scenery of a scene, layer over layer, once all of it has loaded. */
function Backdrop({ stage, dark }: { stage: StageId; dark?: boolean }) {
  const url = (l: string) => `${ROOT}/places/${stage}-${l}.webp${ART}`;
  const far = usePicture(url('far'));
  const floor = usePicture(url('floor'));
  const mid = usePicture(url('mid'));
  if (!far || !floor || !mid) return null;
  return (
    <div className="arena-story-place" aria-hidden>
      {[far, floor, mid].map((p) => (
        <img key={p.src} src={p.src} alt="" />
      ))}
      {dark && <div className="absolute inset-0 bg-[#0a0016]/35" />}
    </div>
  );
}

export function Story({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState(0);
  const [fade, setFade] = useState(false);
  const sceneT = useRef(0);
  const scene = SCENES[i];
  const full = typed >= scene.text.length;

  // Draw the sheets of everyone in the story ahead of time.
  useEffect(() => {
    for (const s of SCENES) for (const id of [...s.left, ...s.right]) warmSheet(id);
  }, []);
  // Narration typed out, a soft tick every few letters.
  useEffect(() => {
    setTyped(0);
    sceneT.current = 0;
    let n = 0;
    const id = window.setInterval(() => {
      n++;
      setTyped(n);
      if (n % 4 === 0) engine.playNote(76 + (n % 3) * 2, 'pluck', 0, 0.05);
      if (n >= SCENES[i].text.length) window.clearInterval(id);
    }, 38);
    return () => window.clearInterval(id);
  }, [i]);
  // Once the text is out, the story goes on by itself after a moment.
  useEffect(() => {
    if (!full) return;
    const id = window.setTimeout(() => next(), 3200);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full, i]);

  const next = () => {
    if (fade) return;
    if (i >= SCENES.length - 1) return finish();
    setFade(true);
    window.setTimeout(() => {
      setI((k) => k + 1);
      setFade(false);
    }, 450);
  };
  const finish = () => {
    try {
      localStorage.setItem(STORY_SEEN, '1');
    } catch {
      /* private mode: it shows again next time */
    }
    onDone();
  };
  const tap = () => {
    if (!full) setTyped(scene.text.length);
    else next();
  };

  // The stage with the camera panning across it.
  const cv = useStage((ctx, w, dt, t) => {
    sceneT.current += dt;
    const cam = Math.max(-1, Math.min(1, -0.9 + (1.8 * sceneT.current) / PAN));
    drawStage(ctx, w, scene.stage, t, cam);
    if (scene.dark) {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#0a0016';
      ctx.fillRect(0, 0, w, 180);
      ctx.globalAlpha = 1;
    }
  });

  return (
    <div className="arena-story absolute inset-0 overflow-hidden bg-black" onPointerDown={tap} role="dialog" aria-label="História da Arena">
      <canvas ref={cv} className="pixelated absolute inset-0 h-full w-full" aria-hidden />
      <Backdrop key={scene.stage} stage={scene.stage} dark={scene.dark} />
      {/* Fighters stepping in, one after another. */}
      <div key={i} className="pointer-events-none absolute inset-0">
        {scene.left.map((id, k) => (
          <div key={id} className="arena-story-fig arena-story-in-l" style={{ left: `${4 + k * 13}%`, animationDelay: `${0.3 + k * 0.35}s` }}>
            <Sprite f={byId(id)} anim={id === 'jesus' ? 'special' : 'brave'} className="h-full w-auto" />
          </div>
        ))}
        {scene.right.map((id, k) => (
          <div key={id} className="arena-story-fig arena-story-in-r" style={{ right: `${4 + k * 13}%`, animationDelay: `${0.3 + k * 0.35}s` }}>
            <Sprite f={byId(id)} anim="brave" left className="h-full w-auto" />
          </div>
        ))}
      </div>
      {/* Letterbox bars, like a film. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[7%] bg-black" />
      <div className={cx('pointer-events-none absolute inset-0 bg-black transition-opacity duration-500', fade ? 'opacity-100' : 'opacity-0')} />
      <div key={`t${i}`} className="arena-story-box absolute inset-x-0 top-[9%] flex justify-center pl-3 pr-[max(5.5rem,calc(env(safe-area-inset-right)+5rem))] sm:px-24">
        <div className="rpg-frame rpg-text w-full max-w-2xl px-3 py-2">
          <p className="min-h-[2.6em] text-base leading-snug short:text-sm" aria-live="polite">
            {scene.text.slice(0, typed)}
            {!full && <span className="arena-story-caret">▌</span>}
          </p>
          <div className="mt-0.5 flex items-center justify-between text-xs">
            <span className="text-[#7a4a14]">{full && scene.ref ? scene.ref : ''}</span>
            <span className="flex items-center gap-2">
              <span className="flex gap-1" aria-hidden>
                {SCENES.map((_, k) => (
                  <span key={k} className={cx('h-1.5 w-1.5', k <= i ? 'bg-[#a8321f]' : 'bg-[#a8321f]/25')} />
                ))}
              </span>
              {full && <span className="animate-pulse text-[#7a4a14]">{i === SCENES.length - 1 ? 'Toque para começar' : 'Toque para continuar'}</span>}
            </span>
          </div>
        </div>
      </div>
      <button
        onPointerDown={(e) => e.stopPropagation()}
        onClick={finish}
        className="rpg-wood absolute right-[max(0.5rem,env(safe-area-inset-right))] top-2 z-10 flex items-center gap-1 px-3 py-1 text-sm"
      >
        Pular <ChevronsRight size={16} aria-hidden />
      </button>
    </div>
  );
}
