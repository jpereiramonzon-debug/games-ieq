/**
 * Opening of "Guardiões da Palavra" (public/media/videos, no sound):
 *  1. the opening video (10 s): the heroes, the title and the JOGAR / OPÇÕES plaques, which
 *     already work as buttons at the end;
 *  2. the title video (8.5 s) then loops, the scenery scrolling under the title, until the
 *     player taps (or presses Enter): the picture breaks into diamonds and the selector appears.
 *
 * A tap during the opening video goes straight to the title loop. If a video cannot play
 * (offline, data saver, reduced motion) its still is shown instead.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { RotateCw, Settings } from 'lucide-react';
import { enterFullscreen } from '../ui/fullscreen';
import { cx } from '../ui/kit';
import { Mosaic } from './Mosaic';
import { PixelTitle } from '../ui/PixelTitle';

const VID = '/media/videos/';
export const INTRO_STILL = '/media/imagens/abertura-final.webp';
const LOOP_STILL = '/media/imagens/titulo-loop.webp';
/** From here to the end of the opening video the plaques are fully drawn (seconds). */
const PLAQUES_AT = 7.8;
/** Plaques in the 1920x1080 frame, as % of it. */
const PLAY = { left: (552 / 1920) * 100, top: (932 / 1080) * 100, width: (393 / 1920) * 100, height: (90 / 1080) * 100 };
const OPTS = { ...PLAY, left: (973 / 1920) * 100 };

/**
 * A 16:9 box that covers the screen, zoomed at most `zoom` times past "fit" (so the important
 * parts of the picture are never cut); `bias` places the crop (0 = keep the top, 0.5 = centre).
 */
function stage(zoom: number, bias: number): CSSProperties {
  const w = `min(max(100cqw, 100cqh * 16 / 9), min(100cqw, 100cqh * 16 / 9) * ${zoom})`;
  return { width: w, aspectRatio: '16 / 9', left: '50%', top: `calc((100cqh - ${w} * 9 / 16) * ${bias})`, transform: 'translateX(-50%)' };
}

/** 720p for phones, 1080p for big screens. */
function size() {
  const px = Math.max(screen.width, screen.height) * Math.min(window.devicePixelRatio || 1, 2);
  return px > 1500 ? 1080 : 720;
}

type Phase = 'opening' | 'title';

export function Intro({ onDone, onSettings }: { onDone: () => void; onSettings: () => void }) {
  const reduce = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)[0];
  const opening = useRef<HTMLVideoElement>(null);
  const title = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<Phase>(reduce ? 'title' : 'opening');
  const [plaques, setPlaques] = useState(false);
  const [titleStill, setTitleStill] = useState(reduce);
  const [out, setOut] = useState(false);
  // Phone held upright: the opening is drawn turned sideways so it fills the screen in
  // landscape, and the first tap asks for full screen locked to landscape (Android turns the
  // screen by itself; elsewhere the player turns the phone).
  const [upright, setUpright] = useState(() => matchMedia('(orientation: portrait) and (pointer: coarse)').matches);
  // Touch devices: the first tap anywhere only puts the game in full screen (browsers allow it
  // only after a tap); the next taps act as usual.
  const touch = useState(() => matchMedia('(pointer: coarse)').matches && document.fullscreenEnabled !== false)[0];
  const [full, setFull] = useState(() => !!document.fullscreenElement);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    document.addEventListener('webkitfullscreenchange', on);
    return () => {
      document.removeEventListener('fullscreenchange', on);
      document.removeEventListener('webkitfullscreenchange', on);
    };
  }, []);
  const needFull = (touch || upright) && !full;
  useEffect(() => {
    const mq = matchMedia('(orientation: portrait) and (pointer: coarse)');
    const on = () => setUpright(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // 1. Opening video; at its end (or if it cannot play) the title loop takes over.
  useEffect(() => {
    if (phase !== 'opening') return;
    const v = opening.current!;
    const next = () => setPhase('title');
    const onTime = () => v.currentTime >= PLAQUES_AT && setPlaques(true);
    v.addEventListener('timeupdate', onTime);
    v.addEventListener('ended', next);
    v.addEventListener('error', next);
    const last = v.querySelector('source:last-of-type');
    last?.addEventListener('error', next);
    v.play().catch(next);
    // Slow network: do not keep the player waiting on a black screen.
    const slow = window.setTimeout(() => v.currentTime === 0 && next(), 6000);
    return () => {
      v.removeEventListener('timeupdate', onTime);
      v.removeEventListener('ended', next);
      v.removeEventListener('error', next);
      last?.removeEventListener('error', next);
      window.clearTimeout(slow);
    };
  }, [phase]);

  // 2. Title loop, forever (the `loop` attribute); it waits, preloaded, until its turn.
  useEffect(() => {
    if (phase !== 'title' || titleStill) return;
    const v = title.current!;
    const fail = () => setTitleStill(true);
    v.addEventListener('error', fail);
    const last = v.querySelector('source:last-of-type');
    last?.addEventListener('error', fail);
    v.currentTime = 0;
    v.play().catch(fail);
    opening.current?.pause();
    return () => {
      v.removeEventListener('error', fail);
      last?.removeEventListener('error', fail);
    };
  }, [phase, titleStill]);

  // The tap that brings the title must not also press the button that appears under the finger
  // (the browser sends its click right after): the title answers only a moment later.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (phase !== 'title') return;
    const t = window.setTimeout(() => setArmed(true), 400);
    return () => window.clearTimeout(t);
  }, [phase]);

  const start = () => {
    enterFullscreen();
    setOut(true);
  };

  const tap = () => {
    if (out) return;
    if (needFull) {
      enterFullscreen();
      setFull(true); // iPhone cannot go full screen: do not ask again.
      return;
    }
    if (phase === 'opening') {
      enterFullscreen();
      setPhase('title');
    } else if (armed) start();
  };

  useEffect(() => {
    // Capture phase: keys belong to the opening, never to the selector underneath.
    const k = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      const onBtn = (document.activeElement as HTMLElement | null)?.dataset?.introBtn !== undefined;
      if ((e.key === 'Enter' || e.key === ' ') && !onBtn) {
        e.preventDefault();
        if (phase === 'opening') setPhase('title');
        else start();
        return;
      }
      if (e.key === 'Escape' && phase === 'opening') {
        e.preventDefault();
        setPhase('title');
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

  const s = size();
  const btn = 'absolute rounded-sm outline-none transition hover:bg-white/10 focus-visible:ring-4 focus-visible:ring-[#ffd23a] focus-visible:ring-offset-2 focus-visible:ring-offset-black/40 active:translate-y-px active:bg-black/10';
  const isTitle = phase === 'title';
  return (
    <div
      className={cx('fixed z-50 select-none overflow-hidden bg-[#0a1a52] [container-type:size]', !upright && 'inset-0')}
      style={upright ? { top: 0, left: '100vw', width: '100dvh', height: '100vw', transform: 'rotate(90deg)', transformOrigin: 'top left' } : undefined}
      onPointerDown={tap}
      role="presentation"
    >
      {/* A blurred still fills whatever the picture does not cover. */}
      <img src={isTitle ? LOOP_STILL : INTRO_STILL} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-xl" />
      {/* Title loop: fills the screen; on very wide phones it loses some sand at the bottom. */}
      <div className="absolute overflow-hidden" style={stage(1.4, 0.3)}>
        {titleStill ? (
          <img src={LOOP_STILL} alt="Guardiões da Palavra" className="absolute inset-0 h-full w-full" />
        ) : (
          <video ref={title} className="absolute inset-0 h-full w-full" poster={LOOP_STILL} muted playsInline loop preload="auto" disablePictureInPicture aria-label="Guardiões da Palavra">
            <source src={`${VID}titulo-loop-${s}.mp4`} type="video/mp4" />
            <source src={`${VID}titulo-loop-${s}.webm`} type="video/webm" />
          </video>
        )}
      </div>
      {/* Opening: fills the screen as far as the title (top) and the plaques (bottom) allow. */}
      {!reduce && (
        <div className={cx('absolute overflow-hidden transition-opacity duration-700', isTitle && 'pointer-events-none opacity-0')} style={stage(1.14, 0.7)}>
          <video ref={opening} className="absolute inset-0 h-full w-full" muted playsInline preload="auto" disablePictureInPicture aria-label="Abertura de Guardiões da Palavra">
            {/* H.264 first (hardware decoding, Safari); VP9 for browsers without it. */}
            <source src={`${VID}abertura-${s}.mp4`} type="video/mp4" />
            <source src={`${VID}abertura-${s}.webm`} type="video/webm" />
          </video>
          {!isTitle && plaques && (
            <nav aria-label="Menu principal" onPointerDown={(e) => e.stopPropagation()}>
              <button
                data-intro-btn
                aria-label="Jogar"
                className={btn}
                style={{ left: `${PLAY.left}%`, top: `${PLAY.top}%`, width: `${PLAY.width}%`, height: `${PLAY.height}%` }}
                onClick={start}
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
      )}
      {isTitle && !out && (
        <>
          {!needFull && armed && <button data-intro-btn aria-label="Jogar" className="absolute inset-0 outline-none" onClick={start} onPointerDown={(e) => e.stopPropagation()} />}
          {/* Gold pixel lettering, like the title; blinks like an old "press start". */}
          <div className="intro-tap pointer-events-none absolute inset-x-0 bottom-[6%] mx-auto w-[min(62%,calc(100cqh*1.1))]">
            <PixelTitle as="p" lines={[{ text: 'Toque para jogar' }]} maxH={Math.round(Math.min(innerHeight, innerWidth) * 0.16)} animate={false} />
          </div>
          <button
            data-intro-btn
            aria-label="Opções"
            className="rpg-wood absolute bottom-[max(4%,env(safe-area-inset-bottom))] right-[max(3%,env(safe-area-inset-right))] grid size-[clamp(2.5rem,9cqh,3.5rem)] place-items-center"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onSettings}
          >
            <Settings className="size-1/2" aria-hidden />
          </button>
        </>
      )}
      {needFull && (
        <p className="intro-tap rpg-text pointer-events-none absolute right-2 top-2 flex items-center gap-1.5 rounded-sm bg-black/55 px-2 py-1 text-sm">
          <RotateCw size={18} aria-hidden /> Toque para tela cheia
        </p>
      )}
      {out && <Mosaic mode="out" edges ms={900} onEnd={onDone} />}
    </div>
  );
}
