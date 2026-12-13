import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Grid,
  HelpCircle,
  Play,
  RotateCcw,
  Save,
  Send,
  StickyNote,
  X,
  XCircle,
} from 'lucide-react';
import { getStudyDayIST } from '../lib/istTime';
import {
  evaluateSingleUnifiedQuestion,
  evaluateUnifiedSnapshot,
  PRACTICE_SUBJECTS,
} from '../lib/practiceQuestionBank';
import { StudentId } from '../types';
import {
  CustomTestSnapshot,
  MistakeNotebookCategory,
  PracticeAttemptRecord,
  SpacedRevisionRating,
  UnifiedAnswerValue,
  UnifiedOption,
  UnifiedQuestion,
} from '../types/practiceEngine';
import { MathText } from './MathText';
import { PdfQuestionSliceViewer, PdfTightFigureCrop } from './PdfQuestionSliceViewer';

interface UnifiedPracticeRunnerProps {
  studentId: StudentId;
  snapshot: CustomTestSnapshot;
  existingAttempt?: PracticeAttemptRecord | null;
  reviewOnly?: boolean;
  bookmarkedIds: Set<string>;
  personalNotes: Record<string, string>;
  onSaveAttemptProgress: (attempt: PracticeAttemptRecord) => void;
  onCompleteAttempt: (
    attempt: PracticeAttemptRecord,
    wrongAndSkipped: Array<{ question: UnifiedQuestion; reason: 'incorrect' | 'skipped' }>
  ) => void;
  onToggleBookmark: (q: UnifiedQuestion) => void;
  onSavePersonalNote: (qId: string, note: string) => void;
  onReportQuestion: (q: UnifiedQuestion, reason: string) => void;
  onRateSpacedRevision: (q: UnifiedQuestion, rating: SpacedRevisionRating, wasCorrect: boolean) => void;
  onRetryWrongQuestions?: (wrongQuestions: UnifiedQuestion[], sourceTitle: string) => void;
  onClose: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function isAnswered(val: UnifiedAnswerValue | undefined): boolean {
  if (val === null || val === undefined || val === '') return false;
  if (Array.isArray(val)) return val.length > 0;
  return String(val).trim().length > 0;
}

const MISTAKE_CATEGORIES: MistakeNotebookCategory[] = [
  'Conceptual Mistakes',
  'Calculation Mistakes',
  'Formula Mistakes',
  'Silly Mistakes',
  'Time Management Mistakes',
];

export const UnifiedPracticeRunner: React.FC<UnifiedPracticeRunnerProps> = ({
  studentId,
  snapshot,
  existingAttempt,
  reviewOnly = false,
  bookmarkedIds,
  personalNotes,
  onSaveAttemptProgress,
  onCompleteAttempt,
  onToggleBookmark,
  onSavePersonalNote,
  onReportQuestion,
  onRateSpacedRevision,
  onRetryWrongQuestions,
  onClose,
  onToast,
}) => {
  const isTimed = snapshot.mode === 'timed_cbt';
  const [stage, setStage] = useState<'instructions' | 'active' | 'result'>(() => {
    if (reviewOnly || existingAttempt?.status === 'completed') return 'result';
    if (existingAttempt?.status === 'in_progress') return 'active';
    return isTimed ? 'instructions' : 'active';
  });

  const [instructionsAck, setInstructionsAck] = useState(false);
  const [attemptId] = useState<string>(
    () => existingAttempt?.id || `pat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
  );
  const [startedAt] = useState<string>(() => existingAttempt?.startedAt || new Date().toISOString());

  const [currentIndex, setCurrentIndex] = useState<number>(existingAttempt?.currentIndex || 0);
  const [answers, setAnswers] = useState<Record<string, UnifiedAnswerValue>>(
    () => existingAttempt?.answers || {}
  );
  const [markedSet, setMarkedSet] = useState<Set<string>>(
    () => new Set(existingAttempt?.markedForReview || [])
  );
  const [visitedSet, setVisitedSet] = useState<Set<string>>(
    () =>
      new Set(
        existingAttempt?.visited && existingAttempt.visited.length > 0
          ? existingAttempt.visited
          : snapshot.questions[0]
          ? [snapshot.questions[0].id]
          : []
      )
  );
  const [remainingSec, setRemainingSec] = useState<number>(
    () => existingAttempt?.remainingSec ?? snapshot.durationMin * 60
  );
  const [elapsedSec, setElapsedSec] = useState<number>(() => existingAttempt?.timeSpentSec ?? 0);
  const [questionTimeSec, setQuestionTimeSec] = useState<Record<string, number>>(
    () => existingAttempt?.questionTimeSec || {}
  );

  // Instant Practice mode per-question reveal & retry state
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [showSolutionMap, setShowSolutionMap] = useState<Record<string, boolean>>({});
  const [showOriginalPrintMap, setShowOriginalPrintMap] = useState<Record<string, boolean>>({});
  const [ratedMap, setRatedMap] = useState<Record<string, SpacedRevisionRating>>({});
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);

  // Note & Report modals
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Confusing wording or unclear diagram');

  // Result Review filters
  const [reviewFilter, setReviewFilter] = useState<'all' | 'correct' | 'incorrect' | 'unattempted'>('all');
  const [reviewSubject, setReviewSubject] = useState<'All' | 'Physics' | 'Chemistry' | 'Mathematics'>('All');

  const currentQ = snapshot.questions[currentIndex] || snapshot.questions[0];
  const currentQIdRef = useRef<string>(currentQ?.id || '');
  currentQIdRef.current = currentQ?.id || '';

  const buildAttemptRecord = (status: 'in_progress' | 'completed'): PracticeAttemptRecord => {
    const evalRes = evaluateUnifiedSnapshot(snapshot, answers);
    return {
      id: attemptId,
      studentId,
      snapshotId: snapshot.id,
      title: snapshot.title,
      kind: snapshot.kind,
      examPattern: snapshot.examPattern,
      mode: snapshot.mode,
      subjects: snapshot.subjects,
      chapters: snapshot.chapters,
      sources: snapshot.sources,
      totalQuestions: snapshot.questions.length,
      score: evalRes.score,
      maxMarks: evalRes.maxMarks,
      correct: evalRes.correct,
      incorrect: evalRes.incorrect,
      unattempted: evalRes.unattempted,
      accuracy: evalRes.accuracy,
      timeSpentSec: elapsedSec,
      status,
      answers,
      markedForReview: Array.from(markedSet),
      visited: Array.from(visitedSet),
      currentIndex,
      remainingSec,
      questionTimeSec,
      startedAt,
      completedAt: status === 'completed' ? new Date().toISOString() : undefined,
      studyDayIST: existingAttempt?.studyDayIST || getStudyDayIST(),
      snapshot,
    };
  };

  // Timer & per-question time tracking
  const submitRef = useRef<(auto: boolean) => void>(() => {});
  useEffect(() => {
    if (stage !== 'active') return;
    const interval = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      const qid = currentQIdRef.current;
      if (qid) {
        setQuestionTimeSec((prev) => ({ ...prev, [qid]: (prev[qid] || 0) + 1 }));
      }
      if (isTimed) {
        setRemainingSec((prev) => {
          if (prev <= 1) {
            window.clearInterval(interval);
            submitRef.current(true);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [stage, isTimed]);

  // Persist unfinished draft automatically whenever answers or index change
  useEffect(() => {
    if (stage !== 'active' || reviewOnly) return;
    const timer = window.setTimeout(() => {
      onSaveAttemptProgress(buildAttemptRecord('in_progress'));
    }, 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, currentIndex, markedSet.size, stage]);

  const finalizeSubmit = (autoSubmitted = false) => {
    const completed = buildAttemptRecord('completed');
    const evalRes = evaluateUnifiedSnapshot(snapshot, answers);
    const wrongAndSkipped: Array<{ question: UnifiedQuestion; reason: 'incorrect' | 'skipped' }> = [];
    for (const r of evalRes.perQuestion) {
      if (r.status === 'incorrect') {
        wrongAndSkipped.push({ question: r.question, reason: 'incorrect' });
      } else if (r.status === 'unattempted') {
        wrongAndSkipped.push({ question: r.question, reason: 'skipped' });
      }
    }
    setSubmitModalOpen(false);
    setStage('result');
    onCompleteAttempt(completed, wrongAndSkipped);
    onToast(
      autoSubmitted
        ? `Time expired — test auto-submitted (${completed.score}/${completed.maxMarks}).`
        : `Submitted! Score: ${completed.score}/${completed.maxMarks} (${completed.accuracy}% accuracy).`,
      'success'
    );
  };
  submitRef.current = finalizeSubmit;

  const goToIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(snapshot.questions.length - 1, idx));
    setCurrentIndex(clamped);
    const target = snapshot.questions[clamped];
    if (target) {
      setVisitedSet((prev) => new Set(prev).add(target.id));
    }
    setNoteOpen(false);
    setPaletteOpen(false);
  };

  const handleSelectOption = (optionNum: 1 | 2 | 3 | 4) => {
    if (!currentQ) return;
    if (!isTimed && checkedMap[currentQ.id]) return; // Must click Retry to change after instant check

    if (currentQ.type === 'multiple_correct_mcq') {
      const existing = Array.isArray(answers[currentQ.id]) ? ([...(answers[currentQ.id] as number[])]) : [];
      const next = existing.includes(optionNum)
        ? existing.filter((x) => x !== optionNum)
        : [...existing, optionNum].sort((a, b) => a - b);
      setAnswers((prev) => ({ ...prev, [currentQ.id]: next }));
    } else {
      setAnswers((prev) => ({ ...prev, [currentQ.id]: optionNum }));
      // In Instant Practice mode, single-choice immediately checks answer!
      if (!isTimed) {
        setCheckedMap((prev) => ({ ...prev, [currentQ.id]: true }));
        setShowSolutionMap((prev) => ({ ...prev, [currentQ.id]: true }));
      }
    }
  };

  const handleIntegerChange = (val: string) => {
    if (!currentQ) return;
    if (!isTimed && checkedMap[currentQ.id]) return;
    if (!/^-?\d*\.?\d*$/.test(val)) return;
    setAnswers((prev) => ({ ...prev, [currentQ.id]: val }));
  };

  const handleClearResponse = () => {
    if (!currentQ) return;
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[currentQ.id];
      return next;
    });
    if (!isTimed) {
      setCheckedMap((prev) => {
        const n = { ...prev };
        delete n[currentQ.id];
        return n;
      });
    }
  };

  const handleToggleMark = (andNext = false) => {
    if (!currentQ) return;
    setMarkedSet((prev) => {
      const next = new Set(prev);
      if (next.has(currentQ.id)) next.delete(currentQ.id);
      else next.add(currentQ.id);
      return next;
    });
    if (andNext && currentIndex < snapshot.questions.length - 1) {
      goToIndex(currentIndex + 1);
    }
  };

  const handleInstantCheck = () => {
    if (!currentQ) return;
    if (!isAnswered(answers[currentQ.id])) {
      onToast('Select or enter an answer first before checking.', 'info');
      return;
    }
    setCheckedMap((prev) => ({ ...prev, [currentQ.id]: true }));
    setShowSolutionMap((prev) => ({ ...prev, [currentQ.id]: true }));
  };

  const handleRetryCurrentQuestion = () => {
    if (!currentQ) return;
    handleClearResponse();
    setShowSolutionMap((prev) => ({ ...prev, [currentQ.id]: false }));
  };

  const evaluation = useMemo(() => evaluateUnifiedSnapshot(snapshot, answers), [snapshot, answers]);

  const paletteCounts = useMemo(() => {
    let answered = 0;
    let marked = 0;
    let answeredMarked = 0;
    let notVisited = 0;
    let notAnswered = 0;
    for (const q of snapshot.questions) {
      const ans = isAnswered(answers[q.id]);
      const mk = markedSet.has(q.id);
      const vis = visitedSet.has(q.id);
      if (ans && mk) answeredMarked++;
      else if (ans) answered++;
      else if (mk) marked++;
      else if (!vis) notVisited++;
      else notAnswered++;
    }
    return { answered, marked, answeredMarked, notVisited, notAnswered };
  }, [snapshot.questions, answers, markedSet, visitedSet]);

  // ---------- STAGE 1: INSTRUCTIONS (Timed CBT Mode) ----------
  if (stage === 'instructions') {
    const subCounts = PRACTICE_SUBJECTS.map((s) => ({
      subject: s,
      total: snapshot.questions.filter((q) => q.subject === s).length,
      mcq: snapshot.questions.filter((q) => q.subject === s && q.type !== 'integer_type').length,
      int: snapshot.questions.filter((q) => q.subject === s && q.type === 'integer_type').length,
    })).filter((x) => x.total > 0);

    return (
      <div className="fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950 overflow-y-auto">
        <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <span className="text-xs font-semibold text-slate-500">
              {snapshot.examPattern === 'jee_advanced' ? 'JEE Advanced CBT' : 'JEE Main CBT'}
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5 shadow-xs">
            <div>
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {snapshot.examPattern === 'jee_advanced' ? 'JEE Advanced Pattern' : 'JEE Main CBT Pattern'} · Permanent Snapshot
              </div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                {snapshot.title}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {snapshot.subjects.join(' · ')} · {snapshot.chapters.length} chapter{snapshot.chapters.length === 1 ? '' : 's'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                  {snapshot.durationMin}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 mt-0.5">Minutes</div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                  {snapshot.questions.length}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 mt-0.5">Questions</div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                  {snapshot.questions.length * snapshot.markingScheme.correct}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 mt-0.5">Max Marks</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="font-bold text-slate-900 dark:text-white">Subject Distribution</div>
                {subCounts.map((row) => (
                  <div key={row.subject} className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                    <span className="font-semibold">{row.subject}</span>
                    <span className="font-mono tabular-nums">
                      {row.total} Qs ({row.mcq} MCQ · {row.int} Numerical)
                    </span>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="font-bold text-slate-900 dark:text-white">Marking Scheme</div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Correct Answer</span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    +{snapshot.markingScheme.correct}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Incorrect Answer</span>
                  <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                    {snapshot.markingScheme.incorrect}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Unattempted</span>
                  <span className="font-mono font-bold text-slate-600 dark:text-slate-300">
                    {snapshot.markingScheme.unattempted}
                  </span>
                </div>
                {snapshot.markingScheme.partialMulti && (
                  <div className="text-[11px] text-blue-700 dark:text-blue-300 pt-1">
                    Partial marking active for JEE Advanced Multiple Correct (+1 per correct option if no wrong choice).
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <div className="font-bold text-slate-900 dark:text-white">Examination Rules</div>
              <ul className="list-disc pl-4 space-y-1">
                <li>Official answers and explanations remain strictly hidden until you submit the examination.</li>
                <li>Your answers and remaining timer auto-save locally so you can safely resume if interrupted.</li>
                <li>Incorrect and skipped questions are automatically added to your Practice Mistake Notebook after submission.</li>
              </ul>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={instructionsAck}
                onChange={(e) => setInstructionsAck(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 accent-[#0f2342]"
              />
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                I have read and understood the instructions and marking scheme.
              </span>
            </label>

            <button
              type="button"
              disabled={!instructionsAck}
              onClick={() => setStage('active')}
              className="w-full py-3 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] disabled:opacity-45 text-white text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              Start Examination
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- STAGE 3: RESULT & FULL REVIEW ----------
  if (stage === 'result') {
    const wrongQuestions = evaluation.perQuestion
      .filter((r) => r.status === 'incorrect' || r.status === 'unattempted')
      .map((r) => r.question);

    const subjectSummary = PRACTICE_SUBJECTS.map((sub) => {
      const items = evaluation.perQuestion.filter((r) => r.question.subject === sub);
      if (items.length === 0) return null;
      const cor = items.filter((r) => r.status === 'correct').length;
      const inc = items.filter((r) => r.status === 'incorrect').length;
      const una = items.filter((r) => r.status === 'unattempted').length;
      const sc = items.reduce((s, r) => s + r.marks, 0);
      const max = items.length * snapshot.markingScheme.correct;
      return { subject: sub, total: items.length, cor, inc, una, sc, max };
    }).filter((x): x is NonNullable<typeof x> => Boolean(x));

    const filteredReview = evaluation.perQuestion.filter((r) => {
      if (reviewSubject !== 'All' && r.question.subject !== reviewSubject) return false;
      if (reviewFilter !== 'all' && r.status !== reviewFilter) return false;
      return true;
    });

    return (
      <div className="fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950 overflow-y-auto">
        <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Practice
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {wrongQuestions.length > 0 && onRetryWrongQuestions && (
                <button
                  type="button"
                  onClick={() => onRetryWrongQuestions(wrongQuestions, snapshot.title)}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retry Wrong &amp; Skipped ({wrongQuestions.length})
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Summary Hero matching 06_result_analysis.png */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  {snapshot.title}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {snapshot.examPattern === 'jee_advanced' ? 'JEE Advanced' : 'JEE Main'} ·{' '}
                  {isTimed ? 'Timed CBT Mode' : 'Practice Mode'} · Time Spent: {formatClock(elapsedSec)}
                </p>
              </div>
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                Mistakes auto-synced to Practice Mistake Notebook
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Score</div>
              <div className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {evaluation.score} / {evaluation.maxMarks}
              </div>
              <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                Accuracy: {evaluation.accuracy}% · Percentage:{' '}
                {Math.round((evaluation.score / Math.max(1, evaluation.maxMarks)) * 100)}%
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900">
                <div className="text-xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                  {evaluation.correct}
                </div>
                <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">Correct</div>
              </div>
              <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900">
                <div className="text-xl font-extrabold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                  {evaluation.incorrect}
                </div>
                <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">Incorrect</div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div className="text-xl font-extrabold font-mono tabular-nums text-slate-700 dark:text-slate-200">
                  {evaluation.unattempted}
                </div>
                <div className="text-[11px] font-semibold text-slate-500">Unattempted</div>
              </div>
            </div>

            {/* Subject-wise Bars */}
            {subjectSummary.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs font-bold text-slate-900 dark:text-white">Subject-wise Marks</div>
                {subjectSummary.map((row) => {
                  const pct = Math.max(0, Math.min(100, Math.round((row.sc / Math.max(1, row.max)) * 100)));
                  return (
                    <div key={row.subject} className="grid grid-cols-12 items-center gap-3 text-xs">
                      <div className="col-span-3 sm:col-span-2 font-semibold text-slate-700 dark:text-slate-200">
                        {row.subject}
                      </div>
                      <div className="col-span-6 sm:col-span-7 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="col-span-3 text-right font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200">
                        {row.sc}/{row.max} ({row.cor}C/{row.inc}W)
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Question-by-Question Review & Spaced Repetition Rating */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Question Review &amp; Solutions ({filteredReview.length})
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'correct', 'incorrect', 'unattempted'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setReviewFilter(f)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize ${
                      reviewFilter === f
                        ? 'bg-[#0f2342] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {f}
                  </button>
                ))}
                <select
                  value={reviewSubject}
                  onChange={(e) => setReviewSubject(e.target.value as typeof reviewSubject)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold"
                >
                  <option value="All">All Subjects</option>
                  {snapshot.subjects.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-4">
              {filteredReview.map((item) => {
                const qIdx = snapshot.questions.findIndex((x) => x.id === item.question.id);
                const q = item.question;
                const isBk = bookmarkedIds.has(q.id);
                const rated = ratedMap[q.id];
                const qTime = questionTimeSec[q.id] || 0;
                const showPrint = Boolean(showOriginalPrintMap[q.id]);

                const borderAccent =
                  item.status === 'correct'
                    ? 'border-l-4 border-l-emerald-500'
                    : item.status === 'incorrect'
                    ? 'border-l-4 border-l-rose-500'
                    : 'border-l-4 border-l-slate-300 dark:border-l-slate-700';

                return (
                  <div
                    key={q.id}
                    className={`p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 ${borderAccent} bg-slate-50/40 dark:bg-slate-800/30 space-y-3.5`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
                        <span className="px-2 py-0.5 rounded-md bg-[#0f2342] text-white font-mono font-extrabold text-[11px]">
                          Q{String(qIdx + 1).padStart(2, '0')}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold uppercase">
                          {q.subject}
                        </span>
                        <span className="font-semibold text-slate-700 dark:text-slate-200">{q.chapterName}</span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {q.type === 'single_correct_mcq'
                            ? 'Single Correct MCQ'
                            : q.type === 'multiple_correct_mcq'
                            ? 'Multiple Correct MCQ'
                            : 'Integer / Numerical'}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500">{q.sourceLabel}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {qTime > 0 && (
                          <span className="font-mono text-[11px] text-slate-500 inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatClock(qTime)}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            item.status === 'correct'
                              ? 'bg-emerald-100/80 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              : item.status === 'incorrect'
                              ? 'bg-rose-100/80 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {item.status === 'correct' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : item.status === 'incorrect' ? (
                            <XCircle className="w-3.5 h-3.5" />
                          ) : (
                            <HelpCircle className="w-3.5 h-3.5" />
                          )}
                          {item.status === 'correct'
                            ? `Correct (${item.marks > 0 ? `+${item.marks}` : item.marks})`
                            : item.status === 'incorrect'
                            ? `Incorrect (${item.marks})`
                            : 'Unattempted (0)'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleBookmark(q)}
                          className={`p-1 rounded-lg ${
                            isBk ? 'text-amber-600' : 'text-slate-400 hover:text-amber-600'
                          }`}
                          title={isBk ? 'Remove Bookmark' : 'Bookmark Question'}
                        >
                          {isBk ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                      <MathText text={q.questionText} />
                    </div>

                    {q.pdfUrl && q.figureSlice && (
                      <PdfTightFigureCrop
                        pdfUrl={q.pdfUrl}
                        slice={q.figureSlice}
                        alt={`Question ${qIdx + 1} figure`}
                        variant="figure"
                      />
                    )}
                    {q.diagramDataUrl && (
                      <div className="p-2 bg-white rounded-xl border border-slate-200 inline-block">
                        <img
                          src={q.diagramDataUrl}
                          alt={`Question ${qIdx + 1} diagram`}
                          className="max-h-64 w-auto object-contain rounded"
                        />
                      </div>
                    )}

                    {/* Individual MCQ Options A/B/C/D Highlighting Official Correct & Student Pick */}
                    {(q.type === 'single_correct_mcq' || q.type === 'multiple_correct_mcq') &&
                      q.options &&
                      q.options.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt) => {
                            const isCorrectOpt =
                              q.type === 'multiple_correct_mcq'
                                ? Boolean(q.correctOptions?.includes(opt.optionNumber))
                                : q.correctOption === opt.optionNumber;
                            const isUserPick = Array.isArray(item.userAnswer)
                              ? item.userAnswer.includes(opt.optionNumber)
                              : item.userAnswer !== null &&
                                item.userAnswer !== '' &&
                                Number(item.userAnswer) === opt.optionNumber;

                            let optionCls =
                              'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60';
                            if (isCorrectOpt) {
                              optionCls =
                                'border-emerald-400 bg-emerald-50/75 dark:border-emerald-700 dark:bg-emerald-950/35';
                            } else if (isUserPick) {
                              optionCls =
                                'border-rose-400 bg-rose-50/75 dark:border-rose-700 dark:bg-rose-950/35';
                            }

                            return (
                              <div
                                key={opt.label}
                                className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center gap-2.5 ${optionCls}`}
                              >
                                <span className="font-mono font-extrabold text-slate-700 dark:text-slate-200 shrink-0">
                                  {opt.label}.
                                </span>
                                <div className="flex-1 min-w-0 text-slate-800 dark:text-slate-100">
                                  {q.pdfUrl && opt.figureSlice ? (
                                    <PdfTightFigureCrop
                                      pdfUrl={q.pdfUrl}
                                      slice={opt.figureSlice}
                                      alt={`Option ${opt.label}`}
                                      variant="option"
                                    />
                                  ) : (
                                    <MathText text={opt.text} />
                                  )}
                                </div>
                                {isCorrectOpt && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 shrink-0">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    {isUserPick ? 'Your Pick · Correct' : 'Correct'}
                                  </span>
                                )}
                                {!isCorrectOpt && isUserPick && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-rose-600 dark:text-rose-300 shrink-0">
                                    <XCircle className="w-3.5 h-3.5" />
                                    Your Pick
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                    {/* Answer summary */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                        <span className="text-slate-500 font-semibold">Your Answer</span>
                        <strong
                          className={`font-mono ${
                            item.status === 'correct'
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : item.status === 'incorrect'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {item.userAnswer === null || item.userAnswer === ''
                            ? 'Not Attempted'
                            : Array.isArray(item.userAnswer)
                            ? item.userAnswer.map((n) => ['A', 'B', 'C', 'D'][n - 1] || n).join(', ')
                            : q.type === 'single_correct_mcq'
                            ? `Option ${['A', 'B', 'C', 'D'][Number(item.userAnswer) - 1] || item.userAnswer}`
                            : String(item.userAnswer)}
                        </strong>
                      </div>
                      <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between gap-2">
                        <span className="text-emerald-800 dark:text-emerald-300 font-semibold">Official Answer</span>
                        <strong className="font-mono text-emerald-900 dark:text-emerald-200">
                          {item.correctDisplay}
                        </strong>
                      </div>
                    </div>

                    {q.solution && (
                      <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 space-y-1">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#0f2342] dark:text-blue-300">
                          Verified Solution
                        </div>
                        <div className="leading-relaxed">
                          <MathText text={q.solution} />
                        </div>
                      </div>
                    )}

                    {/* Original Question Print toggle (tight individual crop only, never full page) */}
                    {q.pdfUrl && q.slices && q.slices.length > 0 && (
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setShowOriginalPrintMap((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                          }
                          className="text-[11px] font-semibold text-[#3555e8] hover:underline inline-flex items-center gap-1"
                        >
                          {showPrint ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          {showPrint ? 'Hide Original Question Print' : 'View Original Question Print'}
                        </button>
                        {showPrint && (
                          <div className="mt-2 rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 p-3 space-y-1.5">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-[#0f2342] dark:text-blue-200">
                              Original Printed Question &amp; Options — Q{String(qIdx + 1).padStart(2, '0')} (Individual Crop)
                            </div>
                            <PdfQuestionSliceViewer
                              pdfUrl={q.pdfUrl}
                              slices={q.slices}
                              qNo={qIdx + 1}
                              compact
                              showFullPageButton={false}
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Smart Revision Spaced Repetition Rating */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px]">
                      <span className="font-semibold text-slate-500">Schedule Smart Revision:</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(['Easy', 'Understood', 'Difficult', 'Need to Revise'] as SpacedRevisionRating[]).map(
                          (rating) => (
                            <button
                              key={rating}
                              type="button"
                              onClick={() => {
                                setRatedMap((prev) => ({ ...prev, [q.id]: rating }));
                                onRateSpacedRevision(q, rating, item.status === 'correct');
                                onToast(`Scheduled "${rating}" in Smart Revision.`, 'info');
                              }}
                              className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors ${
                                rated === rating
                                  ? 'bg-[#0f2342] text-white border-[#0f2342]'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#3555e8]'
                              }`}
                            >
                              {rating}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------- STAGE 2: ACTIVE QUESTION SCREEN (Timed CBT OR Instant Practice) ----------
  if (!currentQ) return null;

  const userVal = answers[currentQ.id] ?? null;
  const isCheckedInInstant = !isTimed && Boolean(checkedMap[currentQ.id]);
  const instantEval = isCheckedInInstant
    ? evaluateSingleUnifiedQuestion(currentQ, userVal, snapshot.markingScheme)
    : null;
  const isBookmarked = bookmarkedIds.has(currentQ.id);
  const existingNote = personalNotes[currentQ.id] || '';
  const showOriginalPrint = Boolean(showOriginalPrintMap[currentQ.id]);

  return (
    <div className="fixed inset-0 z-50 bg-[#f8fafc] dark:bg-slate-950 flex flex-col">
      {/* Top Exam / Practice Header */}
      <header className="h-14 shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              onSaveAttemptProgress(buildAttemptRecord('in_progress'));
              onToast('Progress saved! Resume anytime from Practice History.', 'info');
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            title="Save & Exit"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
              {snapshot.title}
            </div>
            <div className="text-[10.5px] text-slate-500 truncate">
              {isTimed ? 'Timed JEE CBT' : 'Instant Practice'} ·{' '}
              {snapshot.examPattern === 'jee_advanced' ? 'JEE Advanced' : 'JEE Main'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`px-2.5 py-1.5 rounded-lg font-mono tabular-nums text-xs font-extrabold inline-flex items-center gap-1.5 border ${
              isTimed && remainingSec <= 300
                ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                : 'bg-slate-50 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {isTimed ? formatClock(remainingSec) : formatClock(elapsedSec)}
          </div>

          <button
            type="button"
            onClick={() => setPaletteOpen((v) => !v)}
            className="lg:hidden px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1"
          >
            <Grid className="w-3.5 h-3.5" />
            {currentIndex + 1}/{snapshot.questions.length}
          </button>

          <button
            type="button"
            onClick={() => setSubmitModalOpen(true)}
            className="px-3.5 py-1.5 rounded-lg bg-[#0f2342] hover:bg-[#1a3460] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            {isTimed ? 'Submit' : 'Finish'}
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Question Canvas */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-3xl mx-auto space-y-5">
            {/* Reference Header Strip (Matching 03_typed_mcq_question.png) */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                    Q{String(currentIndex + 1).padStart(2, '0')} / {snapshot.questions.length}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {currentQ.subject}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {currentQ.type === 'integer_type'
                      ? 'Integer / Numerical'
                      : currentQ.type === 'multiple_correct_mcq'
                      ? 'Multiple Correct MCQ'
                      : 'Single Correct MCQ'}
                  </span>
                  {currentQ.difficulty !== 'Untagged' && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500">{currentQ.difficulty}</span>
                    </>
                  )}
                </div>

                {/* Action icons: Bookmark, Note, Report */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onToggleBookmark(currentQ);
                      onToast(isBookmarked ? 'Removed bookmark.' : 'Question bookmarked & saved.', 'info');
                    }}
                    className={`p-2 rounded-lg text-xs inline-flex items-center gap-1 font-semibold transition-colors ${
                      isBookmarked
                        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title="Bookmark Question"
                  >
                    {isBookmarked ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNoteDraft(existingNote);
                      setNoteOpen((v) => !v);
                    }}
                    className={`p-2 rounded-lg text-xs inline-flex items-center gap-1 font-semibold transition-colors ${
                      existingNote
                        ? 'bg-blue-50 text-[#3555e8] dark:bg-blue-950/40'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title="Personal Note"
                  >
                    <StickyNote className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    title="Report Question"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quiet Attribution Line */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>
                  {currentQ.chapterName}
                  {currentQ.topic ? ` · ${currentQ.topic}` : ''} · {currentQ.sourceLabel}
                  {currentQ.year ? ` · ${currentQ.year}` : ''}
                  {currentQ.session ? ` ${currentQ.session}` : ''}
                  {currentQ.shift ? ` (${currentQ.shift})` : ''}
                </span>
                <span className="font-mono tabular-nums">
                  +{snapshot.markingScheme.correct} / {snapshot.markingScheme.incorrect}
                </span>
              </div>

              {/* Personal Note Inline Drawer */}
              {noteOpen && (
                <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 space-y-2">
                  <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                    Personal Note for this Question
                  </div>
                  <textarea
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    rows={2}
                    placeholder="Write formula hint, shortcut, or trap to remember..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setNoteOpen(false)}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-500"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSavePersonalNote(currentQ.id, noteDraft.trim());
                        setNoteOpen(false);
                        onToast('Personal note saved.', 'success');
                      }}
                      className="px-3 py-1 rounded-lg bg-[#3555e8] text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Save className="w-3 h-3" /> Save Note
                    </button>
                  </div>
                </div>
              )}

              {/* Question Statement (KaTeX) */}
              <div className="text-[15px] sm:text-base text-slate-900 dark:text-slate-100 leading-relaxed font-medium">
                <MathText text={currentQ.questionText} />
              </div>

              {/* External Link-Only Notice if applicable */}
              {currentQ.sourceUrl && (
                <a
                  href={currentQ.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3555e8] hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Original Source Reference
                </a>
              )}

              {/* Separate Tight Figure / Diagram (NEVER a full scanned PDF page) */}
              {currentQ.pdfUrl && currentQ.figureSlice && (
                <PdfTightFigureCrop
                  pdfUrl={currentQ.pdfUrl}
                  slice={currentQ.figureSlice}
                  alt={`Question ${currentIndex + 1} diagram`}
                />
              )}
              {currentQ.diagramDataUrl && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-3 flex justify-center">
                  <img
                    src={currentQ.diagramDataUrl}
                    alt={`Question ${currentIndex + 1} diagram`}
                    className="max-h-72 w-auto object-contain rounded"
                  />
                </div>
              )}

              {/* Tight Original Printed Question Toggle (optional reference, never full page) */}
              {currentQ.pdfUrl && currentQ.slices && currentQ.slices.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setShowOriginalPrintMap((prev) => ({
                        ...prev,
                        [currentQ.id]: !prev[currentQ.id],
                      }))
                    }
                    className="text-[11px] font-semibold text-slate-500 hover:text-[#3555e8] inline-flex items-center gap-1"
                  >
                    {showOriginalPrint ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showOriginalPrint ? 'Hide Original Question Print' : 'Original Question Print'}
                  </button>
                  {showOriginalPrint && (
                    <div className="mt-2">
                      <PdfQuestionSliceViewer
                        pdfUrl={currentQ.pdfUrl}
                        slices={currentQ.slices}
                        qNo={currentIndex + 1}
                        compact
                        showFullPageButton={false}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* OPTIONS (MCQ Single or Multiple) OR NUMERICAL INPUT */}
              {currentQ.type === 'integer_type' ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    Numerical Answer
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={typeof userVal === 'string' || typeof userVal === 'number' ? String(userVal) : ''}
                    onChange={(e) => handleIntegerChange(e.target.value)}
                    disabled={isCheckedInInstant}
                    placeholder="Enter numerical / integer value..."
                    className="w-full sm:max-w-xs px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono text-base font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#3555e8]"
                  />
                  {/* Compact Touch Keypad for Mobile */}
                  {!isCheckedInInstant && (
                    <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 max-w-md pt-1">
                      {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '.', '-'].map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() =>
                            handleIntegerChange(
                              `${typeof userVal === 'string' || typeof userVal === 'number' ? String(userVal) : ''}${k}`
                            )
                          }
                          className="h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono font-bold text-sm hover:border-[#3555e8]"
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {(
                    currentQ.options && currentQ.options.length > 0
                      ? currentQ.options
                      : ([1, 2, 3, 4] as const).map(
                          (n): UnifiedOption => ({
                            label: (['A', 'B', 'C', 'D'][n - 1] as 'A' | 'B' | 'C' | 'D'),
                            optionNumber: n,
                            text: `Option ${['A', 'B', 'C', 'D'][n - 1]}`,
                          })
                        )
                  ).map((opt) => {
                    const isSelected =
                      currentQ.type === 'multiple_correct_mcq'
                        ? Array.isArray(userVal) && userVal.includes(opt.optionNumber)
                        : Number(userVal) === opt.optionNumber;

                    const isCorrectOpt =
                      isCheckedInInstant &&
                      (currentQ.type === 'multiple_correct_mcq'
                        ? (currentQ.correctOptions || []).includes(opt.optionNumber)
                        : currentQ.correctOption === opt.optionNumber);

                    const isWrongSelected = isCheckedInInstant && isSelected && !isCorrectOpt;

                    return (
                      <button
                        key={opt.optionNumber}
                        type="button"
                        onClick={() => handleSelectOption(opt.optionNumber)}
                        className={`w-full text-left px-4 py-3.5 rounded-xl border transition-all flex items-center gap-3.5 min-h-[52px] ${
                          isCorrectOpt
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-950 dark:text-emerald-100'
                            : isWrongSelected
                            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-950 dark:text-rose-100'
                            : isSelected
                            ? 'bg-blue-50/70 dark:bg-blue-950/40 border-[#3555e8] ring-1 ring-[#3555e8]/30'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                        }`}
                      >
                        <span className="font-mono font-extrabold text-sm text-slate-700 dark:text-slate-200 w-4 shrink-0">
                          {opt.label}
                        </span>
                        <span
                          className={`w-5 h-5 shrink-0 flex items-center justify-center border-2 ${
                            currentQ.type === 'multiple_correct_mcq' ? 'rounded-md' : 'rounded-full'
                          } ${
                            isCorrectOpt
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : isWrongSelected
                              ? 'border-rose-600 bg-rose-600 text-white'
                              : isSelected
                              ? 'border-[#3555e8] bg-[#3555e8] text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {(isSelected || isCorrectOpt) && <span className="w-2 h-2 rounded-full bg-white" />}
                        </span>
                        <div className="flex-1 text-sm text-slate-900 dark:text-slate-100 min-w-0">
                          {opt.figureSlice && currentQ.pdfUrl ? (
                            <PdfTightFigureCrop
                              pdfUrl={currentQ.pdfUrl}
                              slice={opt.figureSlice}
                              alt={`Option ${opt.label}`}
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
              )}

              {/* INSTANT PRACTICE FEEDBACK PANEL */}
              {!isTimed && (
                <div className="space-y-3 pt-2">
                  {!isCheckedInInstant ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {(currentQ.type === 'integer_type' || currentQ.type === 'multiple_correct_mcq') && (
                        <button
                          type="button"
                          onClick={handleInstantCheck}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Check Answer
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setShowSolutionMap((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))
                        }
                        className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {showSolutionMap[currentQ.id] ? 'Hide Solution' : 'Show Solution'}
                      </button>
                    </div>
                  ) : (
                    instantEval && (
                      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div
                            className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                              instantEval.status === 'correct'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {instantEval.status === 'correct' ? (
                              <CheckCircle2 className="w-4 h-4" />
                            ) : (
                              <XCircle className="w-4 h-4" />
                            )}
                            {instantEval.status === 'correct'
                              ? `Correct! (+${instantEval.marks})`
                              : `Incorrect (${instantEval.marks}) · Official Answer: ${instantEval.correctDisplay}`}
                          </div>
                          {instantEval.status === 'incorrect' && (
                            <button
                              type="button"
                              onClick={handleRetryCurrentQuestion}
                              className="px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 hover:border-[#3555e8]"
                            >
                              <RotateCcw className="w-3 h-3" /> Retry Incorrect Question
                            </button>
                          )}
                        </div>

                        {currentQ.concept && (
                          <div className="text-xs text-slate-600 dark:text-slate-300">
                            <strong>Relevant Concept:</strong> {currentQ.concept}
                          </div>
                        )}

                        {currentQ.solution && (
                          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 space-y-1">
                            <div className="font-bold text-slate-900 dark:text-white">Explanation</div>
                            <MathText text={currentQ.solution} />
                          </div>
                        )}

                        {/* Smart Revision Rating */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700 text-[11px]">
                          <span className="font-semibold text-slate-500">Smart Revision Interval:</span>
                          <div className="flex flex-wrap gap-1.5">
                            {(['Easy', 'Understood', 'Difficult', 'Need to Revise'] as SpacedRevisionRating[]).map(
                              (rating) => (
                                <button
                                  key={rating}
                                  type="button"
                                  onClick={() => {
                                    setRatedMap((prev) => ({ ...prev, [currentQ.id]: rating }));
                                    onRateSpacedRevision(currentQ, rating, instantEval.status === 'correct');
                                    onToast(`Revision scheduled (${rating}).`, 'info');
                                  }}
                                  className={`px-2.5 py-1 rounded-lg font-semibold border ${
                                    ratedMap[currentQ.id] === rating
                                      ? 'bg-[#0f2342] text-white border-[#0f2342]'
                                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  {rating}
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  )}

                  {!isCheckedInInstant && showSolutionMap[currentQ.id] && (
                    <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs space-y-1.5">
                      <div className="font-bold text-amber-900 dark:text-amber-200">
                        Official Answer:{' '}
                        {evaluateSingleUnifiedQuestion(currentQ, null, snapshot.markingScheme).correctDisplay}
                      </div>
                      {currentQ.solution ? (
                        <MathText text={currentQ.solution} />
                      ) : (
                        <div className="text-slate-600 dark:text-slate-300">
                          No detailed written solution attached for this source question yet.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Control Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => goToIndex(currentIndex - 1)}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Previous
                  </button>
                  <button
                    type="button"
                    onClick={handleClearResponse}
                    className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1"
                  >
                    <Eraser className="w-3.5 h-3.5" /> Clear
                  </button>
                  {isTimed && (
                    <button
                      type="button"
                      onClick={() => handleToggleMark(true)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 ${
                        markedSet.has(currentQ.id)
                          ? 'bg-purple-600 text-white border-purple-600'
                          : 'border-purple-200 bg-purple-50 text-purple-800 dark:bg-purple-950/40 dark:border-purple-800 dark:text-purple-200'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      Mark &amp; Next
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (currentIndex < snapshot.questions.length - 1) {
                      goToIndex(currentIndex + 1);
                    } else {
                      setSubmitModalOpen(true);
                    }
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] text-white text-xs font-extrabold uppercase tracking-wide inline-flex items-center gap-1.5"
                >
                  {currentIndex < snapshot.questions.length - 1 ? (
                    <>
                      {isTimed ? 'Save & Next' : 'Next Question'} <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      {isTimed ? 'Review & Submit' : 'Finish Practice'} <Send className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Question Navigation Palette (Desktop sticky + Mobile overlay) */}
        <aside
          className={`${
            paletteOpen ? 'fixed inset-0 z-50 flex justify-end bg-slate-950/40 lg:static lg:bg-transparent' : 'hidden lg:flex'
          } lg:w-72 shrink-0`}
        >
          <div className="w-72 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col p-4 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="text-xs font-extrabold text-slate-900 dark:text-white">Question Palette</div>
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="lg:hidden p-1 rounded-lg text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono tabular-nums">
              <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300">
                Answered: <b>{paletteCounts.answered}</b>
              </div>
              <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">
                Skipped: <b>{paletteCounts.notAnswered}</b>
              </div>
              <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300">
                Marked: <b>{paletteCounts.marked + paletteCounts.answeredMarked}</b>
              </div>
              <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Unvisited: <b>{paletteCounts.notVisited}</b>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {snapshot.questions.map((q, idx) => {
                const ans = isAnswered(answers[q.id]);
                const mk = markedSet.has(q.id);
                const vis = visitedSet.has(q.id);
                const isCur = idx === currentIndex;
                let cls = 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
                if (ans && mk) cls = 'bg-purple-600 text-white border-purple-600';
                else if (ans) cls = 'bg-emerald-600 text-white border-emerald-600';
                else if (mk) cls = 'bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950 dark:text-purple-200';
                else if (vis) cls = 'bg-rose-100 text-rose-700 border-rose-300 dark:bg-rose-950 dark:text-rose-300';

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => goToIndex(idx)}
                    className={`h-9 rounded-lg border text-xs font-mono font-bold transition-all ${cls} ${
                      isCur ? 'ring-2 ring-[#3555e8] ring-offset-1 dark:ring-offset-slate-900' : ''
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Submit Confirmation Modal */}
      {submitModalOpen && (
        <div className="fixed inset-0 z-[70] bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 space-y-4 shadow-xl">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              {isTimed ? 'Submit Examination?' : 'Finish Practice Session?'}
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200">
                Answered: <b>{paletteCounts.answered + paletteCounts.answeredMarked}</b>
              </div>
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200">
                Unanswered: <b>{paletteCounts.notAnswered + paletteCounts.marked}</b>
              </div>
              <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-200">
                Marked: <b>{paletteCounts.marked + paletteCounts.answeredMarked}</b>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                Not Visited: <b>{paletteCounts.notVisited}</b>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              All incorrect and skipped questions will be saved automatically to your Mistake Notebook for targeted retry.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSubmitModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                Continue Solving
              </button>
              <button
                type="button"
                onClick={() => finalizeSubmit(false)}
                className="px-4 py-2 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] text-white text-xs font-extrabold"
              >
                Confirm Submit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Question Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-[70] bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Report / Flag Question
            </div>
            <div className="space-y-2 text-xs">
              {[
                'Confusing wording or unclear diagram',
                'Suspected answer key mismatch',
                'Incomplete mathematical expression',
                'Needs revision — tricky trap',
              ].map((preset) => (
                <label key={preset} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="report_reason"
                    checked={reportReason === preset}
                    onChange={() => setReportReason(preset)}
                  />
                  <span>{preset}</span>
                </label>
              ))}
              <textarea
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onReportQuestion(currentQ, reportReason.trim() || 'Reported for review');
                  setReportOpen(false);
                  onToast('Question reported & added to Mistake Notebook for review.', 'info');
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
              >
                Submit Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export { MISTAKE_CATEGORIES };
