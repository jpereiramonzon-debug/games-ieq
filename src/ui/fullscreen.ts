/**
 * Full screen + landscape lock. Browsers only allow it inside a user gesture (tap / key), so
 * call it from an event handler. iPhone Safari has no element full screen: there the page fills
 * the screen when added to the home screen (the manifest asks for "fullscreen" display).
 */
export function enterFullscreen() {
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  if (document.fullscreenElement) return;
  const req = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : (el.webkitRequestFullscreen?.(), Promise.resolve());
  Promise.resolve(req)
    .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.('landscape'))
    .catch(() => undefined);
}
