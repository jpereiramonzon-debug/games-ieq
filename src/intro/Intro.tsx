/**
 * Opening of "Guardiões da Palavra": the title video (public/media/videos, 10 s, no sound).
 * Its last scene shows the JOGAR and OPÇÕES plaques; real buttons sit exactly over them, so
 * JOGAR opens the game selector with a mosaic wipe and OPÇÕES opens the settings.
 *
 * The menu scene then loops so the screen never freezes. A tap during the video jumps to the menu. If the video cannot play (offline, data saver,
 * reduced motion) the last frame is shown as a still with the same buttons.
 */
import { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { enterFullscreen } from '../ui/fullscreen';
import { cx } from '../ui/kit';
import { Mosaic } from './Mosaic';

const VID = '/media/videos/';
export const INTRO_STILL = '/media/imagens/abertura-final.webp';
/** When the plaques are on screen (seconds). */
const MENU_AT = 7;
/** From here to the end the plaques are fully drawn: the scene loops over this part. */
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

  useEffect(() => {
    if (still) {
      setMenu(true);
      return;
    }
    const v = video.current!;
    const onTime = () => v.currentTime >= MENU_AT && setMenu(true);
    const fail = () => {
      setStill(true);
      setMenu(true);
    };
    v.addEventListener('timeupdate', onTime);
    // The menu scene keeps playing: at the end it jumps back to where the plaques appear.
    const again = () => {
      setMenu(true);
      v.currentTime = LOOP_AT;
      v.play().catch(() => {});
    };
    v.addEventListener('ended', again);
    v.addEventListener('error', fail);
    v.querySelector('source:last-of-type')?.addEventListener('error', fail);
    v.play().catch(fail);
    // If it has not started after a while (slow network), show the still.
    const slow = window.setTimeout(() => v.currentTime === 0 && fail(), 6000);
    return () => {
      v.removeEventListener('timeupdate', onTime);
      v.removeEventListener('ended', again);
      v.removeEventListener('error', fail);
      window.clearTimeout(slow);
    };
  }, [still]);

  const skip = () => {
    if (upright && !document.fullscreenElement) {
      // First tap while upright only turns the screen; the video keeps playing.
      enterFullscreen();
      return;
    }
    enterFullscreen();
    if (menu) return;
    const v = video.current;
    if (v && v.duration) v.currentTime = Math.max(v.currentTime, LOOP_AT);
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
      <img src={INTRO_STILL} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-xl" />
      <div className="absolute left-1/2 top-1/2 aspect-video w-[min(100cqw,calc(100cqh*16/9))] -translate-x-1/2 -translate-y-1/2 overflow-hidden shadow-[0_0_40px_#0008]">
        {still ? (
          <img src={INTRO_STILL} alt="Guardiões da Palavra" className="absolute inset-0 h-full w-full" />
        ) : (
          <video ref={video} className="absolute inset-0 h-full w-full" muted playsInline preload="auto" disablePictureInPicture aria-label="Abertura de Guardiões da Palavra">
            {/* H.264 first (hardware decoding, Safari); VP9 for browsers without it. */}
            <source src={`${VID}abertura-${size()}.mp4`} type="video/mp4" />
            <source src={`${VID}abertura-${size()}.webm`} type="video/webm" />
          </video>
        )}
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
        !menu && <p className="rpg-text pointer-events-none absolute bottom-[max(0.5rem,env(safe-area-inset-bottom))] right-3 text-sm opacity-70">Toque para pular</p>
      )}
      {out && <Mosaic mode="out" onEnd={onDone} />}
    </div>
  );
}
