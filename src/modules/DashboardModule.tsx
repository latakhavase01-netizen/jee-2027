import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  Flame,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildCombinedMonthlyRecordCsv,
  buildMonthlyRecordCsv,
  computeMonthlyDailyRecord,
  computePreparationMeter,
  computeRoyalTrophies,
  computeStudyStreak,
  computeSubjectStats,
  formatHoursCell,
  getStudentChapters,
} from '../lib/analytics';
import {
  formatDurationHM,
  getCountdownParts,
  getMonthKeyFromStudyDay,
  getStudyDayIST,
} from '../lib/istTime';
import { SubjectKey } from '../types';

const SUBJECT_CARDS: Array<{
  key: SubjectKey;
  code: string;
  title: string;
  image: string;
  barColor: string;
}> = [
  { key: 'Physics', code: 'PHY', title: 'Physics', image: '/src/assets/images/subject_physics_1796930832168.jpg', barColor: 'bg-[#3555e8]' },
  { key: 'Maths', code: 'MATH', title: 'Mathematics', image: '/src/assets/images/subject_maths_1796930792540.jpg', barColor: 'bg-indigo-400' },
  { key: 'IOC', code: 'I.CHEM', title: 'Inorganic Chemistry', image: '/src/assets/images/subject_inorganic_1796930790156.jpg', barColor: 'bg-emerald-400' },
  { key: 'OC', code: 'O.CHEM', title: 'Organic Chemistry', image: '/src/assets/images/subject_organic_1796930791915.jpg', barColor: 'bg-amber-400' },
  { key: 'PC', code: 'P.CHEM', title: 'Physical Chemistry', image: '/src/assets/images/subject_physical_1796930848788.jpg', barColor: 'bg-cyan-400' },
];

const DAILY_THOUGHTS = [
  {
    quote: 'Small daily improvements in fundamentals compound into extraordinary IIT ranks.',
    author: 'IIT-JEE Preparation Ethos',
  },
  {
    quote: 'Master one concept cleanly every day; JEE Advanced rewards depth over haste.',
    author: 'IIT-JEE Preparation Ethos',
  },
  {
    quote: 'Revision turns fleeting familiarity into exam-hall speed and accuracy.',
    author: 'IIT-JEE Preparation Ethos',
  },
  {
    quote: 'Consistency on quiet days builds the margin on exam day.',
    author: 'IIT-JEE Preparation Ethos',
  },
];

export const DashboardModule: React.FC<{
  onSelectSubjectInSyllabus?: (sub: SubjectKey) => void;
}> = ({ onSelectSubjectInSyllabus }) => {
  const {
    state,
    currentStudentId,
    buddyStudentId,
    currentStudent,
    buddyStudent,
    setActiveNav,
    updateWorkspace,
    resetTrophyChampionship,
    addChecklistItem,
    toggleChecklistItem,
    deleteChecklistItem,
    postDailyQuote,
    deleteDailyQuote,
    saveMonthlyCsvArchive,
    importMonthlyCsv,
    showToast,
  } = useApp();

  const [nowMs, setNowMs] = useState(Date.now());
  const [prepTrack, setPrepTrack] = useState<'main' | 'advanced'>('main');
  const [recordMonth, setRecordMonth] = useState<string>('2026-12');
  const [recordView, setRecordView] = useState<'combined' | 'me' | 'sb'>('combined');
  const [checklistText, setChecklistText] = useState('');
  const [quoteText, setQuoteText] = useState('');

  // Modals
  const [showDreamModal, setShowDreamModal] = useState(false);
  const [showDatesModal, setShowDatesModal] = useState(false);
  const [showTrophyModal, setShowTrophyModal] = useState(false);
  const [showBreakdownModal, setShowBreakdownModal] = useState(false);

  const [dreamForm, setDreamForm] = useState(state.workspace);
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const todayIST = getStudyDayIST();
  const currentMonthKey = getMonthKeyFromStudyDay(todayIST);
  const myId = currentStudentId || 'riman';
  const buddyId = buddyStudentId || 'annu';
  const myName = currentStudent?.profile.displayName || 'Riman';
  const buddyName = currentStudent?.profile.buddyNickname || 'Study Buddy';

  const mainCountdown = useMemo(() => getCountdownParts(state.workspace.jeeMainDate), [state.workspace.jeeMainDate, nowMs]);
  const advCountdown = useMemo(() => getCountdownParts(state.workspace.jeeAdvDate), [state.workspace.jeeAdvDate, nowMs]);

  const myMeter = useMemo(() => computePreparationMeter(state, myId, prepTrack), [state, myId, prepTrack]);
  const buddyMeter = useMemo(() => computePreparationMeter(state, buddyId, prepTrack), [state, buddyId, prepTrack]);

  const myStreak = useMemo(() => computeStudyStreak(state.sessions, myId), [state.sessions, myId]);
  const buddyStreak = useMemo(() => computeStudyStreak(state.sessions, buddyId), [state.sessions, buddyId]);

  const myTodaySec = useMemo(
    () => state.sessions.filter((s) => s.studentId === myId && s.studyDayIST === todayIST).reduce((a, b) => a + b.durationSec, 0),
    [state.sessions, myId, todayIST]
  );
  const buddyTodaySec = useMemo(
    () => state.sessions.filter((s) => s.studentId === buddyId && s.studyDayIST === todayIST).reduce((a, b) => a + b.durationSec, 0),
    [state.sessions, buddyId, todayIST]
  );

  const trophies = useMemo(() => computeRoyalTrophies(state), [state]);
  const subjectStats = useMemo(() => computeSubjectStats(state, myId), [state, myId]);

  // Thought of the day deterministic from IST study day
  const dailyThought = useMemo(() => {
    const dayNum = parseInt(todayIST.replace(/-/g, ''), 10) || 1;
    return DAILY_THOUGHTS[dayNum % DAILY_THOUGHTS.length];
  }, [todayIST]);

  const myTodayQuote = state.quotes.find((q) => q.studentId === myId && q.studyDayIST === todayIST);
  const buddyTodayQuote = state.quotes.find((q) => q.studentId === buddyId && q.studyDayIST === todayIST);

  // Daily Checklist
  const todayChecklist = useMemo(
    () => (currentStudent?.checklist || []).filter((c) => c.studyDayIST === todayIST),
    [currentStudent?.checklist, todayIST]
  );
  const checklistDoneCount = todayChecklist.filter((c) => c.done).length;

  // Daily & Monthly Comparisons
  const myChapters = useMemo(() => getStudentChapters(state, myId), [state, myId]);
  const buddyChapters = useMemo(() => getStudentChapters(state, buddyId), [state, buddyId]);

  const myDailyStats = useMemo(() => {
    const daySessions = state.sessions.filter((s) => s.studentId === myId && s.studyDayIST === todayIST);
    const pyqs = (currentStudent?.pyqLogs || []).filter((l) => l.studyDayIST === todayIST).reduce((a, b) => a + b.solved, 0);
    const mocks = state.attempts.filter((a) => a.studentId === myId && a.studyDayIST === todayIST && a.kind !== 'practice_cbt').length;
    const revDone = Object.values(currentStudent?.syllabusProgress || {}).reduce(
      (acc, p) => acc + (p.revisions || []).filter((r) => r.completed && r.completedDate === todayIST).length,
      0
    );
    return {
      studySec: daySessions.reduce((a, b) => a + b.durationSec, 0),
      lectures: daySessions.filter((s) => s.activity === 'Lecture').length,
      dpps: daySessions.filter((s) => s.activity === 'Practice').length,
      pyqs,
      revisions: revDone,
      mocks,
    };
  }, [state.sessions, state.attempts, currentStudent, myId, todayIST]);

  const buddyDailyStats = useMemo(() => {
    const daySessions = state.sessions.filter((s) => s.studentId === buddyId && s.studyDayIST === todayIST);
    const pyqs = (buddyStudent?.pyqLogs || []).filter((l) => l.studyDayIST === todayIST).reduce((a, b) => a + b.solved, 0);
    const mocks = state.attempts.filter((a) => a.studentId === buddyId && a.studyDayIST === todayIST && a.kind !== 'practice_cbt').length;
    const revDone = Object.values(buddyStudent?.syllabusProgress || {}).reduce(
      (acc, p) => acc + (p.revisions || []).filter((r) => r.completed && r.completedDate === todayIST).length,
      0
    );
    return {
      studySec: daySessions.reduce((a, b) => a + b.durationSec, 0),
      lectures: daySessions.filter((s) => s.activity === 'Lecture').length,
      dpps: daySessions.filter((s) => s.activity === 'Practice').length,
      pyqs,
      revisions: revDone,
      mocks,
    };
  }, [state.sessions, state.attempts, buddyStudent, buddyId, todayIST]);

  // Monthly Record (always compute both Riman and SB so Combined table is exact)
  const rimanRecord = useMemo(() => computeMonthlyDailyRecord(state.sessions, 'riman', recordMonth), [state.sessions, recordMonth]);
  const sbRecord = useMemo(() => computeMonthlyDailyRecord(state.sessions, 'annu', recordMonth), [state.sessions, recordMonth]);
  const myRecord = myId === 'riman' ? rimanRecord : sbRecord;
  const buddyRecord = myId === 'riman' ? sbRecord : rimanRecord;

  const monthlyCompStats = useMemo(() => {
    const monthKey = recordMonth;
    const myMocks = state.attempts.filter((a) => a.studentId === myId && getMonthKeyFromStudyDay(a.studyDayIST) === monthKey && a.kind === 'full_mock');
    const buddyMocks = state.attempts.filter((a) => a.studentId === buddyId && getMonthKeyFromStudyDay(a.studyDayIST) === monthKey && a.kind === 'full_mock');
    const myLec = Object.values(currentStudent?.syllabusProgress || {}).reduce((a, p) => a + (p.lecturesDone || 0), 0);
    const buddyLec = Object.values(buddyStudent?.syllabusProgress || {}).reduce((a, p) => a + (p.lecturesDone || 0), 0);
    const myDpp = Object.values(currentStudent?.syllabusProgress || {}).reduce((a, p) => a + (p.dppsDone || 0), 0);
    const buddyDpp = Object.values(buddyStudent?.syllabusProgress || {}).reduce((a, p) => a + (p.dppsDone || 0), 0);
    return {
      myHours: (myRecord.totals.totalSec / 3600).toFixed(1),
      buddyHours: (buddyRecord.totals.totalSec / 3600).toFixed(1),
      myLec,
      buddyLec,
      myDpp,
      buddyDpp,
      myMocks: myMocks.length,
      buddyMocks: buddyMocks.length,
    };
  }, [recordMonth, state.attempts, myId, buddyId, currentStudent, buddyStudent, myRecord, buddyRecord]);

  const monthOptions = useMemo(() => {
    const set = new Set<string>(['2026-12', currentMonthKey, '2027-01', '2027-02', '2027-03', '2027-04', '2027-05']);
    state.sessions.forEach((s) => set.add(getMonthKeyFromStudyDay(s.studyDayIST)));
    return Array.from(set).sort().reverse();
  }, [state.sessions, currentMonthKey]);

  const monthTitleLabel = useMemo(() => {
    const [y, m] = recordMonth.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }, [recordMonth]);

  const formatStudyDayLabel = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const formatShortRowDate = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return `${d} ${new Date(y, m - 1, d).toLocaleDateString('en-GB', { month: 'short' })}`;
  };

  const downloadCsv = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCurrentCsv = () => {
    const csv =
      recordView === 'combined'
        ? buildCombinedMonthlyRecordCsv(rimanRecord.rows, sbRecord.rows)
        : recordView === 'me'
        ? buildMonthlyRecordCsv(myName, recordMonth, myRecord.rows)
        : buildMonthlyRecordCsv('SB', recordMonth, buddyRecord.rows);
    downloadCsv(`JEE_STUDY_2027_Daily_Record_${recordMonth}.csv`, csv);
    showToast(`Exported ${monthTitleLabel} Daily Record CSV.`, 'success');
  };

  const handleSaveArchiveInApp = () => {
    const csv = buildCombinedMonthlyRecordCsv(rimanRecord.rows, sbRecord.rows);
    const totalHours = (rimanRecord.totals.totalSec + sbRecord.totals.totalSec) / 3600;
    saveMonthlyCsvArchive({
      studentId: myId,
      monthKey: recordMonth,
      label: `${monthTitleLabel} (${totalHours.toFixed(1)}h)`,
      csvContent: csv,
    });
  };

  const handleImportCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importMonthlyCsv(recordMonth, text, 'merge');
    if (!res.ok) showToast(res.error || 'Could not parse CSV file.', 'error');
    e.target.value = '';
  };

  const handlePostQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteText.trim()) return;
    const res = postDailyQuote(quoteText, myName);
    if (!res.ok) showToast(res.error || 'Could not post quote.', 'error');
    else setQuoteText('');
  };

  const handleAddChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checklistText.trim()) return;
    addChecklistItem(checklistText);
    setChecklistText('');
  };

  const buddyTimerActive = buddyStudent?.activeTimer?.running;
  const savedArchives = currentStudent?.csvArchives || [];

  return (
    <div className="space-y-5">
      {/* ROW 1: HERO DREAM BANNER — IIT ACADEMIC FACILITY */}
      <section className="relative rounded-2xl overflow-hidden shadow-sm min-h-[176px] flex items-center">
        <img
          src="/src/assets/images/hero_iit_campus_1796930790937.jpg"
          alt="IIT Academic Facility Campus"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0b1530]/90 via-[#0f1f44]/74 to-[#0b1530]/55" />

        <div className="relative z-10 w-full px-6 py-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5 text-[11.5px] font-semibold text-blue-200/90">
              <span>Our Dream · {myName} &amp; {buddyName} · IIT 2027</span>
              <button
                onClick={() => {
                  setDreamForm(state.workspace);
                  setShowDreamModal(true);
                }}
                className="inline-flex items-center gap-1 text-sky-300 hover:text-white transition-colors"
              >
                <Edit3 className="w-3 h-3" />
                Edit Dream
              </button>
            </div>
            <h2 className="text-xl sm:text-[26px] font-extrabold text-white tracking-tight mt-1.5 leading-snug">
              {state.workspace.dreamTitle}
            </h2>
            <p className="text-[13px] text-slate-200/90 mt-1">
              {state.workspace.dreamSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-slate-300/90 mt-3">
              <span>Target Campus: <strong className="text-white">{state.workspace.targetCampus}</strong></span>
              <span>·</span>
              <span>JEE Main Target: <strong className="text-white">{state.workspace.jeeMainGoal}</strong></span>
              <span>·</span>
              <span>JEE Advanced Target: <strong className="text-white">{state.workspace.jeeAdvGoal}</strong></span>
            </div>
          </div>

          {/* Right Royal Trophy Pill */}
          <button
            onClick={() => setShowTrophyModal(true)}
            className="self-start lg:self-center shrink-0 rounded-xl bg-slate-950/65 hover:bg-slate-950/80 backdrop-blur-md border border-amber-400/50 px-4 py-2.5 text-left transition-all"
          >
            <div className="flex items-center gap-2 text-amber-300 text-xs font-extrabold">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>
                R {trophies.totalRiman} – {trophies.totalAnnu} S <span className="font-semibold text-amber-200/90">(Total 🏆)</span>
              </span>
            </div>
            <div className="text-[11px] text-slate-200/90 mt-0.5 font-medium">
              Week: {trophies.currentWeek.rimanTrophies}-{trophies.currentWeek.annuTrophies} 🏆 ·{' '}
              {formatDurationHM(trophies.currentWeek.rimanStudySec)} vs {formatDurationHM(trophies.currentWeek.annuStudySec)}
            </div>
          </button>
        </div>
      </section>

      {/* ROW 2: COUNTDOWNS + PREPARATION METER */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Examination Countdowns */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                JEE 2027 Examination Countdowns
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Asia/Kolkata schedule · Target dates synced across phone &amp; laptop
              </p>
            </div>
            <button
              onClick={() => {
                setDreamForm(state.workspace);
                setShowDatesModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
            >
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              Configure Dates
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {[
              {
                title: 'JEE Main 2027 (Session 1 Target)',
                targetDate: state.workspace.jeeMainDate.slice(0, 10),
                parts: mainCountdown,
                accent: 'text-[#3555e8]',
              },
              {
                title: 'JEE Advanced 2027 Target',
                targetDate: state.workspace.jeeAdvDate.slice(0, 10),
                parts: advCountdown,
                accent: 'text-indigo-600 dark:text-indigo-400',
              },
            ].map((exam) => (
              <div
                key={exam.title}
                className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{exam.title}</div>
                  <span className="text-[10.5px] font-mono text-slate-400 shrink-0">{exam.targetDate}</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { label: 'Days', val: exam.parts.days },
                    { label: 'Hrs', val: String(exam.parts.hours).padStart(2, '0') },
                    { label: 'Min', val: String(exam.parts.minutes).padStart(2, '0') },
                    { label: 'Sec', val: String(exam.parts.seconds).padStart(2, '0') },
                  ].map((box) => (
                    <div
                      key={box.label}
                      className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 py-2.5 px-1 text-center"
                    >
                      <div className={`text-lg font-extrabold font-mono leading-none ${exam.accent}`}>
                        {box.val}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-400 uppercase mt-1">{box.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Daily Exam Pace, Target Progress & Next Milestone Strip */}
          {(() => {
            const myDailyGoalMin = currentStudent?.profile.dailyStudyGoalMin || 360;
            const buddyDailyGoalMin = buddyStudent?.profile.dailyStudyGoalMin || 360;
            const myGoalPct = Math.min(100, Math.round((myDailyStats.studySec / (myDailyGoalMin * 60)) * 100));
            const buddyGoalPct = Math.min(100, Math.round((buddyDailyStats.studySec / (buddyDailyGoalMin * 60)) * 100));
            const remainingLectures = myChapters.reduce((acc, ch) => {
              const p = currentStudent?.syllabusProgress?.[ch.id];
              return acc + Math.max(0, ch.totalLectures - (p?.lecturesDone || 0));
            }, 0);
            const daysToMain = Math.max(1, mainCountdown.days);
            const lecPerDayNeeded = (remainingLectures / daysToMain).toFixed(1);
            const pendingRevisions = myChapters.reduce((acc, ch) => {
              const done = (currentStudent?.syllabusProgress?.[ch.id]?.revisions || []).filter((r) => r.completed).length;
              return acc + Math.max(0, 5 - done);
            }, 0);
            const nextSeriesMock = [...(state.mockSeries || [])]
              .filter((m) => m.scheduledDate && m.scheduledDate >= todayIST)
              .sort((a, b) => (a.scheduledDate || '').localeCompare(b.scheduledDate || ''))[0];

            return (
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl bg-blue-50/55 dark:bg-blue-950/25 border border-blue-100/90 dark:border-blue-900/50 px-3.5 py-2.5">
                    <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">Daily Pace to JEE Main</div>
                    <div className="text-sm font-extrabold text-[#3555e8] mt-0.5 font-mono">
                      {lecPerDayNeeded} lec/day
                    </div>
                    <div className="text-[10.5px] text-slate-500 mt-0.5">{remainingLectures} lectures left</div>
                  </div>
                  <div className="rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 px-3.5 py-2.5">
                    <div className="flex items-center justify-between text-[10.5px] font-semibold text-slate-500">
                      <span>Today&apos;s Goal ({Math.round(myDailyGoalMin / 60)}h)</span>
                      <span className="font-mono text-[#3555e8] font-bold">{myGoalPct}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mt-1.5">
                      <div className="h-full bg-[#3555e8] rounded-full transition-all" style={{ width: `${myGoalPct}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] text-slate-500 mt-1.5">
                      <span>{myName}: {formatDurationHM(myDailyStats.studySec)}</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        SB: {buddyGoalPct}%
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-amber-50/55 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/50 px-3.5 py-2.5">
                    <div className="text-[10.5px] font-semibold text-amber-700 dark:text-amber-400">
                      {nextSeriesMock ? 'Next Scheduled Mock' : '5-Cycle Revisions Due'}
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5 truncate">
                      {nextSeriesMock ? nextSeriesMock.title : `${pendingRevisions} slots pending`}
                    </div>
                    <div className="text-[10.5px] text-slate-500 mt-0.5">
                      {nextSeriesMock ? `${nextSeriesMock.scheduledDate} · ${nextSeriesMock.seriesName}` : 'Keep 5× spaced revision active'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    Quick launch · Daily study resets at <strong className="text-slate-700 dark:text-slate-200">4:00 AM IST</strong>
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveNav('timer')}
                      className="px-3 py-1.5 rounded-lg bg-[#3555e8] hover:bg-[#2a47d6] text-white text-[11px] font-semibold"
                    >
                      Start Focus Timer
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveNav('syllabus')}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold"
                    >
                      Revise Chapters
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveNav('mock')}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold"
                    >
                      Mock Analysis
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Preparation Meter */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">Preparation Meter</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Target: {prepTrack === 'main' ? `${state.workspace.jeeMainGoal} (JEE Main)` : `${state.workspace.jeeAdvGoal} (JEE Advanced)`}
                </p>
              </div>
              <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
                {(['main', 'advanced'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setPrepTrack(t)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all ${
                      prepTrack === t
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {t === 'main' ? 'Main' : 'Advanced'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-baseline justify-between mt-4">
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white leading-none">
                {myMeter.overallPct}%
              </div>
              <div className="text-[11px] font-semibold text-slate-500">
                Readiness Benchmark: <span className="text-amber-600 font-bold">85%</span>
              </div>
            </div>

            {/* Progress Bar with 85% tick */}
            <div className="relative h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full mt-2.5 overflow-visible">
              <div
                className="h-full bg-[#3555e8] rounded-full transition-all duration-300 relative"
                style={{ width: `${Math.max(2, myMeter.overallPct)}%` }}
              >
                <span className="w-3 h-3 rounded-full bg-[#3555e8] border-2 border-white dark:border-slate-900 shadow-xs absolute -right-1 top-1/2 -translate-y-1/2" />
              </div>
              <span
                className="absolute top-0 bottom-0 w-0.5 bg-amber-500"
                style={{ left: '85%' }}
                title="85% Readiness Benchmark"
              />
            </div>

            {/* 2-Person Comparison Strip */}
            <div className="mt-3.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div className="flex items-center justify-between text-[11px] font-semibold mb-1.5">
                <span className="text-[#3555e8]">{myName}: {myMeter.overallPct}%</span>
                <span className="text-slate-400">2-Person {prepTrack === 'main' ? 'JEE Main' : 'JEE Adv'}</span>
                <span className="text-emerald-600">{buddyName}: {buddyMeter.overallPct}%</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-[#3555e8]" style={{ width: `${myMeter.overallPct}%` }} />
                </div>
                <div className="h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500" style={{ width: `${buddyMeter.overallPct}%` }} />
                </div>
              </div>
            </div>

            {/* 4 Inline Breakdown Readouts with Compare Data (You vs Study Buddy) */}
            <div className="grid grid-cols-4 gap-2 mt-3 text-center">
              {[
                { label: 'Syllabus', me: myMeter.syllabusMasteryPct, sb: buddyMeter.syllabusMasteryPct },
                { label: 'PYQs', me: myMeter.pyqAccuracyPct, sb: buddyMeter.pyqAccuracyPct },
                { label: 'Revisions', me: myMeter.fiveCycleRevPct, sb: buddyMeter.fiveCycleRevPct },
                { label: 'Mocks', me: myMeter.mockAveragePct, sb: buddyMeter.mockAveragePct },
              ].map((m) => (
                <div key={m.label} className="rounded-lg bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 py-1.5 px-1">
                  <div className="text-[10px] font-semibold text-slate-500">{m.label}</div>
                  <div className="text-xs font-extrabold text-[#3555e8] mt-0.5 font-mono">{m.me}%</div>
                  <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">SB: {m.sb}%</div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="text-slate-500">
              {myMeter.totalChapters} chapters · {myMeter.mocksCount} mocks
            </span>
            <button
              onClick={() => setShowBreakdownModal(true)}
              className="inline-flex items-center gap-0.5 font-semibold text-[#3555e8] hover:underline"
            >
              Detailed Breakdown
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ROW 3: 3 STACKED CARDS (STREAK, TODAY, BUDDY) + THOUGHT OF THE DAY & QUOTE EXCHANGE */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left 3 Stacked Cards */}
        <div className="xl:col-span-5 space-y-3">
          {/* Study Streak */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                <Flame className="w-4 h-4 text-orange-500" />
                Study Streak
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                {buddyName}: <strong className="text-slate-700 dark:text-slate-200">{buddyStreak.currentStreak} days</strong>
              </span>
            </div>
            <div className="flex items-baseline justify-between mt-2">
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {myStreak.currentStreak} {myStreak.currentStreak === 1 ? 'day' : 'days'}
              </div>
              <span className="text-[11px] font-semibold text-emerald-600">
                Min 1 hr/day to keep streak
              </span>
            </div>
          </div>

          {/* Today's Study */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                <Clock className="w-4 h-4 text-[#3555e8]" />
                Today&apos;s Study
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                {buddyName}: <strong className="text-slate-700 dark:text-slate-200">{formatDurationHM(buddyTodaySec)}</strong>
              </span>
            </div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">
              {formatDurationHM(myTodaySec)}
            </div>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
              <button
                onClick={() => setActiveNav('timer')}
                className="inline-flex items-center gap-1 font-semibold text-[#3555e8] hover:underline"
              >
                Open Timer <ArrowRight className="w-3 h-3" />
              </button>
              <span className="text-slate-400">4:00 AM IST day</span>
            </div>
          </div>

          {/* Study Buddy Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center">
                  SB
                </div>
                <span
                  className={`w-3 h-3 rounded-full border-2 border-white dark:border-slate-900 absolute -bottom-0.5 -right-0.5 ${
                    buddyTimerActive ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white truncate">{buddyName}</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      buddyTimerActive
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    ● {buddyTimerActive ? 'Studying' : 'Offline'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                  {myName} &amp; {buddyName} · IIT 2027
                </div>
              </div>
            </div>
            <button
              onClick={() => setActiveNav('together')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#3555e8] hover:underline shrink-0"
            >
              Together <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right Unified Card: Thought of the Day + Daily Quote Exchange */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold text-slate-500">
                Thought of the Day · Study Day {formatStudyDayLabel(todayIST)} (4:00 AM IST Reset)
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#3555e8] dark:text-blue-400 text-[11px] font-semibold shrink-0">
                <Sparkles className="w-3 h-3" />
                Daily Focus
              </span>
            </div>

            <blockquote className="text-[16px] sm:text-[17px] font-bold text-slate-900 dark:text-white mt-3 leading-snug">
              &ldquo;{dailyThought.quote}&rdquo;
            </blockquote>
            <div className="text-xs font-medium text-slate-500 mt-1.5">— {dailyThought.author}</div>

            <div className="border-t border-slate-100 dark:border-slate-800 my-4" />

            <div className="text-xs font-bold text-slate-800 dark:text-slate-100 mb-2.5">
              Daily Quote Exchange — {myName} &amp; {buddyName}{' '}
              <span className="font-normal text-slate-400">(1 Quote / Student per 4:00 AM IST Day)</span>
            </div>

            <form onSubmit={handlePostQuote} className="flex gap-2 mb-3.5">
              <input
                type="text"
                value={quoteText}
                onChange={(e) => setQuoteText(e.target.value)}
                placeholder={myTodayQuote ? `${myName} already posted today's quote` : `Post ${myName}'s quote for today...`}
                disabled={!!myTodayQuote}
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#3555e8] disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={!!myTodayQuote || !quoteText.trim()}
                className="px-4 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Post
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* My Quote */}
              <div className="rounded-xl border border-blue-100 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 p-3.5">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold text-[#3555e8] dark:text-blue-400">
                    {myName}&apos;s Quote (You)
                  </span>
                  {myTodayQuote && (
                    <button
                      onClick={() => deleteDailyQuote(myTodayQuote.id)}
                      className="text-[11px] font-semibold text-rose-600 hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  )}
                </div>
                {myTodayQuote ? (
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200 italic">
                    &ldquo;{myTodayQuote.quote}&rdquo;
                  </p>
                ) : (
                  <p className="text-xs text-slate-400">No quote posted yet for today.</p>
                )}
              </div>

              {/* Buddy Quote */}
              <div className="rounded-xl border border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                    {buddyName}&apos;s Quote
                  </span>
                </div>
                {buddyTodayQuote ? (
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200 italic">
                    &ldquo;{buddyTodayQuote.quote}&rdquo;
                  </p>
                ) : (
                  <p className="text-xs text-slate-400">Waiting for {buddyName}&apos;s quote today.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ROW 4: FIVE-SUBJECT PROGRESS — FULL-BLEED DARK PHOTO CARDS */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
            Five-Subject Progress ({myMeter.totalChapters > 0 ? Object.values(subjectStats).reduce((a, b) => a + b.chapterCount, 0) : 86} Chapters)
          </h3>
          <button
            onClick={() => setActiveNav('syllabus')}
            className="text-xs font-semibold text-[#3555e8] hover:underline inline-flex items-center gap-1"
          >
            Open Full Syllabus <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {SUBJECT_CARDS.map((card) => {
            const st = subjectStats[card.key];
            return (
              <div
                key={card.key}
                onClick={() =>
                  onSelectSubjectInSyllabus ? onSelectSubjectInSyllabus(card.key) : setActiveNav('syllabus')
                }
                className="cursor-pointer group relative h-[156px] rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all bg-slate-950"
              >
                <img
                  src={card.image}
                  alt={card.title}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-slate-950/40" />

                <div className="relative z-10 h-full p-3.5 flex flex-col justify-between">
                  {/* Top Badge + % */}
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-extrabold tracking-wider text-white bg-white/15 backdrop-blur-xs border border-white/15 px-2.5 py-0.5 rounded-md">
                      {card.code}
                    </span>
                    <span className="text-[17px] font-extrabold font-mono text-white leading-none">
                      {st.masteryPct}%
                    </span>
                  </div>

                  {/* Bottom Title, Bar & Meta */}
                  <div>
                    <div className="text-[14px] font-bold text-white truncate">
                      {card.title}
                    </div>
                    <div className="h-1.5 bg-white/20 rounded-full overflow-hidden mt-2">
                      <div
                        className={`h-full ${card.barColor} rounded-full transition-all`}
                        style={{ width: `${st.masteryPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-200/90 mt-2 font-medium">
                      <span>{st.chapterCount} ch · {st.lecturePct}% lec</span>
                      <span className="font-mono text-white/95">
                        Logged: {formatDurationHM(st.loggedSec)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ROW 5: DAILY CHECKLIST + UNIFIED DAILY & MONTHLY COMPARISON */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Daily Checklist */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">Daily Checklist</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Private to {myName} · {todayIST}
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
              {checklistDoneCount}/{todayChecklist.length}
            </span>
          </div>

          <form onSubmit={handleAddChecklist} className="flex gap-2 mb-3.5">
            <input
              type="text"
              value={checklistText}
              onChange={(e) => setChecklistText(e.target.value)}
              placeholder="Add today's study task..."
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#3555e8]"
            />
            <button
              type="submit"
              className="w-9 h-9 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white flex items-center justify-center shrink-0"
              aria-label="Add task"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>

          <div className="space-y-2 flex-1 max-h-64 overflow-y-auto">
            {todayChecklist.length === 0 ? (
              <div className="h-32 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No tasks added for today yet.
              </div>
            ) : (
              todayChecklist.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40"
                >
                  <button
                    onClick={() => toggleChecklistItem(item.id)}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                  >
                    <span
                      className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                        item.done
                          ? 'bg-[#3555e8] border-[#3555e8] text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {item.done && <Check className="w-3 h-3" />}
                    </span>
                    <span
                      className={`text-xs truncate ${
                        item.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200 font-medium'
                      }`}
                    >
                      {item.text}
                    </span>
                  </button>
                  <button
                    onClick={() => deleteChecklistItem(item.id)}
                    className="p-1 text-slate-400 hover:text-rose-600"
                    aria-label="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Unified Daily & Monthly Comparison Card */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
          <h3 className="text-[15px] font-bold text-slate-900 dark:text-white mb-3">
            Daily Comparison — {myName} vs {buddyName}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                  <th className="text-left font-semibold py-2">Metric</th>
                  <th className="text-right font-bold text-[#3555e8] py-2">{myName} (You)</th>
                  <th className="text-right font-bold text-emerald-600 py-2">{buddyName}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {[
                  { label: 'Study Time (Today)', mine: formatDurationHM(myDailyStats.studySec), buddy: formatDurationHM(buddyDailyStats.studySec) },
                  { label: 'Lectures Logged', mine: myDailyStats.lectures, buddy: buddyDailyStats.lectures },
                  { label: 'DPPs / Practice', mine: myDailyStats.dpps, buddy: buddyDailyStats.dpps },
                  { label: 'PYQs Solved', mine: myDailyStats.pyqs, buddy: buddyDailyStats.pyqs },
                  { label: 'Revisions Completed', mine: myDailyStats.revisions, buddy: buddyDailyStats.revisions },
                  { label: 'Mocks Taken', mine: myDailyStats.mocks, buddy: buddyDailyStats.mocks },
                ].map((row) => (
                  <tr key={row.label}>
                    <td className="py-2 font-medium text-slate-700 dark:text-slate-300">{row.label}</td>
                    <td className="py-2 text-right font-bold text-slate-900 dark:text-white font-mono">{row.mine}</td>
                    <td className="py-2 text-right font-bold text-slate-700 dark:text-slate-300 font-mono">{row.buddy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 my-4" />

          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Monthly Comparison — {myName} vs {buddyName} ({recordMonth})
            </h4>
            <span className="text-[11px] text-slate-400">
              {myChapters.length} vs {buddyChapters.length} chapters
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: 'Study Hours', mine: `${monthlyCompStats.myHours}h`, buddy: `${monthlyCompStats.buddyHours}h` },
              { label: 'Lectures', mine: monthlyCompStats.myLec, buddy: monthlyCompStats.buddyLec },
              { label: 'DPPs Solved', mine: monthlyCompStats.myDpp, buddy: monthlyCompStats.buddyDpp },
              { label: 'Mocks (Avg %)', mine: `${monthlyCompStats.myMocks} (${myMeter.mockAveragePct}%)`, buddy: `${monthlyCompStats.buddyMocks} (${buddyMeter.mockAveragePct}%)` },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-2.5"
              >
                <div className="text-[10.5px] font-semibold text-slate-500">{item.label}</div>
                <div className="flex items-baseline justify-between mt-1.5 text-xs font-bold font-mono">
                  <span className="text-[#3555e8]">{item.mine}</span>
                  <span className="text-slate-300 text-[10px]">vs</span>
                  <span className="text-emerald-600">{item.buddy}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ROW 6: DAILY RECORD TABLE (DARK NAVY HEADER + EXACT CSV DATA) */}
      <section className="rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        {/* Dark Navy Top Header */}
        <div className="bg-[#111827] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-bold">Daily Record — {monthTitleLabel}</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              IST 4:00 AM study-day ledger · Hours logged across Physics, Maths, IOC, OC, PC &amp; Mock Test
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={recordMonth}
              onChange={(e) => setRecordMonth(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-white focus:outline-none"
            >
              {monthOptions.map((mk) => {
                const [y, m] = mk.split('-').map(Number);
                const lbl = new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                return (
                  <option key={mk} value={mk}>
                    {lbl}
                  </option>
                );
              })}
            </select>
            <input
              ref={csvFileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleImportCsvFile}
              className="hidden"
            />
            <button
              onClick={() => csvFileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200"
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV
            </button>
            <button
              onClick={handleExportCurrentCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3555e8] hover:bg-[#2a47d6] text-xs font-semibold text-white"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* White Sub-Filter Bar */}
        <div className="px-5 py-3 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'combined', label: 'Combined (me vs SB)' },
              { id: 'me', label: `My Table (${myName})` },
              { id: 'sb', label: 'Study Buddy Table (SB)' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setRecordView(tab.id as 'combined' | 'me' | 'sb')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  recordView === tab.id
                    ? 'bg-[#3555e8] text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Hours Only ·{' '}
            <span className="text-[#3555e8]">Riman: {(rimanRecord.totals.totalSec / 3600).toFixed(2)}h</span> ·{' '}
            <span className="text-amber-600">SB: {(sbRecord.totals.totalSec / 3600).toFixed(2)}h</span>
          </div>
        </div>

        {/* Scrollable Daily Record Table */}
        <div className="overflow-x-auto max-h-[430px] overflow-y-auto">
          {recordView === 'combined' ? (
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-[#1e293b] text-slate-200">
                <tr className="border-b border-slate-700/80">
                  <th rowSpan={2} className="text-left px-3.5 py-2.5 font-bold border-r border-slate-700/70 whitespace-nowrap">
                    Date
                  </th>
                  {(['Physics', 'Maths', 'IOC', 'OC', 'PC', 'Mock Test', 'Daily Total'] as const).map((col) => (
                    <th
                      key={col}
                      colSpan={2}
                      className="text-center px-2 py-2 font-bold border-r border-slate-700/70 last:border-r-0 whitespace-nowrap"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
                <tr className="bg-[#0f172a] text-[10.5px] border-b border-slate-700">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <React.Fragment key={i}>
                      <th className="py-1.5 px-2 text-center font-semibold text-blue-300 border-r border-slate-800">me</th>
                      <th className="py-1.5 px-2 text-center font-semibold text-amber-300 border-r border-slate-700/70 last:border-r-0">SB</th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono">
                {rimanRecord.rows.map((rRow, idx) => {
                  const sRow = sbRecord.rows[idx];
                  const isToday = rRow.day === todayIST;
                  const subjects: Array<SubjectKey | 'Mock Test'> = ['Physics', 'Maths', 'IOC', 'OC', 'PC', 'Mock Test'];
                  return (
                    <tr
                      key={rRow.day}
                      className={
                        isToday
                          ? 'bg-blue-50/70 dark:bg-blue-950/30'
                          : idx % 2 === 1
                          ? 'bg-slate-50/40 dark:bg-slate-900/60'
                          : 'bg-white dark:bg-slate-900'
                      }
                    >
                      <td className="px-3.5 py-2 font-sans font-semibold text-slate-700 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span>{formatShortRowDate(rRow.day)}</span>
                          {isToday && (
                            <span className="px-1.5 py-0.5 rounded-md bg-[#3555e8] text-white text-[9.5px] font-bold">
                              Today
                            </span>
                          )}
                        </div>
                      </td>
                      {subjects.map((sub) => (
                        <React.Fragment key={sub}>
                          <td className="px-2 py-2 text-center text-[#3555e8] dark:text-blue-400 font-semibold border-r border-slate-100/80 dark:border-slate-800/60">
                            {formatHoursCell(rRow[sub], true)}
                          </td>
                          <td className="px-2 py-2 text-center text-amber-600 dark:text-amber-400 font-semibold border-r border-slate-100 dark:border-slate-800">
                            {formatHoursCell(sRow[sub], true)}
                          </td>
                        </React.Fragment>
                      ))}
                      <td className="px-2 py-2 text-center font-bold text-slate-800 dark:text-slate-100 border-r border-slate-100/80 dark:border-slate-800/60">
                        {formatHoursCell(rRow.totalSec, false)}
                      </td>
                      <td className="px-2 py-2 text-center font-bold text-amber-700 dark:text-amber-300">
                        {formatHoursCell(sRow.totalSec, false)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-slate-100/90 dark:bg-slate-800/90 border-t-2 border-slate-200 dark:border-slate-700 font-mono text-xs font-bold">
                <tr className="border-b border-slate-200/80 dark:border-slate-700">
                  <td className="px-3.5 py-2.5 font-sans text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700">Total</td>
                  {(['Physics', 'Maths', 'IOC', 'OC', 'PC', 'Mock Test'] as const).map((sub) => (
                    <React.Fragment key={sub}>
                      <td className="px-2 py-2.5 text-center text-[#3555e8] border-r border-slate-200/60 dark:border-slate-700/60">
                        {(rimanRecord.totals[sub] / 3600).toFixed(2)}
                      </td>
                      <td className="px-2 py-2.5 text-center text-amber-600 border-r border-slate-200 dark:border-slate-700">
                        {(sbRecord.totals[sub] / 3600).toFixed(2)}
                      </td>
                    </React.Fragment>
                  ))}
                  <td className="px-2 py-2.5 text-center text-[#3555e8] border-r border-slate-200/60 dark:border-slate-700/60">
                    {(rimanRecord.totals.totalSec / 3600).toFixed(2)}
                  </td>
                  <td className="px-2 py-2.5 text-center text-amber-600">
                    {(sbRecord.totals.totalSec / 3600).toFixed(2)}
                  </td>
                </tr>
                <tr className="border-b border-slate-200/80 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <td className="px-3.5 py-2 font-sans border-r border-slate-200 dark:border-slate-700">Days Logged</td>
                  <td colSpan={12} className="border-r border-slate-200 dark:border-slate-700" />
                  <td className="px-2 py-2 text-center text-[#3555e8] border-r border-slate-200/60 dark:border-slate-700/60">
                    {rimanRecord.daysLogged}
                  </td>
                  <td className="px-2 py-2 text-center text-amber-600">{sbRecord.daysLogged}</td>
                </tr>
                <tr className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <td className="px-3.5 py-2 font-sans border-r border-slate-200 dark:border-slate-700">Avg / Logged Day</td>
                  <td colSpan={12} className="border-r border-slate-200 dark:border-slate-700" />
                  <td className="px-2 py-2 text-center text-[#3555e8] border-r border-slate-200/60 dark:border-slate-700/60">
                    {(rimanRecord.avgPerLoggedDaySec / 3600).toFixed(2)}
                  </td>
                  <td className="px-2 py-2 text-center text-amber-600">
                    {(sbRecord.avgPerLoggedDaySec / 3600).toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          ) : (
            (() => {
              const rec = recordView === 'me' ? myRecord : buddyRecord;
              return (
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-[#1e293b] text-slate-200">
                    <tr>
                      <th className="text-left px-4 py-2.5 font-bold">Date</th>
                      {(['Physics', 'Maths', 'IOC', 'OC', 'PC', 'Mock Test', 'Daily Total'] as const).map((col) => (
                        <th key={col} className="text-center px-3 py-2.5 font-bold">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                    {rec.rows.map((r) => (
                      <tr key={r.day} className={r.day === todayIST ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''}>
                        <td className="px-4 py-2 font-sans font-semibold text-slate-700 dark:text-slate-200">
                          {formatShortRowDate(r.day)}
                        </td>
                        <td className="px-3 py-2 text-center">{formatHoursCell(r.Physics, true)}</td>
                        <td className="px-3 py-2 text-center">{formatHoursCell(r.Maths, true)}</td>
                        <td className="px-3 py-2 text-center">{formatHoursCell(r.IOC, true)}</td>
                        <td className="px-3 py-2 text-center">{formatHoursCell(r.OC, true)}</td>
                        <td className="px-3 py-2 text-center">{formatHoursCell(r.PC, true)}</td>
                        <td className="px-3 py-2 text-center">{formatHoursCell(r['Mock Test'], true)}</td>
                        <td className="px-3 py-2 text-center font-bold">{formatHoursCell(r.totalSec, false)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-100 dark:bg-slate-800 font-mono font-bold">
                    <tr>
                      <td className="px-4 py-2.5 font-sans">Total ({rec.daysLogged} days)</td>
                      <td className="px-3 py-2.5 text-center">{(rec.totals.Physics / 3600).toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-center">{(rec.totals.Maths / 3600).toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-center">{(rec.totals.IOC / 3600).toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-center">{(rec.totals.OC / 3600).toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-center">{(rec.totals.PC / 3600).toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-center">{(rec.totals['Mock Test'] / 3600).toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-center text-[#3555e8]">{(rec.totals.totalSec / 3600).toFixed(2)}</td>
                    </tr>
                  </tfoot>
                </table>
              );
            })()
          )}
        </div>

        {/* Bottom Saved Monthly CSV Archives Strip */}
        <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-900/90 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Saved Monthly CSV Archives in App ({savedArchives.length})
            </span>
            {savedArchives.map((arc) => (
              <button
                key={arc.id}
                onClick={() => downloadCsv(`JEE_STUDY_2027_${arc.monthKey}.csv`, arc.csvContent)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
              >
                <Download className="w-3 h-3" />
                {arc.label}
              </button>
            ))}
          </div>
          <button
            onClick={handleSaveArchiveInApp}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
          >
            Save {recordMonth} CSV in App
          </button>
        </div>
      </section>

      {/* MODAL 1: EDIT DREAM */}
      {showDreamModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Edit Shared Dream</h3>
              <button onClick={() => setShowDreamModal(false)} className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Dream Headline</label>
                <input
                  value={dreamForm.dreamTitle}
                  onChange={(e) => setDreamForm({ ...dreamForm, dreamTitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Subtitle</label>
                <input
                  value={dreamForm.dreamSubtitle}
                  onChange={(e) => setDreamForm({ ...dreamForm, dreamSubtitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Target Campus</label>
                  <input
                    value={dreamForm.targetCampus}
                    onChange={(e) => setDreamForm({ ...dreamForm, targetCampus: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">JEE Main Goal</label>
                  <input
                    value={dreamForm.jeeMainGoal}
                    onChange={(e) => setDreamForm({ ...dreamForm, jeeMainGoal: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">JEE Adv Goal</label>
                  <input
                    value={dreamForm.jeeAdvGoal}
                    onChange={(e) => setDreamForm({ ...dreamForm, jeeAdvGoal: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowDreamModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
                Cancel
              </button>
              <button
                onClick={() => {
                  updateWorkspace(dreamForm);
                  setShowDreamModal(false);
                  showToast('Shared Dream updated.', 'success');
                }}
                className="px-4 py-2 rounded-xl bg-[#3555e8] text-white text-xs font-semibold"
              >
                Save Dream
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: CONFIGURE DATES */}
      {showDatesModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Configure Target Exam Dates (IST)</h3>
              <button onClick={() => setShowDatesModal(false)} className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">JEE Main 2027 Target Date</label>
                <input
                  type="date"
                  value={dreamForm.jeeMainDate.slice(0, 10)}
                  onChange={(e) => setDreamForm({ ...dreamForm, jeeMainDate: `${e.target.value}T09:00:00+05:30` })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">JEE Advanced 2027 Target Date</label>
                <input
                  type="date"
                  value={dreamForm.jeeAdvDate.slice(0, 10)}
                  onChange={(e) => setDreamForm({ ...dreamForm, jeeAdvDate: `${e.target.value}T09:00:00+05:30` })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowDatesModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
                Cancel
              </button>
              <button
                onClick={() => {
                  updateWorkspace({ jeeMainDate: dreamForm.jeeMainDate, jeeAdvDate: dreamForm.jeeAdvDate });
                  setShowDatesModal(false);
                  showToast('Exam countdown dates updated.', 'success');
                }}
                className="px-4 py-2 rounded-xl bg-[#3555e8] text-white text-xs font-semibold"
              >
                Save Dates
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: ROYAL TROPHY CHAMPIONSHIP */}
      {showTrophyModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Royal Trophy Championship</h3>
                  <p className="text-[11px] text-slate-500">Weekly Monday 4:00 AM IST friendly competition</p>
                </div>
              </div>
              <button onClick={() => setShowTrophyModal(false)} className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 mb-4">
              <strong>Active Cycle:</strong> Week of {trophies.currentWeek.weekKey} · 3 Trophies available each week (1 each for Lectures, DPPs/PYQs, and Mocks).
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/20">
                <div className="text-xs font-bold text-[#3555e8]">Riman</div>
                <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                  {trophies.totalRiman} 🏆
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  This week: {trophies.currentWeek.rimanTrophies} trophies · {formatDurationHM(trophies.currentWeek.rimanStudySec)}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20">
                <div className="text-xs font-bold text-emerald-700">{buddyName}</div>
                <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                  {trophies.totalAnnu} 🏆
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  This week: {trophies.currentWeek.annuTrophies} trophies · {formatDurationHM(trophies.currentWeek.annuStudySec)}
                </div>
              </div>
            </div>

            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">
              CURRENT WEEK CATEGORY STANDINGS (1 TROPHY EACH)
            </div>
            <div className="space-y-2 mb-5">
              {[
                { label: 'Lectures Logged', r: trophies.currentWeek.rimanLectures, s: trophies.currentWeek.annuLectures },
                { label: 'DPPs & PYQs Practiced', r: trophies.currentWeek.rimanDpps, s: trophies.currentWeek.annuDpps },
                { label: 'Mock Tests Attempted', r: trophies.currentWeek.rimanMocks, s: trophies.currentWeek.annuMocks },
              ].map((cat) => (
                <div
                  key={cat.label}
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{cat.label}</span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-[#3555e8]">R: {cat.r}</span>
                    <span className="font-mono font-bold text-emerald-600">S: {cat.s}</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">
                      {cat.r === cat.s ? `Tied (${cat.r})` : cat.r > cat.s ? 'Riman Leads' : `${buddyName} Leads`}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">
              WEEKLY CHAMPIONSHIP HISTORY
            </div>
            <div className="space-y-1.5">
              {trophies.history.slice(0, 6).map((w) => (
                <div
                  key={w.weekKey}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs"
                >
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">Week {w.weekKey}</span>
                  <span className="font-bold">
                    <span className="text-[#3555e8]">R {w.rimanTrophies}</span> –{' '}
                    <span className="text-emerald-600">{w.annuTrophies} S</span>
                  </span>
                  <span className="text-slate-500 text-[11px]">
                    {formatDurationHM(w.rimanStudySec)} vs {formatDurationHM(w.annuStudySec)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => {
                  resetTrophyChampionship();
                }}
                className="px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                Reset Championship (0–0)
              </button>
              <button
                onClick={() => setShowTrophyModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: PROGRESS ANALYTICS BREAKDOWN (SIDE-BY-SIDE COMPARE DATA) */}
      {showBreakdownModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Preparation Meter Comparison — {prepTrack === 'main' ? 'JEE Main' : 'JEE Advanced'}
                </h3>
                <p className="text-xs text-slate-500">
                  Side-by-side readiness comparison: {myName} vs {buddyName}
                </p>
              </div>
              <button onClick={() => setShowBreakdownModal(false)} className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900">
                <div className="text-[11px] font-bold text-[#3555e8]">{myName} (You)</div>
                <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white mt-0.5">
                  {myMeter.overallPct}%
                </div>
                <div className="text-[11px] text-slate-500">
                  {myMeter.chaptersTracked}/{myMeter.totalChapters} ch · {myMeter.mocksCount} mocks
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900">
                <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">{buddyName}</div>
                <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white mt-0.5">
                  {buddyMeter.overallPct}%
                </div>
                <div className="text-[11px] text-slate-500">
                  {buddyMeter.chaptersTracked}/{buddyMeter.totalChapters} ch · {buddyMeter.mocksCount} mocks
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {[
                {
                  label: 'Overall Readiness Score',
                  mePct: myMeter.overallPct,
                  sbPct: buddyMeter.overallPct,
                  detail: 'Benchmark: 85% (40% Syllabus + 25% PYQ + 20% Revisions + 15% Mocks)',
                },
                {
                  label: 'Syllabus Mastery (40% weight)',
                  mePct: myMeter.syllabusMasteryPct,
                  sbPct: buddyMeter.syllabusMasteryPct,
                  detail: `${myName}: ${myMeter.chaptersTracked}/${myMeter.totalChapters} ch · ${buddyName}: ${buddyMeter.chaptersTracked}/${buddyMeter.totalChapters} ch`,
                },
                {
                  label: 'PYQ Accuracy (25% weight)',
                  mePct: myMeter.pyqAccuracyPct,
                  sbPct: buddyMeter.pyqAccuracyPct,
                  detail: `${myName}: ${myMeter.pyqCorrect}/${myMeter.pyqSolved} · ${buddyName}: ${buddyMeter.pyqCorrect}/${buddyMeter.pyqSolved}`,
                },
                {
                  label: 'Five-Time Revisions (20% weight)',
                  mePct: myMeter.fiveCycleRevPct,
                  sbPct: buddyMeter.fiveCycleRevPct,
                  detail: `${myName}: ${myMeter.revisionsCompleted}/${myMeter.totalRevisionSlots} · ${buddyName}: ${buddyMeter.revisionsCompleted}/${buddyMeter.totalRevisionSlots}`,
                },
                {
                  label: 'Mock Test Average (15% weight)',
                  mePct: myMeter.mockAveragePct,
                  sbPct: buddyMeter.mockAveragePct,
                  detail: `${myName}: ${myMeter.mocksCount} mocks · ${buddyName}: ${buddyMeter.mocksCount} mocks`,
                },
              ].map((b) => {
                const diff = b.mePct - b.sbPct;
                return (
                  <div key={b.label} className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-bold text-slate-800 dark:text-slate-200">{b.label}</span>
                      <span className="font-mono text-[11px] font-bold">
                        <span className="text-[#3555e8]">{myName}: {b.mePct}%</span>
                        <span className="text-slate-400 mx-1.5">vs</span>
                        <span className="text-emerald-600">{buddyName}: {b.sbPct}%</span>
                        <span className={`ml-2 px-1.5 py-0.5 rounded-md text-[10px] ${diff >= 0 ? 'bg-blue-50 text-[#3555e8]' : 'bg-emerald-50 text-emerald-700'}`}>
                          {diff === 0 ? 'Tied' : diff > 0 ? `+${diff}%` : `${diff}%`}
                        </span>
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-[#3555e8] rounded-full" style={{ width: `${b.mePct}%` }} />
                      </div>
                      <div className="h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${b.sbPct}%` }} />
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1.5">{b.detail}</div>
                  </div>
                );
              })}
            </div>
            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setShowBreakdownModal(false)}
                className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
