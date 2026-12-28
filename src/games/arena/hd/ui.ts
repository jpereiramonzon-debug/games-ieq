/** Small pictures of the 3D fighters for the menus: a strip with a few animations, and the face. */
import { useEffect, useState } from 'react';
import { ART, ROOT } from './assets';

/** Cells of ui.webp: 8 columns; row 0 has the idle, row 1 the victory (4) and the special (1). */
export const UI_CELL = { size: 248, ppu: 2.7 };

const done = new Map<string, HTMLImageElement>();
const loading = new Map<string, Promise<HTMLImageElement | null>>();

function load(url: string) {
  let p = loading.get(url);
  if (!p) {
    p = new Promise((ok) => {
      const i = new Image();
      i.onload = () => {
        done.set(url, i);
        ok(i);
      };
      i.onerror = () => {
        // Offline or missing: the pixel art stays, and the next screen tries again.
        loading.delete(url);
        ok(null);
      };
      i.src = url;
    });
    loading.set(url, p);
  }
  return p;
}

/** The picture once it has loaded, null until then. */
export const useArt = (id: string, kind: 'ui' | 'face') => usePicture(`${ROOT}/${id}/${kind}.webp${ART}`);

export function usePicture(url: string) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (done.has(url)) return;
    let live = true;
    void load(url).then((i) => i && live && tick((n) => n + 1));
    return () => void (live = false);
  }, [url]);
  return done.get(url) ?? null;
}
