import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ListChecks,
  RotateCcw,
  Target,
  X,
  XCircle,
} from 'lucide-react';
import {
  QUIZ_QUESTIONS,
  QUIZ_TOPICS,
  type QuizQuestion,
  type QuizTopicId,
} from '../data/oceaniaLesson';

interface QuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJumpToSpread: (spreadIndex: number) => void;
}

interface AnswerRecord {
  questionId: number;
  topicId: QuizTopicId;
  correct: boolean;
}

export function QuizModal({ isOpen, onClose, onJumpToSpread }: QuizModalProps) {
  const [selectedTopicFilter, setSelectedTopicFilter] = useState<'all' | QuizTopicId>('all');
  const [started, setStarted] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [finished, setFinished] = useState(false);

  if (!isOpen) return null;

  const activeQuestions: QuizQuestion[] =
    selectedTopicFilter === 'all'
      ? QUIZ_QUESTIONS
      : QUIZ_QUESTIONS.filter((q) => q.topicId === selectedTopicFilter);

  const currentQuestion = activeQuestions[currentIdx];
  const hasAnswered = selectedOption !== null;
  const isCorrect = currentQuestion ? selectedOption === currentQuestion.correctIndex : false;

  function startQuiz(filter: 'all' | QuizTopicId) {
    setSelectedTopicFilter(filter);
    setStarted(true);
    setCurrentIdx(0);
    setSelectedOption(null);
    setAnswers([]);
    setFinished(false);
  }

  function handleSelectOption(optionIdx: number) {
    if (hasAnswered || !currentQuestion) return;
    setSelectedOption(optionIdx);
    setAnswers((prev) => [
      ...prev,
      {
        questionId: currentQuestion.id,
        topicId: currentQuestion.topicId,
        correct: optionIdx === currentQuestion.correctIndex,
      },
    ]);
  }

  function handleNext() {
    if (currentIdx + 1 < activeQuestions.length) {
      setCurrentIdx((i) => i + 1);
      setSelectedOption(null);
    } else {
      setFinished(true);
    }
  }

  function handleBackToMenu() {
    setStarted(false);
    setFinished(false);
    setSelectedOption(null);
    setAnswers([]);
    setCurrentIdx(0);
  }

  const totalCorrect = answers.filter((a) => a.correct).length;
  const totalCount = activeQuestions.length;
  const overallPercent = totalCount > 0 ? Math.round((totalCorrect / totalCount) * 100) : 0;

  // Build per-heading statistics for evaluated topics
  const evaluatedTopics = (
    selectedTopicFilter === 'all'
      ? QUIZ_TOPICS
      : QUIZ_TOPICS.filter((t) => t.id === selectedTopicFilter)
  ).map((topic) => {
    const topicQs = activeQuestions.filter((q) => q.topicId === topic.id);
    const topicAns = answers.filter((a) => a.topicId === topic.id);
    const correctCount = topicAns.filter((a) => a.correct).length;
    const percent = topicQs.length > 0 ? Math.round((correctCount / topicQs.length) * 100) : 0;
    return {
      ...topic,
      total: topicQs.length,
      correctCount,
      percent,
    };
  });

  // Headings the student needs to review (score < 100%, sorted weakest first)
  const topicsToReview = evaluatedTopics
    .filter((t) => t.percent < 100)
    .sort((a, b) => a.percent - b.percent);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="الاختبار المعرفي لدرس قارة أوقيانوسيا"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 pointer-events-auto"
    >
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-[#0b1424] border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10 bg-[#0f1b30]">
          <div>
            <h2 className="text-lg font-bold text-white">
              مركز التقييم والمراجعة · قارة أوقيانوسيا
            </h2>
            <p className="text-xs text-slate-400">
              {!started
                ? 'اختر اختباراً شاملاً (20 سؤالاً) أو ركّز على عنوان محدد'
                : finished
                  ? 'نسبة الإجابة وخطة المراجعة الشخصية'
                  : `السؤال ${currentIdx + 1} من ${activeQuestions.length} · ${currentQuestion.topic}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الاختبار"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 custom-scroll">
          {!started ? (
            <div className="space-y-6">
              <div className="p-5 rounded-xl bg-[#111e34] border border-cyan-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <ListChecks className="w-5 h-5 text-cyan-400" />
                    <span>الاختبار الشامل لجميع عناوين الدرس</span>
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    20 سؤالاً (4 أسئلة لكل عنوان) مع حساب نسبة الإجابة وتحديد النقاط التي يجب عليك مراجعتها في النهاية.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startQuiz('all')}
                  className="px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 text-sm font-bold hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  ابدأ الاختبار الشامل (20)
                </button>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-400">
                  أو تدرّب على عنوان محدد (4 أسئلة لكل عنوان):
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {QUIZ_TOPICS.map((topic, idx) => (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => startQuiz(topic.id)}
                      className="text-right p-4 rounded-xl bg-[#101c31] border border-white/10 hover:border-cyan-400/50 hover:bg-[#152541] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-cyan-400 font-semibold">
                          العنوان {idx + 1} · 4 أسئلة
                        </p>
                        <p className="text-sm font-bold text-white mt-0.5 truncate">
                          {topic.title}
                        </p>
                      </div>
                      <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : !finished && currentQuestion ? (
            <div className="space-y-5">
              {/* Progress Bar */}
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 transition-all duration-300"
                  style={{
                    width: `${((currentIdx + (hasAnswered ? 1 : 0)) / activeQuestions.length) * 100}%`,
                  }}
                />
              </div>

              <h3 className="text-base md:text-lg font-bold text-white leading-relaxed">
                {currentQuestion.question}
              </h3>

              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const isThisSelected = selectedOption === idx;
                  const isThisCorrect = idx === currentQuestion.correctIndex;

                  let cardStyle =
                    'bg-[#111e34] border-white/10 text-slate-100 hover:border-cyan-400/50 hover:bg-[#162744]';
                  if (hasAnswered) {
                    if (isThisCorrect) {
                      cardStyle = 'bg-emerald-950/80 border-emerald-400 text-emerald-100';
                    } else if (isThisSelected) {
                      cardStyle = 'bg-rose-950/80 border-rose-400 text-rose-100';
                    } else {
                      cardStyle = 'bg-[#0e182a] border-white/5 text-slate-400 opacity-70';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={hasAnswered}
                      onClick={() => handleSelectOption(idx)}
                      className={`w-full text-right px-4 py-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${cardStyle}`}
                    >
                      <span className="text-sm font-medium leading-relaxed">{opt}</span>
                      {hasAnswered && isThisCorrect && (
                        <span className="flex items-center gap-1 text-xs font-bold text-emerald-300 shrink-0">
                          <CheckCircle2 className="w-4 h-4" />
                          صحيح
                        </span>
                      )}
                      {hasAnswered && isThisSelected && !isThisCorrect && (
                        <span className="flex items-center gap-1 text-xs font-bold text-rose-300 shrink-0">
                          <XCircle className="w-4 h-4" />
                          خطأ
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {hasAnswered && (
                <div
                  className={`p-4 rounded-xl border ${
                    isCorrect
                      ? 'bg-emerald-950/40 border-emerald-500/35'
                      : 'bg-amber-950/40 border-amber-500/35'
                  }`}
                >
                  <p className="text-xs font-bold mb-1 text-white">
                    {isCorrect ? 'إجابة صحيحة — أحسنت!' : 'توضيح من الدرس:'}
                  </p>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {currentQuestion.explanation}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Overall Percentage Banner */}
              <div className="p-5 rounded-xl bg-[#111e34] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-right">
                <div className="flex items-center gap-4">
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-400/35 text-cyan-300 shrink-0">
                    <Award className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">نسبة الإجابة الإجمالية</p>
                    <p className="text-3xl font-bold text-white tabular-nums">
                      {overallPercent}%{' '}
                      <span className="text-sm font-semibold text-cyan-300">
                        ({totalCorrect} من {totalCount})
                      </span>
                    </p>
                  </div>
                </div>
                <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
                  {overallPercent >= 85
                    ? 'مستوى ممتاز! أنت متمكن من تضاريس ومناخات وإحداثيات أوقيانوسيا.'
                    : overallPercent >= 60
                      ? 'أداء جيد جداً، راجع العناوين ذات النسبة الأقل بالأسفل لبلوغ العلامة الكاملة.'
                      : 'يُنصح بمراجعة العناوين المحددة أدناه داخل الكتاب ثلاثي الأبعاد ثم إعادة المحاولة.'}
                </p>
              </div>

              {/* Per-Heading Answer Percentage Breakdown */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-white">نسبة الإجابة حسب كل عنوان:</h3>
                <div className="space-y-2">
                  {evaluatedTopics.map((topic) => {
                    const statusLabel =
                      topic.percent === 100
                        ? 'متقن'
                        : topic.percent >= 50
                          ? 'يحتاج تثبيتاً'
                          : 'أولوية المراجعة';
                    const barColor =
                      topic.percent === 100
                        ? 'bg-emerald-400'
                        : topic.percent >= 50
                          ? 'bg-amber-400'
                          : 'bg-rose-400';
                    return (
                      <div
                        key={topic.id}
                        className="p-3.5 rounded-xl bg-[#101c31] border border-white/10 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="font-bold text-slate-100">{topic.title}</span>
                          <div className="flex items-center gap-2 shrink-0 tabular-nums">
                            <span className="text-slate-400">{statusLabel}</span>
                            <span className="font-bold text-cyan-300">
                              {topic.percent}% ({topic.correctCount}/{topic.total})
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full ${barColor} transition-all duration-300`}
                            style={{ width: `${topic.percent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Personalized Review Recommendations */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Target className="w-4 h-4 text-amber-400" />
                  <span>ماذا يجب على التلميذ مراجعته؟</span>
                </h3>

                {topicsToReview.length === 0 ? (
                  <div className="p-4 rounded-xl bg-emerald-950/35 border border-emerald-500/35 text-sm text-emerald-100">
                    أحسنت! أجبت بنسبة 100% على جميع العناوين المختبرة ولا توجد نقاط ضعف تحتاج للمراجعة.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {topicsToReview.map((topic) => (
                      <div
                        key={topic.id}
                        className="p-4 rounded-xl bg-[#131f36] border border-amber-400/30 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-sm font-bold text-amber-200">
                            راجع عنوان: {topic.title} ({topic.percent}%)
                          </h4>
                          <button
                            type="button"
                            onClick={() => {
                              onJumpToSpread(topic.spreadIndex);
                              onClose();
                            }}
                            className="px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 transition-colors flex items-center gap-1.5 cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>افتح الفصل في الكتاب 3D</span>
                          </button>
                        </div>

                        <ul className="space-y-1.5">
                          {topic.reviewPoints.map((pt, idx) => (
                            <li
                              key={idx}
                              className="text-xs text-slate-200 leading-relaxed flex items-start gap-2"
                            >
                              <span className="text-amber-400 font-bold select-none">•</span>
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-white/10 bg-[#0f1b30]">
          {!started ? (
            <>
              <span className="text-xs text-slate-400">
                5 عناوين رئيسية · 20 سؤالاً تفاعلياً
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </>
          ) : !finished ? (
            <>
              <button
                type="button"
                onClick={handleBackToMenu}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                تغيير العنوان
              </button>
              <span className="text-xs text-slate-400 tabular-nums">
                الإجابات الصحيحة: {totalCorrect}
              </span>
              <button
                type="button"
                disabled={!hasAnswered}
                onClick={handleNext}
                className="px-5 py-2.5 rounded-lg text-sm font-bold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-2 cursor-pointer"
              >
                <span>
                  {currentIdx + 1 < activeQuestions.length ? 'السؤال التالي' : 'عرض النسبة وخطة المراجعة'}
                </span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleBackToMenu}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-200 bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
              >
                قائمة العناوين
              </button>
              <button
                type="button"
                onClick={() => startQuiz(selectedTopicFilter)}
                className="px-5 py-2.5 rounded-lg text-sm font-bold bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة الاختبار</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
