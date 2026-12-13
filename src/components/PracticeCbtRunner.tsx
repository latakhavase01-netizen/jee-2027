import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Flag,
  Image as ImageIcon,
  Play,
  RotateCcw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { PracticeTestPaper, TestAttempt, TestQuestion } from '../types';
import {
  formatMathDisplay,
  gradePracticeAttempt,
  QUESTION_TYPE_LABEL,
  summarizeQuestionTypes,
} from '../lib/practiceImportCore';

interface PracticeCbtRunnerProps {
  paper: PracticeTestPaper;
  initialReviewAttempt?: TestAttempt | null;
  onOpenPdf?: () => void;
  onSubmitAttempt: (payload: {
    score: number;
    maxMarks: number;
    correct: number;
    wrong: number;
    unattempted: number;
    accuracy: number;
    durationSec: number;
    answers: Record<string, string | number | number[]>;
  }) => TestAttempt | null;
  onOpenAiAnalysis?: (attempt: TestAttempt) => void;
  onClose: () => void;
}

function formatOptionLetters(indices?: number[]): string {
  if (!indices || indices.length === 0) return '—';
  return indices.map((i) => String.fromCharCode(65 + i)).join(', ');
}

function formatUserAnswer(q: TestQuestion, ans: string | number | number[] | undefined): string {
  if (ans === undefined || ans === null || ans === '') return 'Unattempted';
  if (q.type === 'single_choice') {
    const idx = Number(ans);
    return Number.isFinite(idx) && idx >= 0 ? String.fromCharCode(65 + idx) : String(ans);
  }
  if (q.type === 'double_choice' || q.type === 'multiple_choice') {
    return Array.isArray(ans) && ans.length > 0 ? formatOptionLetters(ans) : 'Unattempted';
  }
  return String(ans);
}

function formatCorrectAnswer(q: TestQuestion): string {
  if (q.type === 'single_choice' && q.correctOptionIndex !== undefined) {
    return String.fromCharCode(65 + q.correctOptionIndex);
  }
  if (
    (q.type === 'double_choice' || q.type === 'multiple_choice') &&
    q.correctOptionIndices &&
    q.correctOptionIndices.length > 0
  ) {
    return formatOptionLetters(q.correctOptionIndices);
  }
  return q.correctInteger || q.answerRaw || 'Not in Answer Key';
}

const DRAFT_PREFIX = 'jee2027_practice_cbt_draft_';

interface SavedCbtDraft {
  answers: Record<string, string | number | number[]>;
  flaggedIds: Record<string, boolean>;
  visitedIds: Record<string, boolean>;
  activeIdx: number;
  elapsedSec: number;
  durationMin: number;
  savedAt: string;
}

export const PracticeCbtRunner: React.FC<PracticeCbtRunnerProps> = ({
  paper,
  initialReviewAttempt = null,
  onOpenPdf,
  onSubmitAttempt,
  onOpenAiAnalysis,
  onClose,
}) => {
  const draftKey = `${DRAFT_PREFIX}${paper.id}`;
  const questions = paper.questions || [];

  const [savedDraft] = useState<SavedCbtDraft | null>(() => {
    if (initialReviewAttempt) return null;
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (!raw) return null;
      return JSON.parse(raw) as SavedCbtDraft;
    } catch {
      return null;
    }
  });

  const [phase, setPhase] = useState<'instructions' | 'running' | 'review'>(
    initialReviewAttempt ? 'review' : 'instructions'
  );
  const [configuredDurationMin, setConfiguredDurationMin] = useState<number>(
    savedDraft?.durationMin || paper.durationMin || 60
  );
  const [answers, setAnswers] = useState<Record<string, string | number | number[]>>(
    () => (initialReviewAttempt?.answers as Record<string, string | number | number[]>) || {}
  );
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [visitedIds, setVisitedIds] = useState<Record<string, boolean>>(() =>
    questions[0] ? { [questions[0].id]: true } : {}
  );
  const [activeIdx, setActiveIdx] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(initialReviewAttempt?.durationSec || 0);
  const [submittedAttempt, setSubmittedAttempt] = useState<TestAttempt | null>(initialReviewAttempt);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const isReview = phase === 'review';
  const isInstructions = phase === 'instructions';
  const currentQ = questions[activeIdx] || null;
  const totalLimitSec = Math.max(60, (configuredDurationMin || 60) * 60);
  const typeSummary = useMemo(() => summarizeQuestionTypes(questions), [questions]);
  const pendingVerificationCount = useMemo(
    () => questions.filter((q) => !q.answerVerified || q.needsManualReview).length,
    [questions]
  );

  // Tick timer only while actively running
  useEffect(() => {
    if (phase !== 'running') return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Mark active question as visited
  useEffect(() => {
    if (phase !== 'running' || !currentQ) return;
    setVisitedIds((prev) => (prev[currentQ.id] ? prev : { ...prev, [currentQ.id]: true }));
  }, [phase, currentQ]);

  // Auto-save active test draft to localStorage
  useEffect(() => {
    if (phase !== 'running') return;
    try {
      const payload: SavedCbtDraft = {
        answers,
        flaggedIds,
        visitedIds,
        activeIdx,
        elapsedSec,
        durationMin: configuredDurationMin,
        savedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(draftKey, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [phase, answers, flaggedIds, visitedIds, activeIdx, elapsedSec, configuredDurationMin, draftKey]);

  const gradeSummary = useMemo(
    () => gradePracticeAttempt(questions, answers),
    [questions, answers]
  );

  const isQuestionAnswered = (qId: string): boolean => {
    const a = answers[qId];
    if (a === undefined || a === null || a === '') return false;
    if (Array.isArray(a)) return a.length > 0;
    return true;
  };

  const paletteStats = useMemo(() => {
    let answered = 0;
    let marked = 0;
    let answeredAndMarked = 0;
    let notVisited = 0;
    let notAnswered = 0;
    for (const q of questions) {
      const ans = isQuestionAnswered(q.id);
      const flg = Boolean(flaggedIds[q.id]);
      const vis = Boolean(visitedIds[q.id]);
      if (ans && flg) answeredAndMarked += 1;
      else if (ans) answered += 1;
      else if (flg) marked += 1;
      else if (!vis) notVisited += 1;
      else notAnswered += 1;
    }
    return {
      totalAnswered: answered + answeredAndMarked,
      answered,
      marked,
      answeredAndMarked,
      notVisited,
      notAnswered,
    };
  }, [questions, answers, flaggedIds, visitedIds]);

  const answeredCount = paletteStats.totalAnswered;
  const remainingSec = Math.max(0, totalLimitSec - elapsedSec);
  const remMin = Math.floor(remainingSec / 60);
  const remSec = remainingSec % 60;

  const startFreshTest = () => {
    try {
      window.localStorage.removeItem(draftKey);
    } catch {
      // Ignore
    }
    setAnswers({});
    setFlaggedIds({});
    setVisitedIds(questions[0] ? { [questions[0].id]: true } : {});
    setActiveIdx(0);
    setElapsedSec(0);
    setSubmittedAttempt(null);
    setConfirmSubmitOpen(false);
    setPhase('running');
  };

  const resumeSavedDraft = () => {
    if (!savedDraft) {
      startFreshTest();
      return;
    }
    setAnswers(savedDraft.answers || {});
    setFlaggedIds(savedDraft.flaggedIds || {});
    setVisitedIds(savedDraft.visitedIds || (questions[0] ? { [questions[0].id]: true } : {}));
    setActiveIdx(Math.min(Math.max(0, savedDraft.activeIdx || 0), Math.max(0, questions.length - 1)));
    setElapsedSec(savedDraft.elapsedSec || 0);
    setConfiguredDurationMin(savedDraft.durationMin || paper.durationMin || 60);
    setSubmittedAttempt(null);
    setConfirmSubmitOpen(false);
    setPhase('running');
  };

  const setSingleAnswer = (qId: string, optIdx: number) => {
    setAnswers((prev) => ({ ...prev, [qId]: optIdx }));
  };

  const toggleMultiAnswer = (qId: string, optIdx: number) => {
    setAnswers((prev) => {
      const cur = Array.isArray(prev[qId]) ? [...(prev[qId] as number[])] : [];
      const exists = cur.includes(optIdx);
      const next = exists ? cur.filter((x) => x !== optIdx) : [...cur, optIdx].sort((a, b) => a - b);
      return { ...prev, [qId]: next };
    });
  };

  const setTextAnswer = (qId: string, val: string) => {
    setAnswers((prev) => ({ ...prev, [qId]: val }));
  };

  const clearAnswer = (qId: string) => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[qId];
      return next;
    });
  };

  const handleMarkAndNext = () => {
    if (!currentQ) return;
    setFlaggedIds((prev) => ({ ...prev, [currentQ.id]: true }));
    if (activeIdx < questions.length - 1) {
      setActiveIdx((i) => i + 1);
    }
  };

  const handleSubmit = () => {
    setConfirmSubmitOpen(false);
    try {
      window.localStorage.removeItem(draftKey);
    } catch {
      // Ignore
    }
    const graded = gradePracticeAttempt(questions, answers);
    const durationSec = Math.max(5, elapsedSec);
    const created = onSubmitAttempt({
      score: graded.score,
      maxMarks: graded.maxMarks,
      correct: graded.correct,
      wrong: graded.wrong,
      unattempted: graded.unattempted,
      accuracy: graded.accuracy,
      durationSec,
      answers,
    });
    if (created) {
      setSubmittedAttempt(created);
    } else {
      setSubmittedAttempt({
        id: `preview_${Date.now()}`,
        studentId: 'riman',
        kind: 'practice_cbt',
        exam: 'practice',
        category: paper.category,
        paperId: paper.id,
        title: paper.title,
        subject: paper.subject,
        chapterId: paper.chapterId,
        chapterName: paper.chapterName,
        score: graded.score,
        maxMarks: graded.maxMarks,
        correct: graded.correct,
        wrong: graded.wrong,
        unattempted: graded.unattempted,
        accuracy: graded.accuracy,
        durationSec,
        studyDayIST: new Date().toISOString().slice(0, 10),
        weekKeyIST: '',
        shareWithBuddy: true,
        answers,
        createdAt: new Date().toISOString(),
      });
    }
    setPhase('review');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[94vh] flex flex-col overflow-hidden relative">
        {/* TOP HEADER */}
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-[#3555e8] text-[10.5px] font-bold">
                {paper.category === 'pyq_sheet' ? 'PYQ Practice Sheet' : 'JEE Replica Sheet'}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10.5px] font-semibold">
                {paper.subject}
              </span>
              {paper.verified && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-bold inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Key Verified
                </span>
              )}
              {isReview && (
                <span className="px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10.5px] font-bold">
                  Result &amp; Answer Key Review
                </span>
              )}
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
              {paper.title}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {phase === 'running' && (
              <div
                className={`px-3 py-1.5 rounded-xl border font-mono text-xs font-bold inline-flex items-center gap-1.5 ${
                  remainingSec <= 300
                    ? 'bg-rose-50 border-rose-300 text-rose-700'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-[#3555e8]" />
                {String(remMin).padStart(2, '0')}:{String(remSec).padStart(2, '0')}
              </div>
            )}
            {paper.pdfFileId && onOpenPdf && (
              <button
                type="button"
                onClick={onOpenPdf}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 hover:border-[#3555e8]"
              >
                <FileText className="w-3.5 h-3.5 text-[#3555e8]" /> Original PDF
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* BODY */}
        {isInstructions ? (
          /* PRE-TEST JEE CBT INSTRUCTIONS SCREEN */
          <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
            <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold text-[#3555e8] uppercase tracking-wide">
                    JEE Computer-Based Examination Instructions
                  </div>
                  <h4 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {paper.title}
                  </h4>
                  <div className="text-[11.5px] text-slate-600 dark:text-slate-300 mt-0.5">
                    {paper.subject}
                    {paper.chapterName ? ` · Chapter: ${paper.chapterName}` : ''} · Source: {paper.sourceName}
                  </div>
                </div>
                <span className="px-3 py-1 rounded-xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 font-mono font-bold text-[#3555e8]">
                  {questions.length} Questions
                </span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
                  Types: {typeSummary.summaryText}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
                  Marking: +{paper.markingPos} / -{paper.markingNeg} (
                  {paper.markingSource === 'official'
                    ? 'From Source PDF'
                    : 'App Setting — not official source rule'}
                  )
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
                  Answer Key: {paper.answerKeyVerified ? `Verified (PDF p.${paper.answerKeyPage || paper.pageCount || '?'})` : `${pendingVerificationCount} pending verification`}
                </span>
              </div>
            </div>

            {savedDraft && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-amber-900 dark:text-amber-200">
                    Unfinished Auto-Saved Attempt Found
                  </div>
                  <div className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                    Saved {Object.keys(savedDraft.answers || {}).length} responses · Elapsed{' '}
                    {Math.floor((savedDraft.elapsedSec || 0) / 60)}m {(savedDraft.elapsedSec || 0) % 60}s.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resumeSavedDraft}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" /> Resume Saved Attempt
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#3555e8]" /> Examination Rules &amp; Controls
                </div>
                <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc pl-4 leading-relaxed">
                  <li>Answers are strictly hidden until you submit the test.</li>
                  <li>All responses auto-save locally so you never lose progress during the test.</li>
                  <li>Use <strong>Save &amp; Next</strong>, <strong>Previous</strong>, <strong>Clear Response</strong>, and <strong>Mark for Review &amp; Next</strong> to navigate.</li>
                  <li>Double/Multiple correct questions support partial marking when applicable; Integer &amp; Numerical questions accept exact numerical values.</li>
                  <li>After submission, you will see full score breakdown, accuracy, time taken, pending verification count, and complete answer-key review.</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="font-bold text-slate-900 dark:text-white">
                  Duration &amp; Palette Legend
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Timer Duration (Minutes){' '}
                    <span className="font-normal text-amber-700 dark:text-amber-300">
                      — {paper.durationSource === 'official' ? 'Source PDF Duration' : 'App Setting (configurable, not official source rule)'}
                    </span>
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={configuredDurationMin}
                    onChange={(e) => setConfiguredDurationMin(Math.max(5, Math.min(240, Number(e.target.value) || 60)))}
                    className="w-32 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded bg-emerald-600 text-white font-mono text-[10px] font-bold flex items-center justify-center">1</span>
                    Answered
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded bg-rose-100 border border-rose-300 text-rose-700 font-mono text-[10px] font-bold flex items-center justify-center">2</span>
                    Not Answered
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded bg-amber-200 border border-amber-400 text-amber-900 font-mono text-[10px] font-bold flex items-center justify-center">3</span>
                    Marked for Review
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded bg-purple-600 text-white font-mono text-[10px] font-bold flex items-center justify-center">4</span>
                    Answered &amp; Marked
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded bg-white border border-slate-300 text-slate-500 font-mono text-[10px] font-bold flex items-center justify-center">5</span>
                    Not Visited
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : isReview ? (
          /* POST-SUBMISSION RESULT & QUESTION-BY-QUESTION REVIEW */
          <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
            {/* Result KPI Strip (Section 7 Complete Metrics) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
                <div className="text-[10px] font-semibold text-slate-500">Total Qs</div>
                <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-white mt-0.5">
                  {questions.length}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800">
                <div className="text-[10px] font-semibold text-slate-500">Attempted</div>
                <div className="text-lg font-extrabold font-mono text-[#3555e8] mt-0.5">
                  {questions.length - gradeSummary.unattempted}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
                <div className="text-[10px] font-semibold text-slate-500">Unattempted</div>
                <div className="text-lg font-extrabold font-mono text-slate-700 dark:text-slate-200 mt-0.5">
                  {gradeSummary.unattempted}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800">
                <div className="text-[10px] font-semibold text-slate-500">Correct</div>
                <div className="text-lg font-extrabold font-mono text-emerald-700 dark:text-emerald-300 mt-0.5">
                  {gradeSummary.correct}
                  {gradeSummary.partial > 0 ? `+${gradeSummary.partial}p` : ''}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800">
                <div className="text-[10px] font-semibold text-slate-500">Incorrect</div>
                <div className="text-lg font-extrabold font-mono text-rose-600 mt-0.5">
                  {gradeSummary.wrong}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800">
                <div className="text-[10px] font-semibold text-slate-500">Pending Verif.</div>
                <div className="text-lg font-extrabold font-mono text-amber-700 dark:text-amber-300 mt-0.5">
                  {pendingVerificationCount}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800">
                <div className="text-[10px] font-semibold text-slate-500">Accuracy</div>
                <div className="text-lg font-extrabold font-mono text-indigo-700 dark:text-indigo-300 mt-0.5">
                  {gradeSummary.accuracy}%
                </div>
              </div>
              <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800">
                <div className="text-[10px] font-semibold text-slate-500">
                  Marks ({paper.markingSource === 'official' ? 'Official' : 'App'})
                </div>
                <div className="text-lg font-extrabold font-mono text-[#3555e8] mt-0.5">
                  {gradeSummary.score}/{gradeSummary.maxMarks}
                </div>
              </div>
            </div>
            <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
              <span>
                Time Taken:{' '}
                <strong className="font-mono text-slate-800 dark:text-slate-200">
                  {Math.floor((submittedAttempt?.durationSec || elapsedSec) / 60)}m{' '}
                  {(submittedAttempt?.durationSec || elapsedSec) % 60}s
                </strong>
              </span>
              <span>
                {paper.markingSource === 'official'
                  ? 'Scored using source PDF marking rules'
                  : 'Marks calculated with app marking setting (+4/-1 default; not official source rule)'}
              </span>
            </div>

            {/* Question-by-Question Review List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Question-by-Question Verification Review ({questions.length} Qs)
                </h4>
                <span className="text-[11px] text-slate-500">
                  Verified against Last-Page Answer Key {paper.answerKeyPage ? `(Page ${paper.answerKeyPage})` : ''}
                </span>
              </div>

              {questions.map((q, idx) => {
                const res = gradeSummary.perQuestion[idx];
                const userAnsStr = formatUserAnswer(q, answers[q.id]);
                const correctAnsStr = formatCorrectAnswer(q);
                return (
                  <div
                    key={q.id}
                    className={`p-4 rounded-xl border space-y-2.5 ${
                      res.status === 'correct'
                        ? 'border-emerald-200/80 bg-emerald-50/25 dark:border-emerald-900/60 dark:bg-emerald-950/15'
                        : res.status === 'wrong'
                        ? 'border-rose-200/80 bg-rose-50/25 dark:border-rose-900/60 dark:bg-rose-950/15'
                        : res.status === 'partial'
                        ? 'border-amber-200/80 bg-amber-50/25 dark:border-amber-900/60 dark:bg-amber-950/15'
                        : 'border-slate-200/80 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-800/20'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                          Q{q.qNo}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                          {QUESTION_TYPE_LABEL[q.type]}
                        </span>
                        {q.sourceLabel && (
                          <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-[#3555e8] text-[10px] font-semibold">
                            {q.sourceLabel}
                          </span>
                        )}
                        {q.pageNumber && (
                          <span className="text-[10px] text-slate-400">PDF p.{q.pageNumber}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 font-mono font-bold">
                        {res.status === 'correct' && (
                          <span className="text-emerald-600 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> +{res.marksAwarded}
                          </span>
                        )}
                        {res.status === 'partial' && (
                          <span className="text-amber-600">Partial +{res.marksAwarded}</span>
                        )}
                        {res.status === 'wrong' && (
                          <span className="text-rose-600 inline-flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> {res.marksAwarded}
                          </span>
                        )}
                        {res.status === 'unattempted' && (
                          <span className="text-slate-400">0 (Skipped)</span>
                        )}
                      </div>
                    </div>

                    <div className="text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
                      {formatMathDisplay(q.prompt)}
                    </div>

                    {q.diagramDataUrl && (
                      <div className="p-2 rounded-lg bg-white border border-slate-200 inline-block max-w-full">
                        <img
                          src={q.diagramDataUrl}
                          alt={q.diagramCaption || `Diagram for Q${q.qNo}`}
                          className="max-h-56 w-auto object-contain rounded"
                        />
                        {q.diagramCaption && (
                          <div className="text-[10px] text-slate-500 mt-1">{q.diagramCaption}</div>
                        )}
                      </div>
                    )}

                    {q.fallbackPageImageDataUrl && (
                      <details className="rounded-lg border border-amber-200 bg-amber-50/40 p-2">
                        <summary className="cursor-pointer font-semibold text-amber-800 text-[11px]">
                          View Original PDF Page {q.pageNumber || '?'} Image (Preserved Source Reference)
                        </summary>
                        <img
                          src={q.fallbackPageImageDataUrl}
                          alt={`Original PDF Page ${q.pageNumber || '?'}`}
                          className="mt-2 max-h-96 w-auto object-contain rounded border border-slate-200 bg-white"
                        />
                      </details>
                    )}

                    {q.options && q.options.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {q.options.map((opt, oi) => {
                          const isCorrectOpt =
                            q.type === 'single_choice'
                              ? q.correctOptionIndex === oi
                              : (q.correctOptionIndices || []).includes(oi);
                          const isUserOpt =
                            q.type === 'single_choice'
                              ? answers[q.id] === oi
                              : Array.isArray(answers[q.id]) && (answers[q.id] as number[]).includes(oi);
                          return (
                            <div
                              key={oi}
                              className={`px-3 py-2 rounded-lg border text-[11.5px] flex items-start gap-2 ${
                                isCorrectOpt
                                  ? 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 font-semibold'
                                  : isUserOpt
                                  ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100'
                                  : 'border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              <span className="font-mono font-bold">{String.fromCharCode(65 + oi)}.</span>
                              <span>{formatMathDisplay(opt)}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] border-t border-slate-200/60 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-3">
                        <span>
                          Your Answer: <strong className="font-mono">{userAnsStr}</strong>
                        </span>
                        <span className="text-emerald-700 dark:text-emerald-400">
                          Official Key: <strong className="font-mono">{correctAnsStr}</strong>
                        </span>
                      </div>
                      {q.needsManualReview && (
                        <span className="text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> {q.reviewReason || 'Manual check flagged'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* LIVE CBT QUESTION-SOLVING WORKSPACE */
          <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            {/* Main Question Area */}
            <div className="lg:col-span-9 p-5 overflow-y-auto space-y-4">
              {!currentQ ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  No extracted digital questions in this sheet yet.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-[#3555e8] text-white font-mono text-xs font-bold">
                        Q{currentQ.qNo} of {questions.length}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold">
                        {QUESTION_TYPE_LABEL[currentQ.type]}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        +{currentQ.marksPos} / -{currentQ.marksNeg}
                      </span>
                      {currentQ.sourceLabel && (
                        <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-[#3555e8] text-[10.5px] font-semibold">
                          {currentQ.sourceLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setFlaggedIds((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))
                        }
                        className={`px-2.5 py-1 rounded-lg border font-semibold inline-flex items-center gap-1 ${
                          flaggedIds[currentQ.id]
                            ? 'border-amber-400 bg-amber-50 text-amber-700'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <Flag className="w-3 h-3" /> {flaggedIds[currentQ.id] ? 'Flagged' : 'Mark Review'}
                      </button>
                      <button
                        type="button"
                        onClick={() => clearAnswer(currentQ.id)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 font-semibold inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Clear
                      </button>
                    </div>
                  </div>

                  {/* Prompt */}
                  <div className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-wrap font-medium">
                    {formatMathDisplay(currentQ.prompt)}
                  </div>

                  {/* Original Cropped Diagram from PDF */}
                  {currentQ.diagramDataUrl ? (
                    <div className="p-3 rounded-xl bg-white border border-slate-200 inline-block max-w-full shadow-2xs">
                      <img
                        src={currentQ.diagramDataUrl}
                        alt={currentQ.diagramCaption || `Original figure for Q${currentQ.qNo}`}
                        className="max-h-72 w-auto object-contain rounded"
                      />
                      {currentQ.diagramCaption && (
                        <div className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1">
                          <ImageIcon className="w-3 h-3 text-[#3555e8]" />
                          {currentQ.diagramCaption} (cropped from PDF p.{currentQ.pageNumber || '?'})
                        </div>
                      )}
                    </div>
                  ) : currentQ.hasDiagram ? (
                    <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-800 flex items-center justify-between gap-2">
                      <span>
                        Diagram referenced in original PDF (Page {currentQ.pageNumber || '?'}). Open Original PDF to inspect figure.
                      </span>
                      {onOpenPdf && (
                        <button
                          type="button"
                          onClick={onOpenPdf}
                          className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-semibold shrink-0"
                        >
                          View PDF
                        </button>
                      )}
                    </div>
                  ) : null}

                  {/* Preserved Original PDF Page Image when extraction had low confidence */}
                  {currentQ.fallbackPageImageDataUrl && (
                    <details className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs">
                      <summary className="cursor-pointer font-bold text-amber-800 inline-flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5" />
                        Original PDF Page {currentQ.pageNumber || '?'} Snapshot (Flagged for Verification — click to view)
                      </summary>
                      <img
                        src={currentQ.fallbackPageImageDataUrl}
                        alt={`Original PDF Page ${currentQ.pageNumber || '?'}`}
                        className="mt-2.5 max-h-96 w-auto object-contain rounded-lg border border-slate-200 bg-white"
                      />
                    </details>
                  )}

                  {/* Answer Controls by Question Format */}
                  {currentQ.type === 'single_choice' && currentQ.options && currentQ.options.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      {currentQ.options.map((opt, oi) => {
                        const selected = answers[currentQ.id] === oi;
                        return (
                          <button
                            key={oi}
                            type="button"
                            onClick={() => setSingleAnswer(currentQ.id, oi)}
                            className={`p-3.5 rounded-xl border text-left text-xs transition-all flex items-start gap-2.5 ${
                              selected
                                ? 'border-[#3555e8] bg-blue-50/70 dark:bg-blue-950/40 text-[#3555e8] dark:text-blue-200 ring-2 ring-[#3555e8]/15 font-semibold'
                                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-[11px] font-bold shrink-0 ${
                                selected
                                  ? 'bg-[#3555e8] text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {String.fromCharCode(65 + oi)}
                            </span>
                            <span className="pt-0.5 leading-relaxed">{formatMathDisplay(opt)}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (currentQ.type === 'double_choice' || currentQ.type === 'multiple_choice') &&
                    currentQ.options &&
                    currentQ.options.length > 0 ? (
                    <div className="space-y-2.5 pt-1">
                      <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                        {currentQ.type === 'double_choice'
                          ? 'Select TWO correct options (checkboxes):'
                          : 'Select ONE OR MORE correct options (partial marking enabled):'}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {currentQ.options.map((opt, oi) => {
                          const cur = Array.isArray(answers[currentQ.id]) ? (answers[currentQ.id] as number[]) : [];
                          const checked = cur.includes(oi);
                          return (
                            <button
                              key={oi}
                              type="button"
                              onClick={() => toggleMultiAnswer(currentQ.id, oi)}
                              className={`p-3.5 rounded-xl border text-left text-xs transition-all flex items-start gap-2.5 ${
                                checked
                                  ? 'border-[#3555e8] bg-blue-50/70 dark:bg-blue-950/40 text-[#3555e8] dark:text-blue-200 ring-2 ring-[#3555e8]/15 font-semibold'
                                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              <span
                                className={`w-6 h-6 rounded-md flex items-center justify-center font-mono text-[11px] font-bold shrink-0 ${
                                  checked
                                    ? 'bg-[#3555e8] text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {String.fromCharCode(65 + oi)}
                              </span>
                              <span className="pt-0.5 leading-relaxed">{formatMathDisplay(opt)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2 max-w-md">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                        {currentQ.type === 'integer'
                          ? 'Enter Integer Answer'
                          : currentQ.type === 'matrix_match'
                          ? 'Enter Matrix Match (e.g., A-p, B-q, C-r, D-s)'
                          : 'Enter Numerical Answer'}
                      </label>
                      <input
                        type="text"
                        inputMode={currentQ.type === 'matrix_match' ? 'text' : 'decimal'}
                        value={typeof answers[currentQ.id] === 'string' ? (answers[currentQ.id] as string) : ''}
                        onChange={(e) => setTextAnswer(currentQ.id, e.target.value)}
                        placeholder={
                          currentQ.type === 'integer'
                            ? 'e.g., 42'
                            : currentQ.type === 'matrix_match'
                            ? 'A-p, B-q, C-r, D-s'
                            : 'e.g., 3.14'
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono text-sm font-bold text-slate-900 dark:text-white"
                      />
                    </div>
                  )}

                  {/* Prev / Mark for Review & Next / Save & Next Navigation */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      disabled={activeIdx === 0}
                      onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1"
                    >
                      <ChevronLeft className="w-4 h-4" /> Previous
                    </button>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleMarkAndNext}
                        className="px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Flag className="w-3.5 h-3.5" /> Mark for Review &amp; Next
                      </button>
                      <button
                        type="button"
                        disabled={activeIdx >= questions.length - 1}
                        onClick={() => setActiveIdx((i) => Math.min(questions.length - 1, i + 1))}
                        className="px-4 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1"
                      >
                        Save &amp; Next <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Right Sidebar: JEE CBT Question Palette */}
            <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 p-4 overflow-y-auto space-y-3 text-xs">
              <div className="font-bold text-slate-800 dark:text-slate-100">
                Question Palette ({answeredCount}/{questions.length} answered)
              </div>
              <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-5 gap-1.5">
                {questions.map((q, idx) => {
                  const isAns = isQuestionAnswered(q.id);
                  const isFlag = Boolean(flaggedIds[q.id]);
                  const isVis = Boolean(visitedIds[q.id]);
                  const isCur = idx === activeIdx;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      className={`h-8 rounded-lg font-mono text-[11px] font-bold border transition-all ${
                        isCur
                          ? 'ring-2 ring-[#3555e8] border-[#3555e8] bg-blue-50 text-[#3555e8]'
                          : isAns && isFlag
                          ? 'bg-purple-600 border-purple-600 text-white'
                          : isFlag
                          ? 'bg-amber-200 border-amber-400 text-amber-900'
                          : isAns
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : isVis
                          ? 'bg-rose-50 border-rose-300 text-rose-700'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      {q.qNo}
                    </button>
                  );
                })}
              </div>
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1 text-[10.5px] text-slate-500">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" /> Answered
                  </span>
                  <span className="font-mono font-bold">{paletteStats.answered}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-purple-600" /> Answered &amp; Marked
                  </span>
                  <span className="font-mono font-bold">{paletteStats.answeredAndMarked}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-300" /> Marked for Review
                  </span>
                  <span className="font-mono font-bold">{paletteStats.marked}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-rose-200 border border-rose-300" /> Not Answered
                  </span>
                  <span className="font-mono font-bold">{paletteStats.notAnswered}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-white border border-slate-300" /> Not Visited
                  </span>
                  <span className="font-mono font-bold">{paletteStats.notVisited}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* FOOTER */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex flex-wrap items-center justify-between gap-2">
          {isInstructions ? (
            <>
              <span className="text-[11px] text-slate-500">
                Answers remain strictly locked until submission · Auto-save enabled
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={startFreshTest}
                  disabled={questions.length === 0}
                  className="px-5 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" /> Start Test
                </button>
              </div>
            </>
          ) : isReview ? (
            <>
              <div className="text-[11px] text-slate-500">
                Saved to Practice History, Chapter-Wise Mock &amp; Cross-Device Cloud Sync
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={startFreshTest}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Retake Test
                </button>
                {submittedAttempt && onOpenAiAnalysis && (
                  <button
                    type="button"
                    onClick={() => onOpenAiAnalysis(submittedAttempt)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <BarChart3 className="w-3.5 h-3.5" /> Open Percentile &amp; Score Analysis
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold"
                >
                  Done
                </button>
              </div>
            </>
          ) : (
            <>
              <span className="text-[11px] text-slate-500">
                Auto-saved · Answered {answeredCount} of {questions.length} questions
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Save &amp; Exit
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(true)}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" /> Submit Test
                </button>
              </div>
            </>
          )}
        </div>

        {/* SUBMISSION CONFIRMATION MODAL */}
        {confirmSubmitOpen && (
          <div className="absolute inset-0 z-20 bg-slate-950/60 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4 text-xs">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Confirm Test Submission
                </h4>
                <p className="text-[11.5px] text-slate-500 mt-0.5">
                  Once submitted, your attempt will be graded against the PDF last-page answer key and saved to your Practice History.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono">
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70">
                  <div className="text-[10px] font-sans text-slate-500">Answered</div>
                  <div className="text-base font-extrabold text-emerald-700">{paletteStats.totalAnswered}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70">
                  <div className="text-[10px] font-sans text-slate-500">Marked for Review</div>
                  <div className="text-base font-extrabold text-amber-700">{paletteStats.marked + paletteStats.answeredAndMarked}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/70">
                  <div className="text-[10px] font-sans text-slate-500">Not Answered</div>
                  <div className="text-base font-extrabold text-rose-600">{paletteStats.notAnswered}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/70">
                  <div className="text-[10px] font-sans text-slate-500">Not Visited</div>
                  <div className="text-base font-extrabold text-slate-700 dark:text-slate-200">{paletteStats.notVisited}</div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
                >
                  Return to Test
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" /> Confirm &amp; Submit
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
