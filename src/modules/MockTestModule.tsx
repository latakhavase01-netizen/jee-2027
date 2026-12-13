import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Check,
  ClipboardCheck,
  FileText,
  History,
  Layers,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import {
  DetailedAnalysisModal,
  DualLineGrowthChart,
  GrowthPoint,
  SUBJECT_META,
  SubjectDualBarChart,
} from '../components/AnalyticsVisuals';
import {
  ManualTestBuilderModal,
  ManualTestInitialData,
  ManualTestSavePayload,
} from '../components/ManualTestBuilderModal';
import { PdfBookReader } from '../components/PdfBookReader';
import { PracticeCbtRunner } from '../components/PracticeCbtRunner';
import { MistakeNotebookPanel } from '../components/PracticeHubPanels';
import { RankersResultReviewModal } from '../components/RankersResultReviewModal';
import { RankersTestSeriesSection } from '../components/RankersTestSeriesSection';
import { UnifiedPracticeRunner } from '../components/UnifiedPracticeRunner';
import { YearWiseJeeMainSection } from '../components/YearWiseJeeMainSection';
import { useApp } from '../context/AppContext';
import { getRankersTestById, RANKERS_TEST_SERIES, RankersTestDef } from '../data/rankers';
import { getStudentChapters } from '../lib/analytics';
import { getBlob, saveBlob } from '../lib/blobStore';
import { getStudyDayIST } from '../lib/istTime';
import { gradePracticeAttempt } from '../lib/practiceImportCore';
import {
  computeQuestionHash,
  mapSubjectKeyToPracticeSubject,
} from '../lib/practiceQuestionBank';
import {
  recordMistakesIntoPracticeStore,
  usePracticeStore,
} from '../lib/practiceStore';
import { MistakeCategory, PracticeTestPaper, SubjectKey, TestAttempt, TestQuestion } from '../types';
import { CustomTestSnapshot, UnifiedQuestion } from '../types/practiceEngine';

const MISTAKE_CATS: MistakeCategory[] = [
  'Conceptual Gap',
  'Silly / Calculation Error',
  'Formula Forgotten',
  'Misread Question',
  'Time Pressure',
  'Guesswork / Negative Trap',
  'Revision Pending',
];

const DEFAULT_SUB_SPLITS: Record<'jee_main' | 'jee_advanced', Record<SubjectKey, number>> = {
  jee_main: { Physics: 100, Maths: 100, IOC: 34, OC: 33, PC: 33 },
  jee_advanced: { Physics: 60, Maths: 60, IOC: 20, OC: 20, PC: 20 },
};

export const MockTestModule: React.FC = () => {
  const {
    state,
    currentStudentId,
    buddyStudentId,
    currentStudent,
    addMockPaper,
    updateMockPaper,
    deleteMockPaper,
    addMockSeriesItem,
    updateMockSeriesItem,
    deleteMockSeriesItem,
    saveTestAttempt,
    deleteTestAttempt,
    addMockMistake,
    toggleMockMistakeResolved,
    deleteMockMistake,
    showToast,
  } = useApp();

  const myId = currentStudentId || 'riman';
  const buddyId = buddyStudentId || 'annu';
  const myName = currentStudent?.profile.displayName || 'Riman';
  const buddyName = currentStudent?.profile.buddyNickname || 'Study Buddy';
  const activeChapters = useMemo(() => getStudentChapters(state, myId), [state, myId]);

  const practice = usePracticeStore(myId);
  const mockMistakeAllItems = useMemo(
    () => practice.store.mistakes.filter((m) => m.sourceContext === 'mock_test'),
    [practice.store.mistakes]
  );
  const mockMistakeItems = useMemo(
    () => mockMistakeAllItems.filter((m) => !m.resolved),
    [mockMistakeAllItems]
  );
  const mockMistakesCountByPaper = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of mockMistakeAllItems) {
      const key = item.sourceTestName?.trim() || '';
      if (!key) continue;
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [mockMistakeAllItems]);
  const bookmarkedIds = useMemo(
    () => new Set(practice.store.bookmarks.map((b) => b.questionId)),
    [practice.store.bookmarks]
  );
  const [retrySnapshot, setRetrySnapshot] = useState<CustomTestSnapshot | null>(null);

  const [activeTab, setActiveTab] = useState<'series' | 'papers' | 'history' | 'comparison'>('series');
  const [historySubTab, setHistorySubTab] = useState<'logger' | 'mistakes'>('logger');
  const [selectedMistakePaper, setSelectedMistakePaper] = useState<string | null>(null);
  const [seriesFilter, setSeriesFilter] = useState<'all' | 'jee_main' | 'jee_advanced'>('all');
  const [seriesSearch, setSeriesSearch] = useState('');
  const [compSubTab, setCompSubTab] = useState<'own' | 'buddy'>('own');
  const [showImportPaperModal, setShowImportPaperModal] = useState(false);
  const [showAddSeriesModal, setShowAddSeriesModal] = useState(false);
  const [manualMockModal, setManualMockModal] = useState<{
    target: 'yearwise' | 'series';
    defaultExam?: 'jee_main' | 'jee_advanced';
    initialData?: ManualTestInitialData | null;
  } | null>(null);
  const [activeCbtMock, setActiveCbtMock] = useState<{
    paper: PracticeTestPaper;
    exam: 'jee_main' | 'jee_advanced';
    sourceType: 'yearwise' | 'series';
    year?: number;
    sourcePaperId?: string;
  } | null>(null);
  const [viewerPdf, setViewerPdf] = useState<{ title: string; subtitle?: string; blob: Blob } | null>(null);
  const [analysisAttempt, setAnalysisAttempt] = useState<TestAttempt | null>(null);
  const [rankersHistoryReview, setRankersHistoryReview] = useState<{
    test: RankersTestDef;
    attempt: TestAttempt;
  } | null>(null);
  const [showSubjectSplit, setShowSubjectSplit] = useState(true);

  // Import Official Paper form
  const [impExam, setImpExam] = useState<'jee_main' | 'jee_advanced'>('jee_main');
  const [impYear, setImpYear] = useState(2026);
  const [impShift, setImpShift] = useState('Jan Shift 1');
  const [impTitle, setImpTitle] = useState('');
  const [impMaxMarks, setImpMaxMarks] = useState(300);
  const [impFile, setImpFile] = useState<File | null>(null);

  // Add Mock Test Series form
  const [serName, setSerName] = useState('');
  const [serTitle, setSerTitle] = useState('');
  const [serExam, setSerExam] = useState<'jee_main' | 'jee_advanced'>('jee_main');
  const [serDate, setSerDate] = useState(getStudyDayIST());
  const [serMaxMarks, setSerMaxMarks] = useState(300);
  const [serDurationMin, setSerDurationMin] = useState(180);
  const [serNotes, setSerNotes] = useState('');
  const [serFile, setSerFile] = useState<File | null>(null);

  // Log Full-Syllabus Mock Test form
  const [mockForm, setMockForm] = useState({
    date: getStudyDayIST(),
    exam: 'jee_main' as 'jee_main' | 'jee_advanced',
    sourceType: 'custom' as 'yearwise' | 'series' | 'custom',
    paperId: '' as string,
    year: 2026,
    title: 'Full Syllabus Mock Test',
    correct: 0,
    wrong: 0,
    skipped: 75,
    posMarks: 4,
    negMarks: 1,
    maxMarks: 300,
    timeMin: 180,
    percentile: '',
    subScores: { Physics: '', Maths: '', IOC: '', OC: '', PC: '' } as Record<SubjectKey, string>,
  });

  // Mistake Tracker form
  const [mistakeForm, setMistakeForm] = useState({
    testTitle: '',
    subject: 'Physics' as SubjectKey,
    topic: '',
    category: 'Conceptual Gap' as MistakeCategory,
    preventionNote: '',
  });

  const myMocks = useMemo(
    () => state.attempts.filter((a) => a.studentId === myId && a.kind === 'full_mock'),
    [state.attempts, myId]
  );
  const buddyMocks = useMemo(
    () => state.attempts.filter((a) => a.studentId === buddyId && a.kind === 'full_mock'),
    [state.attempts, buddyId]
  );
  const myMistakes = currentStudent?.mockMistakes || [];

  const calcScore = mockForm.correct * mockForm.posMarks - mockForm.wrong * mockForm.negMarks;

  const stats = useMemo(() => {
    const compute = (list: TestAttempt[]) => {
      const n = list.length;
      const ordered = [...list].reverse(); // oldest -> newest
      const avgScore = n ? (list.reduce((a, b) => a + b.score, 0) / n).toFixed(1) : '—';
      const avgPct = n
        ? Math.round(list.reduce((a, b) => a + (b.score / Math.max(1, b.maxMarks)) * 100, 0) / n)
        : null;
      const bestScore = n ? `${Math.max(...list.map((b) => b.score))}` : '—';
      const bestPct = n
        ? Math.max(...list.map((b) => Math.round((b.score / Math.max(1, b.maxMarks)) * 100)))
        : null;
      const acc = n ? Math.round(list.reduce((a, b) => a + b.accuracy, 0) / n) : null;
      const avgNeg = n ? (list.reduce((a, b) => a + b.wrong, 0) / n).toFixed(1) : '—';
      const growthDelta =
        ordered.length >= 2
          ? Math.round(
              (ordered[ordered.length - 1].score / Math.max(1, ordered[ordered.length - 1].maxMarks)) * 100 -
                (ordered[0].score / Math.max(1, ordered[0].maxMarks)) * 100
            )
          : null;
      const mainList = list.filter((a) => a.exam === 'jee_main');
      const advList = list.filter((a) => a.exam === 'jee_advanced');
      const yearwiseList = list.filter((a) => a.sourceType === 'yearwise');
      const seriesList = list.filter((a) => a.sourceType === 'series');
      const customList = list.filter((a) => !a.sourceType || a.sourceType === 'custom');
      const avgPctOf = (arr: TestAttempt[]) =>
        arr.length
          ? Math.round(arr.reduce((a, b) => a + (b.score / Math.max(1, b.maxMarks)) * 100, 0) / arr.length)
          : null;
      const mainAvgPct = avgPctOf(mainList) !== null ? `${avgPctOf(mainList)}%` : '—';
      const advAvgPct = avgPctOf(advList) !== null ? `${avgPctOf(advList)}%` : '—';

      // Subject-wise aggregation from subjectBreakdown
      const subjectStats = SUBJECT_META.map((m) => {
        const rows = list
          .map((a) => a.subjectBreakdown?.[m.key])
          .filter((x): x is { score: number; maxMarks: number } => Boolean(x && x.maxMarks > 0));
        if (rows.length === 0) {
          return { key: m.key, label: m.label, short: m.short, count: 0, avgPct: null as number | null, bestPct: null as number | null };
        }
        const pcts = rows.map((r) => Math.round((r.score / r.maxMarks) * 100));
        return {
          key: m.key,
          label: m.label,
          short: m.short,
          count: rows.length,
          avgPct: Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length),
          bestPct: Math.max(...pcts),
        };
      });

      return {
        n,
        ordered,
        avgScore,
        avgPct,
        bestScore,
        bestPct,
        acc,
        avgNeg,
        growthDelta,
        mainAvgPct,
        advAvgPct,
        mainList,
        advList,
        yearwiseList,
        seriesList,
        customList,
        subjectStats,
      };
    };
    return { mine: compute(myMocks), buddy: compute(buddyMocks) };
  }, [myMocks, buddyMocks]);

  const ownGrowthPoints: GrowthPoint[] = useMemo(
    () =>
      stats.mine.ordered.slice(-14).map((a, idx) => ({
        label: a.title.length > 12 ? `M${idx + 1}` : a.title,
        subLabel: a.studyDayIST,
        primary: Math.round((a.score / Math.max(1, a.maxMarks)) * 100),
        secondary: a.accuracy,
      })),
    [stats.mine.ordered]
  );

  const headToHeadGrowthPoints: GrowthPoint[] = useMemo(() => {
    const mOrd = stats.mine.ordered.slice(-14);
    const bOrd = stats.buddy.ordered.slice(-14);
    const len = Math.max(mOrd.length, bOrd.length);
    const pts: GrowthPoint[] = [];
    for (let i = 0; i < len; i++) {
      const m = mOrd[i];
      const b = bOrd[i];
      pts.push({
        label: `Mock #${i + 1}`,
        subLabel: m?.studyDayIST || b?.studyDayIST,
        primary: m ? Math.round((m.score / Math.max(1, m.maxMarks)) * 100) : 0,
        secondary: b ? Math.round((b.score / Math.max(1, b.maxMarks)) * 100) : null,
      });
    }
    return pts;
  }, [stats.mine.ordered, stats.buddy.ordered]);

  const launchRetryWrongSnapshot = (wrongQuestions: UnifiedQuestion[], sourceTitle: string) => {
    if (wrongQuestions.length === 0) {
      showToast('No incorrect or skipped mock questions available to retry yet.', 'info');
      return;
    }
    const snap: CustomTestSnapshot = {
      id: `snap_mock_retry_${Date.now().toString(36)}`,
      title: `Retry Wrong Questions — ${sourceTitle}`,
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
    setRetrySnapshot(snap);
  };

  const filteredSeries = useMemo(() => {
    return (state.mockSeries || []).filter((item) => {
      if (seriesFilter !== 'all' && item.exam !== seriesFilter) return false;
      const q = seriesSearch.trim().toLowerCase();
      if (
        q &&
        !item.seriesName.toLowerCase().includes(q) &&
        !item.title.toLowerCase().includes(q) &&
        !(item.notes || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.mockSeries, seriesFilter, seriesSearch]);

  const openStoredPdf = async (blobId: string | undefined, title: string, subtitle?: string) => {
    if (!blobId) {
      showToast('No PDF file attached to this paper yet.', 'info');
      return;
    }
    const blob = await getBlob(blobId);
    if (!blob) {
      showToast('PDF file was uploaded on another device or cleared from local vault.', 'error');
      return;
    }
    setViewerPdf({ title, subtitle, blob });
  };

  const handleSaveFullMock = (e: React.FormEvent) => {
    e.preventDefault();
    const attempted = mockForm.correct + mockForm.wrong;
    const accuracy = attempted > 0 ? Math.round((mockForm.correct / attempted) * 100) : 0;

    // Build optional subjectBreakdown if any subject score was entered
    const splits = DEFAULT_SUB_SPLITS[mockForm.exam];
    const subjectBreakdown: Partial<Record<SubjectKey, { score: number; maxMarks: number }>> = {};
    let hasSub = false;
    SUBJECT_META.forEach((m) => {
      const raw = mockForm.subScores[m.key];
      if (raw !== '' && !Number.isNaN(Number(raw))) {
        hasSub = true;
        subjectBreakdown[m.key] = {
          score: Number(raw),
          maxMarks: splits[m.key],
        };
      }
    });

    const created = saveTestAttempt({
      kind: 'full_mock',
      exam: mockForm.exam,
      sourceType: mockForm.sourceType,
      paperId: mockForm.paperId || undefined,
      year: mockForm.sourceType === 'yearwise' ? mockForm.year : undefined,
      percentile: mockForm.percentile.trim() || undefined,
      title: mockForm.title.trim() || 'Full Syllabus Mock Test',
      subject: 'Full Syllabus',
      score: calcScore,
      maxMarks: Math.max(1, mockForm.maxMarks),
      correct: mockForm.correct,
      wrong: mockForm.wrong,
      unattempted: mockForm.skipped,
      accuracy,
      durationSec: mockForm.timeMin * 60,
      shareWithBuddy: true,
      subjectBreakdown: hasSub ? subjectBreakdown : undefined,
    });

    if (created) {
      setAnalysisAttempt(created);
    }
  };

  const handleAddMistake = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mistakeForm.topic.trim()) return;
    addMockMistake({
      testTitle: mistakeForm.testTitle.trim() || 'Full Mock',
      subject: mistakeForm.subject,
      topic: mistakeForm.topic.trim(),
      category: mistakeForm.category,
      preventionNote: mistakeForm.preventionNote.trim(),
      resolved: false,
    });
    setMistakeForm({ ...mistakeForm, topic: '', preventionNote: '' });
  };

  const handleImportOfficialPaper = async (e: React.FormEvent) => {
    e.preventDefault();
    let pdfFileId: string | undefined;
    if (impFile) {
      pdfFileId = `mock_pdf_${Date.now().toString(36)}`;
      await saveBlob(pdfFileId, impFile);
    }
    addMockPaper({
      exam: impExam,
      year: impYear,
      shift: impShift,
      title: impTitle.trim() || `${impExam === 'jee_main' ? 'JEE Main' : 'JEE Advanced'} ${impYear} (${impShift})`,
      sourceName: impFile?.name || 'Official Paper PDF',
      durationMin: 180,
      maxMarks: impMaxMarks,
      questions: [],
      pdfFileId,
    });
    setShowImportPaperModal(false);
    setImpTitle('');
    setImpFile(null);
  };

  const serSeriesTitleValid = () => {
    if (!serTitle.trim()) {
      showToast('Enter a test title (e.g., AITS Part Test 1 or Full Test 04).', 'error');
      return false;
    }
    return true;
  };

  const handleAddSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serSeriesTitleValid()) return;
    let pdfFileId: string | undefined;
    if (serFile) {
      pdfFileId = `series_pdf_${Date.now().toString(36)}`;
      await saveBlob(pdfFileId, serFile);
    }
    const cleanSeriesName = serName.trim() || 'Coaching Mock Test Series';
    const nextTestNo =
      (state.mockSeries || []).filter((s) => s.seriesName === cleanSeriesName).length + 1;
    addMockSeriesItem({
      seriesName: cleanSeriesName,
      provider: cleanSeriesName,
      testNo: nextTestNo,
      title: serTitle.trim(),
      exam: serExam,
      scheduledDate: serDate,
      maxMarks: Math.max(1, serMaxMarks),
      durationMin: Math.max(15, serDurationMin),
      pdfFileId,
      pdfFileName: serFile?.name,
      sourceName: serFile?.name,
      notes: serNotes.trim() || undefined,
    });
    setShowAddSeriesModal(false);
    setSerTitle('');
    setSerNotes('');
    setSerFile(null);
  };

  const launchCbtFromQuestions = (params: {
    id: string;
    title: string;
    sourceName: string;
    exam: 'jee_main' | 'jee_advanced';
    sourceType: 'yearwise' | 'series';
    year?: number;
    durationMin: number;
    questions: TestQuestion[];
    pdfFileId?: string;
  }) => {
    const cbtPaper: PracticeTestPaper = {
      id: `mock_cbt_${params.id}`,
      category: 'jee_replica',
      subject: params.questions[0]?.subject || 'Physics',
      title: params.title,
      sourceName: params.sourceName,
      durationMin: params.durationMin || 180,
      markingPos: 4,
      markingNeg: 1,
      questions: params.questions,
      pdfFileId: params.pdfFileId,
      verified: params.questions.every((q) => q.answerVerified),
      createdBy: myId,
      createdAt: new Date().toISOString(),
    };
    setActiveCbtMock({
      paper: cbtPaper,
      exam: params.exam,
      sourceType: params.sourceType,
      year: params.year,
      sourcePaperId: params.id,
    });
  };

  const handleSaveManualMock = (payload: ManualTestSavePayload) => {
    let savedId = payload.editingId || `mock_${Date.now().toString(36)}`;
    if (payload.mockTarget === 'yearwise') {
      if (payload.editingId) {
        updateMockPaper(payload.editingId, {
          exam: payload.exam,
          year: payload.year,
          shift: payload.shift,
          title: payload.title,
          sourceName: payload.pdfFileName || 'Manual Mock Paper',
          durationMin: payload.durationMin,
          maxMarks: payload.maxMarks,
          questions: payload.questions,
          pdfFileId: payload.pdfFileId,
        });
      } else {
        const created = addMockPaper({
          exam: payload.exam,
          year: payload.year,
          shift: payload.shift,
          title: payload.title,
          sourceName: payload.pdfFileName || 'Manual Mock Paper',
          durationMin: payload.durationMin,
          maxMarks: payload.maxMarks,
          questions: payload.questions,
          pdfFileId: payload.pdfFileId,
        });
        if (created) savedId = created.id;
      }
      setActiveTab('papers');
    } else {
      if (payload.editingId) {
        updateMockSeriesItem(payload.editingId, {
          seriesName: payload.seriesName,
          provider: payload.seriesName,
          title: payload.title,
          exam: payload.exam,
          scheduledDate: payload.scheduledDate,
          maxMarks: payload.maxMarks,
          durationMin: payload.durationMin,
          pdfFileId: payload.pdfFileId,
          pdfFileName: payload.pdfFileName,
          sourceName: payload.pdfFileName || payload.seriesName,
          notes: payload.notes,
          questions: payload.questions,
        });
      } else {
        const nextTestNo =
          (state.mockSeries || []).filter((s) => s.seriesName === payload.seriesName).length + 1;
        const created = addMockSeriesItem({
          seriesName: payload.seriesName,
          provider: payload.seriesName,
          testNo: nextTestNo,
          title: payload.title,
          exam: payload.exam,
          scheduledDate: payload.scheduledDate,
          maxMarks: payload.maxMarks,
          durationMin: payload.durationMin,
          pdfFileId: payload.pdfFileId,
          pdfFileName: payload.pdfFileName,
          sourceName: payload.pdfFileName || payload.seriesName,
          notes: payload.notes,
          questions: payload.questions,
        });
        if (created) savedId = created.id;
      }
      setActiveTab('series');
    }
    setManualMockModal(null);

    if (payload.launchImmediately && payload.questions.length > 0) {
      launchCbtFromQuestions({
        id: savedId,
        title:
          payload.mockTarget === 'series' ? `${payload.seriesName} — ${payload.title}` : payload.title,
        sourceName: payload.pdfFileName || 'Manual Mock',
        exam: payload.exam,
        sourceType: payload.mockTarget,
        year: payload.mockTarget === 'yearwise' ? payload.year : undefined,
        durationMin: payload.durationMin,
        questions: payload.questions,
        pdfFileId: payload.pdfFileId,
      });
    }
  };

  const calcRowMetrics = (list: TestAttempt[]) => {
    const n = list.length;
    if (!n) return { n: 0, avgPct: null as number | null, best: '—', acc: null as number | null, avgMin: '—', neg: '—' };
    const avgPct = Math.round(list.reduce((a, b) => a + (b.score / Math.max(1, b.maxMarks)) * 100, 0) / n);
    const best = `${Math.max(...list.map((x) => x.score))}`;
    const acc = Math.round(list.reduce((a, b) => a + b.accuracy, 0) / n);
    const avgMin = `${Math.round(list.reduce((a, b) => a + b.durationSec, 0) / n / 60)}m`;
    const neg = (list.reduce((a, b) => a + b.wrong, 0) / n).toFixed(1);
    return { n, avgPct, best, acc, avgMin, neg };
  };

  return (
    <div className="space-y-4">
      {/* TOP HEADER CARD — 4 EQUAL-SIZED SUBSECTIONS (NO NUMBERS) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-slate-900 dark:text-white">
              Mock Test — Series, Year-wise Papers &amp; History
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              14 Built-in JEE Rankers Papers + Year-wise JEE Main &amp; Advanced Papers · Dedicated Mock Mistake Notebook inside History
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
            <span className="font-bold text-[#3555e8]">
              Avg: {stats.mine.avgPct !== null ? `${stats.mine.avgPct}%` : '—'}
            </span>
            <span className="font-bold text-emerald-700 dark:text-emerald-300">
              Best: {stats.mine.bestScore}
            </span>
            <span className="font-bold text-slate-600 dark:text-slate-300">
              Acc: {stats.mine.acc !== null ? `${stats.mine.acc}%` : '—'}
            </span>
          </div>
        </div>

        {/* 4 Equal-Sized Subsections */}
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('series')}
            className={`py-2.5 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 text-center transition-all ${
              activeTab === 'series'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#3555e8] shrink-0" />
            <span className="truncate">
              Mock Test Series ({(state.mockSeries || []).length + RANKERS_TEST_SERIES.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('papers')}
            className={`py-2.5 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 text-center transition-all ${
              activeTab === 'papers'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-[#3555e8] shrink-0" />
            <span className="truncate">Year-wise Papers ({state.mockPapers.length})</span>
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
            <span className="truncate">Mock History &amp; Score Logger ({myMocks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('comparison')}
            className={`py-2.5 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 text-center transition-all ${
              activeTab === 'comparison'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-[#3555e8] shrink-0" />
            <span className="truncate">Comparison (Own &amp; vs {buddyName})</span>
          </button>
        </div>
      </div>

      {/* YEAR-WISE PAPERS (JEE MAIN & JEE ADVANCED) */}
      {activeTab === 'papers' && (
        <YearWiseJeeMainSection
          papers={state.mockPapers}
          myMocks={myMocks}
          onAddMockPaper={addMockPaper}
          onDeleteMockPaper={deleteMockPaper}
          onEditMockPaper={(p) =>
            setManualMockModal({
              target: 'yearwise',
              defaultExam: p.exam,
              initialData: {
                id: p.id,
                title: p.title,
                mockTarget: 'yearwise',
                exam: p.exam,
                year: p.year,
                shift: p.shift,
                durationMin: p.durationMin,
                maxMarks: p.maxMarks,
                questions: p.questions,
                pdfFileId: p.pdfFileId,
                pdfFileName: p.sourceName,
              },
            })
          }
          onOpenManualBuilder={(exam) => setManualMockModal({ target: 'yearwise', defaultExam: exam })}
          onOpenAttachPdfOnly={(exam) => {
            setImpExam(exam);
            setImpMaxMarks(exam === 'jee_advanced' ? 180 : 300);
            setImpShift(exam === 'jee_advanced' ? 'Paper 1' : 'Jan Shift 1');
            setShowImportPaperModal(true);
          }}
          onStartCbtPaper={(p) =>
            launchCbtFromQuestions({
              id: p.id,
              title: p.title,
              sourceName: p.sourceName,
              exam: p.exam,
              sourceType: 'yearwise',
              year: p.year,
              durationMin: p.durationMin,
              questions: p.questions,
              pdfFileId: p.pdfFileId,
            })
          }
          onOpenStoredPdf={openStoredPdf}
          onViewAnalysis={(attempt) => setAnalysisAttempt(attempt)}
          onLogPaperScore={(p) => {
            setMockForm((prev) => ({
              ...prev,
              exam: p.exam,
              sourceType: 'yearwise',
              paperId: p.id,
              year: p.year,
              title: p.title,
              maxMarks: p.maxMarks,
              timeMin: p.durationMin,
            }));
            setActiveTab('history');
          }}
          onToast={showToast}
        />
      )}

      {/* TAB 2: MOCK TEST SERIES */}
      {activeTab === 'series' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                {
                  id: 'all',
                  label: `All Series (${(state.mockSeries || []).length + RANKERS_TEST_SERIES.length})`,
                },
                {
                  id: 'jee_main',
                  label: `JEE Main Series (${
                    (state.mockSeries || []).filter((s) => s.exam === 'jee_main').length +
                    RANKERS_TEST_SERIES.length
                  })`,
                },
                {
                  id: 'jee_advanced',
                  label: `JEE Advanced Series (${
                    (state.mockSeries || []).filter((s) => s.exam === 'jee_advanced').length
                  })`,
                },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setSeriesFilter(f.id as typeof seriesFilter)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    seriesFilter === f.id
                      ? 'bg-[#3555e8] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={seriesSearch}
                  onChange={(e) => setSeriesSearch(e.target.value)}
                  placeholder="Search series or test..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <button
                onClick={() => setManualMockModal({ target: 'series' })}
                className="px-3.5 py-1.5 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Series Test Manually
              </button>
              <button
                onClick={() => setShowAddSeriesModal(true)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                Attach Series PDF
              </button>
            </div>
          </div>

          {/* BUILT-IN JEE RANKERS TEST SERIES 2026 (PAPERS 01 - 14) IN JEE MAIN SERIES */}
          {(seriesFilter === 'all' || seriesFilter === 'jee_main') && (
            <RankersTestSeriesSection
              studentId={myId}
              studentChapters={activeChapters}
              myMocks={myMocks}
              buddyMocks={buddyMocks}
              myName={myName}
              buddyName={buddyName}
              searchQuery={seriesSearch}
              onSaveRankersAttempt={(payload) => saveTestAttempt(payload)}
              onRetryWrongQuestions={launchRetryWrongSnapshot}
              onToast={showToast}
            />
          )}

          {filteredSeries.length === 0 ? (
            seriesFilter === 'jee_advanced' ? (
              <div className="py-16 px-4 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2">
                <Layers className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  No JEE Advanced Series Papers Added Yet
                </div>
                <p className="text-[11px] text-slate-400 max-w-md mx-auto">
                  Add JEE Advanced coaching test series papers manually with questions/OMR keys or attach PDF booklets.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    onClick={() => setManualMockModal({ target: 'series' })}
                    className="px-4 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Series Test Manually
                  </button>
                  <button
                    onClick={() => setShowAddSeriesModal(true)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Attach PDF Only
                  </button>
                </div>
              </div>
            ) : null
          ) : (
            <div className="space-y-3 pt-2">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                Custom Added Test Series ({filteredSeries.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredSeries.map((item) => {
                const fullTitle = `${item.seriesName} — ${item.title}`;
                const latestAttempt = myMocks.find((a) => a.paperId === item.id || a.title === fullTitle);
                const hasCbt = Boolean(item.questions && item.questions.length > 0);
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 flex flex-col justify-between gap-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-[#3555e8] font-bold text-[10px]">
                            {item.seriesName}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold text-[10px]">
                            {item.exam === 'jee_main' ? 'JEE Main' : 'JEE Advanced'}
                          </span>
                          {hasCbt && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-mono font-bold text-[10px]">
                              {item.questions!.length} Qs CBT
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-slate-900 dark:text-white text-sm truncate">{item.title}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                          {item.scheduledDate && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3" /> {item.scheduledDate}
                            </span>
                          )}
                          <span>Max {item.maxMarks} marks · {item.durationMin}m</span>
                        </div>
                        {item.notes && <p className="text-[11px] text-slate-500 mt-1.5">{item.notes}</p>}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() =>
                            setManualMockModal({
                              target: 'series',
                              initialData: {
                                id: item.id,
                                title: item.title,
                                mockTarget: 'series',
                                exam: item.exam,
                                seriesName: item.seriesName,
                                scheduledDate: item.scheduledDate,
                                notes: item.notes,
                                durationMin: item.durationMin,
                                maxMarks: item.maxMarks,
                                questions: item.questions || [],
                                pdfFileId: item.pdfFileId,
                                pdfFileName: item.pdfFileName || item.sourceName,
                              },
                            })
                          }
                          className="p-1 text-slate-400 hover:text-[#3555e8]"
                          title="Edit series test & questions"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteMockSeriesItem(item.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                          title="Delete series item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                      {hasCbt && (
                        <button
                          onClick={() =>
                            launchCbtFromQuestions({
                              id: item.id,
                              title: fullTitle,
                              sourceName: item.sourceName || item.seriesName,
                              exam: item.exam,
                              sourceType: 'series',
                              durationMin: item.durationMin,
                              questions: item.questions!,
                              pdfFileId: item.pdfFileId,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#3555e8] hover:bg-[#2a47d6] text-white font-semibold inline-flex items-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5" />
                          Start CBT Mock
                        </button>
                      )}
                      {item.pdfFileId ? (
                        <button
                          onClick={() => openStoredPdf(item.pdfFileId, item.title, item.seriesName)}
                          className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#3555e8] hover:bg-blue-100 font-semibold inline-flex items-center gap-1.5"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Open PDF
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">No PDF attached</span>
                      )}
                      {latestAttempt && (
                        <button
                          onClick={() => setAnalysisAttempt(latestAttempt)}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-semibold inline-flex items-center gap-1 hover:bg-indigo-100"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          Analysis ({latestAttempt.score}/{latestAttempt.maxMarks})
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setMockForm((prev) => ({
                            ...prev,
                            exam: item.exam,
                            sourceType: 'series',
                            paperId: item.id,
                            title: fullTitle,
                            maxMarks: item.maxMarks,
                            timeMin: item.durationMin,
                            date: item.scheduledDate || getStudyDayIST(),
                          }));
                          setActiveTab('history');
                        }}
                        className="ml-auto px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-semibold inline-flex items-center gap-1.5 hover:bg-emerald-100"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        Log Result &amp; Analyze
                      </button>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FULL MOCK HISTORY & SCORE LOGGER + DEDICATED MOCK MISTAKE NOTEBOOK */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          {/* Sub-subsection Switcher inside Mock History & Score Logger */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-2 shadow-xs">
            <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setHistorySubTab('logger')}
                className={`py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                  historySubTab === 'logger'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <History className="w-3.5 h-3.5 text-[#3555e8]" />
                History &amp; Score Logger ({myMocks.length})
              </button>
              <button
                type="button"
                onClick={() => setHistorySubTab('mistakes')}
                className={`py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                  historySubTab === 'mistakes'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
                Mock Mistake Notebook ({mockMistakeItems.length} Active)
              </button>
            </div>
          </div>

          {historySubTab === 'mistakes' ? (
            <MistakeNotebookPanel
              scope="mock_test"
              mistakes={practice.store.mistakes}
              initialPaperName={selectedMistakePaper}
              onClearInitialPaper={() => setSelectedMistakePaper(null)}
              onUpdateMistake={practice.updateMistakeItem}
              onDeleteMistake={practice.deleteMistakeItem}
              onLaunchSnapshot={(snap) => {
                practice.saveSnapshot(snap);
                setRetrySnapshot(snap);
              }}
              onToast={showToast}
            />
          ) : (
            <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Log Full-Syllabus Mock Test */}
            <form
              onSubmit={handleSaveFullMock}
              className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Log Full-Syllabus Mock Test</h3>
                <span className="text-[11px] font-semibold text-[#3555e8]">
                  Opens Detailed Analysis after saving
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Date</label>
                  <input
                    type="date"
                    value={mockForm.date}
                    onChange={(e) => setMockForm({ ...mockForm, date: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Source</label>
                  <select
                    value={mockForm.sourceType}
                    onChange={(e) =>
                      setMockForm({ ...mockForm, sourceType: e.target.value as 'yearwise' | 'series' | 'custom' })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="yearwise">Year-Wise Paper</option>
                    <option value="series">Mock Test Series</option>
                    <option value="custom">Custom Full Mock</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Exam Track</label>
                  <select
                    value={mockForm.exam}
                    onChange={(e) => setMockForm({ ...mockForm, exam: e.target.value as 'jee_main' | 'jee_advanced' })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="jee_main">JEE Main</option>
                    <option value="jee_advanced">JEE Advanced</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Test Title</label>
                  <input
                    value={mockForm.title}
                    onChange={(e) => setMockForm({ ...mockForm, title: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Correct (+{mockForm.posMarks})</label>
                  <input
                    type="number"
                    min={0}
                    value={mockForm.correct}
                    onChange={(e) => setMockForm({ ...mockForm, correct: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Wrong (-{mockForm.negMarks})</label>
                  <input
                    type="number"
                    min={0}
                    value={mockForm.wrong}
                    onChange={(e) => setMockForm({ ...mockForm, wrong: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Skipped</label>
                  <input
                    type="number"
                    min={0}
                    value={mockForm.skipped}
                    onChange={(e) => setMockForm({ ...mockForm, skipped: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Max Marks</label>
                  <input
                    type="number"
                    min={1}
                    value={mockForm.maxMarks}
                    onChange={(e) => setMockForm({ ...mockForm, maxMarks: Math.max(1, Number(e.target.value) || 300) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">+Marks</label>
                  <input
                    type="number"
                    value={mockForm.posMarks}
                    onChange={(e) => setMockForm({ ...mockForm, posMarks: Number(e.target.value) || 4 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">-Neg</label>
                  <input
                    type="number"
                    value={mockForm.negMarks}
                    onChange={(e) => setMockForm({ ...mockForm, negMarks: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Time (min)</label>
                  <input
                    type="number"
                    value={mockForm.timeMin}
                    onChange={(e) => setMockForm({ ...mockForm, timeMin: Number(e.target.value) || 180 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">NTA %ile (opt)</label>
                  <input
                    value={mockForm.percentile}
                    onChange={(e) => setMockForm({ ...mockForm, percentile: e.target.value })}
                    placeholder="e.g. 99.2"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              {/* Optional 5-Subject Score Split for Subject Graphs */}
              <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Subject-Wise Marks (Optional — powers 5-Subject Graphs &amp; Analysis)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSubjectSplit(!showSubjectSplit)}
                    className="text-[11px] font-semibold text-[#3555e8]"
                  >
                    {showSubjectSplit ? 'Hide' : 'Show'}
                  </button>
                </div>
                {showSubjectSplit && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {SUBJECT_META.map((m) => (
                      <div key={m.key}>
                        <label className="block text-[10.5px] font-semibold text-slate-500 mb-0.5">
                          {m.short} (/{DEFAULT_SUB_SPLITS[mockForm.exam][m.key]})
                        </label>
                        <input
                          type="number"
                          value={mockForm.subScores[m.key]}
                          onChange={(e) =>
                            setMockForm({
                              ...mockForm,
                              subScores: { ...mockForm.subScores, [m.key]: e.target.value },
                            })
                          }
                          placeholder="—"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Save Mock &amp; Open Detailed Analysis ({calcScore} / {mockForm.maxMarks})
              </button>
            </form>

            {/* Right: Full Mock Mistake Tracker */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3 text-xs">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Full Mock Mistake Tracker</h3>
              <form onSubmit={handleAddMistake} className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={mistakeForm.subject}
                    onChange={(e) => setMistakeForm({ ...mistakeForm, subject: e.target.value as SubjectKey })}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {(['Physics', 'Maths', 'IOC', 'OC', 'PC'] as SubjectKey[]).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <select
                    value={mistakeForm.category}
                    onChange={(e) => setMistakeForm({ ...mistakeForm, category: e.target.value as MistakeCategory })}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {MISTAKE_CATS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <input
                  value={mistakeForm.topic}
                  onChange={(e) => setMistakeForm({ ...mistakeForm, topic: e.target.value })}
                  placeholder="Chapter / Topic where mistake occurred"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <input
                  value={mistakeForm.preventionNote}
                  onChange={(e) => setMistakeForm({ ...mistakeForm, preventionNote: e.target.value })}
                  placeholder="Prevention rule for next mock..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white font-semibold"
                >
                  Add Mistake Entry
                </button>
              </form>

              <div className="space-y-2 max-h-56 overflow-y-auto pt-2">
                {myMistakes.map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-slate-800 dark:text-slate-100">
                        [{m.subject}] {m.topic}
                      </div>
                      <div className="text-[11px] text-rose-600">{m.category}</div>
                      {m.preventionNote && <div className="text-[11px] text-slate-500 mt-0.5">{m.preventionNote}</div>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => toggleMockMistakeResolved(m.id)}
                        className={`p-1 rounded-md ${m.resolved ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button onClick={() => deleteMockMistake(m.id)} className="p-1 text-slate-400 hover:text-rose-600">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Saved Full Mocks List */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Saved Full Mocks ({myMocks.length})</h3>
            {myMocks.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No full-syllabus mock tests saved yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {myMocks.map((m) => (
                  <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900 dark:text-white">{m.title}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                          {m.sourceType === 'yearwise'
                            ? 'Year-Wise'
                            : m.sourceType === 'series'
                            ? 'Series'
                            : 'Full Mock'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {m.studyDayIST} · {m.exam === 'jee_main' ? 'JEE Main' : 'JEE Advanced'} · {m.correct}C / {m.wrong}W / {m.unattempted}U
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#3555e8]">
                        {m.score}/{m.maxMarks} ({Math.round((m.score / Math.max(1, m.maxMarks)) * 100)}% · {m.accuracy}% acc)
                      </span>
                      {(mockMistakesCountByPaper.get(m.title) || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMistakePaper(m.title);
                            setHistorySubTab('mistakes');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-semibold inline-flex items-center gap-1 hover:bg-rose-100"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Mistakes ({mockMistakesCountByPaper.get(m.title)})
                        </button>
                      )}
                      <button
                        onClick={() => {
                          const rankersDef = getRankersTestById(m.paperId);
                          if (rankersDef) {
                            setRankersHistoryReview({ test: rankersDef, attempt: m });
                          } else {
                            setAnalysisAttempt(m);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#3555e8] font-semibold inline-flex items-center gap-1 hover:bg-blue-100"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        {getRankersTestById(m.paperId) ? 'Result & Solutions' : 'Detailed Analysis'}
                      </button>
                      <button onClick={() => deleteTestAttempt(m.id)} className="text-slate-400 hover:text-rose-600">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: COMPARISON (OWN & VS STUDY BUDDY — TABULAR + GRAPHS) */}
      {activeTab === 'comparison' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 px-5 py-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Mock Test Analytics &amp; Growth — Own &amp; vs {buddyName}
              </h3>
              <p className="text-[11px] text-slate-500">
                Complete graphical &amp; tabular comparison across marks growth, subjects, accuracy, Year-Wise Papers, and Test Series
              </p>
            </div>
            <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <button
                onClick={() => setCompSubTab('own')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  compSubTab === 'own' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                }`}
              >
                Own Performance
              </button>
              <button
                onClick={() => setCompSubTab('buddy')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  compSubTab === 'buddy' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                }`}
              >
                vs {buddyName}
              </button>
            </div>
          </div>

          {compSubTab === 'own' ? (
            <>
              {/* 7 KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {[
                  { label: 'Mocks Taken', val: stats.mine.n },
                  { label: 'Avg Score', val: stats.mine.avgScore },
                  { label: 'Avg %', val: stats.mine.avgPct !== null ? `${stats.mine.avgPct}%` : '—' },
                  { label: 'Best Score', val: stats.mine.bestScore },
                  { label: 'Accuracy', val: stats.mine.acc !== null ? `${stats.mine.acc}%` : '—' },
                  {
                    label: 'Growth Delta',
                    val:
                      stats.mine.growthDelta !== null
                        ? `${stats.mine.growthDelta >= 0 ? '+' : ''}${stats.mine.growthDelta}%`
                        : '—',
                  },
                  { label: 'Avg Wrong/Mock', val: stats.mine.avgNeg },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs"
                  >
                    <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                    <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1 font-mono">{k.val}</div>
                  </div>
                ))}
              </div>

              {/* Dual Graphs Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <DualLineGrowthChart
                  title="Marks % & Accuracy Growth Curve"
                  subtitle="Chronological trend from your earliest to most recent full mock"
                  points={ownGrowthPoints}
                  primaryLabel="Score %"
                  secondaryLabel="Accuracy %"
                  emptyText="Log full mocks (Year-Wise or Series) to plot your score & accuracy growth graph."
                />
                <SubjectDualBarChart
                  title="5-Subject Performance Graph (Avg % vs Best %)"
                  subtitle="Built automatically from subject-wise marks entered in your mocks"
                  seriesALabel="Avg %"
                  seriesBLabel="Best %"
                  data={stats.mine.subjectStats.map((s) => ({
                    subject: s.key,
                    label: s.short,
                    aVal: s.avgPct,
                    bVal: s.bestPct,
                  }))}
                />
              </div>

              {/* Tabular Breakdown: Exam Track & Source Type */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs overflow-x-auto space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Category Breakdown — Year-Wise Papers, Test Series, Main &amp; Advanced
                </h4>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                      {['Category', 'Attempts', 'Avg %', 'Best Score', 'Accuracy', 'Avg Wrong', 'Avg Time'].map((h) => (
                        <th key={h} className="py-2 px-2 text-left font-semibold whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                    {[
                      { label: 'JEE Main (All)', list: stats.mine.mainList },
                      { label: 'JEE Advanced (All)', list: stats.mine.advList },
                      { label: 'Year-Wise Official Papers', list: stats.mine.yearwiseList },
                      { label: 'Mock Test Series', list: stats.mine.seriesList },
                      { label: 'Custom Full Mocks', list: stats.mine.customList },
                    ].map((row) => {
                      const m = calcRowMetrics(row.list);
                      return (
                        <tr key={row.label}>
                          <td className="py-2.5 px-2 font-sans font-bold text-slate-900 dark:text-white">{row.label}</td>
                          <td className="py-2.5 px-2">{m.n}</td>
                          <td className="py-2.5 px-2 font-bold text-[#3555e8]">{m.avgPct !== null ? `${m.avgPct}%` : '—'}</td>
                          <td className="py-2.5 px-2">{m.best}</td>
                          <td className="py-2.5 px-2 text-emerald-600">{m.acc !== null ? `${m.acc}%` : '—'}</td>
                          <td className="py-2.5 px-2 text-rose-600">{m.neg}</td>
                          <td className="py-2.5 px-2">{m.avgMin}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Chronological Attempt Growth Table */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs overflow-x-auto space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Test-by-Test Marks Growth Ledger ({myMocks.length})
                </h4>
                {myMocks.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">No mocks logged yet.</div>
                ) : (
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                        {['Date', 'Paper', 'Track', 'Score', '%', 'Growth vs Prev', 'Accuracy', 'C/W/U', 'Action'].map((h) => (
                          <th key={h} className="py-2 px-2 text-left font-semibold whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                      {stats.mine.ordered.map((a, idx) => {
                        const pct = Math.round((a.score / Math.max(1, a.maxMarks)) * 100);
                        const prev = idx > 0 ? stats.mine.ordered[idx - 1] : null;
                        const prevPct = prev ? Math.round((prev.score / Math.max(1, prev.maxMarks)) * 100) : null;
                        const diff = prevPct !== null ? pct - prevPct : null;
                        return (
                          <tr key={a.id}>
                            <td className="py-2.5 px-2 text-slate-500 whitespace-nowrap">{a.studyDayIST}</td>
                            <td className="py-2.5 px-2 font-sans font-bold text-slate-900 dark:text-white max-w-[200px] truncate">
                              {a.title}
                            </td>
                            <td className="py-2.5 px-2 font-sans text-slate-500">
                              {a.exam === 'jee_main' ? 'Main' : 'Adv'}
                            </td>
                            <td className="py-2.5 px-2 font-bold text-[#3555e8]">
                              {a.score}/{a.maxMarks}
                            </td>
                            <td className="py-2.5 px-2 font-bold">{pct}%</td>
                            <td
                              className={`py-2.5 px-2 font-bold ${
                                diff === null ? 'text-slate-400' : diff >= 0 ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {diff === null ? 'Baseline' : diff >= 0 ? `+${diff}%` : `${diff}%`}
                            </td>
                            <td className="py-2.5 px-2">{a.accuracy}%</td>
                            <td className="py-2.5 px-2">
                              {a.correct}/{a.wrong}/{a.unattempted}
                            </td>
                            <td className="py-2.5 px-2">
                              <button
                                onClick={() => setAnalysisAttempt(a)}
                                className="px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-950/40 text-[#3555e8] font-sans font-semibold hover:bg-blue-100"
                              >
                                Analyze
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Head-to-Head Hero Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-900 shadow-xs">
                  <div className="font-bold text-[#3555e8]">{myName} (You)</div>
                  <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 font-mono">
                    {stats.mine.avgPct !== null ? `${stats.mine.avgPct}% avg` : 'Not Attempted'}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {stats.mine.n} mocks · Best {stats.mine.bestScore} · {stats.mine.acc ?? 0}% acc
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900 shadow-xs">
                  <div className="font-bold text-emerald-700 dark:text-emerald-400">{buddyName}</div>
                  <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 font-mono">
                    {stats.buddy.avgPct !== null ? `${stats.buddy.avgPct}% avg` : 'Not Attempted'}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {stats.buddy.n} mocks · Best {stats.buddy.bestScore} · {stats.buddy.acc ?? 0}% acc
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-[#3555e8]" /> Head-to-Head Edge
                  </div>
                  <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                    {stats.mine.avgPct === null && stats.buddy.avgPct === null
                      ? 'Awaiting Mocks'
                      : (stats.mine.avgPct ?? -1) > (stats.buddy.avgPct ?? -1)
                      ? `${myName} leads (+${(stats.mine.avgPct ?? 0) - (stats.buddy.avgPct ?? 0)}%)`
                      : (stats.buddy.avgPct ?? -1) > (stats.mine.avgPct ?? -1)
                      ? `${buddyName} leads (+${(stats.buddy.avgPct ?? 0) - (stats.mine.avgPct ?? 0)}%)`
                      : 'Tied Exactly'}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    Growth: {myName} {stats.mine.growthDelta !== null ? `${stats.mine.growthDelta >= 0 ? '+' : ''}${stats.mine.growthDelta}%` : '—'} ·{' '}
                    {buddyName} {stats.buddy.growthDelta !== null ? `${stats.buddy.growthDelta >= 0 ? '+' : ''}${stats.buddy.growthDelta}%` : '—'}
                  </div>
                </div>
              </div>

              {/* Dual Graphs: Marks Growth vs Buddy + 5-Subject vs Buddy */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <DualLineGrowthChart
                  title={`Marks Growth Curve — ${myName} vs ${buddyName}`}
                  subtitle="Test #1 to latest mock percentage trajectory side-by-side"
                  points={headToHeadGrowthPoints}
                  primaryLabel={`${myName} %`}
                  secondaryLabel={`${buddyName} %`}
                  emptyText="Both students' mocks will plot side-by-side here as soon as tests are logged."
                />
                <SubjectDualBarChart
                  title={`5-Subject Head-to-Head — ${myName} vs ${buddyName}`}
                  subtitle="Average percentage across Physics, Maths, IOC, OC & PC"
                  seriesALabel={myName}
                  seriesBLabel={buddyName}
                  data={SUBJECT_META.map((m, idx) => ({
                    subject: m.key,
                    label: m.short,
                    aVal: stats.mine.subjectStats[idx].avgPct,
                    bVal: stats.buddy.subjectStats[idx].avgPct,
                  }))}
                />
              </div>

              {/* Comprehensive Tabular Comparison */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4 overflow-x-auto">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {myName} vs {buddyName} — Complete Exam &amp; Source Table
                  </h4>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    MAIN · ADVANCED · YEAR-WISE · TEST SERIES
                  </span>
                </div>

                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                      {[
                        'Track / Source',
                        `${myName} Mocks`,
                        `${myName} Avg %`,
                        `${myName} Acc`,
                        `${myName} Best`,
                        `${buddyName} Mocks`,
                        `${buddyName} Avg %`,
                        `${buddyName} Acc`,
                        `${buddyName} Best`,
                        'Edge',
                      ].map((h) => (
                        <th key={h} className="py-2 px-2 text-left font-semibold whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                    {[
                      { name: 'All Full Mocks', mList: myMocks, bList: buddyMocks },
                      { name: 'JEE Main', mList: stats.mine.mainList, bList: stats.buddy.mainList },
                      { name: 'JEE Advanced', mList: stats.mine.advList, bList: stats.buddy.advList },
                      { name: 'Year-Wise Official Papers', mList: stats.mine.yearwiseList, bList: stats.buddy.yearwiseList },
                      { name: 'Mock Test Series', mList: stats.mine.seriesList, bList: stats.buddy.seriesList },
                    ].map((row) => {
                      const mm = calcRowMetrics(row.mList);
                      const bm = calcRowMetrics(row.bList);
                      const edge =
                        mm.avgPct === null && bm.avgPct === null
                          ? 'Awaiting'
                          : (mm.avgPct ?? -1) > (bm.avgPct ?? -1)
                          ? `${myName} +${(mm.avgPct ?? 0) - (bm.avgPct ?? 0)}%`
                          : (bm.avgPct ?? -1) > (mm.avgPct ?? -1)
                          ? `${buddyName} +${(bm.avgPct ?? 0) - (mm.avgPct ?? 0)}%`
                          : 'Tied';
                      return (
                        <tr key={row.name}>
                          <td className="py-2.5 px-2 font-sans font-bold text-slate-900 dark:text-white">{row.name}</td>
                          <td className="py-2.5 px-2">{mm.n}</td>
                          <td className="py-2.5 px-2 font-bold text-[#3555e8]">{mm.avgPct !== null ? `${mm.avgPct}%` : '—'}</td>
                          <td className="py-2.5 px-2">{mm.acc !== null ? `${mm.acc}%` : '—'}</td>
                          <td className="py-2.5 px-2">{mm.best}</td>
                          <td className="py-2.5 px-2">{bm.n}</td>
                          <td className="py-2.5 px-2 font-bold text-emerald-600">{bm.avgPct !== null ? `${bm.avgPct}%` : '—'}</td>
                          <td className="py-2.5 px-2">{bm.acc !== null ? `${bm.acc}%` : '—'}</td>
                          <td className="py-2.5 px-2">{bm.best}</td>
                          <td className="py-2.5 px-2 font-sans font-semibold text-slate-600 dark:text-slate-300">{edge}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Subject-Wise Head-to-Head Table */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs overflow-x-auto space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Subject-Wise Head-to-Head Table ({myName} vs {buddyName})
                </h4>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                      {['Subject', `${myName} Avg %`, `${myName} Best %`, `${buddyName} Avg %`, `${buddyName} Best %`, 'Delta', 'Lead'].map((h) => (
                        <th key={h} className="py-2 px-2 text-left font-semibold whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                    {SUBJECT_META.map((m, idx) => {
                      const ms = stats.mine.subjectStats[idx];
                      const bs = stats.buddy.subjectStats[idx];
                      const delta = ms.avgPct !== null && bs.avgPct !== null ? ms.avgPct - bs.avgPct : null;
                      return (
                        <tr key={m.key}>
                          <td className="py-2.5 px-2 font-sans font-bold text-slate-900 dark:text-white">{m.label}</td>
                          <td className="py-2.5 px-2 font-bold text-[#3555e8]">{ms.avgPct !== null ? `${ms.avgPct}%` : '—'}</td>
                          <td className="py-2.5 px-2">{ms.bestPct !== null ? `${ms.bestPct}%` : '—'}</td>
                          <td className="py-2.5 px-2 font-bold text-emerald-600">{bs.avgPct !== null ? `${bs.avgPct}%` : '—'}</td>
                          <td className="py-2.5 px-2">{bs.bestPct !== null ? `${bs.bestPct}%` : '—'}</td>
                          <td
                            className={`py-2.5 px-2 font-bold ${
                              delta === null ? 'text-slate-400' : delta >= 0 ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {delta === null ? '—' : delta >= 0 ? `+${delta}%` : `${delta}%`}
                          </td>
                          <td className="py-2.5 px-2 font-sans text-slate-600 dark:text-slate-300">
                            {delta === null ? 'Awaiting data' : delta > 0 ? myName : delta < 0 ? buddyName : 'Tied'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* IMPORT OFFICIAL PAPER MODAL */}
      {showImportPaperModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleImportOfficialPaper}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Import Official Mock Paper PDF</h3>
              <button type="button" onClick={() => setShowImportPaperModal(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Exam</label>
                <select
                  value={impExam}
                  onChange={(e) => setImpExam(e.target.value as 'jee_main' | 'jee_advanced')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="jee_main">JEE Main</option>
                  <option value="jee_advanced">JEE Advanced</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Year</label>
                <input
                  type="number"
                  value={impYear}
                  onChange={(e) => setImpYear(Number(e.target.value) || 2026)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Shift / Paper</label>
                <input
                  value={impShift}
                  onChange={(e) => setImpShift(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Max Marks</label>
                <input
                  type="number"
                  value={impMaxMarks}
                  onChange={(e) => setImpMaxMarks(Number(e.target.value) || 300)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <input
              value={impTitle}
              onChange={(e) => setImpTitle(e.target.value)}
              placeholder="Custom paper title (optional)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <label className="block w-full p-3 text-center rounded-xl border border-dashed border-blue-300 bg-blue-50/40 text-[#3555e8] font-semibold cursor-pointer">
              {impFile ? impFile.name : 'Choose Official PDF File'}
              <input type="file" accept="application/pdf" onChange={(e) => setImpFile(e.target.files?.[0] || null)} className="hidden" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowImportPaperModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#3555e8] text-white font-semibold">
                Import Paper
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD MOCK TEST SERIES MODAL */}
      {showAddSeriesModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddSeries}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add Mock Test Series Paper</h3>
              <button type="button" onClick={() => setShowAddSeriesModal(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Series Name</label>
                <input
                  value={serName}
                  onChange={(e) => setSerName(e.target.value)}
                  placeholder="e.g., Allen Score / FIITJEE AITS"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Exam Track</label>
                <select
                  value={serExam}
                  onChange={(e) => setSerExam(e.target.value as 'jee_main' | 'jee_advanced')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="jee_main">JEE Main</option>
                  <option value="jee_advanced">JEE Advanced</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Test Title</label>
              <input
                value={serTitle}
                onChange={(e) => setSerTitle(e.target.value)}
                placeholder="e.g., Full Syllabus Test 03 (Paper 1)"
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Date</label>
                <input
                  type="date"
                  value={serDate}
                  onChange={(e) => setSerDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Max Marks</label>
                <input
                  type="number"
                  min={1}
                  value={serMaxMarks}
                  onChange={(e) => setSerMaxMarks(Number(e.target.value) || 300)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Duration (m)</label>
                <input
                  type="number"
                  min={15}
                  value={serDurationMin}
                  onChange={(e) => setSerDurationMin(Number(e.target.value) || 180)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <input
              value={serNotes}
              onChange={(e) => setSerNotes(e.target.value)}
              placeholder="Syllabus scope or notes (optional)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <label className="block w-full p-3 text-center rounded-xl border border-dashed border-blue-300 bg-blue-50/40 dark:bg-blue-950/20 text-[#3555e8] font-semibold cursor-pointer">
              {serFile ? `${serFile.name} (${(serFile.size / (1024 * 1024)).toFixed(2)} MB)` : 'Attach Test Series PDF (supports 500–1000+ pages)'}
              <input type="file" accept="application/pdf" onChange={(e) => setSerFile(e.target.files?.[0] || null)} className="hidden" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddSeriesModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#3555e8] text-white font-semibold">
                Save to Test Series
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DETAILED POST-MOCK ANALYSIS MODAL */}
      {analysisAttempt && (
        <DetailedAnalysisModal
          attempt={state.attempts.find((a) => a.id === analysisAttempt.id) || analysisAttempt}
          allMyAttempts={myMocks}
          allBuddyAttempts={buddyMocks}
          myName={myName}
          buddyName={buddyName}
          onClose={() => setAnalysisAttempt(null)}
          onQuickLogMistake={(title, subject) => {
            setMistakeForm((prev) => ({ ...prev, testTitle: title, subject }));
            setActiveTab('history');
          }}
        />
      )}

      {/* MANUAL FULL JEE CBT MOCK BUILDER MODAL */}
      {manualMockModal && (
        <ManualTestBuilderModal
          mode="full_mock"
          defaultMockTarget={manualMockModal.target}
          defaultExam={
            manualMockModal.defaultExam ||
            (seriesFilter === 'jee_advanced' ? 'jee_advanced' : 'jee_main')
          }
          chapters={activeChapters}
          initialData={manualMockModal.initialData}
          onSave={handleSaveManualMock}
          onClose={() => setManualMockModal(null)}
        />
      )}

      {/* PLAYABLE JEE CBT RUNNER FOR YEAR-WISE & CUSTOM SERIES FULL MOCKS */}
      {activeCbtMock && (
        <PracticeCbtRunner
          paper={activeCbtMock.paper}
          onOpenPdf={
            activeCbtMock.paper.pdfFileId
              ? () => openStoredPdf(activeCbtMock.paper.pdfFileId, activeCbtMock.paper.title)
              : undefined
          }
          onSubmitAttempt={(payload) => {
            const subjectBreakdown: Partial<Record<SubjectKey, { score: number; maxMarks: number }>> = {};
            const subKeys: SubjectKey[] = ['Physics', 'Maths', 'IOC', 'OC', 'PC'];
            for (const sub of subKeys) {
              const subQs = activeCbtMock.paper.questions.filter((q) => q.subject === sub);
              if (subQs.length > 0) {
                const subGraded = gradePracticeAttempt(subQs, payload.answers);
                subjectBreakdown[sub] = { score: subGraded.score, maxMarks: subGraded.maxMarks };
              }
            }

            // Auto-sync wrong & skipped questions from Year-wise / Custom CBT mock into Practice Mistake Notebook
            const gradedAll = gradePracticeAttempt(activeCbtMock.paper.questions, payload.answers);
            const mistakeItems: Array<{ question: UnifiedQuestion; reason: 'incorrect' | 'skipped' }> = [];
            activeCbtMock.paper.questions.forEach((q, idx) => {
              const row = gradedAll.perQuestion[idx];
              if (!row || row.status === 'correct') return;
              const pSub = mapSubjectKeyToPracticeSubject(q.subject);
              const isInt = q.type === 'integer' || q.type === 'numerical' || q.type === 'matrix_match';
              mistakeItems.push({
                reason: row.status === 'wrong' ? 'incorrect' : 'skipped',
                question: {
                  id: `${activeCbtMock.sourceType === 'yearwise' ? 'yearwise_paper' : 'rankers_series'}::${
                    activeCbtMock.sourcePaperId || activeCbtMock.paper.id
                  }::q${q.qNo}`,
                  dedupeHash: computeQuestionHash(q.prompt || `${activeCbtMock.paper.id}_q${q.qNo}`),
                  source: activeCbtMock.sourceType === 'yearwise' ? 'yearwise_paper' : 'rankers_series',
                  sourceId: activeCbtMock.sourcePaperId || activeCbtMock.paper.id,
                  sourceLabel: `${activeCbtMock.paper.title} · Q${q.qNo}`,
                  examLevel: activeCbtMock.exam,
                  year: activeCbtMock.year,
                  subject: pSub,
                  subSubject: q.subject,
                  chapterName: `Full Syllabus (${pSub})`,
                  hasVerifiedChapter: false,
                  difficulty: 'Untagged',
                  type: isInt ? 'integer_type' : 'single_correct_mcq',
                  questionText: q.prompt,
                  diagramDataUrl: q.diagramDataUrl,
                  options:
                    !isInt && q.options
                      ? q.options.slice(0, 4).map((txt, i) => ({
                          label: (['A', 'B', 'C', 'D'][i] || 'A') as 'A' | 'B' | 'C' | 'D',
                          optionNumber: (i + 1) as 1 | 2 | 3 | 4,
                          text: txt,
                        }))
                      : undefined,
                  correctOption:
                    typeof q.correctOptionIndex === 'number'
                      ? ((q.correctOptionIndex + 1) as 1 | 2 | 3 | 4)
                      : undefined,
                  correctInteger: q.correctInteger ?? (isInt ? q.answerRaw : undefined),
                  answerVerified: Boolean(q.answerVerified),
                  solution: q.solution,
                },
              });
            });
            if (mistakeItems.length > 0) {
              void recordMistakesIntoPracticeStore({
                studentId: myId,
                sourceContext: 'mock_test',
                sourceTestName: activeCbtMock.paper.title,
                items: mistakeItems,
              });
            }

            return saveTestAttempt({
              kind: 'full_mock',
              exam: activeCbtMock.exam,
              sourceType: activeCbtMock.sourceType,
              year: activeCbtMock.year,
              paperId: activeCbtMock.sourcePaperId,
              title: activeCbtMock.paper.title,
              subject: 'Full Syllabus',
              score: payload.score,
              maxMarks: payload.maxMarks,
              correct: payload.correct,
              wrong: payload.wrong,
              unattempted: payload.unattempted,
              accuracy: payload.accuracy,
              durationSec: payload.durationSec,
              answers: payload.answers,
              subjectBreakdown: Object.keys(subjectBreakdown).length > 0 ? subjectBreakdown : undefined,
              shareWithBuddy: true,
            });
          }}
          onOpenAiAnalysis={(attempt) => {
            setActiveCbtMock(null);
            setAnalysisAttempt(attempt);
          }}
          onClose={() => setActiveCbtMock(null)}
        />
      )}

      {/* DIRECT RETRY WRONG QUESTIONS RUNNER INSIDE MOCK TEST (Kept Strictly in Mock Test Mistake Notebook) */}
      {retrySnapshot && (
        <UnifiedPracticeRunner
          studentId={myId}
          snapshot={retrySnapshot}
          bookmarkedIds={bookmarkedIds}
          personalNotes={practice.store.personalNotes}
          onSaveAttemptProgress={practice.upsertAttempt}
          onCompleteAttempt={(attempt, wrongAndSkipped) => {
            practice.upsertAttempt(attempt);
            if (wrongAndSkipped.length > 0) {
              practice.addOrUpdateMistakes('mock_test', attempt.title, wrongAndSkipped);
            }
          }}
          onToggleBookmark={practice.toggleBookmark}
          onSavePersonalNote={practice.setPersonalNote}
          onReportQuestion={practice.reportQuestion}
          onRateSpacedRevision={practice.scheduleRevision}
          onRetryWrongQuestions={launchRetryWrongSnapshot}
          onClose={() => setRetrySnapshot(null)}
          onToast={showToast}
        />
      )}

      {/* IN-APP 1000-PAGE PDF READER MODAL */}
      {viewerPdf && (
        <PdfBookReader
          title={viewerPdf.title}
          subtitle={viewerPdf.subtitle}
          blob={viewerPdf.blob}
          onClose={() => setViewerPdf(null)}
        />
      )}

      {/* REOPEN JEE RANKERS RESULT & 75-QUESTION SOLUTIONS FROM FULL MOCK HISTORY */}
      {rankersHistoryReview && (
        <RankersResultReviewModal
          test={rankersHistoryReview.test}
          attempt={rankersHistoryReview.attempt}
          onRetake={() => {
            setRankersHistoryReview(null);
            setActiveTab('series');
            setSeriesFilter('jee_main');
          }}
          onClose={() => setRankersHistoryReview(null)}
        />
      )}
    </div>
  );
};
