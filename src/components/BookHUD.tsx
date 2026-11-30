import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  FileText,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  ZoomIn,
} from 'lucide-react';
import { BOOK_SPREADS, type HologramHotspot } from '../data/oceaniaLesson';

interface BookHUDProps {
  spreadIndex: number;
  activeHotspot: HologramHotspot | null;
  dockCollapsed: boolean;
  readingZoom: boolean;
  muted: boolean;
  onToggleDock: () => void;
  onToggleReadingZoom: () => void;
  onToggleMute: () => void;
  onGoToSpread: (idx: number) => void;
  onTriggerHotspot: (hotspotId: string) => void;
  onResetCamera: () => void;
  onOpenGuide: () => void;
  onOpenQuiz: () => void;
}

export function BookHUD({
  spreadIndex,
  activeHotspot,
  dockCollapsed,
  readingZoom,
  muted,
  onToggleDock,
  onToggleReadingZoom,
  onToggleMute,
  onGoToSpread,
  onTriggerHotspot,
  onResetCamera,
  onOpenGuide,
  onOpenQuiz,
}: BookHUDProps) {
  const currentSpread = BOOK_SPREADS[spreadIndex];

  return (
    <>
      {/* Minimal Top Bar */}
      <header className="fixed top-0 inset-x-0 z-20 flex items-center justify-between gap-4 px-5 py-3.5 bg-[#08101c]/92 border-b border-white/10 pointer-events-auto">
        <div className="flex items-center gap-3 min-w-0">
          <BookOpen className="w-5 h-5 text-cyan-400 shrink-0" />
          <h1 className="text-sm sm:text-base font-bold text-white whitespace-nowrap truncate">
            أطلس أوقيانوسيا الثلاثي الأبعاد
          </h1>
          <span className="hidden md:inline text-xs text-slate-400 whitespace-nowrap">
            · {currentSpread.chapterLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="p-2 rounded-lg border border-white/10 bg-[#0f1a2e] text-slate-200 hover:bg-[#162540] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenQuiz}
            className="px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 text-xs sm:text-sm font-bold hover:bg-cyan-400 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>الاختبار المعرفي (20)</span>
          </button>
        </div>
      </header>

      {/* Subtle hint when book is closed or open without hologram */}
      {!activeHotspot && (
        <div className="fixed top-16 right-5 z-10 pointer-events-none hidden sm:block">
          <p className="px-3 py-1.5 rounded-lg bg-[#08101c]/88 border border-white/10 text-xs text-slate-300">
            {spreadIndex === 0
              ? 'المس غلاف الكتاب لفتحه · اسحب للتدوير'
              : 'المس أي صورة على صفحتي الكتاب لإطلاق الهولوغرام · استعمل «قراءة مقربة» لقراءة الخرائط بوضوح'}
          </p>
        </div>
      )}

      {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(960px,95vw)] transition-transform duration-300 pointer-events-none ${
          dockCollapsed ? 'translate-y-[calc(100%-2.25rem)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onToggleDock}
            className="pointer-events-auto px-4 py-1 rounded-t-lg bg-[#0b1526]/95 border border-b-0 border-white/15 text-[11px] font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-cyan-400" />
                <span>إظهار أدوات التحكم</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-cyan-400" />
                <span>إخفاء الشريط</span>
              </>
            )}
          </button>
        </div>

        <div className="pointer-events-auto bg-[#0a1322]/95 border border-white/15 rounded-2xl shadow-2xl px-4 py-3 space-y-2.5">
          {/* Row 1: Page navigation + chapter jump tabs + reading tools */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={spreadIndex <= 0}
                onClick={() => onGoToSpread(spreadIndex - 1)}
                className="px-2.5 py-1.5 rounded-lg bg-[#111e34] border border-white/10 text-xs font-semibold text-slate-200 hover:bg-[#1a2c4b] disabled:opacity-35 disabled:cursor-not-allowed transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                <span>السابق</span>
              </button>

              <button
                type="button"
                disabled={spreadIndex >= BOOK_SPREADS.length - 1}
                onClick={() => onGoToSpread(spreadIndex + 1)}
                className="px-2.5 py-1.5 rounded-lg bg-[#111e34] border border-white/10 text-xs font-semibold text-slate-200 hover:bg-[#1a2c4b] disabled:opacity-35 disabled:cursor-not-allowed transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span>التالي</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            <nav aria-label="فصول الكتاب" className="flex items-center gap-1 overflow-x-auto">
              {BOOK_SPREADS.map((sp) => {
                const active = sp.id === spreadIndex;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => onGoToSpread(sp.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-[#111e34] text-slate-300 hover:text-white hover:bg-[#192b49]'
                    }`}
                  >
                    {sp.shortTitle}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleReadingZoom}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  readingZoom
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-[#111e34] border-white/10 text-slate-300 hover:text-white hover:bg-[#1a2c4b]'
                }`}
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>{readingZoom ? 'عرض الأطلس' : 'قراءة مقربة'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenGuide}
                className="px-2.5 py-1.5 rounded-lg bg-[#111e34] border border-white/10 text-xs font-semibold text-slate-300 hover:text-white hover:bg-[#1a2c4b] transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-amber-400" />
                <span>ملخص الدرس</span>
              </button>

              <button
                type="button"
                onClick={onResetCamera}
                title="إعادة ضبط زاوية الكاميرا"
                aria-label="ضبط الكاميرا"
                className="p-1.5 rounded-lg bg-[#111e34] border border-white/10 text-slate-300 hover:text-white hover:bg-[#1a2c4b] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Row 2: Hologram triggers for current spread */}
          {currentSpread.hotspots.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
              <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1 shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                صور الهولوغرام في هذه الصفحة:
              </span>
              {currentSpread.hotspots.map((spot) => {
                const isActive = activeHotspot?.id === spot.id;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => onTriggerHotspot(spot.id)}
                    className={`rounded-lg font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                      currentSpread.hotspots.length > 3 ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1 text-xs'
                    } ${
                      isActive
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-[#101c31] border-white/10 text-slate-200 hover:border-cyan-400/50'
                    }`}
                  >
                    {spot.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
