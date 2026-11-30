import { useEffect, useRef, useState } from 'react';
import { BookHUD } from './components/BookHUD';
import { HologramInfoPanel } from './components/HologramInfoPanel';
import { LessonGuideDrawer } from './components/LessonGuideDrawer';
import { QuizModal } from './components/QuizModal';
import { BOOK_SPREADS, type HologramHotspot } from './data/oceaniaLesson';
import { mountBookScene, type BookSceneAPI } from './three/BookScene';
import { soundFX } from './three/soundEffects';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneApiRef = useRef<BookSceneAPI | null>(null);

  const [spreadIndex, setSpreadIndex] = useState(0);
  const [activeHotspot, setActiveHotspot] = useState<HologramHotspot | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [readingZoom, setReadingZoom] = useState(false);
  const [muted, setMuted] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const api = mountBookScene(container, {
      onSpreadChange: (idx) => setSpreadIndex(idx),
      onHotspotSelect: (spot) => setActiveHotspot(spot),
      onWebGLContextError: (msg) => setWebglError(msg),
    });

    sceneApiRef.current = api;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setQuizOpen(false);
        setGuideOpen(false);
        api.clearHologram();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      api.dispose();
      sceneApiRef.current = null;
    };
  }, []);

  function handleToggleMute() {
    setMuted((prev) => {
      const next = !prev;
      soundFX.muted = next;
      return next;
    });
  }

  function handleToggleReadingZoom() {
    setReadingZoom((prev) => {
      const next = !prev;
      sceneApiRef.current?.setReadingZoom(next);
      return next;
    });
  }

  function handleJumpToSpread(idx: number) {
    sceneApiRef.current?.goToSpread(idx);
  }

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#08101c]">
      {/* Isolated WebGL mount node */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="منصة العرض ثلاثية الأبعاد لكتاب قارة أوقيانوسيا"
      />

      {/* Graceful fallback if WebGL fails */}
      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-6 bg-[#08101c]">
          <div className="max-w-md w-full p-6 rounded-2xl bg-[#0e1a2e] border border-white/15 text-center space-y-4">
            <h2 className="text-lg font-bold text-white">تعذر تشغيل العرض ثلاثي الأبعاد</h2>
            <p className="text-sm text-slate-300">{webglError}</p>
            <div className="grid grid-cols-2 gap-2 pt-2">
              {BOOK_SPREADS[1].hotspots.map((h) => (
                <img
                  key={h.id}
                  src={h.imageUrl}
                  alt={h.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-28 object-cover rounded-lg border border-white/10"
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Semantic 2D HUD Overlays */}
      <BookHUD
        spreadIndex={spreadIndex}
        activeHotspot={activeHotspot}
        dockCollapsed={dockCollapsed}
        readingZoom={readingZoom}
        muted={muted}
        onToggleDock={() => setDockCollapsed((v) => !v)}
        onToggleReadingZoom={handleToggleReadingZoom}
        onToggleMute={handleToggleMute}
        onGoToSpread={handleJumpToSpread}
        onTriggerHotspot={(id) => sceneApiRef.current?.activateHotspotById(id)}
        onResetCamera={() => {
          setReadingZoom(false);
          sceneApiRef.current?.resetCamera();
        }}
        onOpenGuide={() => setGuideOpen(true)}
        onOpenQuiz={() => setQuizOpen(true)}
      />

      <HologramInfoPanel
        hotspot={activeHotspot}
        onClose={() => sceneApiRef.current?.clearHologram()}
      />

      <LessonGuideDrawer
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        onJumpToSpread={handleJumpToSpread}
      />

      <QuizModal
        isOpen={quizOpen}
        onClose={() => setQuizOpen(false)}
        onJumpToSpread={handleJumpToSpread}
      />
    </main>
  );
}
