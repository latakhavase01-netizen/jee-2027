import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Delete,
  Eraser,
  Eye,
  EyeOff,
  Flag,
  Grid3X3,
  Image as ImageIcon,
  Send,
  X,
} from 'lucide-react';
import { RANKERS_SUBJECTS, RankersOption, RankersSubject, RankersTestDef } from '../data/rankers';
import { MathText } from './MathText';
import { PdfQuestionSliceViewer, PdfTightFigureCrop, prewarmPdfPage } from './PdfQuestionSliceViewer';

export const RANKERS_DRAFT_PREFIX = 'jee2027_rankers_cbt_draft_';

export interface RankersCbtDraft {
  answers: Record<string, string | number>;
  marked: Record<number, boolean>;
  visited: Record<number, boolean>;
  questionTimeSec?: Record<number, number>;
  startedAt?: string;
  activeQNo: number;
  remainingSec: number;
  savedAt: string;
}

export function hasRankersDraft(testId: string): boolean {
  try {
    return Boolean(window.localStorage.getItem(`${RANKERS_DRAFT_PREFIX}${testId}`));
  } catch {
    return false;
  }
}

export function clearRankersDraft(testId: string): void {
  try {
    window.localStorage.removeItem(`${RANKERS_DRAFT_PREFIX}${testId}`);
  } catch {
    // ignore storage errors
  }
}

function formatCountdown(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

interface RankersCbtExamEngineProps {
  test: RankersTestDef;
  resumeDraft?: boolean;
  onSubmit: (payload: {
    answers: Record<string, string | number>;
    questionTimeSec: Record<number, number>;
    startedAt: string;
    durationSec: number;
    autoSubmitted: boolean;
  }) => void;
  onExitWithoutSubmit: () => void;
}

const FALLBACK_OPTIONS: RankersOption[] = [
  { label: 'A', optionNumber: 1, text: 'Option A' },
  { label: 'B', optionNumber: 2, text: 'Option B' },
  { label: 'C', optionNumber: 3, text: 'Option C' },
  { label: 'D', optionNumber: 4, text: 'Option D' },
];

export const RankersCbtExamEngine: React.FC<RankersCbtExamEngineProps> = ({
  test,
  resumeDraft = false,
  onSubmit,
  onExitWithoutSubmit,
}) => {
  const totalSec = test.durationMin * 60;
  const draftKey = `${RANKERS_DRAFT_PREFIX}${test.id}`;
  const testCode = test.testCode || `JRTS-${String(test.paperNumber).padStart(3, '0')}`;

  const initialDraft = useMemo<RankersCbtDraft | null>(() => {
    if (!resumeDraft) return null;
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (!raw) return null;
      return JSON.parse(raw) as RankersCbtDraft;
    } catch {
      return null;
    }
  }, [draftKey, resumeDraft]);

  const startedAtRef = useRef<string>(initialDraft?.startedAt || new Date().toISOString());

  const [answers, setAnswers] = useState<Record<string, string | number>>(
    () => initialDraft?.answers || {}
  );
  const [marked, setMarked] = useState<Record<number, boolean>>(() => initialDraft?.marked || {});
  const [visited, setVisited] = useState<Record<number, boolean>>(
    () => initialDraft?.visited || { 1: true }
  );
  const [questionTimeSec, setQuestionTimeSec] = useState<Record<number, number>>(
    () => initialDraft?.questionTimeSec || {}
  );
  const [activeQNo, setActiveQNo] = useState<number>(() => initialDraft?.activeQNo || 1);
  const [remainingSec, setRemainingSec] = useState<number>(() =>
    initialDraft && typeof initialDraft.remainingSec === 'number'
      ? Math.max(1, initialDraft.remainingSec)
      : totalSec
  );
  const [showOriginalCard, setShowOriginalCard] = useState<boolean>(false);
  const [paletteDrawerOpen, setPaletteDrawerOpen] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [isLockedSubmitted, setIsLockedSubmitted] = useState(false);
  const submittedRef = useRef(false);

  const currentQuestion = test.questions[activeQNo - 1] || test.questions[0];
  const currentSubject = currentQuestion.subject;

  const stateRef = useRef({ answers, remainingSec, questionTimeSec, activeQNo });
  stateRef.current = { answers, remainingSec, questionTimeSec, activeQNo };

  const finalizeSubmit = useCallback(
    (autoSubmitted: boolean) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setIsLockedSubmitted(true);
      clearRankersDraft(test.id);
      const spent = Math.max(1, totalSec - stateRef.current.remainingSec);
      onSubmit({
        answers: stateRef.current.answers,
        questionTimeSec: stateRef.current.questionTimeSec,
        startedAt: startedAtRef.current,
        durationSec: spent,
        autoSubmitted,
      });
    },
    [onSubmit, test.id, totalSec]
  );

  // 180-minute countdown timer + per-question elapsed time tracking with automatic submission at 00:00:00
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (submittedRef.current) return;
      const curQ = stateRef.current.activeQNo;
      setQuestionTimeSec((prev) => ({ ...prev, [curQ]: (prev[curQ] || 0) + 1 }));
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          window.setTimeout(() => finalizeSubmit(true), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finalizeSubmit]);

  // Mark visited & prewarm PDF page for snappy figure / original-question rendering
  useEffect(() => {
    setVisited((prev) => (prev[activeQNo] ? prev : { ...prev, [activeQNo]: true }));
    const nextQ = test.questions[activeQNo];
    if (!nextQ) return;
    const prewarmPage =
      nextQ.figureSlice?.pageNumber ||
      nextQ.options?.find((o) => o.figureSlice)?.figureSlice?.pageNumber ||
      (showOriginalCard ? nextQ.slices[0]?.pageNumber : undefined);
    if (prewarmPage) {
      prewarmPdfPage(test.pdfUrl, prewarmPage);
    }
  }, [activeQNo, showOriginalCard, test.pdfUrl, test.questions]);

  // Persist live draft in localStorage (survives page refresh cleanly)
  useEffect(() => {
    if (submittedRef.current) return;
    try {
      const payload: RankersCbtDraft = {
        answers,
        marked,
        visited,
        questionTimeSec,
        startedAt: startedAtRef.current,
        activeQNo,
        remainingSec,
        savedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(draftKey, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [answers, marked, visited, questionTimeSec, activeQNo, remainingSec, draftKey]);

  const setQuestionAnswer = useCallback((qNo: number, val: string | number | null) => {
    if (submittedRef.current) return;
    setAnswers((prev) => {
      const next = { ...prev };
      if (val === null || val === '') {
        delete next[String(qNo)];
      } else {
        next[String(qNo)] = val;
      }
      return next;
    });
  }, []);

  const currentVal = answers[String(activeQNo)];
  const currentValStr = currentVal !== undefined && currentVal !== null ? String(currentVal) : '';

  const isAnswered = useCallback(
    (qNo: number) => {
      const v = answers[String(qNo)];
      return v !== undefined && v !== null && String(v).trim() !== '';
    },
    [answers]
  );

  const stats = useMemo(() => {
    let answered = 0;
    let markedOnly = 0;
    let answeredAndMarked = 0;
    let notAnswered = 0;
    let notVisited = 0;
    const perSubject: Record<RankersSubject, { answered: number; total: number; firstQ: number }> = {
      Physics: { answered: 0, total: 25, firstQ: 1 },
      Chemistry: { answered: 0, total: 25, firstQ: 26 },
      Mathematics: { answered: 0, total: 25, firstQ: 51 },
    };

    for (const q of test.questions) {
      const ans = isAnswered(q.qNo);
      const mrk = Boolean(marked[q.qNo]);
      const vis = Boolean(visited[q.qNo]);
      if (ans) perSubject[q.subject].answered += 1;

      if (ans && mrk) answeredAndMarked += 1;
      else if (ans) answered += 1;
      else if (mrk) markedOnly += 1;
      else if (vis) notAnswered += 1;
      else notVisited += 1;
    }

    return {
      answered,
      markedOnly,
      answeredAndMarked,
      totalAnswered: answered + answeredAndMarked,
      totalMarked: markedOnly + answeredAndMarked,
      notAnswered,
      notVisited,
      perSubject,
    };
  }, [test.questions, isAnswered, marked, visited]);

  const jumpToSubject = (sub: RankersSubject) => {
    setActiveQNo(stats.perSubject[sub].firstQ);
  };

  const handleSaveAndNext = () => {
    if (isLockedSubmitted) return;
    setMarked((prev) => {
      if (!prev[activeQNo]) return prev;
      const next = { ...prev };
      delete next[activeQNo];
      return next;
    });
    if (activeQNo < 75) setActiveQNo(activeQNo + 1);
  };

  const handleToggleMarkForReview = () => {
    if (isLockedSubmitted) return;
    setMarked((prev) => {
      const next = { ...prev };
      if (next[activeQNo]) delete next[activeQNo];
      else next[activeQNo] = true;
      return next;
    });
  };

  const handleMarkForReviewAndNext = () => {
    if (isLockedSubmitted) return;
    setMarked((prev) => ({ ...prev, [activeQNo]: true }));
    if (activeQNo < 75) setActiveQNo(activeQNo + 1);
  };

  const handleClearResponse = () => {
    if (isLockedSubmitted) return;
    setQuestionAnswer(activeQNo, null);
    setMarked((prev) => {
      if (!prev[activeQNo]) return prev;
      const next = { ...prev };
      delete next[activeQNo];
      return next;
    });
  };

  const handleKeypadPress = (key: string) => {
    if (isLockedSubmitted) return;
    if (key === 'CLEAR') {
      setQuestionAnswer(activeQNo, null);
      return;
    }
    if (key === 'BACK') {
      setQuestionAnswer(activeQNo, currentValStr.slice(0, -1));
      return;
    }
    if (key === '-') {
      if (currentValStr.startsWith('-')) {
        setQuestionAnswer(activeQNo, currentValStr.slice(1));
      } else {
        setQuestionAnswer(activeQNo, `-${currentValStr}`);
      }
      return;
    }
    if (key === '.' && currentValStr.includes('.')) return;
    if (currentValStr.length >= 10) return;
    setQuestionAnswer(activeQNo, currentValStr + key);
  };

  const subjectQuestions = useMemo(
    () => test.questions.filter((q) => q.subject === currentSubject),
    [test.questions, currentSubject]
  );

  const getPaletteButtonClass = (qNo: number) => {
    const ans = isAnswered(qNo);
    const mrk = Boolean(marked[qNo]);
    const vis = Boolean(visited[qNo]);
    const isActive = qNo === activeQNo;

    let base = 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200';
    if (ans && mrk) {
      base = 'bg-violet-600 text-white border-violet-700 ring-2 ring-emerald-400';
    } else if (ans) {
      base = 'bg-emerald-600 text-white border-emerald-700';
    } else if (mrk) {
      base = 'bg-violet-600 text-white border-violet-700';
    } else if (vis) {
      base = 'bg-rose-500 text-white border-rose-600';
    }

    return `${base} ${isActive ? 'ring-2 ring-offset-2 ring-[#0f2342] scale-105 font-extrabold' : ''}`;
  };

  const timerUrgent = remainingSec <= 300;
  const timerWarn = remainingSec <= 900 && !timerUrgent;
  const paddedQ = String(currentQuestion.qNo).padStart(2, '0');
  const displayOptions =
    currentQuestion.options && currentQuestion.options.length === 4
      ? currentQuestion.options
      : FALLBACK_OPTIONS;
  const activeQSpent = questionTimeSec[activeQNo] || 0;

  const renderPaletteContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wide">
            Question Palette
          </span>
          <span className="text-[11px] font-mono font-bold text-[#0f2342] dark:text-blue-300">
            {stats.totalAnswered}/75 Answered
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-[10px] font-semibold">
          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-5 h-5 rounded-md bg-emerald-600 text-white font-mono font-bold inline-flex items-center justify-center">
              {stats.answered}
            </span>
            Answered
          </div>
          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-5 h-5 rounded-md bg-rose-500 text-white font-mono font-bold inline-flex items-center justify-center">
              {stats.notAnswered}
            </span>
            Not Answered
          </div>
          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-5 h-5 rounded-md bg-violet-600 text-white font-mono font-bold inline-flex items-center justify-center">
              {stats.markedOnly}
            </span>
            Marked
          </div>
          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-5 h-5 rounded-md bg-slate-200 text-slate-700 font-mono font-bold inline-flex items-center justify-center">
              {stats.notVisited}
            </span>
            Not Visited
          </div>
          <div className="col-span-2 flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-5 h-5 rounded-md bg-violet-600 ring-2 ring-emerald-400 text-white font-mono font-bold inline-flex items-center justify-center">
              {stats.answeredAndMarked}
            </span>
            Answered &amp; Marked for Review
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        <div>
          <div className="text-[11px] font-extrabold text-[#0f2342] dark:text-blue-300 mb-2 flex items-center justify-between">
            <span>{currentSubject} · Single Correct MCQ</span>
            <span className="font-mono text-[10px] text-slate-400">
              Q{subjectQuestions[0].qNo}–Q{subjectQuestions[19].qNo}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {subjectQuestions.slice(0, 20).map((q) => (
              <button
                key={q.qNo}
                type="button"
                onClick={() => {
                  setActiveQNo(q.qNo);
                  setPaletteDrawerOpen(false);
                }}
                className={`h-9 rounded-lg border text-xs font-mono font-bold transition-all ${getPaletteButtonClass(
                  q.qNo
                )}`}
              >
                {q.qNo}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-extrabold text-[#0f2342] dark:text-blue-300 mb-2 flex items-center justify-between">
            <span>{currentSubject} · Integer / Numerical</span>
            <span className="font-mono text-[10px] text-slate-400">
              Q{subjectQuestions[20].qNo}–Q{subjectQuestions[24].qNo}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {subjectQuestions.slice(20, 25).map((q) => (
              <button
                key={q.qNo}
                type="button"
                onClick={() => {
                  setActiveQNo(q.qNo);
                  setPaletteDrawerOpen(false);
                }}
                className={`h-9 rounded-lg border text-xs font-mono font-bold transition-all ${getPaletteButtonClass(
                  q.qNo
                )}`}
              >
                {q.qNo}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="text-[10px] uppercase font-bold text-slate-400">Switch Subject</div>
          <div className="grid grid-cols-3 gap-1.5">
            {RANKERS_SUBJECTS.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => jumpToSubject(sub)}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                  currentSubject === sub
                    ? 'bg-[#0f2342] text-white border-[#0f2342]'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {sub.slice(0, 4)} ({stats.perSubject[sub].answered}/25)
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70">
        <button
          type="button"
          onClick={() => {
            setPaletteDrawerOpen(false);
            setConfirmSubmitOpen(true);
          }}
          className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          Submit Examination
        </button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[100] bg-[#f4f6fa] dark:bg-slate-950 flex flex-col">
      {/* TOP HEADER */}
      <header className="bg-[#0f2342] text-white border-b border-slate-800 shadow-sm shrink-0">
        <div className="px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmExitOpen(true)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
              title="Pause & Exit"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 truncate">
                JEE RANKERS · {testCode} · {test.seriesLabel}
              </div>
              <div className="text-xs sm:text-sm font-extrabold truncate">
                JEE Rankers Test Series {test.paperNumber} ({test.badge})
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`px-3 py-1.5 rounded-xl font-mono text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 border ${
                timerUrgent
                  ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                  : timerWarn
                  ? 'bg-amber-500 border-amber-300 text-slate-950'
                  : 'bg-white/10 border-white/20 text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {formatCountdown(remainingSec)}
            </div>

            <button
              type="button"
              onClick={() => setPaletteDrawerOpen(true)}
              className="lg:hidden px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1"
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              {stats.totalAnswered}/75
            </button>

            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(true)}
              className="hidden sm:inline-flex px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold items-center gap-1.5 shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              Submit
            </button>
          </div>
        </div>

        {/* SUBJECT TABS BAR */}
        <div className="px-3 sm:px-5 bg-[#16305a] border-t border-white/10 flex items-center gap-1.5 overflow-x-auto py-1.5">
          {RANKERS_SUBJECTS.map((sub) => {
            const active = currentSubject === sub;
            const range = sub === 'Physics' ? 'Q1–25' : sub === 'Chemistry' ? 'Q26–50' : 'Q51–75';
            return (
              <button
                key={sub}
                type="button"
                onClick={() => jumpToSubject(sub)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap inline-flex items-center gap-2 ${
                  active ? 'bg-white text-[#0f2342] shadow-xs' : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                <span>{sub}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                    active ? 'bg-emerald-50 text-emerald-700' : 'bg-black/20 text-blue-100'
                  }`}
                >
                  {stats.perSubject[sub].answered}/25 · {range}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      {/* BODY: TYPED QUESTION WORKSPACE + PALETTE SIDEBAR */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-6">
            <div className="max-w-3xl mx-auto space-y-4">
              {/* QUESTION HEADER BAR (Matching 03/04/05 mockups + Original Question Crop Toggle) */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                    Q{paddedQ} / 75
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider">
                    {currentQuestion.subject}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold uppercase tracking-wider">
                    {currentQuestion.type === 'single_correct_mcq'
                      ? 'SINGLE CORRECT MCQ'
                      : 'INTEGER / NUMERICAL'}
                  </span>
                  {marked[activeQNo] && (
                    <span className="px-2 py-0.5 rounded-md bg-violet-100 text-violet-800 text-[10px] font-bold inline-flex items-center gap-1">
                      <Flag className="w-3 h-3" />
                      Marked
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="text-[11px] font-mono text-slate-400" title="Time spent on this question">
                    {Math.floor(activeQSpent / 60)}m {activeQSpent % 60}s
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowOriginalCard((v) => !v)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                      showOriginalCard
                        ? 'bg-[#0f2342] text-white border-[#0f2342]'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-blue-50'
                    }`}
                    title="Toggle individual tightly-cropped picture of this question and its printed options"
                  >
                    {showOriginalCard ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    {showOriginalCard ? 'Hide Question Print' : 'Original Question Print'}
                  </button>
                  <div className="text-xs font-mono font-bold">
                    <span className="text-emerald-600">+4</span>
                    <span className="text-slate-300 mx-1">/</span>
                    <span className="text-rose-600">−1</span>
                  </div>
                </div>
              </div>

              {/* TYPED QUESTION STATEMENT + OPTIONAL SEPARATE TIGHT FIGURE + INDIVIDUAL QUESTION PRINT */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-5">
                <div className="text-[15px] sm:text-base font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                  <MathText text={currentQuestion.questionText || ''} />
                </div>

                {/* SEPARATE TIGHT FIGURE / GRAPH / CIRCUIT / STRUCTURE ONLY WHEN NEEDED */}
                {currentQuestion.figureSlice && (
                  <PdfTightFigureCrop
                    pdfUrl={test.pdfUrl}
                    slice={currentQuestion.figureSlice}
                    alt={`Figure for Question ${currentQuestion.qNo}`}
                    variant="figure"
                  />
                )}

                {/* INDIVIDUAL TIGHTLY-CROPPED ORIGINAL PRINTED QUESTION + OPTIONS PICTURE (NEVER FULL PAGE!) */}
                {showOriginalCard && currentQuestion.slices.length > 0 && (
                  <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#0f2342] dark:text-blue-200">
                      <span className="inline-flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5" />
                        Original Printed Question &amp; Options — Q{paddedQ}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">
                        Tight Single-Question Crop · p.{currentQuestion.slices[0].pageNumber}
                      </span>
                    </div>
                    <PdfQuestionSliceViewer
                      pdfUrl={test.pdfUrl}
                      slices={currentQuestion.slices}
                      qNo={currentQuestion.qNo}
                      compact
                      showFullPageButton={false}
                    />
                  </div>
                )}

                {/* RESPONSE INPUT: 4 SEPARATE FULL-WIDTH CLICKABLE A/B/C/D RADIO CARDS OR NUMERICAL INPUT */}
                {currentQuestion.type === 'single_correct_mcq' ? (
                  <div className="space-y-2.5 pt-1" role="radiogroup" aria-label={`Options for Question ${currentQuestion.qNo}`}>
                    {displayOptions.map((opt) => {
                      const selected = Number(currentVal) === opt.optionNumber;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          role="radio"
                          disabled={isLockedSubmitted}
                          aria-checked={selected}
                          onClick={() => setQuestionAnswer(activeQNo, opt.optionNumber)}
                          className={`w-full text-left px-4 py-3.5 rounded-xl border-2 transition-all flex items-center gap-3.5 ${
                            selected
                              ? 'border-[#0f2342] bg-[#0f2342]/[0.04] dark:border-blue-400 dark:bg-blue-950/40 shadow-xs'
                              : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/70 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <span
                            className={`text-sm font-extrabold font-mono w-5 text-center shrink-0 ${
                              selected ? 'text-[#0f2342] dark:text-blue-300' : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {opt.label}
                          </span>
                          <span
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                              selected
                                ? 'border-[#0f2342] dark:border-blue-400'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {selected && (
                              <span className="w-2.5 h-2.5 rounded-full bg-[#0f2342] dark:bg-blue-400" />
                            )}
                          </span>
                          <div className="flex-1 min-w-0 text-sm font-medium text-slate-800 dark:text-slate-100">
                            {opt.figureSlice ? (
                              <PdfTightFigureCrop
                                pdfUrl={test.pdfUrl}
                                slice={opt.figureSlice}
                                alt={`Option ${opt.label} for Question ${currentQuestion.qNo}`}
                                variant="option"
                              />
                            ) : (
                              <MathText text={opt.text || `Option ${opt.label}`} />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="rankers-integer-input"
                        className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white"
                      >
                        Numerical answer
                      </label>
                      {currentValStr && (
                        <span className="text-[11px] font-semibold text-emerald-600 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Saved: {currentValStr}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 max-w-md">
                      <input
                        id="rankers-integer-input"
                        type="text"
                        inputMode="decimal"
                        disabled={isLockedSubmitted}
                        value={currentValStr}
                        onChange={(e) => {
                          const cleaned = e.target.value.replace(/[^0-9.-]/g, '');
                          setQuestionAnswer(activeQNo, cleaned);
                        }}
                        placeholder="Enter your answer"
                        className="flex-1 px-4 py-3 rounded-xl border-2 border-slate-300 dark:border-slate-700 focus:border-[#0f2342] dark:focus:border-blue-400 outline-none bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-base font-extrabold tracking-wide"
                      />
                      <button
                        type="button"
                        onClick={() => handleKeypadPress('CLEAR')}
                        className="px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600"
                      >
                        Clear
                      </button>
                    </div>

                    <p className="text-[11px] text-slate-500">
                      Numeric keyboard on mobile; no A/B/C/D options. Use the keypad below or type directly.
                    </p>

                    <div className="grid grid-cols-4 gap-2 max-w-xs">
                      {['7', '8', '9', 'BACK', '4', '5', '6', '-', '1', '2', '3', '.', '0'].map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleKeypadPress(k)}
                          className={`h-10 rounded-lg border font-mono text-sm font-bold transition-colors inline-flex items-center justify-center ${
                            k === '0' ? 'col-span-2' : ''
                          } ${
                            k === 'BACK'
                              ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 hover:border-[#0f2342]'
                          }`}
                        >
                          {k === 'BACK' ? <Delete className="w-4 h-4" /> : k}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* BOTTOM CBT CONTROL BAR */}
          <div className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-3 sm:px-5 py-3 shrink-0">
            <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeQNo <= 1}
                  onClick={() => setActiveQNo((q) => Math.max(1, q - 1))}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold uppercase tracking-wide inline-flex items-center gap-1 disabled:opacity-40 hover:bg-slate-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={handleClearResponse}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Clear Response</span>
                  <span className="sm:hidden">Clear</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleMarkForReview}
                  className={`hidden md:inline-flex px-3 py-2.5 rounded-xl border text-xs font-bold items-center gap-1.5 transition-colors ${
                    marked[activeQNo]
                      ? 'bg-violet-100 border-violet-300 text-violet-800'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-violet-700 dark:text-violet-300 hover:bg-violet-50'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  {marked[activeQNo] ? 'Unmark' : 'Mark for Review'}
                </button>
                <button
                  type="button"
                  onClick={handleMarkForReviewAndNext}
                  className="px-3.5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Mark for Review &amp; Next</span>
                  <span className="sm:hidden">Review &amp; Next</span>
                </button>
                <button
                  type="button"
                  onClick={activeQNo < 75 ? handleSaveAndNext : () => setConfirmSubmitOpen(true)}
                  className="px-5 py-2.5 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] text-white text-xs font-extrabold uppercase tracking-wide inline-flex items-center gap-1.5 shadow-sm"
                >
                  {activeQNo < 75 ? (
                    <>
                      Save &amp; Next
                      <ChevronRight className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      Finish &amp; Submit
                      <Send className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* DESKTOP RIGHT QUESTION PALETTE */}
        <aside className="hidden lg:flex w-80 shrink-0 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex-col">
          {renderPaletteContent()}
        </aside>
      </div>

      {/* MOBILE PALETTE DRAWER */}
      {paletteDrawerOpen && (
        <div className="fixed inset-0 z-[110] lg:hidden bg-slate-950/60 flex justify-end">
          <div className="w-80 max-w-[88vw] bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col">
            <div className="px-4 py-3 bg-[#0f2342] text-white flex items-center justify-between">
              <span className="text-xs font-extrabold">Question Navigation Palette</span>
              <button
                type="button"
                onClick={() => setPaletteDrawerOpen(false)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{renderPaletteContent()}</div>
          </div>
        </div>
      )}

      {/* MANUAL SUBMISSION CONFIRMATION MODAL (Answered, Unanswered, Marked for Review, Not Visited) */}
      {confirmSubmitOpen && (
        <div className="fixed inset-0 z-[115] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950 text-[#0f2342] dark:text-blue-300 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Submit JEE Rankers Test Series {test.paperNumber}?
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Time remaining: <span className="font-mono font-bold">{formatCountdown(remainingSec)}</span>. Once
                  submitted, answers are locked and evaluated immediately.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900">
                <div className="text-emerald-700 dark:text-emerald-300 font-semibold">Answered</div>
                <div className="text-xl font-extrabold font-mono text-emerald-800 dark:text-emerald-200">
                  {stats.totalAnswered} / 75
                </div>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900">
                <div className="text-rose-700 dark:text-rose-300 font-semibold">Unanswered</div>
                <div className="text-xl font-extrabold font-mono text-rose-800 dark:text-rose-200">
                  {stats.notAnswered}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200/70 dark:border-violet-900">
                <div className="text-violet-700 dark:text-violet-300 font-semibold">Marked for Review</div>
                <div className="text-xl font-extrabold font-mono text-violet-800 dark:text-violet-200">
                  {stats.totalMarked}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-500 font-semibold">Not Visited</div>
                <div className="text-xl font-extrabold font-mono text-slate-800 dark:text-slate-100">
                  {stats.notVisited}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {RANKERS_SUBJECTS.map((sub) => (
                <div key={sub} className="px-3 py-2 flex items-center justify-between">
                  <span className="font-bold text-slate-700 dark:text-slate-200">{sub}</span>
                  <span className="font-mono font-bold text-[#0f2342] dark:text-blue-300">
                    {stats.perSubject[sub].answered} / 25 answered
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Continue Test
              </button>
              <button
                type="button"
                onClick={() => finalizeSubmit(false)}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                Confirm &amp; Submit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE / EXIT CONFIRMATION MODAL */}
      {confirmExitOpen && (
        <div className="fixed inset-0 z-[115] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-5 shadow-2xl space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Pause &amp; Exit Exam?</h3>
            <p className="text-xs text-slate-500">
              Your answers, per-question timing, and remaining time ({formatCountdown(remainingSec)}) are saved
              automatically. You can resume anytime from the Instruction page.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Stay in Exam
              </button>
              <button
                type="button"
                onClick={onExitWithoutSubmit}
                className="px-4 py-2 rounded-xl bg-[#0f2342] text-white text-xs font-bold"
              >
                Save Draft &amp; Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
