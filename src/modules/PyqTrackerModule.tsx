import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookMarked,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getStudentChapters } from '../lib/analytics';
import { PriorityLevel, SubjectKey, SyllabusChapterDef } from '../types';

const ADV_YEARS = Array.from({ length: 48 }, (_, i) => 2026 - i); // 2026..1979
const MAIN_YEARS = Array.from({ length: 11 }, (_, i) => 2026 - i); // 2026..2016

function prioClass(p: PriorityLevel) {
  if (p === 'High') return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800';
  if (p === 'Medium') return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
  return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
}

export const PyqTrackerModule: React.FC = () => {
  const {
    state,
    currentStudentId,
    currentStudent,
    updateChapterProgress,
    logPyqYear,
    saveTestAttempt,
    addWrongQuestion,
    toggleWrongQuestionRevised,
    deleteWrongQuestion,
    deepLink,
    navigateWithContext,
    clearDeepLink,
  } = useApp();

  const myId = currentStudentId || 'riman';
  const allChapters = useMemo(() => getStudentChapters(state, myId), [state, myId]);
  const progressMap = currentStudent?.syllabusProgress || {};
  const pyqLogs = currentStudent?.pyqLogs || [];
  const wrongQuestions = currentStudent?.wrongQuestions || [];

  // Include BOTH chapter_mock AND chapter-tagged practice_cbt results directly in Chapter-Wise Mock Test
  const chapterMocks = useMemo(
    () =>
      state.attempts.filter(
        (a) => a.studentId === myId && (a.kind === 'chapter_mock' || (a.kind === 'practice_cbt' && Boolean(a.chapterId)))
      ),
    [state.attempts, myId]
  );

  const [activeTab, setActiveTab] = useState<'yearwise' | 'chapter_mock' | 'wrong_notebook'>('yearwise');
  const [subjectFilter, setSubjectFilter] = useState<'All' | SubjectKey>('All');
  const [starredOnly, setStarredOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedYearsId, setExpandedYearsId] = useState<string | null>(null);
  const [expandedSavedMocksId, setExpandedSavedMocksId] = useState<string | null>(null);

  useEffect(() => {
    if (deepLink?.targetNav === 'pyq') {
      if (deepLink.tab === 'yearwise' || deepLink.tab === 'chapter_mock' || deepLink.tab === 'wrong_notebook') {
        setActiveTab(deepLink.tab);
      }
      if (deepLink.subject) setSubjectFilter(deepLink.subject);
      if (deepLink.chapterId) {
        setExpandedYearsId(deepLink.chapterId);
        setExpandedSavedMocksId(deepLink.chapterId);
      }
      clearDeepLink();
    }
  }, [deepLink, clearDeepLink]);

  // Log Year-Wise PYQ Modal
  const [pyqModal, setPyqModal] = useState<{ open: boolean; chapter?: SyllabusChapterDef; exam: 'jee_main' | 'jee_advanced'; year: number }>({
    open: false,
    exam: 'jee_main',
    year: 2026,
  });
  const [pyqSolved, setPyqSolved] = useState(10);
  const [pyqCorrect, setPyqCorrect] = useState(8);

  // Save Chapter Mock Modal
  const [mockModal, setMockModal] = useState<{ open: boolean; chapter?: SyllabusChapterDef }>({ open: false });
  const [mockForm, setMockForm] = useState({
    exam: 'jee_main' as 'jee_main' | 'jee_advanced',
    totalQs: 25,
    timeMin: 60,
    correct: 0,
    wrong: 0,
    score: 0,
    maxMarks: 100,
    takeaways: '',
  });

  // Wrong Question Form
  const [wqForm, setWqForm] = useState({
    subject: 'Physics' as SubjectKey,
    chapterName: '',
    exam: 'jee_main' as 'jee_main' | 'jee_advanced',
    year: 2025,
    questionRef: '',
    mistakeSummary: '',
    correctionNote: '',
  });

  const subjectCounts = useMemo(() => {
    const c: Record<'All' | SubjectKey, number> = { All: allChapters.length, Physics: 0, Maths: 0, IOC: 0, OC: 0, PC: 0 };
    allChapters.forEach((ch) => (c[ch.subject] += 1));
    return c;
  }, [allChapters]);

  const starredCount = useMemo(
    () => allChapters.filter((c) => progressMap[c.id]?.starred).length,
    [allChapters, progressMap]
  );

  const filteredChapters = useMemo(() => {
    return allChapters.filter((ch) => {
      if (subjectFilter !== 'All' && ch.subject !== subjectFilter) return false;
      if (starredOnly && !progressMap[ch.id]?.starred) return false;
      if (searchQuery.trim() && !ch.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [allChapters, subjectFilter, starredOnly, searchQuery, progressMap]);

  const openPyqLogModal = (chapter: SyllabusChapterDef, exam: 'jee_main' | 'jee_advanced' = 'jee_main', year = 2026) => {
    setPyqSolved(10);
    setPyqCorrect(8);
    setPyqModal({ open: true, chapter, exam, year });
  };

  const handleSavePyqLog = (e: React.FormEvent) => {
    e.preventDefault();
    const ch = pyqModal.chapter;
    if (!ch) return;
    const safeSolved = Math.max(0, pyqSolved);
    const safeCorrect = Math.min(safeSolved, Math.max(0, pyqCorrect));
    logPyqYear({
      exam: pyqModal.exam,
      year: pyqModal.year,
      subject: ch.subject,
      chapterId: ch.id,
      solved: safeSolved,
      correct: safeCorrect,
      note: ch.name,
    });
    updateChapterProgress(ch.id, (prev) => {
      if (pyqModal.exam === 'jee_main') {
        return {
          ...prev,
          mainPyqSolved: (prev.mainPyqSolved || 0) + safeSolved,
          mainPyqYears: Array.from(new Set([...(prev.mainPyqYears || []), pyqModal.year])),
        };
      }
      return {
        ...prev,
        advPyqSolved: (prev.advPyqSolved || 0) + safeSolved,
        advPyqYears: Array.from(new Set([...(prev.advPyqYears || []), pyqModal.year])),
      };
    });
    setPyqModal({ open: false, exam: 'jee_main', year: 2026 });
  };

  const handleSaveChapterMock = (e: React.FormEvent) => {
    e.preventDefault();
    const ch = mockModal.chapter;
    if (!ch) return;
    const attempted = mockForm.correct + mockForm.wrong;
    const unattempted = Math.max(0, mockForm.totalQs - attempted);
    const accuracy = attempted > 0 ? Math.round((mockForm.correct / attempted) * 100) : 0;
    saveTestAttempt({
      kind: 'chapter_mock',
      exam: mockForm.exam,
      title: `${ch.name} (${mockForm.exam === 'jee_main' ? 'JEE Main' : 'JEE Adv'} Chapter Mock)`,
      subject: ch.subject,
      chapterId: ch.id,
      chapterName: ch.name,
      score: mockForm.score,
      maxMarks: Math.max(1, mockForm.maxMarks),
      correct: mockForm.correct,
      wrong: mockForm.wrong,
      unattempted,
      accuracy,
      durationSec: mockForm.timeMin * 60,
      shareWithBuddy: true,
    });
    updateChapterProgress(ch.id, (prev) => ({
      ...prev,
      chapterMockDone: true,
      chapterMockScore: mockForm.score,
    }));
    setMockModal({ open: false });
  };

  const handleAddWrongQ = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wqForm.questionRef.trim() || !wqForm.mistakeSummary.trim()) return;
    addWrongQuestion({ ...wqForm, revised: false });
    setWqForm({ ...wqForm, questionRef: '', mistakeSummary: '', correctionNote: '' });
  };

  return (
    <div className="space-y-4">
      {/* TOP UNIFIED WHITE CARD */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-slate-900 dark:text-white">PYQ Tracker</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chapter-level JEE Main (2016–2026) &amp; JEE Advanced (1979–2026) Archive Tracker
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <button
                onClick={() => setActiveTab('yearwise')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'yearwise'
                    ? 'bg-[#3555e8] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Year-Wise Tracker (1979–2026)
              </button>
              <button
                onClick={() => setActiveTab('chapter_mock')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'chapter_mock'
                    ? 'bg-[#3555e8] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Chapter-Wise Mock Test ({chapterMocks.length})
              </button>
            </div>
            <button
              onClick={() => setActiveTab(activeTab === 'wrong_notebook' ? 'yearwise' : 'wrong_notebook')}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                activeTab === 'wrong_notebook'
                  ? 'bg-rose-600 border-rose-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
              }`}
            >
              <BookMarked className="w-3.5 h-3.5" />
              Wrong Qs ({wrongQuestions.length})
            </button>
          </div>
        </div>

        {/* Subject Pills + All / Starred */}
        {activeTab !== 'wrong_notebook' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['All', 'Physics', 'Maths', 'IOC', 'OC', 'PC'] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setSubjectFilter(s)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      subjectFilter === s
                        ? 'bg-[#3555e8] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {s === 'All' ? `All Subjects (${subjectCounts.All})` : `${s} (${subjectCounts[s]})`}
                  </button>
                ))}
              </div>
              <div className="inline-flex gap-1.5">
                <button
                  onClick={() => setStarredOnly(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    !starredOnly ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                  }`}
                >
                  All Chapters
                </button>
                <button
                  onClick={() => setStarredOnly(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                    starredOnly ? 'bg-amber-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                  Starred ({starredCount})
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chapter name..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 text-xs"
              />
            </div>
          </>
        )}
      </div>

      {/* TAB 1: YEAR-WISE TRACKER (1979–2026) PER CHAPTER */}
      {activeTab === 'yearwise' && (
        <div className="space-y-3">
          {filteredChapters.map((ch, idx) => {
            const p = progressMap[ch.id];
            const advYears = p?.advPyqYears || [];
            const mainYears = p?.mainPyqYears || [];
            const chLogs = pyqLogs.filter((l) => l.chapterId === ch.id || (l.note === ch.name && l.subject === ch.subject));
            const mainSolved = chLogs.filter((l) => l.exam === 'jee_main').reduce((a, b) => a + b.solved, 0) || p?.mainPyqSolved || 0;
            const mainCorrect = chLogs.filter((l) => l.exam === 'jee_main').reduce((a, b) => a + b.correct, 0);
            const advSolved = chLogs.filter((l) => l.exam === 'jee_advanced').reduce((a, b) => a + b.solved, 0) || p?.advPyqSolved || 0;
            const advCorrect = chLogs.filter((l) => l.exam === 'jee_advanced').reduce((a, b) => a + b.correct, 0);
            const isOpen = expandedYearsId === ch.id;

            return (
              <div
                key={ch.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[11px] font-bold text-slate-500">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <button
                        onClick={() => updateChapterProgress(ch.id, (prev) => ({ ...prev, starred: !prev.starred }))}
                        className="text-slate-400 hover:text-amber-500"
                      >
                        <Star className={`w-3.5 h-3.5 ${p?.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>
                      <span className="font-semibold text-[#3555e8]">{ch.subject}</span>
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${prioClass(ch.mainPriority)}`}>
                        Main: {ch.mainPriority}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${prioClass(ch.advPriority)}`}>
                        Adv: {ch.advPriority}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1.5">{ch.name}</h3>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Adv (1979–2026): <strong className="text-slate-700 dark:text-slate-200">{advYears.length}/48 yrs</strong> · Main (2016–2026):{' '}
                      <strong className="text-slate-700 dark:text-slate-200">{mainYears.length}/11 yrs</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => navigateWithContext({ targetNav: 'syllabus', tab: 'chapters', subject: ch.subject, chapterId: ch.id })}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 hover:bg-slate-50"
                      title="Open linked Main/Adv PYQ slots in Syllabus"
                    >
                      Syllabus Slot <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => navigateWithContext({ targetNav: 'practice', tab: 'pyq_sheet', subject: ch.subject, chapterId: ch.id })}
                      className="px-2.5 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30 text-xs font-semibold text-[#3555e8] inline-flex items-center gap-1 hover:bg-blue-100/60"
                      title="Open linked PYQ Practice Sheet in Practice"
                    >
                      PYQ Sheet <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setExpandedYearsId(isOpen ? null : ch.id)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 hover:bg-slate-50"
                    >
                      {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      All Years (1979–2026)
                    </button>
                    <button
                      onClick={() => openPyqLogModal(ch, 'jee_main', 2026)}
                      className="px-3 py-1.5 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      Log Year-Wise PYQ ({advYears.length + mainYears.length} yrs)
                    </button>
                  </div>
                </div>

                {/* Two Inline Summary Boxes (Live-Synced with Syllabus & PYQ Practice Sheets) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/50 flex items-center justify-between gap-2">
                    <span className="font-bold text-[#3555e8]">JEE Main PYQ · Syllabus Sync</span>
                    <span className="font-mono text-slate-700 dark:text-slate-200">
                      Solved: <strong>{mainSolved}/{ch.mainPyqTarget}</strong> · Correct: <strong>{mainCorrect}</strong>
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/50 flex items-center justify-between gap-2">
                    <span className="font-bold text-indigo-700 dark:text-indigo-400">JEE Advanced PYQ · Syllabus Sync</span>
                    <span className="font-mono text-slate-700 dark:text-slate-200">
                      Solved: <strong>{advSolved}/{ch.advPyqTarget}</strong> · Correct: <strong>{advCorrect}</strong>
                    </span>
                  </div>
                </div>

                {/* Expandable 48-Year Adv Grid + 11-Year Main Grid */}
                {isOpen && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-4">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wide text-indigo-600 mb-2">
                        JEE Advanced (1979–2026 · 48 Years) — Click any year to log
                      </div>
                      <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5">
                        {ADV_YEARS.map((yr) => {
                          const done = advYears.includes(yr);
                          return (
                            <button
                              key={yr}
                              onClick={() => openPyqLogModal(ch, 'jee_advanced', yr)}
                              className={`py-1.5 rounded-lg border text-[11px] font-mono font-semibold transition-all ${
                                done
                                  ? 'bg-indigo-600 border-indigo-600 text-white'
                                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
                              }`}
                            >
                              {yr}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wide text-[#3555e8] mb-2">
                        JEE Main (2016–2026 · 11 Years) — Click any year to log
                      </div>
                      <div className="grid grid-cols-6 sm:grid-cols-11 gap-1.5">
                        {MAIN_YEARS.map((yr) => {
                          const done = mainYears.includes(yr);
                          return (
                            <button
                              key={yr}
                              onClick={() => openPyqLogModal(ch, 'jee_main', yr)}
                              className={`py-1.5 rounded-lg border text-[11px] font-mono font-semibold transition-all ${
                                done
                                  ? 'bg-[#3555e8] border-[#3555e8] text-white'
                                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#3555e8]'
                              }`}
                            >
                              {yr}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: CHAPTER-WISE MOCK TEST */}
      {activeTab === 'chapter_mock' && (
        <div className="space-y-3">
          <div className="px-4 py-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-200">
            <strong>Synced with Practice CBT:</strong> Chapter-wise mock results saved here automatically update your Syllabus completion, Preparation Meter, and Practice analytics.
          </div>

          {filteredChapters.map((ch, idx) => {
            const myMocks = chapterMocks.filter((a) => a.chapterId === ch.id);
            const linkedPapers = state.practicePapers.filter((pp) => pp.chapterId === ch.id || pp.subject === ch.subject).length;
            const best = myMocks.length > 0 ? Math.max(...myMocks.map((m) => Math.round((m.score / Math.max(1, m.maxMarks)) * 100))) : null;
            const latest = myMocks.length > 0 ? `${myMocks[0].score}/${myMocks[0].maxMarks}` : '—';
            const avg =
              myMocks.length > 0
                ? `${Math.round(myMocks.reduce((a, m) => a + (m.score / Math.max(1, m.maxMarks)) * 100, 0) / myMocks.length)}%`
                : '—';
            const acc =
              myMocks.length > 0
                ? `${Math.round(myMocks.reduce((a, m) => a + m.accuracy, 0) / myMocks.length)}%`
                : '—';

            return (
              <div
                key={ch.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[11px] font-bold text-slate-500">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white text-sm">{ch.name}</span>
                      <span className="font-semibold text-[#3555e8]">{ch.subject}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-2.5">
                      <button
                        onClick={() => {
                          setMockForm({
                            exam: 'jee_main',
                            totalQs: 25,
                            timeMin: 60,
                            correct: 0,
                            wrong: 0,
                            score: 0,
                            maxMarks: 100,
                            takeaways: '',
                          });
                          setMockModal({ open: true, chapter: ch });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold"
                      >
                        Save Mock Result
                      </button>
                      <button
                        onClick={() => setExpandedSavedMocksId(expandedSavedMocksId === ch.id ? null : ch.id)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                      >
                        View Saved Mocks ({myMocks.length})
                      </button>
                      <button
                        onClick={() => navigateWithContext({ targetNav: 'practice', subject: ch.subject, chapterId: ch.id })}
                        className="px-3 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30 text-xs font-semibold text-[#3555e8] hover:bg-blue-100/60 inline-flex items-center gap-1"
                      >
                        Practice Tests <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => navigateWithContext({ targetNav: 'syllabus', tab: 'chapters', subject: ch.subject, chapterId: ch.id })}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 inline-flex items-center gap-1"
                      >
                        Syllabus <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                    <div>Attempts: <strong className="text-slate-900 dark:text-white">{myMocks.length}</strong></div>
                    <div>Best: <strong className="text-slate-900 dark:text-white">{best !== null ? `${best}%` : '—'}</strong></div>
                    <div>Latest: <strong className="text-slate-900 dark:text-white">{latest}</strong></div>
                    <div>Avg: <strong className="text-slate-900 dark:text-white">{avg}</strong></div>
                    <div>Accuracy: <strong className="text-slate-900 dark:text-white">{acc}</strong></div>
                    <div>Linked Papers: <strong className="text-slate-900 dark:text-white">{linkedPapers}</strong></div>
                  </div>
                </div>

                {expandedSavedMocksId === ch.id && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    {myMocks.length === 0 ? (
                      <div className="text-xs text-slate-400">No saved chapter mocks yet for {ch.name}.</div>
                    ) : (
                      myMocks.map((m) => (
                        <div key={m.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {m.studyDayIST} · {m.kind === 'practice_cbt' ? 'Practice Test (Auto-Synced)' : m.exam === 'jee_main' ? 'JEE Main' : 'JEE Adv'} · {m.title}
                          </span>
                          <span className="font-mono font-bold text-[#3555e8]">
                            {m.score}/{m.maxMarks} ({m.accuracy}% acc)
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: WRONG-QUESTION NOTEBOOK */}
      {activeTab === 'wrong_notebook' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleAddWrongQ}
            className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3 text-xs h-fit"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Log Wrong / Tricky PYQ</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={wqForm.subject}
                onChange={(e) => setWqForm({ ...wqForm, subject: e.target.value as SubjectKey })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {(['Physics', 'Maths', 'IOC', 'OC', 'PC'] as SubjectKey[]).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input
                type="number"
                value={wqForm.year}
                onChange={(e) => setWqForm({ ...wqForm, year: Number(e.target.value) || 2025 })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <input
              value={wqForm.chapterName}
              onChange={(e) => setWqForm({ ...wqForm, chapterName: e.target.value })}
              placeholder="Chapter name"
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <input
              value={wqForm.questionRef}
              onChange={(e) => setWqForm({ ...wqForm, questionRef: e.target.value })}
              placeholder="Question reference (e.g. JEE Main 2024 Shift 1 Q14)"
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <textarea
              rows={2}
              value={wqForm.mistakeSummary}
              onChange={(e) => setWqForm({ ...wqForm, mistakeSummary: e.target.value })}
              placeholder="What went wrong?"
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <textarea
              rows={2}
              value={wqForm.correctionNote}
              onChange={(e) => setWqForm({ ...wqForm, correctionNote: e.target.value })}
              placeholder="Correct concept / formula"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#3555e8] text-white font-semibold inline-flex items-center justify-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              Save to Notebook
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Saved Wrong Questions ({wrongQuestions.length})
            </h3>
            {wrongQuestions.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No wrong PYQs saved yet. Log mistakes here to revise before mocks.
              </div>
            ) : (
              wrongQuestions.map((w) => (
                <div key={w.id} className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-slate-900 dark:text-white">
                      [{w.subject}] {w.chapterName} · {w.questionRef}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleWrongQuestionRevised(w.id)}
                        className={`px-2 py-0.5 rounded-md font-semibold inline-flex items-center gap-1 ${
                          w.revised ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {w.revised && <Check className="w-3 h-3" />}
                        {w.revised ? 'Revised' : 'Mark Revised'}
                      </button>
                      <button onClick={() => deleteWrongQuestion(w.id)} className="text-slate-400 hover:text-rose-600">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-rose-600 dark:text-rose-400">Mistake: {w.mistakeSummary}</p>
                  {w.correctionNote && <p className="text-emerald-700 dark:text-emerald-400">Fix: {w.correctionNote}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* MODAL 1: LOG YEAR-WISE PYQ */}
      {pyqModal.open && pyqModal.chapter && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSavePyqLog}
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Log Year-Wise PYQ</h3>
                <p className="text-[11px] text-slate-500">{pyqModal.chapter.name}</p>
              </div>
              <button type="button" onClick={() => setPyqModal({ open: false, exam: 'jee_main', year: 2026 })} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Exam</label>
                <select
                  value={pyqModal.exam}
                  onChange={(e) => setPyqModal({ ...pyqModal, exam: e.target.value as 'jee_main' | 'jee_advanced' })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="jee_main">JEE Main</option>
                  <option value="jee_advanced">JEE Advanced</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Year</label>
                <select
                  value={pyqModal.year}
                  onChange={(e) => setPyqModal({ ...pyqModal, year: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {(pyqModal.exam === 'jee_main' ? MAIN_YEARS : ADV_YEARS).map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Questions Solved</label>
                <input
                  type="number"
                  min={1}
                  value={pyqSolved}
                  onChange={(e) => setPyqSolved(Math.max(1, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Questions Correct</label>
                <input
                  type="number"
                  min={0}
                  max={pyqSolved}
                  value={pyqCorrect}
                  onChange={(e) => setPyqCorrect(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPyqModal({ open: false, exam: 'jee_main', year: 2026 })} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#3555e8] text-white font-semibold">
                Save PYQ Log
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2: SAVE CHAPTER MOCK RESULT */}
      {mockModal.open && mockModal.chapter && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveChapterMock}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Save Chapter Mock Result</h3>
                <p className="text-[11px] text-slate-500">{mockModal.chapter.name}</p>
              </div>
              <button type="button" onClick={() => setMockModal({ open: false })} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Exam Track</label>
                <select
                  value={mockForm.exam}
                  onChange={(e) => setMockForm({ ...mockForm, exam: e.target.value as 'jee_main' | 'jee_advanced' })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="jee_main">JEE Main</option>
                  <option value="jee_advanced">JEE Advanced</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Total Questions</label>
                <input
                  type="number"
                  value={mockForm.totalQs}
                  onChange={(e) => setMockForm({ ...mockForm, totalQs: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Time Taken (min)</label>
                <input
                  type="number"
                  value={mockForm.timeMin}
                  onChange={(e) => setMockForm({ ...mockForm, timeMin: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Max Marks</label>
                <input
                  type="number"
                  value={mockForm.maxMarks}
                  onChange={(e) => setMockForm({ ...mockForm, maxMarks: Number(e.target.value) || 100 })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Correct</label>
                <input
                  type="number"
                  value={mockForm.correct}
                  onChange={(e) => {
                    const c = Math.max(0, Number(e.target.value) || 0);
                    setMockForm({ ...mockForm, correct: c, score: c * 4 - mockForm.wrong });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Wrong</label>
                <input
                  type="number"
                  value={mockForm.wrong}
                  onChange={(e) => {
                    const w = Math.max(0, Number(e.target.value) || 0);
                    setMockForm({ ...mockForm, wrong: w, score: mockForm.correct * 4 - w });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-600 mb-1">Score Obtained</label>
                <input
                  type="number"
                  value={mockForm.score}
                  onChange={(e) => setMockForm({ ...mockForm, score: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setMockModal({ open: false })} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#3555e8] text-white font-semibold">
                Save Result
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
