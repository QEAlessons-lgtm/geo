import { BookOpen, X } from 'lucide-react';
import { QUIZ_TOPICS } from '../data/oceaniaLesson';

interface LessonGuideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onJumpToSpread: (spreadIndex: number) => void;
}

export function LessonGuideDrawer({
  isOpen,
  onClose,
  onJumpToSpread,
}: LessonGuideDrawerProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ملخص الدرس للمراجعة السريعة"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 pointer-events-auto"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#0b1424] border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10 bg-[#0f1b30]">
          <div>
            <h2 className="text-lg font-bold text-white">
              ملخص الدرس الشامل للمراجعة السريعة
            </h2>
            <p className="text-xs text-slate-400">
              جميع خطوط الطول والعرض، التضاريس، المناخات، والمصطلحات
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الملخص"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scroll">
          {QUIZ_TOPICS.map((topic, idx) => (
            <section
              key={topic.id}
              className="p-4 rounded-xl bg-[#111e34] border border-white/10 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-bold text-cyan-300">
                  {idx + 1}. {topic.title}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    onJumpToSpread(topic.spreadIndex);
                    onClose();
                  }}
                  className="px-3 py-1 rounded-lg bg-[#0b1526] border border-white/10 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                  <span>عرض في الكتاب 3D</span>
                </button>
              </div>
              <ul className="space-y-1.5">
                {topic.reviewPoints.map((point, pIdx) => (
                  <li
                    key={pIdx}
                    className="text-xs sm:text-sm text-slate-200 leading-relaxed flex items-start gap-2"
                  >
                    <span className="text-cyan-400 font-bold select-none">•</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
