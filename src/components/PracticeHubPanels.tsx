import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  Bookmark,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Flame,
  History,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  Trash2,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { getStudyDayIST } from '../lib/istTime';
import {
  addDaysToIST,
  buildDailyChallengeSnapshot,
  evaluateSingleUnifiedQuestion,
  generateCustomTestSnapshot,
  MIN_ATTEMPTS_FOR_WEAK_VERDICT,
} from '../lib/practiceQuestionBank';
import {
  ChapterMasteryStat,
  CustomTestSnapshot,
  MistakeNotebookCategory,
  MistakeNotebookItem,
  PracticeAttemptRecord,
  PracticeSubject,
  StudentPracticeStore,
  UnifiedQuestion,
} from '../types/practiceEngine';
import { MathText } from './MathText';

const MISTAKE_CATEGORIES: MistakeNotebookCategory[] = [
  'Conceptual Mistakes',
  'Calculation Mistakes',
  'Formula Mistakes',
  'Silly Mistakes',
  'Time Management Mistakes',
];

function formatDurationShort(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ============================================================================
 * 1. PRACTICE HISTORY PANEL (Separate from Official Mock Test History)
 * ========================================================================== */
interface PracticeHistoryPanelProps {
  store: StudentPracticeStore;
  allQuestions: UnifiedQuestion[];
  onResumeAttempt: (attempt: PracticeAttemptRecord) => void;
  onReviewAttempt: (attempt: PracticeAttemptRecord) => void;
  onLaunchSnapshot: (snapshot: CustomTestSnapshot) => void;
  onToggleOffline: (snapshotId: string) => void;
  onDeleteAttempt: (attemptId: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const PracticeHistoryPanel: React.FC<PracticeHistoryPanelProps> = ({
  store,
  allQuestions,
  onResumeAttempt,
  onReviewAttempt,
  onLaunchSnapshot,
  onToggleOffline,
  onDeleteAttempt,
  onToast,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'completed'>('all');
  const [search, setSearch] = useState('');

  const inProgressAttempts = useMemo(
    () => store.attempts.filter((a) => a.status === 'in_progress'),
    [store.attempts]
  );

  const filteredAttempts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.attempts.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (
        q &&
        !a.title.toLowerCase().includes(q) &&
        !a.subjects.join(' ').toLowerCase().includes(q) &&
        !a.chapters.join(' ').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [store.attempts, statusFilter, search]);

  const handleRetrySame = (attempt: PracticeAttemptRecord) => {
    const cloned: CustomTestSnapshot = {
      ...attempt.snapshot,
      id: `snap_retry_${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
    };
    onLaunchSnapshot(cloned);
  };

  const handleRetryOnlyIncorrect = (attempt: PracticeAttemptRecord) => {
    const wrongAndSkipped = attempt.snapshot.questions.filter((q) => {
      const ev = evaluateSingleUnifiedQuestion(q, attempt.answers[q.id] ?? null, attempt.snapshot.markingScheme);
      return ev.status === 'incorrect' || ev.status === 'unattempted';
    });
    if (wrongAndSkipped.length === 0) {
      onToast('Every question in this attempt was answered correctly!', 'success');
      return;
    }
    const snap: CustomTestSnapshot = {
      id: `snap_wrong_${Date.now().toString(36)}`,
      title: `Retry Incorrect — ${attempt.title}`,
      kind: 'mistake_retry',
      examPattern: attempt.examPattern,
      mode: 'instant_practice',
      durationMin: Math.max(15, wrongAndSkipped.length * 2),
      markingScheme: attempt.snapshot.markingScheme,
      subjects: Array.from(new Set(wrongAndSkipped.map((q) => q.subject))),
      chapters: Array.from(new Set(wrongAndSkipped.map((q) => q.chapterName))),
      sources: Array.from(new Set(wrongAndSkipped.map((q) => q.source))),
      questions: wrongAndSkipped,
      createdAt: new Date().toISOString(),
    };
    onLaunchSnapshot(snap);
  };

  const handleRegenerateSameSettings = (attempt: PracticeAttemptRecord) => {
    if (!attempt.snapshot.config) {
      onToast('This practice session did not use a custom filter configuration. Retrying exact question set instead.', 'info');
      handleRetrySame(attempt);
      return;
    }
    const res = generateCustomTestSnapshot(allQuestions, attempt.snapshot.config, attempt.kind);
    if (!res.snapshot) {
      onToast(res.error || 'Could not regenerate a fresh set with these settings.', 'error');
      return;
    }
    onToast(`Generated a fresh random test (${res.snapshot.questions.length} Qs) with the same settings.`, 'success');
    onLaunchSnapshot(res.snapshot);
  };

  const handleDownloadOffline = (attempt: PracticeAttemptRecord) => {
    onToggleOffline(attempt.snapshotId);
    downloadJsonFile(
      `${attempt.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_offline.json`,
      {
        exportedAt: new Date().toISOString(),
        snapshot: attempt.snapshot,
        attemptSummary: {
          score: attempt.score,
          maxMarks: attempt.maxMarks,
          accuracy: attempt.accuracy,
          studyDayIST: attempt.studyDayIST,
        },
      }
    );
    onToast('Saved offline backup & downloaded portable JSON file.', 'success');
  };

  return (
    <div className="space-y-4">
      {/* Unfinished Practice Banner */}
      {inProgressAttempts.length > 0 && (
        <div className="bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <Clock className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
            <div>
              <div className="font-bold text-slate-900 dark:text-white">
                {inProgressAttempts.length} Unfinished Practice Session{inProgressAttempts.length === 1 ? '' : 's'} Saved
              </div>
              <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                Resume right where you left off with all selected answers and remaining timer restored.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onResumeAttempt(inProgressAttempts[0])}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5" />
            Resume Latest
          </button>
        </div>
      )}

      {/* Filter Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${store.attempts.length})` },
              { id: 'in_progress', label: `In Progress (${inProgressAttempts.length})` },
              {
                id: 'completed',
                label: `Completed (${store.attempts.filter((a) => a.status === 'completed').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                statusFilter === tab.id
                  ? 'bg-[#3555e8] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search practice title, subject, chapter..."
            className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs w-64 max-w-full"
          />
        </div>
      </div>

      {/* History List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        {filteredAttempts.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2">
            <History className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto" />
            <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
              No practice sessions recorded yet
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Start a chapter drill in Subject Practice, build a Custom Test, or run today&apos;s Daily Challenge. Practice History is kept completely separate from official Mock Test attempts.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredAttempts.map((att) => {
              const isInProgress = att.status === 'in_progress';
              const isOffline = store.snapshots.find((s) => s.id === att.snapshotId)?.offlineSaved;
              return (
                <div key={att.id} className="p-4 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">{att.title}</span>
                        <span
                          className={`text-[11px] font-bold inline-flex items-center gap-1 ${
                            isInProgress
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {isInProgress ? <Clock className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                          {isInProgress ? 'In Progress' : 'Completed'}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          {att.examPattern === 'jee_advanced' ? 'JEE Advanced' : 'JEE Main'} ·{' '}
                          {att.mode === 'timed_cbt' ? 'Timed CBT' : 'Instant Practice'}
                        </span>
                      </div>

                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>{att.studyDayIST}</span>
                        <span>{att.subjects.join(', ')}</span>
                        <span className="font-mono tabular-nums">{att.totalQuestions} Qs</span>
                        <span className="truncate max-w-xs" title={att.chapters.join(', ')}>
                          {att.chapters.slice(0, 2).join(', ')}
                          {att.chapters.length > 2 ? ` +${att.chapters.length - 2} more` : ''}
                        </span>
                        <span className="font-mono tabular-nums">{formatDurationShort(att.timeSpentSec)}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      {isInProgress ? (
                        <div className="text-xs font-mono font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                          {Object.keys(att.answers).length}/{att.totalQuestions} answered
                        </div>
                      ) : (
                        <>
                          <div className="text-base font-extrabold font-mono text-[#0f2342] dark:text-white tabular-nums">
                            {att.score} / {att.maxMarks}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {att.accuracy}% acc · {att.correct}C / {att.incorrect}W / {att.unattempted}U
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Action Row */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {isInProgress ? (
                      <button
                        type="button"
                        onClick={() => onResumeAttempt(att)}
                        className="px-3 py-1.5 rounded-lg bg-[#3555e8] hover:bg-[#2a47d6] text-white font-semibold inline-flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" /> Resume
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onReviewAttempt(att)}
                          className="px-3 py-1.5 rounded-lg bg-[#0f2342] hover:bg-[#1a3460] text-white font-semibold inline-flex items-center gap-1.5"
                        >
                          <BookOpen className="w-3.5 h-3.5" /> Review Answers
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRetrySame(att)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" /> Retry Same
                        </button>
                        {(att.incorrect > 0 || att.unattempted > 0) && (
                          <button
                            type="button"
                            onClick={() => handleRetryOnlyIncorrect(att)}
                            className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 font-semibold inline-flex items-center gap-1"
                          >
                            <Target className="w-3 h-3" /> Retry Wrong ({att.incorrect + att.unattempted})
                          </button>
                        )}
                        {att.snapshot.config && (
                          <button
                            type="button"
                            onClick={() => handleRegenerateSameSettings(att)}
                            className="px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 text-[#3555e8] dark:text-blue-300 font-semibold inline-flex items-center gap-1"
                          >
                            <RefreshCw className="w-3 h-3" /> New Random Set
                          </button>
                        )}
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDownloadOffline(att)}
                      className={`px-2.5 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1 ${
                        isOffline
                          ? 'border-emerald-200 bg-emerald-50/60 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isOffline ? <WifiOff className="w-3 h-3" /> : <Download className="w-3 h-3" />}
                      {isOffline ? 'Saved Offline' : 'Offline JSON'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteAttempt(att.id)}
                      title="Delete from personal practice history"
                      className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. MISTAKE NOTEBOOK PANEL (Paper-First View, Strictly Scoped: Mock vs Practice)
 * ========================================================================== */
interface MistakeNotebookPanelProps {
  scope: 'mock_test' | 'practice';
  mistakes: MistakeNotebookItem[];
  initialPaperName?: string | null;
  onClearInitialPaper?: () => void;
  onUpdateMistake: (
    id: string,
    patch: Partial<Pick<MistakeNotebookItem, 'mistakeCategory' | 'personalNote' | 'resolved'>>
  ) => void;
  onDeleteMistake: (id: string) => void;
  onLaunchSnapshot: (snapshot: CustomTestSnapshot) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const MistakeNotebookPanel: React.FC<MistakeNotebookPanelProps> = ({
  scope,
  mistakes,
  initialPaperName,
  onClearInitialPaper,
  onUpdateMistake,
  onDeleteMistake,
  onLaunchSnapshot,
  onToast,
}) => {
  const [selectedPaperName, setSelectedPaperName] = useState<string | null>(initialPaperName || null);
  const [categoryFilter, setCategoryFilter] = useState<'All' | MistakeNotebookCategory>('All');
  const [reasonFilter, setReasonFilter] = useState<'all' | 'incorrect' | 'skipped'>('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'resolved' | 'all'>('active');
  const [search, setSearch] = useState('');

  React.useEffect(() => {
    if (initialPaperName) {
      setSelectedPaperName(initialPaperName);
      onClearInitialPaper?.();
    }
  }, [initialPaperName, onClearInitialPaper]);

  // Strictly isolate Mock Test mistakes vs Practice mistakes
  const scopedMistakes = useMemo(
    () => mistakes.filter((m) => m.sourceContext === scope),
    [mistakes, scope]
  );

  // Group mistakes by Test / Paper Name
  const paperGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        paperName: string;
        items: MistakeNotebookItem[];
        activeItems: MistakeNotebookItem[];
        incorrectCount: number;
        skippedCount: number;
        resolvedCount: number;
        latestSeenAt: string;
        subjects: string[];
      }
    >();

    for (const item of scopedMistakes) {
      const key = item.sourceTestName?.trim() || (scope === 'mock_test' ? 'Mock Test Paper' : 'Practice Session');
      const existing = map.get(key) || {
        paperName: key,
        items: [],
        activeItems: [],
        incorrectCount: 0,
        skippedCount: 0,
        resolvedCount: 0,
        latestSeenAt: item.lastSeenAt || item.createdAt,
        subjects: [],
      };
      existing.items.push(item);
      if (item.resolved) {
        existing.resolvedCount += 1;
      } else {
        existing.activeItems.push(item);
        if (item.reason === 'skipped') existing.skippedCount += 1;
        else existing.incorrectCount += 1;
      }
      const ts = item.lastSeenAt || item.createdAt;
      if (ts > existing.latestSeenAt) existing.latestSeenAt = ts;
      if (!existing.subjects.includes(item.question.subject)) {
        existing.subjects.push(item.question.subject);
      }
      map.set(key, existing);
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((g) => {
        if (statusFilter === 'active' && g.activeItems.length === 0) return false;
        if (statusFilter === 'resolved' && g.resolvedCount === 0) return false;
        if (q && !g.paperName.toLowerCase().includes(q) && !g.subjects.join(' ').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.latestSeenAt.localeCompare(a.latestSeenAt));
  }, [scopedMistakes, scope, search, statusFilter]);

  const openedGroup = useMemo(
    () => (selectedPaperName ? paperGroups.find((g) => g.paperName === selectedPaperName) || null : null),
    [paperGroups, selectedPaperName]
  );

  // If the currently opened paper has items in scopedMistakes even when filtered out by statusFilter, find raw group
  const openedRawItems = useMemo(() => {
    if (!selectedPaperName) return [];
    return scopedMistakes.filter(
      (m) =>
        (m.sourceTestName?.trim() || (scope === 'mock_test' ? 'Mock Test Paper' : 'Practice Session')) ===
        selectedPaperName
    );
  }, [scopedMistakes, selectedPaperName, scope]);

  const filteredOpenedQuestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return openedRawItems.filter((m) => {
      if (statusFilter === 'active' && m.resolved) return false;
      if (statusFilter === 'resolved' && !m.resolved) return false;
      if (reasonFilter === 'incorrect' && m.reason === 'skipped') return false;
      if (reasonFilter === 'skipped' && m.reason !== 'skipped') return false;
      if (categoryFilter !== 'All' && m.mistakeCategory !== categoryFilter) return false;
      if (
        q &&
        !m.question.questionText.toLowerCase().includes(q) &&
        !m.question.chapterName.toLowerCase().includes(q) &&
        !m.personalNote.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [openedRawItems, statusFilter, reasonFilter, categoryFilter, search]);

  const activeCount = useMemo(() => scopedMistakes.filter((m) => !m.resolved).length, [scopedMistakes]);
  const totalPaperCount = useMemo(
    () =>
      new Set(
        scopedMistakes.map(
          (m) => m.sourceTestName?.trim() || (scope === 'mock_test' ? 'Mock Test Paper' : 'Practice Session')
        )
      ).size,
    [scopedMistakes, scope]
  );

  const launchRetryFromItems = (
    items: MistakeNotebookItem[],
    title: string,
    mode: 'timed_cbt' | 'instant_practice'
  ) => {
    const pool = items.filter((m) => !m.resolved);
    const finalPool = pool.length > 0 ? pool : items;
    if (finalPool.length === 0) {
      onToast('No incorrect or skipped questions found to retry.', 'info');
      return;
    }
    const qs = finalPool.slice(0, 45).map((m) => m.question);
    const snapshot: CustomTestSnapshot = {
      id: `snap_mistakes_${Date.now().toString(36)}`,
      title,
      kind: 'mistake_retry',
      examPattern: 'jee_main',
      mode,
      durationMin: Math.max(15, qs.length * 2),
      markingScheme: { preset: 'jee_main', correct: 4, incorrect: -1, unattempted: 0 },
      subjects: Array.from(new Set(qs.map((q) => q.subject))),
      chapters: Array.from(new Set(qs.map((q) => q.chapterName))),
      sources: Array.from(new Set(qs.map((q) => q.source))),
      questions: qs,
      createdAt: new Date().toISOString(),
    };
    onLaunchSnapshot(snapshot);
  };

  const scopeTitle = scope === 'mock_test' ? 'Mock Test Mistake Notebook' : 'Practice Mistake Notebook';
  const scopeDesc =
    scope === 'mock_test'
      ? 'Strictly separated from Practice. Select any Mock Test paper below to view its incorrect & skipped questions, tag error causes, and retry them.'
      : 'Strictly separated from Mock Tests. Select any Practice test or drill below to view its incorrect & skipped questions, add notes, and retry them.';

  // VIEW B: OPENED TEST PAPER -> INCORRECT & SKIPPED QUESTIONS
  if (selectedPaperName) {
    const paperActiveCount = openedRawItems.filter((m) => !m.resolved).length;
    const paperIncorrectCount = openedRawItems.filter((m) => !m.resolved && m.reason !== 'skipped').length;
    const paperSkippedCount = openedRawItems.filter((m) => !m.resolved && m.reason === 'skipped').length;

    return (
      <div className="space-y-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedPaperName(null);
                setReasonFilter('all');
                setCategoryFilter('All');
                setSearch('');
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#3555e8] hover:text-[#3555e8] inline-flex items-center gap-1.5"
            >
              ← Back to All Papers
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={openedRawItems.length === 0}
                onClick={() =>
                  launchRetryFromItems(
                    filteredOpenedQuestions.length > 0 ? filteredOpenedQuestions : openedRawItems,
                    `Retry Mistakes — ${selectedPaperName}`,
                    'instant_practice'
                  )
                }
                className="px-3.5 py-2 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry Incorrect &amp; Skipped
              </button>
              <button
                type="button"
                disabled={openedRawItems.length === 0}
                onClick={() =>
                  launchRetryFromItems(
                    filteredOpenedQuestions.length > 0 ? filteredOpenedQuestions : openedRawItems,
                    `Timed Retry — ${selectedPaperName}`,
                    'timed_cbt'
                  )
                }
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5" />
                Timed Retry
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{selectedPaperName}</h3>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums mt-1">
              <span className="text-rose-600 font-bold">{paperIncorrectCount} Incorrect</span>
              <span className="text-amber-600 font-bold">{paperSkippedCount} Skipped</span>
              <span className="text-emerald-600 font-bold">
                {openedRawItems.length - paperActiveCount} Resolved
              </span>
              {openedGroup && openedGroup.subjects.length > 0 && (
                <span className="text-slate-500 font-sans">· {openedGroup.subjects.join(', ')}</span>
              )}
            </div>
          </div>
        </div>

        {/* Filters inside opened paper */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'active', label: `Active (${paperActiveCount})` },
                  { id: 'resolved', label: `Resolved (${openedRawItems.length - paperActiveCount})` },
                  { id: 'all', label: `All (${openedRawItems.length})` },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStatusFilter(s.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    statusFilter === s.id
                      ? 'bg-[#3555e8] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}

              <span className="text-slate-300 dark:text-slate-700 mx-1">|</span>

              {(
                [
                  { id: 'all', label: 'Incorrect & Skipped' },
                  { id: 'incorrect', label: 'Incorrect Only' },
                  { id: 'skipped', label: 'Skipped Only' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setReasonFilter(r.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                    reasonFilter === r.id
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search question, chapter, note..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs w-56"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setCategoryFilter('All')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                categoryFilter === 'All'
                  ? 'bg-[#0f2342] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              All Categories
            </button>
            {MISTAKE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                  categoryFilter === cat
                    ? 'bg-[#0f2342] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cat} ({openedRawItems.filter((m) => !m.resolved && m.mistakeCategory === cat).length})
              </button>
            ))}
          </div>
        </div>

        {/* Questions List for the Opened Paper */}
        {filteredOpenedQuestions.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
            <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto" />
            <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
              No questions match this filter in {selectedPaperName}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredOpenedQuestions.map((item) => (
              <div
                key={item.id}
                className={`bg-white dark:bg-slate-900 rounded-2xl border p-4 shadow-xs space-y-3 ${
                  item.resolved
                    ? 'border-emerald-200/80 dark:border-emerald-900/60 opacity-80'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 font-semibold">
                      <span className="text-[#3555e8]">{item.question.subject}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-800 dark:text-slate-100">{item.question.chapterName}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500 font-mono text-[11px]">{item.question.sourceLabel}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-3 font-mono tabular-nums">
                      <span
                        className={
                          item.reason === 'skipped'
                            ? 'text-amber-600 font-bold'
                            : 'text-rose-600 font-bold'
                        }
                      >
                        {item.reason === 'incorrect'
                          ? `Incorrect (${item.wrongCount}×)`
                          : item.reason === 'skipped'
                          ? `Skipped (${item.skipCount}×)`
                          : item.reason}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateMistake(item.id, { resolved: !item.resolved })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 ${
                        item.resolved
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-500'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                      {item.resolved ? 'Mastered' : 'Mark Resolved'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMistake(item.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      title="Remove from notebook"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 bg-slate-50/70 dark:bg-slate-800/40 rounded-xl p-3 border border-slate-100 dark:border-slate-800 leading-relaxed space-y-2">
                  <MathText text={item.question.questionText} />
                  {item.question.diagramDataUrl && (
                    <img
                      src={item.question.diagramDataUrl}
                      alt="Question diagram"
                      className="max-h-52 rounded-lg border border-slate-200 dark:border-slate-700 bg-white p-1.5"
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                  <div className="md:col-span-4">
                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400 block mb-1">
                      Mistake Category
                    </label>
                    <select
                      value={item.mistakeCategory}
                      onChange={(e) =>
                        onUpdateMistake(item.id, {
                          mistakeCategory: e.target.value as MistakeNotebookCategory,
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      {MISTAKE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-8">
                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400 block mb-1">
                      Personal Prevention Note
                    </label>
                    <input
                      value={item.personalNote}
                      onChange={(e) => onUpdateMistake(item.id, { personalNote: e.target.value })}
                      placeholder="Write the missed concept, formula, or trap to avoid next time..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // VIEW A (DEFAULT): PAPER / TEST LIST FIRST (Not Individual Loose Questions)
  return (
    <div className="space-y-4">
      {/* Header & Global Action */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {scopeTitle} ({totalPaperCount} {totalPaperCount === 1 ? 'Paper' : 'Papers'} · {activeCount} Active)
          </h3>
          <p className="text-xs text-slate-500 max-w-2xl">{scopeDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={activeCount === 0}
            onClick={() =>
              launchRetryFromItems(
                scopedMistakes.filter((m) => !m.resolved),
                `${scope === 'mock_test' ? 'Mock Test' : 'Practice'} Mistakes Retry`,
                'instant_practice'
              )
            }
            className="px-4 py-2.5 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] disabled:opacity-40 text-white text-xs font-extrabold uppercase tracking-wide inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retry All Active ({activeCount})
          </button>
          <button
            type="button"
            disabled={activeCount === 0}
            onClick={() =>
              launchRetryFromItems(
                scopedMistakes.filter((m) => !m.resolved),
                `${scope === 'mock_test' ? 'Mock Test' : 'Practice'} Timed Retry`,
                'timed_cbt'
              )
            }
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Clock className="w-3.5 h-3.5" />
            Timed Retry
          </button>
        </div>
      </div>

      {/* Filter Bar for Papers */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'active', label: `Papers with Active Mistakes` },
              { id: 'resolved', label: `Resolved` },
              { id: 'all', label: `All Papers (${totalPaperCount})` },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStatusFilter(s.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                statusFilter === s.id
                  ? 'bg-[#3555e8] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search paper or test name..."
            className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs w-56"
          />
        </div>
      </div>

      {/* Paper Cards Grid */}
      {paperGroups.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-12 text-center space-y-2">
          <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto" />
          <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
            No {scope === 'mock_test' ? 'Mock Test' : 'Practice'} papers with mistakes yet
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {scope === 'mock_test'
              ? 'Complete a JEE Rankers Test Series paper or Year-wise Mock Test. Each paper will appear here so you can open it and review its incorrect & skipped questions.'
              : 'Complete a Subject Practice drill, Custom Test, or Daily Challenge. Each practice session will appear here so you can open it and review its incorrect & skipped questions.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {paperGroups.map((group) => (
            <div
              key={group.paperName}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex flex-col justify-between gap-3 hover:border-[#3555e8]/60 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {group.paperName}
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 shrink-0">
                    {group.latestSeenAt.slice(0, 10)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
                  <span className="text-rose-600 font-bold">{group.incorrectCount} Incorrect</span>
                  <span className="text-amber-600 font-bold">{group.skippedCount} Skipped</span>
                  <span className="text-emerald-600 font-semibold">{group.resolvedCount} Resolved</span>
                </div>

                <div className="text-[11px] text-slate-500">
                  {group.subjects.join(' · ')} · {group.items.length} total logged question
                  {group.items.length === 1 ? '' : 's'}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSelectedPaperName(group.paperName);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0f2342] hover:bg-[#1a3460] text-white font-bold inline-flex items-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Open Test ({group.incorrectCount + group.skippedCount} Active)
                </button>
                <button
                  type="button"
                  disabled={group.activeItems.length === 0}
                  onClick={() =>
                    launchRetryFromItems(
                      group.activeItems,
                      `Retry Mistakes — ${group.paperName}`,
                      'instant_practice'
                    )
                  }
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Retry Wrong &amp; Skipped
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 3. SMART REVISION & SPACED REPETITION PANEL (1 / 3 / 7 / 14 / 30 days)
 * ========================================================================== */
interface SmartRevisionPanelProps {
  store: StudentPracticeStore;
  onLaunchSnapshot: (snapshot: CustomTestSnapshot) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const SmartRevisionPanel: React.FC<SmartRevisionPanelProps> = ({
  store,
  onLaunchSnapshot,
  onToast,
}) => {
  const todayIST = getStudyDayIST();

  const dueToday = useMemo(
    () =>
      store.revisions
        .filter((r) => r.dueDateIST <= todayIST)
        .sort((a, b) => a.dueDateIST.localeCompare(b.dueDateIST)),
    [store.revisions, todayIST]
  );

  const upcoming = useMemo(
    () =>
      store.revisions
        .filter((r) => r.dueDateIST > todayIST)
        .sort((a, b) => a.dueDateIST.localeCompare(b.dueDateIST)),
    [store.revisions, todayIST]
  );

  const intervalCounts = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 3: 0, 7: 0, 14: 0, 30: 0 };
    store.revisions.forEach((r) => {
      counts[r.intervalDays] = (counts[r.intervalDays] || 0) + 1;
    });
    return counts;
  }, [store.revisions]);

  const handleStartDueRevision = () => {
    if (dueToday.length === 0) {
      onToast('No questions are due for revision today.', 'info');
      return;
    }
    const qs = dueToday.slice(0, 30).map((r) => r.question);
    const snapshot: CustomTestSnapshot = {
      id: `snap_rev_${Date.now().toString(36)}`,
      title: `Smart Revision Due Today (${qs.length} Qs)`,
      kind: 'smart_revision',
      examPattern: 'jee_main',
      mode: 'instant_practice',
      durationMin: Math.max(15, qs.length * 2),
      markingScheme: { preset: 'jee_main', correct: 4, incorrect: -1, unattempted: 0 },
      subjects: Array.from(new Set(qs.map((q) => q.subject))),
      chapters: Array.from(new Set(qs.map((q) => q.chapterName))),
      sources: Array.from(new Set(qs.map((q) => q.source))),
      questions: qs,
      createdAt: new Date().toISOString(),
    };
    onLaunchSnapshot(snapshot);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Smart Revision &amp; Spaced Repetition
          </h3>
          <p className="text-xs text-slate-500 max-w-2xl">
            Local deterministic revision scheduler using 1, 3, 7, 14, and 30-day intervals. Rate questions as{' '}
            <strong>Easy</strong>, <strong>Understood</strong>, <strong>Difficult</strong>, or{' '}
            <strong>Need to Revise</strong> during Instant Practice or post-test review to build your daily queue.
          </p>
        </div>

        <button
          type="button"
          disabled={dueToday.length === 0}
          onClick={handleStartDueRevision}
          className="px-4 py-2.5 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] disabled:opacity-40 text-white text-xs font-extrabold uppercase tracking-wide inline-flex items-center gap-1.5"
        >
          <Play className="w-3.5 h-3.5" />
          Start Due Revision ({dueToday.length})
        </button>
      </div>

      {/* 5 Interval Buckets */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { days: 1, label: '1-Day Cycle', desc: 'Need to Revise / Wrong' },
          { days: 3, label: '3-Day Cycle', desc: 'Difficult / Early Recall' },
          { days: 7, label: '7-Day Cycle', desc: 'Weekly Reinforcement' },
          { days: 14, label: '14-Day Cycle', desc: 'Fortnight Retention' },
          { days: 30, label: '30-Day Cycle', desc: 'Long-Term Mastery' },
        ].map((b) => (
          <div
            key={b.days}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs"
          >
            <div className="text-[11px] font-bold text-slate-500">{b.label}</div>
            <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white mt-1 tabular-nums">
              {intervalCounts[b.days] || 0}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">{b.desc}</div>
          </div>
        ))}
      </div>

      {/* Due Today Queue */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Due Today ({dueToday.length})
          </h4>
          <span className="text-xs font-mono text-slate-400">{todayIST}</span>
        </div>

        {dueToday.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            {store.revisions.length === 0
              ? 'No questions scheduled yet. Mark questions with Easy / Understood / Difficult / Need to Revise during practice.'
              : 'All caught up for today! Your next scheduled revisions are listed below.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {dueToday.slice(0, 12).map((r) => (
              <div key={r.questionId} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-800 dark:text-slate-100 line-clamp-1">
                    <MathText text={r.question.questionText} />
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {r.question.subject} · {r.question.chapterName} · Last rating: <b>{r.rating}</b> · Due {r.dueDateIST}
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold text-[#3555e8] tabular-nums shrink-0">
                  {r.intervalDays}d cycle
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upcoming Queue */}
      {upcoming.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Upcoming Scheduled Revisions ({upcoming.length})
          </h4>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {upcoming.slice(0, 10).map((r) => (
              <div key={r.questionId} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                    {r.question.subject} · {r.question.chapterName}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">{r.question.sourceLabel}</div>
                </div>
                <div className="text-right font-mono text-[11px] shrink-0 tabular-nums">
                  <div className="font-bold text-slate-700 dark:text-slate-200">{r.dueDateIST}</div>
                  <div className="text-slate-400">
                    {r.rating} · {r.intervalDays}d
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 4. WEAK CHAPTER DETECTION PANEL (Genuine Attempted Stats >= 3 threshold)
 * ========================================================================== */
interface WeakChapterPanelProps {
  chapterStats: ChapterMasteryStat[];
  allQuestions: UnifiedQuestion[];
  onLaunchSnapshot: (snapshot: CustomTestSnapshot) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const WeakChapterPanel: React.FC<WeakChapterPanelProps> = ({
  chapterStats,
  allQuestions,
  onLaunchSnapshot,
  onToast,
}) => {
  const [subjectFilter, setSubjectFilter] = useState<'All' | PracticeSubject>('All');

  const filtered = useMemo(
    () => chapterStats.filter((c) => subjectFilter === 'All' || c.subject === subjectFilter),
    [chapterStats, subjectFilter]
  );

  const weakChapters = useMemo(
    () => filtered.filter((c) => c.status === 'Weak').sort((a, b) => a.accuracy - b.accuracy),
    [filtered]
  );
  const averageChapters = useMemo(
    () => filtered.filter((c) => c.status === 'Average').sort((a, b) => a.accuracy - b.accuracy),
    [filtered]
  );
  const strongChapters = useMemo(
    () => filtered.filter((c) => c.status === 'Strong').sort((a, b) => b.accuracy - a.accuracy),
    [filtered]
  );
  const insufficientChapters = useMemo(
    () => filtered.filter((c) => c.status === 'Insufficient Data'),
    [filtered]
  );
  const unpractisedChapters = useMemo(
    () => filtered.filter((c) => c.status === 'Not Yet Practised'),
    [filtered]
  );

  const launchWeakChaptersDrill = (targetChapters: ChapterMasteryStat[]) => {
    if (targetChapters.length === 0) {
      onToast(
        `No weak chapters detected yet. Complete at least ${MIN_ATTEMPTS_FOR_WEAK_VERDICT} verified chapter-tagged questions in a chapter to qualify.`,
        'info'
      );
      return;
    }
    const chIds = new Set(targetChapters.map((c) => c.chapterId));
    const pool = allQuestions.filter((q) => !q.linkOnly && q.chapterId && chIds.has(q.chapterId));
    if (pool.length === 0) {
      onToast(
        'No tagged questions are currently in the bank for those weak chapters. Add chapter questions or import Library book questions.',
        'info'
      );
      return;
    }
    const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(25, pool.length));
    const snapshot: CustomTestSnapshot = {
      id: `snap_weak_${Date.now().toString(36)}`,
      title: `Weak Chapters Drill (${targetChapters.length} Chapters · ${picked.length} Qs)`,
      kind: 'weak_chapter_drill',
      examPattern: 'jee_main',
      mode: 'instant_practice',
      durationMin: Math.max(20, picked.length * 2),
      markingScheme: { preset: 'jee_main', correct: 4, incorrect: -1, unattempted: 0 },
      subjects: Array.from(new Set(picked.map((q) => q.subject))),
      chapters: Array.from(new Set(picked.map((q) => q.chapterName))),
      sources: Array.from(new Set(picked.map((q) => q.source))),
      questions: picked,
      createdAt: new Date().toISOString(),
    };
    onLaunchSnapshot(snapshot);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Weak Chapter Detection &amp; Mastery Tracker
          </h3>
          <p className="text-xs text-slate-500 max-w-2xl">
            Calculated strictly from your completed chapter-tagged attempts. Chapters need at least{' '}
            <strong>{MIN_ATTEMPTS_FOR_WEAK_VERDICT} attempted questions</strong> before being classified as Weak (&lt;50%), Average (50–74%), or Strong (&ge;75%).
          </p>
        </div>

        <button
          type="button"
          disabled={weakChapters.length === 0}
          onClick={() => launchWeakChaptersDrill(weakChapters)}
          className="px-4 py-2.5 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] disabled:opacity-40 text-white text-xs font-extrabold uppercase tracking-wide inline-flex items-center gap-1.5"
        >
          <Target className="w-3.5 h-3.5" />
          Practise My Weakest Chapters ({weakChapters.length})
        </button>
      </div>

      {/* Subject Filter & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', 'Physics', 'Chemistry', 'Mathematics'] as const).map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => setSubjectFilter(sub)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                subjectFilter === sub
                  ? 'bg-[#3555e8] text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
          <span className="text-rose-600 font-bold">Weak: {weakChapters.length}</span>
          <span className="text-amber-600 font-bold">Average: {averageChapters.length}</span>
          <span className="text-emerald-600 font-bold">Strong: {strongChapters.length}</span>
          <span className="text-slate-500">Not Practised: {unpractisedChapters.length}</span>
        </div>
      </div>

      {/* 3 Mastery Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[
          {
            title: 'Weak Chapters (<50%)',
            list: weakChapters,
            empty: 'No weak chapters flagged. Keep practising!',
            accent: 'text-rose-600',
            bar: 'bg-rose-500',
          },
          {
            title: 'Average Chapters (50–74%)',
            list: averageChapters,
            empty: 'No average-band chapters yet.',
            accent: 'text-amber-600',
            bar: 'bg-amber-500',
          },
          {
            title: 'Strong Chapters (≥75%)',
            list: strongChapters,
            empty: `Reach ≥75% accuracy across ${MIN_ATTEMPTS_FOR_WEAK_VERDICT}+ attempts.`,
            accent: 'text-emerald-600',
            bar: 'bg-emerald-500',
          },
        ].map((col) => (
          <div
            key={col.title}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-3"
          >
            <div className={`text-xs font-extrabold uppercase tracking-wide ${col.accent}`}>
              {col.title} ({col.list.length})
            </div>
            {col.list.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">{col.empty}</p>
            ) : (
              <div className="space-y-2.5">
                {col.list.map((ch) => (
                  <div
                    key={ch.chapterId}
                    className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                        {ch.chapterName}
                      </span>
                      <span className={`font-mono font-extrabold tabular-nums ${col.accent}`}>
                        {ch.accuracy}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div className={`h-full rounded-full ${col.bar}`} style={{ width: `${ch.accuracy}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                      <span>
                        {ch.subject} · {ch.correct}/{ch.attempted} correct
                      </span>
                      <button
                        type="button"
                        onClick={() => launchWeakChaptersDrill([ch])}
                        className="font-sans font-semibold text-[#3555e8] hover:underline"
                      >
                        Drill →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Insufficient Data + Not Yet Practised Compact Summary */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-3 text-xs">
        {insufficientChapters.length > 0 && (
          <div>
            <div className="font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              Building Baseline (&lt;{MIN_ATTEMPTS_FOR_WEAK_VERDICT} attempts — {insufficientChapters.length} chapters)
            </div>
            <div className="flex flex-wrap gap-2">
              {insufficientChapters.map((c) => (
                <span
                  key={c.chapterId}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium"
                >
                  {c.chapterName} ({c.attempted} Qs · {c.accuracy}%)
                </span>
              ))}
            </div>
          </div>
        )}
        <div>
          <div className="font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            Not Yet Practised ({unpractisedChapters.length} chapters)
          </div>
          <p className="text-slate-500 leading-relaxed">
            {unpractisedChapters.slice(0, 18).map((c) => c.chapterName).join(', ')}
            {unpractisedChapters.length > 18 ? ` and ${unpractisedChapters.length - 18} more chapters.` : ''}
          </p>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. DAILY JEE CHALLENGE PANEL (15 Random Mixed PCM Questions Daily + Streak)
 * ========================================================================== */
interface DailyChallengePanelProps {
  store: StudentPracticeStore;
  allQuestions: UnifiedQuestion[];
  onSetDailyGoal: (goal: number) => void;
  onLaunchSnapshot: (snapshot: CustomTestSnapshot) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const DailyChallengePanel: React.FC<DailyChallengePanelProps> = ({
  store,
  allQuestions,
  onSetDailyGoal,
  onLaunchSnapshot,
  onToast,
}) => {
  const todayIST = getStudyDayIST();
  const [goalDraft, setGoalDraft] = useState(String(store.dailyQuestionGoal || 30));

  const todayRecord = useMemo(
    () => store.dailyChallenges.find((d) => d.studyDayIST === todayIST),
    [store.dailyChallenges, todayIST]
  );

  // Questions answered across all practice attempts today
  const todayAnsweredCount = useMemo(() => {
    return store.attempts
      .filter((a) => a.studyDayIST === todayIST && a.status === 'completed')
      .reduce((sum, a) => sum + a.correct + a.incorrect, 0);
  }, [store.attempts, todayIST]);

  // Consecutive daily challenge streak
  const streakDays = useMemo(() => {
    const completedDays = new Set(
      store.dailyChallenges.filter((d) => d.completed).map((d) => d.studyDayIST)
    );
    let streak = 0;
    let cursor = todayIST;
    if (!completedDays.has(cursor)) {
      cursor = addDaysToIST(cursor, -1);
    }
    while (completedDays.has(cursor)) {
      streak++;
      cursor = addDaysToIST(cursor, -1);
    }
    return streak;
  }, [store.dailyChallenges, todayIST]);

  const goalPct = Math.min(
    100,
    Math.round((todayAnsweredCount / Math.max(1, store.dailyQuestionGoal || 30)) * 100)
  );

  const handleStartTodayChallenge = () => {
    const recentIds = new Set<string>();
    store.dailyChallenges.slice(0, 10).forEach((d) => d.questionIds.forEach((id) => recentIds.add(id)));
    const snap = buildDailyChallengeSnapshot(allQuestions, recentIds, todayIST);
    if (!snap) {
      onToast('No verified questions available in your bank to generate today’s challenge.', 'error');
      return;
    }
    onLaunchSnapshot(snap);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Today's 15-Q Challenge Card */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#3555e8]">
                Daily JEE Challenge · {todayIST}
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                15 Mixed PCM Questions · 35 Minutes
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                5 Physics + 5 Chemistry + 5 Mathematics sampled freshly every day while automatically avoiding questions you solved in recent challenges.
              </p>
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="inline-flex items-center gap-1 text-amber-600 font-extrabold text-lg">
                <Flame className="w-4 h-4" /> {streakDays}d
              </div>
              <div className="text-[10px] font-sans font-semibold text-slate-400">Challenge Streak</div>
            </div>
          </div>

          {todayRecord?.completed ? (
            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Completed Today — Score{' '}
                <strong className="font-mono">
                  {todayRecord.score}/{todayRecord.maxMarks}
                </strong>{' '}
                ({todayRecord.accuracy}% accuracy)
              </div>
              <button
                type="button"
                onClick={handleStartTodayChallenge}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 font-bold"
              >
                Take Bonus 15-Q Set
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleStartTodayChallenge}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] text-white text-xs font-extrabold uppercase tracking-wide inline-flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" />
              Start Today&apos;s Daily JEE Challenge
            </button>
          )}
        </div>

        {/* Daily Question Goal Card */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Daily Practice Goal</h4>
            <span className="text-xs font-mono font-extrabold text-[#3555e8] tabular-nums">
              {todayAnsweredCount} / {store.dailyQuestionGoal} Qs
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#3555e8] transition-all"
              style={{ width: `${goalPct}%` }}
            />
          </div>
          <div className="text-xs text-slate-500">
            {goalPct >= 100
              ? 'Daily practice target achieved! Keep momentum strong.'
              : `${Math.max(0, store.dailyQuestionGoal - todayAnsweredCount)} more questions to hit today’s target.`}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = Number(goalDraft);
              if (Number.isFinite(parsed) && parsed >= 5) {
                onSetDailyGoal(parsed);
                onToast(`Daily practice goal updated to ${Math.round(parsed)} questions.`, 'success');
              }
            }}
            className="flex items-center gap-2 pt-1"
          >
            <input
              type="number"
              min={5}
              max={300}
              value={goalDraft}
              onChange={(e) => setGoalDraft(e.target.value)}
              className="w-24 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono font-bold"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Update Goal
            </button>
          </form>
        </div>
      </div>

      {/* Challenge History Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
        <h4 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#3555e8]" />
          Previous Daily Challenge History ({store.dailyChallenges.length})
        </h4>

        {store.dailyChallenges.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            Complete today&apos;s Daily JEE Challenge to start tracking your daily streak and accuracy history.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Date (IST)</th>
                  <th className="py-2 px-3 font-semibold text-right">Score</th>
                  <th className="py-2 px-3 font-semibold text-right">Correct</th>
                  <th className="py-2 px-3 font-semibold text-right">Wrong</th>
                  <th className="py-2 px-3 font-semibold text-right">Skipped</th>
                  <th className="py-2 pl-3 font-semibold text-right">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                {store.dailyChallenges.map((d) => (
                  <tr key={d.studyDayIST}>
                    <td className="py-2.5 pr-3 font-sans font-semibold text-slate-800 dark:text-slate-100">
                      {d.studyDayIST}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#0f2342] dark:text-white">
                      {d.score}/{d.maxMarks}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-600 font-bold">{d.correct}</td>
                    <td className="py-2.5 px-3 text-right text-rose-600 font-bold">{d.incorrect}</td>
                    <td className="py-2.5 px-3 text-right text-slate-400">{d.unattempted}</td>
                    <td className="py-2.5 pl-3 text-right font-bold text-[#3555e8]">{d.accuracy}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 6. BOOKMARKS, NOTES, REPORTS & PERSONAL QUESTION BANK PANEL (Sources D/E/F)
 * ========================================================================== */
interface BookmarksAndBankPanelProps {
  store: StudentPracticeStore;
  onToggleBookmark: (q: UnifiedQuestion) => void;
  onSetPersonalNote: (qId: string, note: string) => void;
  onDeleteManualQuestion: (id: string) => void;
  onDeleteOnlineFreeQuestion: (id: string) => void;
  onUpdateLibraryQuestion: (id: string, patch: Partial<UnifiedQuestion>) => void;
  onDeleteLibraryQuestion: (id: string) => void;
  onOpenAddManual: () => void;
  onOpenAddOnline: () => void;
  onOpenLibraryExtractor: () => void;
  onLaunchSnapshot: (snapshot: CustomTestSnapshot) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const BookmarksAndBankPanel: React.FC<BookmarksAndBankPanelProps> = ({
  store,
  onToggleBookmark,
  onSetPersonalNote,
  onDeleteManualQuestion,
  onDeleteOnlineFreeQuestion,
  onUpdateLibraryQuestion,
  onDeleteLibraryQuestion,
  onOpenAddManual,
  onOpenAddOnline,
  onOpenLibraryExtractor,
  onLaunchSnapshot,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<'bookmarks' | 'bank' | 'reports'>('bookmarks');

  const unverifiedLibCount = useMemo(
    () => store.libraryExtractedQuestions.filter((q) => q.needsReview || !q.answerVerified).length,
    [store.libraryExtractedQuestions]
  );

  const handlePractiseBookmarks = () => {
    const usable = store.bookmarks.map((b) => b.question).filter((q) => !q.linkOnly);
    if (usable.length === 0) {
      onToast('Bookmark questions during practice to build a quick revision set.', 'info');
      return;
    }
    onLaunchSnapshot({
      id: `snap_bm_${Date.now().toString(36)}`,
      title: `Bookmarked Questions Drill (${usable.length} Qs)`,
      kind: 'subject_practice',
      examPattern: 'jee_main',
      mode: 'instant_practice',
      durationMin: Math.max(15, usable.length * 2),
      markingScheme: { preset: 'jee_main', correct: 4, incorrect: -1, unattempted: 0 },
      subjects: Array.from(new Set(usable.map((q) => q.subject))),
      chapters: Array.from(new Set(usable.map((q) => q.chapterName))),
      sources: Array.from(new Set(usable.map((q) => q.source))),
      questions: usable,
      createdAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'bookmarks', label: `Bookmarks & Notes (${store.bookmarks.length})` },
              {
                id: 'bank',
                label: `Personal Bank — Sources D/E/F (${
                  store.manualQuestions.length +
                  store.onlineFreeQuestions.length +
                  store.libraryExtractedQuestions.length
                })`,
              },
              { id: 'reports', label: `Reported Issues (${store.reports.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                subTab === t.id
                  ? 'bg-[#3555e8] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={onOpenAddManual}
            className="px-3 py-1.5 rounded-lg bg-[#3555e8] hover:bg-[#2a47d6] text-white font-semibold inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Manual Q
          </button>
          <button
            type="button"
            onClick={onOpenAddOnline}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
          >
            + Online Free Source
          </button>
          <button
            type="button"
            onClick={onOpenLibraryExtractor}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
          >
            Extract Library Book
          </button>
        </div>
      </div>

      {subTab === 'bookmarks' && (
        <div className="space-y-3">
          {store.bookmarks.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handlePractiseBookmarks}
                className="px-3.5 py-2 rounded-xl bg-[#0f2342] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" /> Practise All Bookmarks ({store.bookmarks.length})
              </button>
            </div>
          )}
          {store.bookmarks.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
              <Bookmark className="w-6 h-6 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-800 dark:text-slate-200">No bookmarked questions yet</div>
              <p className="text-xs text-slate-500">
                Use the Bookmark button while practising or reviewing any test to save tricky questions and personal notes here.
              </p>
            </div>
          ) : (
            store.bookmarks.map((bm) => (
              <div
                key={bm.questionId}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#3555e8]">{bm.question.subject}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {bm.question.chapterName}
                    </span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="text-slate-400">{bm.question.sourceLabel}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(bm.question)}
                    className="text-slate-400 hover:text-rose-600"
                    title="Remove bookmark"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                  <MathText text={bm.question.questionText} />
                </div>
                <input
                  value={store.personalNotes[bm.questionId] ?? bm.note}
                  onChange={(e) => onSetPersonalNote(bm.questionId, e.target.value)}
                  placeholder="Personal note for this question..."
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'bank' && (
        <div className="space-y-4">
          {/* Source F: Library Book Extracted Questions with inline answer verification */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <BookMarked className="w-4 h-4 text-[#3555e8]" />
                  Source F — My Library Book Extracts ({store.libraryExtractedQuestions.length})
                </h4>
                <p className="text-xs text-slate-500">
                  Private to your account. Verify any unconfirmed answer keys below before using them in timed CBT tests.
                </p>
              </div>
              {unverifiedLibCount > 0 && (
                <span className="text-xs font-bold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> {unverifiedLibCount} awaiting key review
                </span>
              )}
            </div>

            {store.libraryExtractedQuestions.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No questions extracted from Library PDFs yet. Use &ldquo;Extract Library Book&rdquo; above.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {store.libraryExtractedQuestions.slice(0, 30).map((q) => (
                  <div key={q.id} className="py-3 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-800 dark:text-slate-100 line-clamp-2">
                          <MathText text={q.questionText} />
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {q.subject} · {q.chapterName} · {q.libraryBookTitle || q.sourceLabel}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {q.answerVerified ? (
                          <span className="text-emerald-600 font-bold inline-flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" /> Key Verified
                          </span>
                        ) : (
                          <span className="text-amber-600 font-bold inline-flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" /> Needs Review
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteLibraryQuestion(q.id)}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {!q.answerVerified && (
                      <div className="flex flex-wrap items-center gap-2 bg-amber-50/60 dark:bg-amber-950/20 p-2 rounded-lg">
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                          Set Official Key:
                        </span>
                        {q.type === 'integer_type' ? (
                          <input
                            type="text"
                            placeholder="Enter numeric key"
                            defaultValue={q.correctInteger ?? ''}
                            onBlur={(e) => {
                              const val = e.target.value.trim();
                              if (val) {
                                onUpdateLibraryQuestion(q.id, {
                                  correctInteger: val,
                                  answerVerified: true,
                                  needsReview: false,
                                });
                              }
                            }}
                            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs w-32 font-mono"
                          />
                        ) : (
                          ([1, 2, 3, 4] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                onUpdateLibraryQuestion(q.id, {
                                  correctOption: opt,
                                  answerVerified: true,
                                  needsReview: false,
                                })
                              }
                              className="px-2.5 py-1 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 font-mono font-bold"
                            >
                              {['A', 'B', 'C', 'D'][opt - 1]}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Source E & Source D lists */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Source E — Private Manual Questions ({store.manualQuestions.length})
              </h4>
              {store.manualQuestions.length === 0 ? (
                <p className="text-xs text-slate-400">No private manual questions added yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {store.manualQuestions.slice(0, 20).map((q) => (
                    <div key={q.id} className="py-2.5 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 dark:text-slate-100 line-clamp-2">
                          <MathText text={q.questionText} />
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {q.subject} · {q.chapterName} · {q.difficulty}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteManualQuestion(q.id)}
                        className="text-slate-400 hover:text-rose-600 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Source D — Online Free Educational Sources ({store.onlineFreeQuestions.length})
              </h4>
              {store.onlineFreeQuestions.length === 0 ? (
                <p className="text-xs text-slate-400">No free educational source items added yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {store.onlineFreeQuestions.slice(0, 20).map((q) => (
                    <div key={q.id} className="py-2.5 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 dark:text-slate-100 line-clamp-2">
                          <MathText text={q.questionText} />
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                          <span>
                            {q.subject} · {q.chapterName}
                          </span>
                          {q.linkOnly && <span className="text-amber-600 font-semibold">Link-Only Reference</span>}
                          {q.sourceUrl && (
                            <a
                              href={q.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#3555e8] inline-flex items-center gap-0.5 hover:underline"
                            >
                              Source <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteOnlineFreeQuestion(q.id)}
                        className="text-slate-400 hover:text-rose-600 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'reports' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
            <SlidersHorizontal className="w-4 h-4 text-rose-600" />
            Reported Question Issues ({store.reports.length})
          </h4>
          {store.reports.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No reported question errors yet. Use &ldquo;Report&rdquo; inside the practice runner to flag typos or key discrepancies.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {store.reports.map((rep) => (
                <div key={rep.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" /> {rep.reason}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {rep.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <div className="text-slate-700 dark:text-slate-200">{rep.questionPreview}</div>
                  <div className="text-[11px] text-slate-400">{rep.sourceLabel}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
