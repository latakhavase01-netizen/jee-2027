import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  BookMarked,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  Flame,
  History,
  Image as ImageIcon,
  Info,
  Link2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Sliders,
  Target,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AddQuestionModal } from '../components/AddQuestionModal';
import { DetailedAnalysisModal } from '../components/AnalyticsVisuals';
import { CustomTestBuilder } from '../components/CustomTestBuilder';
import { LibraryBookExtractorModal } from '../components/LibraryBookExtractorModal';
import {
  ManualTestBuilderModal,
  ManualTestInitialData,
  ManualTestSavePayload,
} from '../components/ManualTestBuilderModal';
import { PdfBookReader } from '../components/PdfBookReader';
import {
  PracticeAnalyticsDashboard,
  PracticeBuddyComparisonPanel,
} from '../components/PracticeAnalyticsDashboard';
import { PracticeCbtRunner } from '../components/PracticeCbtRunner';
import {
  BookmarksAndBankPanel,
  DailyChallengePanel,
  MistakeNotebookPanel,
  PracticeHistoryPanel,
  SmartRevisionPanel,
  WeakChapterPanel,
} from '../components/PracticeHubPanels';
import { UnifiedPracticeRunner } from '../components/UnifiedPracticeRunner';
import { useApp } from '../context/AppContext';
import { getStudentChapters } from '../lib/analytics';
import { getBlob } from '../lib/blobStore';
import { getStudyDayIST } from '../lib/istTime';
import { summarizeQuestionTypes } from '../lib/practiceImportCore';
import {
  buildUnifiedQuestionBank,
  computeChapterMasteryStats,
} from '../lib/practiceQuestionBank';
import { usePracticeStore } from '../lib/practiceStore';
import { PracticeTestPaper, SubjectKey, TestAttempt } from '../types';
import {
  CustomTestSnapshot,
  PracticeAttemptRecord,
  UnifiedQuestion,
} from '../types/practiceEngine';

const SUBJECTS: Array<{ key: SubjectKey; label: string; full: string }> = [
  { key: 'Physics', label: 'Physics', full: 'Physics' },
  { key: 'Maths', label: 'Mathematics', full: 'Mathematics' },
  { key: 'IOC', label: 'Inorganic Chemistry', full: 'Inorganic Chemistry' },
  { key: 'OC', label: 'Organic Chemistry', full: 'Organic Chemistry' },
  { key: 'PC', label: 'Physical Chemistry', full: 'Physical Chemistry' },
];

type PracticeTopTab = 'subject_practice' | 'custom_test' | 'history' | 'analysis';
type AnalysisSubTab =
  | 'overview'
  | 'daily_challenge'
  | 'mistakes'
  | 'revision'
  | 'weak_chapters'
  | 'bookmarks'
  | 'comparison';

export const PracticeModule: React.FC = () => {
  const {
    state,
    currentStudentId,
    buddyStudentId,
    currentStudent,
    deepLink,
    clearDeepLink,
    navigateWithContext,
    addPracticePaper,
    updatePracticePaper,
    deletePracticePaper,
    saveTestAttempt,
    showToast,
  } = useApp();

  const myId = currentStudentId || 'riman';
  const buddyId = buddyStudentId || 'annu';
  const myName = currentStudent?.profile.displayName || 'Riman';
  const buddyName = currentStudent?.profile.buddyNickname || 'Study Buddy';
  const activeChapters = useMemo(() => getStudentChapters(state, myId), [state, myId]);

  const practice = usePracticeStore(myId);

  const [activeTab, setActiveTab] = useState<PracticeTopTab>('subject_practice');
  const [analysisSubTab, setAnalysisSubTab] = useState<AnalysisSubTab>('overview');

  // Active Unified Practice Runner state
  const [runnerState, setRunnerState] = useState<{
    snapshot: CustomTestSnapshot;
    existingAttempt?: PracticeAttemptRecord | null;
    reviewOnly?: boolean;
  } | null>(null);

  // Modals for personal bank additions
  const [addQuestionMode, setAddQuestionMode] = useState<'manual' | 'online_free' | null>(null);
  const [showLibraryExtractor, setShowLibraryExtractor] = useState(false);

  // Legacy Replica & PYQ Sheets state (100% preserved inside Subject Practice)
  const [selectedSubject, setSelectedSubject] = useState<SubjectKey>('Physics');
  const [linkedChapterId, setLinkedChapterId] = useState<string>('');
  const [openPdf, setOpenPdf] = useState<{ title: string; blob: Blob } | null>(null);
  const [analysisAttempt, setAnalysisAttempt] = useState<TestAttempt | null>(null);
  const [manualBuilderModal, setManualBuilderModal] = useState<{
    category: 'jee_replica' | 'pyq_sheet';
    subject: SubjectKey;
    initialData?: ManualTestInitialData | null;
  } | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logForm, setLogForm] = useState({
    paperId: '',
    category: 'jee_replica' as 'jee_replica' | 'pyq_sheet',
    subject: 'Physics' as SubjectKey,
    chapterId: '',
    title: '',
    year: 2026,
    correct: 0,
    wrong: 0,
    unattempted: 0,
    maxMarks: 100,
    durationMin: 60,
  });
  const [activePaper, setActivePaper] = useState<PracticeTestPaper | null>(null);
  const [reviewAttempt, setReviewAttempt] = useState<TestAttempt | null>(null);

  // Handle Deep Links from Syllabus or PYQ Tracker
  useEffect(() => {
    if (!deepLink || deepLink.targetNav !== 'practice') return;
    if (deepLink.tab === 'mistakes') {
      setActiveTab('analysis');
      setAnalysisSubTab('mistakes');
    } else if (deepLink.tab === 'custom_test') {
      setActiveTab('custom_test');
    } else if (deepLink.tab === 'history') {
      setActiveTab('history');
    } else {
      if (deepLink.subject) setSelectedSubject(deepLink.subject);
      if (deepLink.chapterId) setLinkedChapterId(deepLink.chapterId);
      setActiveTab('subject_practice');
    }
    clearDeepLink();
  }, [deepLink, clearDeepLink]);

  // Unified Question Bank across all 6 zero-API sources
  const allQuestions = useMemo(
    () => buildUnifiedQuestionBank(state, practice.store, activeChapters, myId),
    [state, practice.store, activeChapters, myId]
  );

  // Genuine chapter mastery stats from completed practice attempts
  const chapterStats = useMemo(
    () => computeChapterMasteryStats(practice.store.attempts, activeChapters),
    [practice.store.attempts, activeChapters]
  );

  const bookmarkedIds = useMemo(
    () => new Set(practice.store.bookmarks.map((b) => b.questionId)),
    [practice.store.bookmarks]
  );

  // Strictly Practice-only active mistakes (separate from Mock Test mistakes)
  const activeMistakesCount = useMemo(
    () => practice.store.mistakes.filter((m) => !m.resolved && m.sourceContext === 'practice').length,
    [practice.store.mistakes]
  );

  const todayIST = getStudyDayIST();
  const dueRevisionCount = useMemo(
    () => practice.store.revisions.filter((r) => r.dueDateIST <= todayIST).length,
    [practice.store.revisions, todayIST]
  );

  const inProgressCount = useMemo(
    () => practice.store.attempts.filter((a) => a.status === 'in_progress').length,
    [practice.store.attempts]
  );

  // Legacy practice attempts (kept for Replica/PYQ sheets & Buddy Comparison)
  const papers = state.practicePapers;
  const myLegacyAttempts = useMemo(
    () =>
      state.attempts.filter(
        (a) => a.studentId === myId && (a.kind === 'practice_cbt' || a.kind === 'chapter_mock')
      ),
    [state.attempts, myId]
  );
  const buddySharedAttempts = useMemo(
    () =>
      state.attempts.filter(
        (a) =>
          a.studentId === buddyId &&
          a.shareWithBuddy &&
          (a.kind === 'practice_cbt' || a.kind === 'chapter_mock')
      ),
    [state.attempts, buddyId]
  );

  const myPyqLogs = currentStudent?.pyqLogs || [];
  const activeSubjectPyqStats = useMemo(() => {
    const logs = myPyqLogs.filter((l) => l.subject === selectedSubject);
    const solved = logs.reduce((s, l) => s + l.solved, 0);
    const correct = logs.reduce((s, l) => s + l.correct, 0);
    const years = new Set(logs.map((l) => l.year)).size;
    return { solved, correct, acc: solved > 0 ? Math.round((correct / solved) * 100) : 0, years };
  }, [myPyqLogs, selectedSubject]);

  const subjectChaptersForLog = useMemo(
    () => activeChapters.filter((c) => c.subject === logForm.subject),
    [activeChapters, logForm.subject]
  );

  const paperCountsBySubject = useMemo(() => {
    const c: Record<'All' | SubjectKey, number> = {
      All: papers.length,
      Physics: 0,
      Maths: 0,
      IOC: 0,
      OC: 0,
      PC: 0,
    };
    papers.forEach((p) => (c[p.subject] += 1));
    return c;
  }, [papers]);

  const handleLaunchSnapshot = (snapshot: CustomTestSnapshot) => {
    practice.saveSnapshot(snapshot);
    setRunnerState({ snapshot, existingAttempt: null, reviewOnly: false });
  };

  const handleCompleteUnifiedAttempt = (
    attempt: PracticeAttemptRecord,
    wrongAndSkipped: Array<{ question: UnifiedQuestion; reason: 'incorrect' | 'skipped' }>
  ) => {
    practice.upsertAttempt(attempt);

    if (wrongAndSkipped.length > 0) {
      practice.addOrUpdateMistakes('practice', attempt.title, wrongAndSkipped);
    }

    // Track Daily JEE Challenge completion & streak
    if (attempt.kind === 'daily_challenge') {
      practice.upsertDailyChallenge({
        studyDayIST: attempt.studyDayIST,
        snapshotId: attempt.snapshotId,
        attemptId: attempt.id,
        totalQuestions: attempt.totalQuestions,
        correct: attempt.correct,
        incorrect: attempt.incorrect,
        unattempted: attempt.unattempted,
        accuracy: attempt.accuracy,
        score: attempt.score,
        maxMarks: attempt.maxMarks,
        completed: true,
        questionIds: attempt.snapshot.questions.map((q) => q.id),
        completedAt: attempt.completedAt || new Date().toISOString(),
      });
    }
  };

  const handleRetryWrongFromRunner = (wrongQuestions: UnifiedQuestion[], sourceTitle: string) => {
    if (wrongQuestions.length === 0) return;
    const snap: CustomTestSnapshot = {
      id: `snap_retry_${Date.now().toString(36)}`,
      title: `Retry Wrong — ${sourceTitle}`,
      kind: 'mistake_retry',
      examPattern: 'jee_main',
      mode: 'instant_practice',
      durationMin: Math.max(15, wrongQuestions.length * 2),
      markingScheme: { preset: 'jee_main', correct: 4, incorrect: -1, unattempted: 0 },
      subjects: Array.from(new Set(wrongQuestions.map((q) => q.subject))),
      chapters: Array.from(new Set(wrongQuestions.map((q) => q.chapterName))),
      sources: Array.from(new Set(wrongQuestions.map((q) => q.source))),
      questions: wrongQuestions,
      createdAt: new Date().toISOString(),
    };
    practice.saveSnapshot(snap);
    setRunnerState({ snapshot: snap, existingAttempt: null, reviewOnly: false });
  };

  // Legacy manual practice sheet handlers
  const handleSaveManualPractice = (payload: ManualTestSavePayload) => {
    const allVerified = payload.questions.length > 0 && payload.questions.every((q) => q.answerVerified);
    let savedPaper: PracticeTestPaper | null = null;
    if (payload.editingId) {
      updatePracticePaper(payload.editingId, {
        category: payload.category,
        subject: payload.subject,
        chapterId: payload.chapterId,
        chapterName: payload.chapterName,
        title: payload.title,
        sourceName: payload.pdfFileName || 'Manual Test',
        durationMin: payload.durationMin,
        markingPos: payload.markingPos,
        markingNeg: payload.markingNeg,
        questions: payload.questions,
        pdfFileId: payload.pdfFileId,
        fileName: payload.pdfFileName,
        answerKeyVerified: allVerified,
        verified: allVerified,
      });
      const existing = papers.find((p) => p.id === payload.editingId);
      if (existing) {
        savedPaper = {
          ...existing,
          category: payload.category,
          subject: payload.subject,
          chapterId: payload.chapterId,
          chapterName: payload.chapterName,
          title: payload.title,
          sourceName: payload.pdfFileName || 'Manual Test',
          durationMin: payload.durationMin,
          markingPos: payload.markingPos,
          markingNeg: payload.markingNeg,
          questions: payload.questions,
          pdfFileId: payload.pdfFileId,
          fileName: payload.pdfFileName,
          answerKeyVerified: allVerified,
          verified: allVerified,
        };
      }
      showToast(`Updated "${payload.title}".`, 'success');
    } else {
      savedPaper = addPracticePaper({
        category: payload.category,
        subject: payload.subject,
        chapterId: payload.chapterId,
        chapterName: payload.chapterName,
        title: payload.title,
        sourceName: payload.pdfFileName || 'Manual Test',
        durationMin: payload.durationMin,
        markingPos: payload.markingPos,
        markingNeg: payload.markingNeg,
        questions: payload.questions,
        pdfFileId: payload.pdfFileId,
        fileName: payload.pdfFileName,
        answerKeyVerified: allVerified,
        verified: allVerified,
      });
    }
    setSelectedSubject(payload.subject);
    setManualBuilderModal(null);
    if (payload.launchImmediately && savedPaper && savedPaper.questions.length > 0) {
      setReviewAttempt(null);
      setActivePaper(savedPaper);
    }
  };

  const openEditPracticeModal = (p: PracticeTestPaper) => {
    setManualBuilderModal({
      category: p.category,
      subject: p.subject,
      initialData: {
        id: p.id,
        title: p.title,
        category: p.category,
        subject: p.subject,
        chapterId: p.chapterId,
        durationMin: p.durationMin,
        markingPos: p.markingPos,
        markingNeg: p.markingNeg,
        questions: p.questions,
        pdfFileId: p.pdfFileId,
        pdfFileName: p.fileName || p.sourceName,
      },
    });
  };

  const openPaperPdf = async (p: PracticeTestPaper) => {
    if (!p.pdfFileId) {
      showToast('No local PDF file attached to this paper.', 'info');
      return;
    }
    const b = await getBlob(p.pdfFileId);
    if (b) setOpenPdf({ title: p.title, blob: b });
    else showToast('PDF file not stored locally on this device.', 'error');
  };

  const openQuickLogModal = (paper?: PracticeTestPaper, defaultCategory?: 'jee_replica' | 'pyq_sheet') => {
    const chId = paper?.chapterId || linkedChapterId || '';
    setLogForm({
      paperId: paper?.id || '',
      category: paper?.category || defaultCategory || 'jee_replica',
      subject: paper?.subject || selectedSubject,
      chapterId: chId,
      title: paper?.title || `${selectedSubject} ${defaultCategory === 'pyq_sheet' ? 'PYQ Sheet' : 'Chapter Practice'}`,
      year: 2026,
      correct: 0,
      wrong: 0,
      unattempted: 0,
      maxMarks: 100,
      durationMin: paper?.durationMin || 60,
    });
    setLogModalOpen(true);
  };

  const handleSaveQuickLog = (e: React.FormEvent) => {
    e.preventDefault();
    const score = logForm.correct * 4 - logForm.wrong;
    const attempted = logForm.correct + logForm.wrong;
    const accuracy = attempted > 0 ? Math.round((logForm.correct / attempted) * 100) : 0;
    const ch = activeChapters.find((c) => c.id === logForm.chapterId);
    const created = saveTestAttempt({
      kind: 'practice_cbt',
      exam: 'practice',
      category: logForm.category,
      paperId: logForm.paperId || undefined,
      year: logForm.category === 'pyq_sheet' ? logForm.year : undefined,
      title: logForm.title.trim() || `${logForm.subject} Practice Sheet`,
      subject: logForm.subject,
      chapterId: ch?.id,
      chapterName: ch?.name,
      score,
      maxMarks: Math.max(1, logForm.maxMarks),
      correct: logForm.correct,
      wrong: logForm.wrong,
      unattempted: logForm.unattempted,
      accuracy,
      durationSec: Math.max(60, logForm.durationMin * 60),
      shareWithBuddy: true,
    });
    setLogModalOpen(false);
    if (created) setAnalysisAttempt(created);
  };

  const linkedChapterObj = activeChapters.find((c) => c.id === linkedChapterId);

  return (
    <div className="space-y-4">
      {/* PRACTICE HEADER — 4 EQUAL-SIZED SUBSECTIONS (NO NUMBERS) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-slate-900 dark:text-white">
              Practice — Subject Practice, Custom Tests &amp; Analysis
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              100% Free &amp; Offline-Capable · {allQuestions.length.toLocaleString('en-IN')} questions indexed across Rankers 1–14, Replica/PYQ, Library &amp; Personal Bank
            </p>
          </div>
          {inProgressCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5" />
              Resume Unfinished ({inProgressCount})
            </button>
          )}
        </div>

        {/* 4 Equal-Sized Subsections */}
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('subject_practice')}
            className={`py-2.5 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 text-center transition-all ${
              activeTab === 'subject_practice'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-[#3555e8] shrink-0" />
            <span className="truncate">Subject Practice</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('custom_test')}
            className={`py-2.5 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 text-center transition-all ${
              activeTab === 'custom_test'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-[#3555e8] shrink-0" />
            <span className="truncate">Custom Test</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`py-2.5 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 text-center transition-all ${
              activeTab === 'history'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5 text-[#3555e8] shrink-0" />
            <span className="truncate">Practice History ({practice.store.attempts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('analysis')}
            className={`py-2.5 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 text-center transition-all ${
              activeTab === 'analysis'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#3555e8] shrink-0" />
            <span className="truncate">Analysis</span>
          </button>
        </div>
      </div>

      {/* 1. SUBJECT PRACTICE (Replica & PYQ Sheets) */}
      {activeTab === 'subject_practice' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {SUBJECTS.map((s) => (
                <button
                  key={s.key}
                  onClick={() => {
                    setSelectedSubject(s.key);
                    setLinkedChapterId('');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                    selectedSubject === s.key
                      ? 'bg-[#3555e8] text-white border-[#3555e8] shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {s.label} ({paperCountsBySubject[s.key]})
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setManualBuilderModal({ category: 'jee_replica', subject: selectedSubject })}
                className="px-3 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Sheet Manually
              </button>
              <button
                onClick={() => openQuickLogModal(undefined, 'jee_replica')}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                Log Sheet Score
              </button>
              <button
                onClick={() =>
                  navigateWithContext({ targetNav: 'pyq', subject: selectedSubject, tab: 'chapter_mock' })
                }
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1"
              >
                PYQ Tracker <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {linkedChapterObj && (
            <div className="bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                <Link2 className="w-4 h-4 text-[#3555e8]" />
                <span>
                  Linked Chapter: <strong>{linkedChapterObj.name}</strong> ({linkedChapterObj.subject})
                </span>
              </div>
              <button
                onClick={() => setLinkedChapterId('')}
                className="text-slate-500 hover:text-slate-800 font-semibold"
              >
                Clear filter
              </button>
            </div>
          )}

          {(() => {
            const activeSub = SUBJECTS.find((s) => s.key === selectedSubject) || SUBJECTS[0];
            const replicaPapers = papers.filter((p) => p.subject === activeSub.key && p.category === 'jee_replica');
            const pyqPapers = papers.filter((p) => p.subject === activeSub.key && p.category === 'pyq_sheet');

            const renderPaperCard = (p: PracticeTestPaper, category: 'jee_replica' | 'pyq_sheet') => {
              const diagramCount = p.questions.filter((q) => Boolean(q.diagramDataUrl)).length;
              const typeInfo = summarizeQuestionTypes(p.questions);
              const paperAttempts = myLegacyAttempts.filter((a) => a.paperId === p.id);
              const latestAttempt = paperAttempts[0] || null;
              return (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl bg-slate-50/60 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900 dark:text-white truncate">{p.title}</span>
                        {p.chapterName && (
                          <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                            · {p.chapterName}
                          </span>
                        )}
                        {p.verified && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        )}
                        {!p.verified && (p.manualReviewCount || 0) > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-amber-600 text-[10px] font-semibold">
                            <AlertTriangle className="w-3 h-3" /> {p.manualReviewCount} review
                          </span>
                        )}
                        {diagramCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[#3555e8] text-[10px] font-semibold">
                            <ImageIcon className="w-3 h-3" /> {diagramCount} figs
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        {p.questions.length} Qs · {typeInfo.summaryText} · {p.durationMin}m
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {p.pdfFileId && (
                        <button
                          onClick={() => openPaperPdf(p)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                        >
                          PDF
                        </button>
                      )}
                      {latestAttempt && (
                        <button
                          onClick={() => {
                            setReviewAttempt(latestAttempt);
                            setActivePaper(p);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold inline-flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" /> Review
                        </button>
                      )}
                      <button
                        onClick={() => openQuickLogModal(p, category)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                      >
                        Log
                      </button>
                      {p.questions.length > 0 && (
                        <button
                          onClick={() => {
                            setReviewAttempt(null);
                            setActivePaper(p);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#3555e8] hover:bg-[#2a47d6] text-white font-semibold inline-flex items-center gap-1"
                        >
                          <Play className="w-3 h-3" /> Start
                        </button>
                      )}
                      <button
                        onClick={() => openEditPracticeModal(p)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#3555e8]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deletePracticePaper(p.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            };

            return (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-white">
                        {activeSub.full} · JEE Replica ({replicaPapers.length})
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Auto-indexed into Custom Test Source A &amp; synced with Chapter-Wise Mock Test
                      </p>
                    </div>
                    <button
                      onClick={() => setManualBuilderModal({ category: 'jee_replica', subject: activeSub.key })}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#3555e8] text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add
                    </button>
                  </div>
                  {replicaPapers.length === 0 ? (
                    <div className="py-10 px-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 space-y-2">
                      <Info className="w-5 h-5 text-slate-400 mx-auto" />
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        No {activeSub.full} Replica sheets added yet
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {replicaPapers.map((p) => renderPaperCard(p, 'jee_replica'))}
                    </div>
                  )}
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-white">
                        {activeSub.full} · PYQ Practice Sheets ({pyqPapers.length})
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Linked with Year-Wise PYQ Tracker ({activeSubjectPyqStats.solved} solved · {activeSubjectPyqStats.acc}% acc)
                      </p>
                    </div>
                    <button
                      onClick={() => setManualBuilderModal({ category: 'pyq_sheet', subject: activeSub.key })}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#3555e8] text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add
                    </button>
                  </div>
                  {pyqPapers.length === 0 ? (
                    <div className="py-10 px-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 space-y-2">
                      <BookMarked className="w-5 h-5 text-slate-400 mx-auto" />
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        No {activeSub.full} PYQ sheets added yet
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {pyqPapers.map((p) => renderPaperCard(p, 'pyq_sheet'))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 2. CUSTOM TEST BUILDER (8-STEP JEE MAIN & ADVANCED) */}
      {activeTab === 'custom_test' && (
        <CustomTestBuilder
          allQuestions={allQuestions}
          studentChapters={activeChapters}
          onGeneratedSnapshot={handleLaunchSnapshot}
          onToast={showToast}
        />
      )}

      {/* 3. PRACTICE HISTORY (Separate from Official Mock Test History) */}
      {activeTab === 'history' && (
        <PracticeHistoryPanel
          store={practice.store}
          allQuestions={allQuestions}
          onResumeAttempt={(att) =>
            setRunnerState({ snapshot: att.snapshot, existingAttempt: att, reviewOnly: false })
          }
          onReviewAttempt={(att) =>
            setRunnerState({ snapshot: att.snapshot, existingAttempt: att, reviewOnly: true })
          }
          onLaunchSnapshot={handleLaunchSnapshot}
          onToggleOffline={practice.toggleSnapshotOffline}
          onDeleteAttempt={practice.deleteAttempt}
          onToast={showToast}
        />
      )}

      {/* 4. ANALYSIS HUB (Overview & PDF, Daily Challenges, Practice Mistake Notebook, Smart Revision, Weak Chapters, Bookmarks & Bank, Comparison vs Study Buddy) */}
      {activeTab === 'analysis' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3 shadow-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'overview', label: 'Overview & PDF Report', icon: BarChart3 },
                  { id: 'daily_challenge', label: 'Daily Challenges', icon: Flame },
                  {
                    id: 'mistakes',
                    label: `Mistake Notebook (${activeMistakesCount})`,
                    icon: RotateCcw,
                  },
                  {
                    id: 'revision',
                    label: `Smart Revision (${dueRevisionCount} due)`,
                    icon: Clock,
                  },
                  { id: 'weak_chapters', label: 'Weak Chapters', icon: Target },
                  {
                    id: 'bookmarks',
                    label: `Bookmarks & Bank (${practice.store.bookmarks.length})`,
                    icon: Bookmark,
                  },
                  { id: 'comparison', label: `Comparison vs ${buddyName}`, icon: Users },
                ] as Array<{ id: AnalysisSubTab; label: string; icon: React.ComponentType<{ className?: string }> }>
              ).map((item) => {
                const Icon = item.icon;
                const isActive = analysisSubTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAnalysisSubTab(item.id)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      isActive
                        ? 'bg-[#0f2342] text-white'
                        : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {analysisSubTab === 'overview' && (
            <PracticeAnalyticsDashboard
              studentName={myName}
              buddyName={buddyName}
              store={practice.store}
              chapterStats={chapterStats}
              legacyPracticeAttempts={myLegacyAttempts}
              buddySharedAttempts={buddySharedAttempts}
              onToast={showToast}
            />
          )}

          {analysisSubTab === 'daily_challenge' && (
            <DailyChallengePanel
              store={practice.store}
              allQuestions={allQuestions}
              onSetDailyGoal={practice.setDailyQuestionGoal}
              onLaunchSnapshot={handleLaunchSnapshot}
              onToast={showToast}
            />
          )}

          {analysisSubTab === 'mistakes' && (
            <MistakeNotebookPanel
              scope="practice"
              mistakes={practice.store.mistakes}
              onUpdateMistake={practice.updateMistakeItem}
              onDeleteMistake={practice.deleteMistakeItem}
              onLaunchSnapshot={handleLaunchSnapshot}
              onToast={showToast}
            />
          )}

          {analysisSubTab === 'revision' && (
            <SmartRevisionPanel
              store={practice.store}
              onLaunchSnapshot={handleLaunchSnapshot}
              onToast={showToast}
            />
          )}

          {analysisSubTab === 'weak_chapters' && (
            <WeakChapterPanel
              chapterStats={chapterStats}
              allQuestions={allQuestions}
              onLaunchSnapshot={handleLaunchSnapshot}
              onToast={showToast}
            />
          )}

          {analysisSubTab === 'bookmarks' && (
            <BookmarksAndBankPanel
              store={practice.store}
              onToggleBookmark={practice.toggleBookmark}
              onSetPersonalNote={practice.setPersonalNote}
              onDeleteManualQuestion={practice.deleteManualQuestion}
              onDeleteOnlineFreeQuestion={practice.deleteOnlineFreeQuestion}
              onUpdateLibraryQuestion={practice.updateLibraryExtractedQuestion}
              onDeleteLibraryQuestion={practice.deleteLibraryExtractedQuestion}
              onOpenAddManual={() => setAddQuestionMode('manual')}
              onOpenAddOnline={() => setAddQuestionMode('online_free')}
              onOpenLibraryExtractor={() => setShowLibraryExtractor(true)}
              onLaunchSnapshot={handleLaunchSnapshot}
              onToast={showToast}
            />
          )}

          {analysisSubTab === 'comparison' && (
            <PracticeBuddyComparisonPanel
              studentName={myName}
              buddyName={buddyName}
              store={practice.store}
              legacyPracticeAttempts={myLegacyAttempts}
              buddySharedAttempts={buddySharedAttempts}
            />
          )}
        </div>
      )}

      {/* UNIFIED PRACTICE / CBT RUNNER OVERLAY */}
      {runnerState && (
        <UnifiedPracticeRunner
          studentId={myId}
          snapshot={runnerState.snapshot}
          existingAttempt={runnerState.existingAttempt}
          reviewOnly={runnerState.reviewOnly}
          bookmarkedIds={bookmarkedIds}
          personalNotes={practice.store.personalNotes}
          onSaveAttemptProgress={practice.upsertAttempt}
          onCompleteAttempt={handleCompleteUnifiedAttempt}
          onToggleBookmark={practice.toggleBookmark}
          onSavePersonalNote={practice.setPersonalNote}
          onReportQuestion={practice.reportQuestion}
          onRateSpacedRevision={practice.scheduleRevision}
          onRetryWrongQuestions={handleRetryWrongFromRunner}
          onClose={() => setRunnerState(null)}
          onToast={showToast}
        />
      )}

      {/* ADD MANUAL / ONLINE FREE QUESTION MODAL */}
      {addQuestionMode && (
        <AddQuestionModal
          mode={addQuestionMode}
          studentId={myId}
          studentChapters={activeChapters}
          existingHashes={new Set(allQuestions.map((q) => q.dedupeHash))}
          onSave={(q) => {
            if (addQuestionMode === 'manual') {
              practice.addManualQuestion(q);
              showToast('Private manual question added.', 'success');
            } else {
              practice.addOnlineFreeQuestion(q);
              showToast('Free educational source question added.', 'success');
            }
            setAddQuestionMode(null);
          }}
          onClose={() => setAddQuestionMode(null)}
          onToast={showToast}
        />
      )}

      {/* LIBRARY BOOK LOCAL PDF EXTRACTOR MODAL */}
      {showLibraryExtractor && (
        <LibraryBookExtractorModal
          studentId={myId}
          libraryItems={state.libraryItems || []}
          studentChapters={activeChapters}
          onSaveExtracted={(qs) => {
            practice.addLibraryExtractedQuestions(qs);
            showToast(`Saved ${qs.length} private question(s) from Library book.`, 'success');
            setShowLibraryExtractor(false);
          }}
          onClose={() => setShowLibraryExtractor(false)}
          onToast={showToast}
        />
      )}

      {/* LEGACY MODALS (100% PRESERVED) */}
      {openPdf && (
        <PdfBookReader
          title={openPdf.title}
          blob={openPdf.blob}
          onClose={() => setOpenPdf(null)}
        />
      )}

      {manualBuilderModal && (
        <ManualTestBuilderModal
          mode="practice"
          defaultCategory={manualBuilderModal.category}
          defaultSubject={manualBuilderModal.subject}
          chapters={activeChapters}
          initialData={manualBuilderModal.initialData}
          onSave={handleSaveManualPractice}
          onClose={() => setManualBuilderModal(null)}
        />
      )}

      {logModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveQuickLog}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Log Practice / Sheet Score</h3>
                <p className="text-[11px] text-slate-500">
                  Syncs with Chapter-Wise Mock Test, Syllabus &amp; Year-Wise Tracker
                </p>
              </div>
              <button type="button" onClick={() => setLogModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Sheet Type</label>
                <select
                  value={logForm.category}
                  onChange={(e) => setLogForm({ ...logForm, category: e.target.value as 'jee_replica' | 'pyq_sheet' })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="jee_replica">JEE Replica / Chapter Test</option>
                  <option value="pyq_sheet">PYQ Practice Sheet</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Subject</label>
                <select
                  value={logForm.subject}
                  onChange={(e) => setLogForm({ ...logForm, subject: e.target.value as SubjectKey, chapterId: '' })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Linked Chapter</label>
              <select
                value={logForm.chapterId}
                onChange={(e) => setLogForm({ ...logForm, chapterId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="">General / Multi-Chapter</option>
                {subjectChaptersForLog.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.order} {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Title</label>
              <input
                value={logForm.title}
                onChange={(e) => setLogForm({ ...logForm, title: e.target.value })}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Correct (+4)</label>
                <input
                  type="number"
                  min={0}
                  value={logForm.correct}
                  onChange={(e) => setLogForm({ ...logForm, correct: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Wrong (-1)</label>
                <input
                  type="number"
                  min={0}
                  value={logForm.wrong}
                  onChange={(e) => setLogForm({ ...logForm, wrong: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Skipped</label>
                <input
                  type="number"
                  min={0}
                  value={logForm.unattempted}
                  onChange={(e) => setLogForm({ ...logForm, unattempted: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLogModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white font-semibold"
              >
                Save Score ({logForm.correct * 4 - logForm.wrong}/{logForm.maxMarks})
              </button>
            </div>
          </form>
        </div>
      )}

      {activePaper && (
        <PracticeCbtRunner
          paper={activePaper}
          initialReviewAttempt={reviewAttempt}
          onOpenPdf={activePaper.pdfFileId ? () => openPaperPdf(activePaper) : undefined}
          onSubmitAttempt={(payload) =>
            saveTestAttempt({
              kind: 'practice_cbt',
              exam: 'practice',
              category: activePaper.category,
              paperId: activePaper.id,
              title: activePaper.title,
              subject: activePaper.subject,
              chapterId: activePaper.chapterId,
              chapterName: activePaper.chapterName,
              score: payload.score,
              maxMarks: payload.maxMarks,
              correct: payload.correct,
              wrong: payload.wrong,
              unattempted: payload.unattempted,
              accuracy: payload.accuracy,
              durationSec: payload.durationSec,
              answers: payload.answers,
              shareWithBuddy: true,
            })
          }
          onOpenAiAnalysis={(attempt) => {
            setActivePaper(null);
            setReviewAttempt(null);
            setAnalysisAttempt(attempt);
          }}
          onClose={() => {
            setActivePaper(null);
            setReviewAttempt(null);
          }}
        />
      )}

      {analysisAttempt && (
        <DetailedAnalysisModal
          attempt={state.attempts.find((a) => a.id === analysisAttempt.id) || analysisAttempt}
          allMyAttempts={myLegacyAttempts}
          allBuddyAttempts={buddySharedAttempts}
          myName={myName}
          buddyName={buddyName}
          onClose={() => setAnalysisAttempt(null)}
        />
      )}
    </div>
  );
};
