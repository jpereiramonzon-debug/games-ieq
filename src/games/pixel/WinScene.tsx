/** Bright pixel-art backdrop for the "chapter won" screen: sky, clouds, trees, grass and a treasure chest. */
import * as ART from './art';
import { useStage } from './stage';

export function WinScene() {
  const ref = useStage((ctx, w, _dt, t) => {
    const H = 180;
    const ground = 150;
    ART.skyBands(ctx, w, ground, '#1e8ee8', '#b4e2ff', 10);
    ART.orb(ctx, w - 40, 30, 9, '#fff6c8', 'rgba(255,250,210,0.5)');
    ART.cloudBank(ctx, w, t, { y: 112, count: Math.round(w / 80), scale: 1.1 });
    // Trees and bushes framing the scene.
    ART.tree(ctx, 26, ground + 1, 44, 1);
    ART.tree(ctx, 62, ground + 1, 34, 2);
    ART.bush(ctx, 92, ground + 1, 26, 3);
    ART.tree(ctx, w - 28, ground + 1, 46, 4);
    ART.tree(ctx, w - 66, ground + 1, 32, 5);
    ART.bush(ctx, w - 98, ground + 1, 24, 6);
    ART.grassEdge(ctx, 0, ground, w);
    ART.soil(ctx, 0, ground + 7, w, H - ground - 7);
    ART.chest(ctx, w / 2, ground + 2, t, 2);
    // Sparkles twinkling around the title.
    for (let i = 0; i < 16; i++) {
      const x = w * 0.18 + ((i * 53) % Math.round(w * 0.64));
      const y = 10 + ((i * 37) % 70);
      ART.sparkle(ctx, x, y, 1 + (i % 3), t * (2 + (i % 3)) + i * 1.7, i % 4 ? '#fff6b0' : '#ffffff');
    }
  });
  return <canvas ref={ref} className="pixelated absolute inset-0 h-full w-full" aria-hidden />;
}
