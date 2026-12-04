import { useEffect, useState } from 'react';
import { Settings, WifiOff } from 'lucide-react';
import { engine } from './audio/engine';
import GamesHub, { type GameId } from './GamesHub';
import { useT } from './i18n';
import { offlineState, useOffline } from './offline';
import { get, set, useStore, type Lang } from './store';
import { Segmented, Sheet, Slider, Toggle } from './ui/kit';
import { Intro } from './intro/Intro';
import { Mosaic } from './intro/Mosaic';

export default function App() {
  const t = useT();
  const [game, setGame] = useState<GameId | null>(null);
  const [settings, setSettings] = useState(false);
  // Opening screen on every visit (skipped when following a two-player invite).
  const [intro, setIntro] = useState(() => {
    // After a language change the page reloads straight to the games.
    let skip = false;
    try {
      skip = sessionStorage.getItem('gp-skip-intro') === '1';
      sessionStorage.removeItem('gp-skip-intro');
    } catch {
      /* storage blocked */
    }
    return !skip && !new URLSearchParams(location.search).get('sala');
  });
  const [reveal, setReveal] = useState(false);
  const lang = useStore((s) => s.lang);
  const volume = useStore((s) => s.volume);
  const bgm = useStore((s) => s.bgm);
  const voice = useStore((s) => s.jesusVoice);
  const storyVoices = useStore((s) => s.storyVoices);

  useEffect(() => {
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : lang;
  }, [lang]);

  // Browsers only allow audio after a gesture, and suspend it in the background.
  useEffect(() => {
    const unlock = () => engine.init();
    const onVisible = () => engine.setHidden(document.visibilityState === 'hidden');
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('pointerdown', unlock, { capture: true });
      window.removeEventListener('keydown', unlock, { capture: true });
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return (
    <div className="min-h-dvh bg-bg text-ink">
      {intro && (
        <Intro
          onDone={() => {
            setIntro(false);
            setReveal(true);
          }}
          onSettings={() => setSettings(true)}
        />
      )}
      {reveal && <Mosaic mode="in" onEnd={() => setReveal(false)} />}
      <main className="px-3 pb-[max(1rem,env(safe-area-inset-bottom))]" inert={intro}>
        <GamesHub game={game} setGame={setGame} onSettings={() => setSettings(true)} silent={intro} />
      </main>
      {settings && (
        <Sheet title={t('settings.title')} onClose={() => setSettings(false)}>
          <div className="flex flex-col gap-4">
            <Segmented<Lang>
              value={lang}
              onChange={(v) => {
                if (v === lang) return;
                set({ lang: v });
                // Game texts are read in the language of the moment they load: start fresh.
                try {
                  sessionStorage.setItem('gp-skip-intro', '1');
                } catch {
                  /* storage blocked */
                }
                location.reload();
              }}
              options={[
                { value: 'pt', label: 'Português' },
                { value: 'en', label: 'English' },
                { value: 'es', label: 'Español' },
              ]}
            />
            <Slider label="Volume" value={volume} onChange={(v) => set({ volume: v })} />
            <Toggle label="Música de fundo" checked={bgm} onChange={(v) => set({ bgm: v })} />
            <Toggle label="Vozes dos personagens" checked={storyVoices} onChange={(v) => set({ storyVoices: v })} />
            <Toggle label="Voz de Jesus" checked={voice} onChange={(v) => set({ jesusVoice: v })} />
            <OfflineStatus />
          </div>
        </Sheet>
      )}
    </div>
  );
}

/** Shows whether the games are saved on this device for playing without internet. */
function OfflineStatus() {
  const o = useOffline();
  if (o.app === 'unsupported') return null;
  const full = o.app === 'ready' && o.musicDone >= o.musicTotal;
  const text =
    o.app === 'error'
      ? 'Não foi possível salvar para jogar offline neste navegador.'
      : o.app === 'preparing'
        ? 'Salvando os jogos neste aparelho…'
        : full
          ? 'Pronto! Os jogos funcionam sem internet.'
          : o.downloading
            ? `Os jogos já funcionam sem internet. Baixando as músicas… ${o.musicDone}/${o.musicTotal}`
            : `Os jogos já funcionam sem internet. Músicas salvas: ${o.musicDone}/${o.musicTotal} (conecte-se para baixar o resto).`;
  return (
    <div className="flex items-start gap-3 rounded-xl bg-surface p-3 text-sm" role="status">
      <WifiOff size={18} className={full ? 'mt-0.5 shrink-0 text-good' : 'mt-0.5 shrink-0 text-muted'} />
      <div>
        <div className="font-semibold">Jogar offline</div>
        <div className="text-muted">{text}</div>
      </div>
    </div>
  );
}

// Handy while developing and in tests: window.aura.get() / window.aura.set().
if (import.meta.env.DEV) (window as unknown as { aura: unknown }).aura = { engine, get, set };
(window as unknown as { __offline: unknown }).__offline = offlineState;
