/**
 * Opening of "Guardiões da Palavra", in the classic 16-bit title style:
 *  1. lights off: the title and every character as black silhouettes over the dimmed scene;
 *  2. lights on: in one frame everything is in colour and the title scene plays in a loop
 *     (the end of the title video, public/media/videos, no sound) with the JOGAR and OPÇÕES
 *     plaques; real buttons sit exactly over them;
 *  3. JOGAR: the picture breaks into diamonds from the edges in, then the selector appears
 *     from the centre out. OPÇÕES opens the settings.
 *
 * A tap during the silhouettes turns the lights on at once. If the video cannot play (offline,
 * data saver, reduced motion) the lit still is shown with the same buttons.
 */
import { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { enterFullscreen } from '../ui/fullscreen';
import { cx } from '../ui/kit';
import { Mosaic } from './Mosaic';

const VID = '/media/videos/';
export const INTRO_STILL = '/media/imagens/abertura-final.webp';
const SILHOUETTE = '/media/imagens/abertura-silhueta.webp';
/** How long the silhouettes stay before the lights come on (ms). */
const DARK_MS = 3600;
/** From here to the end the plaques are fully drawn: the title scene loops over this part. */
const LOOP_AT = 7.8;
/** Plaques in the 1920x1080 frame, as % of it. */
const PLAY = { left: (552 / 1920) * 100, top: (932 / 1080) * 100, width: (393 / 1920) * 100, height: (90 / 1080) * 100 };
const OPTS = { ...PLAY, left: (973 / 1920) * 100 };

/** 720p for phones, 1080p for big screens. */
function size() {
  const px = Math.max(screen.width, screen.height) * Math.min(window.devicePixelRatio || 1, 2);
  return px > 1500 ? 1080 : 720;
}

export function Intro({ onDone, onSettings }: { onDone: () => void; onSettings: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const play = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState(false);
  const [still, setStill] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [out, setOut] = useState(false);
  // Phone held upright: the opening is drawn turned sideways so it fills the screen in
  // landscape, and the first tap asks for full screen locked to landscape (Android turns the
  // screen by itself; elsewhere the player turns the phone).
  const [upright, setUpright] = useState(() => matchMedia('(orientation: portrait) and (pointer: coarse)').matches);
  useEffect(() => {
    const mq = matchMedia('(orientation: portrait) and (pointer: coarse)');
    const on = () => setUpright(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // The lit scene: the video from LOOP_AT, back to LOOP_AT at the end, forever.
  useEffect(() => {
    if (still || !menu) return;
    const v = video.current!;
    const fail = () => setStill(true);
    const again = () => {
      v.currentTime = LOOP_AT;
      v.play().catch(() => {});
    };
    if (v.currentTime < LOOP_AT) v.currentTime = LOOP_AT;
    v.addEventListener('ended', again);
    v.play().catch(fail);
    return () => v.removeEventListener('ended', again);
  }, [still, menu]);

  // While dark the video waits, already on the first lit frame; a broken video falls back to the still.
  useEffect(() => {
    if (still) return;
    const v = video.current!;
    const fail = () => setStill(true);
    const seek = () => v.currentTime < LOOP_AT && (v.currentTime = LOOP_AT);
    v.addEventListener('loadedmetadata', seek);
    v.addEventListener('error', fail);
    const last = v.querySelector('source:last-of-type');
    last?.addEventListener('error', fail);
    return () => {
      v.removeEventListener('loadedmetadata', seek);
      v.removeEventListener('error', fail);
      last?.removeEventListener('error', fail);
    };
  }, [still]);

  // Lights on after a few seconds.
  useEffect(() => {
    const t = window.setTimeout(() => setMenu(true), DARK_MS);
    return () => window.clearTimeout(t);
  }, []);

  const skip = () => {
    if (upright && !document.fullscreenElement) {
      // First tap while upright only turns the screen.
      enterFullscreen();
      return;
    }
    enterFullscreen();
    setMenu(true);
  };

  useEffect(() => {
    // Capture phase: keys belong to the opening, never to the selector underneath.
    const k = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      if (!menu) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          e.preventDefault();
          skip();
        }
        return;
      }
      const onBtn = (document.activeElement as HTMLElement | null)?.dataset?.introBtn !== undefined;
      if ((e.key === 'Enter' || e.key === ' ') && !onBtn) {
        // Nothing focused yet: Enter plays, like the highlighted JOGAR in the video.
        e.preventDefault();
        play.current?.click();
        return;
      }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        const bs = [...document.querySelectorAll<HTMLButtonElement>('[data-intro-btn]')];
        const i = bs.indexOf(document.activeElement as HTMLButtonElement);
        bs[(i + 1) % bs.length]?.focus();
      }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });

  const btn = 'absolute rounded-sm outline-none transition hover:bg-white/10 focus-visible:ring-4 focus-visible:ring-[#ffd23a] focus-visible:ring-offset-2 focus-visible:ring-offset-black/40 active:translate-y-px active:bg-black/10';
  return (
    <div
      className={cx('fixed z-50 select-none overflow-hidden bg-[#0a1a52] [container-type:size]', !upright && 'inset-0')}
      style={upright ? { top: 0, left: '100vw', width: '100dvh', height: '100vw', transform: 'rotate(90deg)', transformOrigin: 'top left' } : undefined}
      onPointerDown={skip}
      role="presentation"
    >
      {/* The still, blurred, fills the space around the 16:9 picture. */}
      <img src={menu ? INTRO_STILL : SILHOUETTE} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-xl" />
      <div className="absolute left-1/2 top-1/2 aspect-video w-[min(100cqw,calc(100cqh*16/9))] -translate-x-1/2 -translate-y-1/2 overflow-hidden shadow-[0_0_40px_#0008]">
        {still ? (
          <img src={INTRO_STILL} alt="Guardiões da Palavra" className="absolute inset-0 h-full w-full" />
        ) : (
          <video ref={video} className="absolute inset-0 h-full w-full" poster={INTRO_STILL} muted playsInline preload="auto" disablePictureInPicture aria-label="Abertura de Guardiões da Palavra">
            {/* H.264 first (hardware decoding, Safari); VP9 for browsers without it. */}
            <source src={`${VID}abertura-${size()}.mp4#t=${LOOP_AT}`} type="video/mp4" />
            <source src={`${VID}abertura-${size()}.webm#t=${LOOP_AT}`} type="video/webm" />
          </video>
        )}
        {/* Lights off: everything in silhouette. */}
        {!menu && <img src={SILHOUETTE} alt="" aria-hidden className="absolute inset-0 h-full w-full" />}
        {menu && (
          <nav aria-label="Menu principal" onPointerDown={(e) => e.stopPropagation()}>
            <button
              ref={play}
              data-intro-btn
              aria-label="Jogar"
              className={btn}
              style={{ left: `${PLAY.left}%`, top: `${PLAY.top}%`, width: `${PLAY.width}%`, height: `${PLAY.height}%` }}
              onClick={() => {
                enterFullscreen();
                setOut(true);
              }}
            />
            <button
              data-intro-btn
              aria-label="Opções"
              className={btn}
              style={{ left: `${OPTS.left}%`, top: `${OPTS.top}%`, width: `${OPTS.width}%`, height: `${OPTS.height}%` }}
              onClick={onSettings}
            />
          </nav>
        )}
      </div>
      {upright ? (
        <p className="intro-tap rpg-text pointer-events-none absolute right-2 top-2 flex items-center gap-1.5 rounded-sm bg-black/55 px-2 py-1 text-sm">
          <RotateCw size={18} aria-hidden /> Toque para jogar em tela cheia
        </p>
      ) : (
        null
      )}
      {out && <Mosaic mode="out" edges ms={900} onEnd={onDone} />}
    </div>
  );
}
