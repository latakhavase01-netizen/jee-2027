import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  Download,
  FileDown,
  Flame,
  Printer,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { getStudyDayIST } from '../lib/istTime';
import {
  addDaysToIST,
  evaluateSingleUnifiedQuestion,
  MIN_ATTEMPTS_FOR_WEAK_VERDICT,
  PRACTICE_SUBJECTS,
} from '../lib/practiceQuestionBank';
import { TestAttempt } from '../types';
import {
  ChapterMasteryStat,
  MistakeNotebookCategory,
  PracticeSubject,
  StudentPracticeStore,
} from '../types/practiceEngine';

interface PracticeAnalyticsDashboardProps {
  studentName: string;
  buddyName: string;
  store: StudentPracticeStore;
  chapterStats: ChapterMasteryStat[];
  legacyPracticeAttempts: TestAttempt[];
  buddySharedAttempts: TestAttempt[];
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const MISTAKE_CATS: MistakeNotebookCategory[] = [
  'Conceptual Mistakes',
  'Calculation Mistakes',
  'Formula Mistakes',
  'Silly Mistakes',
  'Time Management Mistakes',
];

function formatHoursMin(sec: number): string {
  const m = Math.round(sec / 60);
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h > 0) return `${h}h ${rem}m`;
  return `${rem}m`;
}

export const PracticeAnalyticsDashboard: React.FC<PracticeAnalyticsDashboardProps> = ({
  studentName,
  buddyName,
  store,
  chapterStats,
  legacyPracticeAttempts,
  buddySharedAttempts,
  onToast,
}) => {
  const [periodView, setPeriodView] = useState<'weekly' | 'monthly'>('weekly');
  const [showPdfReportModal, setShowPdfReportModal] = useState(false);

  const completedAttempts = useMemo(
    () => store.attempts.filter((a) => a.status === 'completed'),
    [store.attempts]
  );

  // Core KPIs combining new unified practice engine attempts + legacy sheet attempts
  const kpis = useMemo(() => {
    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;
    let totalTimeSec = 0;

    for (const a of completedAttempts) {
      correct += a.correct;
      incorrect += a.incorrect;
      unattempted += a.unattempted;
      totalTimeSec += a.timeSpentSec || 0;
    }
    for (const a of legacyPracticeAttempts) {
      correct += a.correct;
      incorrect += a.wrong;
      unattempted += a.unattempted;
      totalTimeSec += a.durationSec || 0;
    }

    const totalAttempted = correct + incorrect;
    const accuracy = totalAttempted > 0 ? Math.round((correct / totalAttempted) * 100) : 0;

    // Practice streak (consecutive IST days with any completed practice)
    const activeDays = new Set<string>([
      ...completedAttempts.map((a) => a.studyDayIST),
      ...legacyPracticeAttempts.map((a) => a.studyDayIST),
    ]);
    const todayIST = getStudyDayIST();
    let streak = 0;
    let cursor = activeDays.has(todayIST) ? todayIST : addDaysToIST(todayIST, -1);
    while (activeDays.has(cursor)) {
      streak++;
      cursor = addDaysToIST(cursor, -1);
    }

    const todaySolved = completedAttempts
      .filter((a) => a.studyDayIST === todayIST)
      .reduce((s, a) => s + a.correct + a.incorrect, 0);

    return {
      sessions: completedAttempts.length + legacyPracticeAttempts.length,
      totalAttempted,
      correct,
      incorrect,
      unattempted,
      accuracy,
      totalTimeSec,
      streak,
      todaySolved,
    };
  }, [completedAttempts, legacyPracticeAttempts]);

  // Subject-wise Performance
  const subjectChartData = useMemo(() => {
    const map: Record<PracticeSubject, { correct: number; incorrect: number; timeSec: number }> = {
      Physics: { correct: 0, incorrect: 0, timeSec: 0 },
      Chemistry: { correct: 0, incorrect: 0, timeSec: 0 },
      Mathematics: { correct: 0, incorrect: 0, timeSec: 0 },
    };

    for (const att of completedAttempts) {
      for (const q of att.snapshot.questions) {
        const ans = att.answers[q.id] ?? null;
        const ev = evaluateSingleUnifiedQuestion(q, ans, att.snapshot.markingScheme);
        if (ev.status === 'correct') map[q.subject].correct += 1;
        else if (ev.status === 'incorrect') map[q.subject].incorrect += 1;
        map[q.subject].timeSec += Number(att.questionTimeSec?.[q.id] || 0);
      }
    }

    for (const leg of legacyPracticeAttempts) {
      const sub: PracticeSubject =
        leg.subject === 'Physics'
          ? 'Physics'
          : leg.subject === 'Maths'
          ? 'Mathematics'
          : 'Chemistry';
      map[sub].correct += leg.correct;
      map[sub].incorrect += leg.wrong;
      map[sub].timeSec += leg.durationSec || 0;
    }

    return PRACTICE_SUBJECTS.map((sub) => {
      const rec = map[sub];
      const attempted = rec.correct + rec.incorrect;
      return {
        subject: sub,
        attempted,
        correct: rec.correct,
        incorrect: rec.incorrect,
        accuracy: attempted > 0 ? Math.round((rec.correct / attempted) * 100) : 0,
        timeMin: Math.round(rec.timeSec / 60),
      };
    });
  }, [completedAttempts, legacyPracticeAttempts]);

  // Weekly & Monthly Progress Series
  const progressSeries = useMemo(() => {
    const todayIST = getStudyDayIST();
    const byDay = new Map<string, { attempted: number; correct: number }>();

    for (const a of completedAttempts) {
      const cur = byDay.get(a.studyDayIST) || { attempted: 0, correct: 0 };
      cur.attempted += a.correct + a.incorrect;
      cur.correct += a.correct;
      byDay.set(a.studyDayIST, cur);
    }
    for (const a of legacyPracticeAttempts) {
      const cur = byDay.get(a.studyDayIST) || { attempted: 0, correct: 0 };
      cur.attempted += a.correct + a.wrong;
      cur.correct += a.correct;
      byDay.set(a.studyDayIST, cur);
    }

    if (periodView === 'weekly') {
      const days: Array<{ label: string; attempted: number; accuracy: number }> = [];
      for (let i = 6; i >= 0; i--) {
        const d = addDaysToIST(todayIST, -i);
        const rec = byDay.get(d);
        days.push({
          label: d.slice(5),
          attempted: rec?.attempted || 0,
          accuracy: rec && rec.attempted > 0 ? Math.round((rec.correct / rec.attempted) * 100) : 0,
        });
      }
      return days;
    }

    // Monthly: 4 rolling 7-day weeks
    const weeks: Array<{ label: string; attempted: number; accuracy: number }> = [];
    for (let w = 3; w >= 0; w--) {
      let attempted = 0;
      let correct = 0;
      for (let dOffset = w * 7 + 6; dOffset >= w * 7; dOffset--) {
        const d = addDaysToIST(todayIST, -dOffset);
        const rec = byDay.get(d);
        if (rec) {
          attempted += rec.attempted;
          correct += rec.correct;
        }
      }
      weeks.push({
        label: w === 0 ? 'This Week' : `${w}w Ago`,
        attempted,
        accuracy: attempted > 0 ? Math.round((correct / attempted) * 100) : 0,
      });
    }
    return weeks;
  }, [completedAttempts, legacyPracticeAttempts, periodView]);

  // Most Improved Chapters (comparing earlier attempts vs recent attempts per chapter)
  const mostImprovedChapters = useMemo(() => {
    const ordered = [...completedAttempts].sort((a, b) =>
      (a.completedAt || a.startedAt).localeCompare(b.completedAt || b.startedAt)
    );
    const historyByChapter = new Map<string, { name: string; subject: PracticeSubject; results: boolean[] }>();

    for (const att of ordered) {
      for (const q of att.snapshot.questions) {
        if (!q.chapterId) continue;
        const ev = evaluateSingleUnifiedQuestion(q, att.answers[q.id] ?? null, att.snapshot.markingScheme);
        if (ev.status === 'unattempted') continue;
        const cur = historyByChapter.get(q.chapterId) || {
          name: q.chapterName,
          subject: q.subject,
          results: [],
        };
        cur.results.push(ev.status === 'correct');
        historyByChapter.set(q.chapterId, cur);
      }
    }

    const deltas: Array<{
      chapterId: string;
      name: string;
      subject: PracticeSubject;
      earlyAcc: number;
      recentAcc: number;
      delta: number;
      total: number;
    }> = [];

    historyByChapter.forEach((val, chapterId) => {
      if (val.results.length < 4) return;
      const mid = Math.floor(val.results.length / 2);
      const firstHalf = val.results.slice(0, mid);
      const secondHalf = val.results.slice(mid);
      const earlyAcc = Math.round((firstHalf.filter(Boolean).length / firstHalf.length) * 100);
      const recentAcc = Math.round((secondHalf.filter(Boolean).length / secondHalf.length) * 100);
      deltas.push({
        chapterId,
        name: val.name,
        subject: val.subject,
        earlyAcc,
        recentAcc,
        delta: recentAcc - earlyAcc,
        total: val.results.length,
      });
    });

    return deltas.filter((d) => d.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, 5);
  }, [completedAttempts]);

  const weakestChapters = useMemo(
    () =>
      chapterStats
        .filter((c) => c.status === 'Weak' || (c.attempted >= MIN_ATTEMPTS_FOR_WEAK_VERDICT && c.accuracy < 60))
        .sort((a, b) => a.accuracy - b.accuracy)
        .slice(0, 6),
    [chapterStats]
  );

  // Mistake Category Breakdown (Strictly Practice Mistakes — separated from Mock Tests)
  const practiceMistakes = useMemo(
    () => store.mistakes.filter((m) => m.sourceContext === 'practice'),
    [store.mistakes]
  );

  const mistakeCategoryData = useMemo(() => {
    return MISTAKE_CATS.map((cat) => ({
      category: cat.replace(' Mistakes', ''),
      full: cat,
      active: practiceMistakes.filter((m) => !m.resolved && m.mistakeCategory === cat).length,
      resolved: practiceMistakes.filter((m) => m.resolved && m.mistakeCategory === cat).length,
    }));
  }, [practiceMistakes]);

  // Buddy Comparison Summary
  const buddySummary = useMemo(() => {
    const n = buddySharedAttempts.length;
    if (n === 0) return null;
    const avgAcc = Math.round(buddySharedAttempts.reduce((s, a) => s + a.accuracy, 0) / n);
    const totalCorrect = buddySharedAttempts.reduce((s, a) => s + a.correct, 0);
    return { attempts: n, avgAcc, totalCorrect };
  }, [buddySharedAttempts]);

  const buildStandaloneReportHtml = () => {
    const today = getStudyDayIST();
    const subjectRows = subjectChartData
      .map(
        (s) =>
          `<tr><td>${s.subject}</td><td>${s.attempted}</td><td>${s.correct}</td><td>${s.incorrect}</td><td>${s.accuracy}%</td><td>${s.timeMin}m</td></tr>`
      )
      .join('');
    const weakRows = weakestChapters
      .map(
        (c) =>
          `<tr><td>${c.chapterName}</td><td>${c.subject}</td><td>${c.attempted}</td><td>${c.accuracy}%</td><td>${c.status}</td></tr>`
      )
      .join('');
    const mistakeRows = mistakeCategoryData
      .map((m) => `<tr><td>${m.full}</td><td>${m.active}</td><td>${m.resolved}</td></tr>`)
      .join('');

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>JEE Study 2027 — Performance Report (${studentName})</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; max-width: 820px; margin: 32px auto; padding: 0 20px; line-height: 1.5; }
    h1 { font-size: 22px; margin-bottom: 4px; color: #0f2342; }
    h2 { font-size: 15px; margin-top: 24px; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px; color: #0f2342; }
    .meta { font-size: 12px; color: #64748b; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 16px 0; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; background: #f8fafc; }
    .kpi-label { font-size: 11px; color: #64748b; }
    .kpi-val { font-size: 20px; font-weight: 700; color: #0f2342; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 8px 6px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; }
  </style>
</head>
<body>
  <h1>JEE STUDY 2027 — Personal Practice Performance Report</h1>
  <div class="meta">Student: <strong>${studentName}</strong> · Generated: ${today} (IST) · 100% Local Zero-API Report</div>
  <div class="grid">
    <div class="kpi"><div class="kpi-label">Questions Attempted</div><div class="kpi-val">${kpis.totalAttempted}</div></div>
    <div class="kpi"><div class="kpi-label">Overall Accuracy</div><div class="kpi-val">${kpis.accuracy}%</div></div>
    <div class="kpi"><div class="kpi-label">Time Practised</div><div class="kpi-val">${formatHoursMin(kpis.totalTimeSec)}</div></div>
    <div class="kpi"><div class="kpi-label">Practice Streak</div><div class="kpi-val">${kpis.streak} days</div></div>
  </div>
  <h2>Subject-Wise Performance</h2>
  <table><thead><tr><th>Subject</th><th>Attempted</th><th>Correct</th><th>Incorrect</th><th>Accuracy</th><th>Time</th></tr></thead><tbody>${subjectRows}</tbody></table>
  <h2>Priority Weak Chapters (≥${MIN_ATTEMPTS_FOR_WEAK_VERDICT} Attempts)</h2>
  ${weakRows ? `<table><thead><tr><th>Chapter</th><th>Subject</th><th>Attempted</th><th>Accuracy</th><th>Status</th></tr></thead><tbody>${weakRows}</tbody></table>` : '<p style="font-size:12px;color:#64748b;">No weak chapters flagged yet.</p>'}
  <h2>Mistake Notebook Distribution</h2>
  <table><thead><tr><th>Category</th><th>Active</th><th>Resolved</th></tr></thead><tbody>${mistakeRows}</tbody></table>
</body>
</html>`;
  };

  const handleDownloadHtmlReport = () => {
    const html = buildStandaloneReportHtml();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jee_practice_report_${studentName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${getStudyDayIST()}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onToast('Downloaded standalone performance report (open and press Ctrl/Cmd+P to save as PDF).', 'success');
  };

  return (
    <div className="space-y-4">
      {/* Header with PDF Export */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Practice Analytics &amp; Performance Report
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Live local analytics across Subject Practice, Custom Tests, Daily Challenges, and Mistake Notebook.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPdfReportModal(true)}
            className="px-4 py-2 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export Performance Report (PDF)
          </button>
          <button
            type="button"
            onClick={handleDownloadHtmlReport}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Download Report File
          </button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Questions Attempted', value: kpis.totalAttempted, sub: `${kpis.sessions} sessions` },
          { label: 'Correct Answers', value: kpis.correct, sub: `${kpis.incorrect} incorrect`, accent: 'text-emerald-600' },
          { label: 'Overall Accuracy', value: `${kpis.accuracy}%`, sub: 'Across attempted Qs', accent: 'text-[#3555e8]' },
          { label: 'Total Time Practised', value: formatHoursMin(kpis.totalTimeSec), sub: 'Tracked practice' },
          { label: 'Practice Streak', value: `${kpis.streak}d`, sub: 'Consecutive days', accent: 'text-amber-600' },
          {
            label: "Today's Goal",
            value: `${kpis.todaySolved}/${store.dailyQuestionGoal}`,
            sub: `${Math.min(100, Math.round((kpis.todaySolved / Math.max(1, store.dailyQuestionGoal)) * 100))}% complete`,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs"
          >
            <div className="text-[11px] font-semibold text-slate-500">{card.label}</div>
            <div className={`text-xl font-extrabold font-mono mt-1 tabular-nums ${card.accent || 'text-slate-900 dark:text-white'}`}>
              {card.value}
            </div>
            <div className="text-[10.5px] text-slate-400 mt-0.5">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts Row: Subject Performance + Weekly/Monthly Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Subject-Wise Accuracy &amp; Volume
            </h4>
            <span className="text-[11px] text-slate-400">Physics · Chemistry · Maths</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="correct" name="Correct Qs" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="incorrect" name="Incorrect Qs" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#3555e8]" />
              {periodView === 'weekly' ? 'Weekly Progress (Last 7 Days)' : 'Monthly Progress (Last 4 Weeks)'}
            </h4>
            <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setPeriodView('weekly')}
                className={`px-2.5 py-1 rounded-md ${
                  periodView === 'weekly' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-500'
                }`}
              >
                Weekly
              </button>
              <button
                type="button"
                onClick={() => setPeriodView('monthly')}
                className={`px-2.5 py-1 rounded-md ${
                  periodView === 'monthly' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-500'
                }`}
              >
                Monthly
              </button>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={progressSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="attempted"
                  name="Questions Solved"
                  stroke="#3555e8"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="accuracy"
                  name="Accuracy %"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Mistake Notebook Chart + Weakest & Most Improved Chapters */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Practice Mistake Breakdown ({practiceMistakes.length})
          </h4>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={mistakeCategoryData}
                layout="vertical"
                margin={{ top: 4, right: 12, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                <YAxis type="category" dataKey="category" tick={{ fontSize: 10, fill: '#475569' }} width={90} />
                <Tooltip />
                <Bar dataKey="active" name="Active" fill="#e11d48" radius={[0, 4, 4, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#10b981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3 text-xs">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
            <Award className="w-4 h-4 text-emerald-600" />
            Most Improved Chapters
          </h4>
          {mostImprovedChapters.length === 0 ? (
            <p className="text-slate-400 py-6">
              Solve at least 4 questions across multiple sessions in a chapter to track accuracy improvement over time.
            </p>
          ) : (
            <div className="space-y-2">
              {mostImprovedChapters.map((c) => (
                <div
                  key={c.chapterId}
                  className="p-2.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 dark:text-slate-100 truncate">{c.name}</div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {c.earlyAcc}% → {c.recentAcc}% ({c.total} Qs)
                    </div>
                  </div>
                  <span className="font-mono font-extrabold text-emerald-600 shrink-0 tabular-nums">
                    +{c.delta}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3 text-xs">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#3555e8]" />
            Self vs {buddyName}
          </h4>
          <div className="space-y-2.5">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <div className="text-[11px] text-slate-500">{studentName} (You)</div>
              <div className="text-lg font-extrabold font-mono text-[#0f2342] dark:text-white tabular-nums">
                {kpis.accuracy}% acc
              </div>
              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                {kpis.correct} correct · {kpis.sessions} sessions
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <div className="text-[11px] text-slate-500">{buddyName} (Shared)</div>
              {buddySummary ? (
                <>
                  <div className="text-lg font-extrabold font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {buddySummary.avgAcc}% acc
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {buddySummary.totalCorrect} correct · {buddySummary.attempts} shared
                  </div>
                </>
              ) : (
                <div className="text-xs text-slate-400 mt-1">No shared practice logs yet.</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* PRINT / EXPORT PDF MODAL (100% iFrame Safe via window.print()) */}
      {showPdfReportModal && (
        <div className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0 print:static">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-3xl w-full shadow-2xl overflow-hidden print:shadow-none print:border-0 print:max-w-none">
            <div className="px-5 py-3.5 bg-[#0f2342] text-white flex items-center justify-between gap-3 print:hidden">
              <div className="text-sm font-bold inline-flex items-center gap-2">
                <Flame className="w-4 h-4 text-emerald-300" />
                Personal Performance Report Preview — Save as PDF
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save as PDF
                </button>
                <button
                  type="button"
                  onClick={handleDownloadHtmlReport}
                  className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold"
                >
                  Download HTML
                </button>
                <button
                  type="button"
                  onClick={() => setShowPdfReportModal(false)}
                  className="p-1.5 rounded-lg hover:bg-white/15 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto print:max-h-none print:overflow-visible text-slate-900 dark:text-slate-100">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#3555e8]">
                    JEE STUDY 2027 · Personal Practice Report
                  </div>
                  <h2 className="text-xl font-extrabold mt-0.5">{studentName}</h2>
                </div>
                <div className="text-xs font-mono text-slate-500">Generated {getStudyDayIST()} (IST)</div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div className="text-slate-500">Attempted</div>
                  <div className="text-lg font-extrabold font-mono mt-0.5">{kpis.totalAttempted}</div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div className="text-slate-500">Accuracy</div>
                  <div className="text-lg font-extrabold font-mono mt-0.5 text-emerald-600">{kpis.accuracy}%</div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div className="text-slate-500">Time Practised</div>
                  <div className="text-lg font-extrabold font-mono mt-0.5">{formatHoursMin(kpis.totalTimeSec)}</div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div className="text-slate-500">Practice Streak</div>
                  <div className="text-lg font-extrabold font-mono mt-0.5">{kpis.streak} days</div>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold mb-2">Subject-Wise Summary</h3>
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                      <th className="py-2">Subject</th>
                      <th className="py-2 text-right">Attempted</th>
                      <th className="py-2 text-right">Correct</th>
                      <th className="py-2 text-right">Wrong</th>
                      <th className="py-2 text-right">Accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                    {subjectChartData.map((s) => (
                      <tr key={s.subject}>
                        <td className="py-2 font-sans font-bold">{s.subject}</td>
                        <td className="py-2 text-right">{s.attempted}</td>
                        <td className="py-2 text-right text-emerald-600">{s.correct}</td>
                        <td className="py-2 text-right text-rose-600">{s.incorrect}</td>
                        <td className="py-2 text-right font-bold">{s.accuracy}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <h3 className="text-sm font-bold mb-2">Weakest Chapters Focus List</h3>
                {weakestChapters.length === 0 ? (
                  <p className="text-xs text-slate-500">No weak chapters flagged yet.</p>
                ) : (
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                        <th className="py-2">Chapter</th>
                        <th className="py-2">Subject</th>
                        <th className="py-2 text-right">Attempted</th>
                        <th className="py-2 text-right">Accuracy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {weakestChapters.map((c) => (
                        <tr key={c.chapterId}>
                          <td className="py-2 font-sans font-semibold">{c.chapterName}</td>
                          <td className="py-2 font-sans">{c.subject}</td>
                          <td className="py-2 text-right">{c.attempted}</td>
                          <td className="py-2 text-right text-rose-600 font-bold">{c.accuracy}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * DEDICATED COMPARISON VS STUDY BUDDY PANEL (Inside Practice -> Analysis)
 * ========================================================================== */
interface PracticeBuddyComparisonPanelProps {
  studentName: string;
  buddyName: string;
  store: StudentPracticeStore;
  legacyPracticeAttempts: TestAttempt[];
  buddySharedAttempts: TestAttempt[];
}

export const PracticeBuddyComparisonPanel: React.FC<PracticeBuddyComparisonPanelProps> = ({
  studentName,
  buddyName,
  store,
  legacyPracticeAttempts,
  buddySharedAttempts,
}) => {
  const completedAttempts = useMemo(
    () => store.attempts.filter((a) => a.status === 'completed'),
    [store.attempts]
  );

  const myStats = useMemo(() => {
    let correct = 0;
    let incorrect = 0;
    let totalTimeSec = 0;
    const bySub: Record<PracticeSubject, { correct: number; incorrect: number }> = {
      Physics: { correct: 0, incorrect: 0 },
      Chemistry: { correct: 0, incorrect: 0 },
      Mathematics: { correct: 0, incorrect: 0 },
    };

    for (const att of completedAttempts) {
      correct += att.correct;
      incorrect += att.incorrect;
      totalTimeSec += att.timeSpentSec || 0;
      for (const q of att.snapshot.questions) {
        const ev = evaluateSingleUnifiedQuestion(q, att.answers[q.id] ?? null, att.snapshot.markingScheme);
        if (ev.status === 'correct') bySub[q.subject].correct += 1;
        else if (ev.status === 'incorrect') bySub[q.subject].incorrect += 1;
      }
    }
    for (const leg of legacyPracticeAttempts) {
      correct += leg.correct;
      incorrect += leg.wrong;
      totalTimeSec += leg.durationSec || 0;
      const sub: PracticeSubject =
        leg.subject === 'Physics' ? 'Physics' : leg.subject === 'Maths' ? 'Mathematics' : 'Chemistry';
      bySub[sub].correct += leg.correct;
      bySub[sub].incorrect += leg.wrong;
    }

    const attempted = correct + incorrect;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    return {
      sessions: completedAttempts.length + legacyPracticeAttempts.length,
      attempted,
      correct,
      incorrect,
      accuracy,
      totalTimeSec,
      bySub,
    };
  }, [completedAttempts, legacyPracticeAttempts]);

  const buddyStats = useMemo(() => {
    let correct = 0;
    let incorrect = 0;
    let totalTimeSec = 0;
    const bySub: Record<PracticeSubject, { correct: number; incorrect: number }> = {
      Physics: { correct: 0, incorrect: 0 },
      Chemistry: { correct: 0, incorrect: 0 },
      Mathematics: { correct: 0, incorrect: 0 },
    };

    for (const att of buddySharedAttempts) {
      correct += att.correct;
      incorrect += att.wrong;
      totalTimeSec += att.durationSec || 0;
      const sub: PracticeSubject =
        att.subject === 'Physics' ? 'Physics' : att.subject === 'Maths' ? 'Mathematics' : 'Chemistry';
      bySub[sub].correct += att.correct;
      bySub[sub].incorrect += att.wrong;
    }

    const attempted = correct + incorrect;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    return {
      sessions: buddySharedAttempts.length,
      attempted,
      correct,
      incorrect,
      accuracy,
      totalTimeSec,
      bySub,
    };
  }, [buddySharedAttempts]);

  const subjectCompareData = useMemo(
    () =>
      PRACTICE_SUBJECTS.map((sub) => {
        const m = myStats.bySub[sub];
        const b = buddyStats.bySub[sub];
        const mAtt = m.correct + m.incorrect;
        const bAtt = b.correct + b.incorrect;
        const mAcc = mAtt > 0 ? Math.round((m.correct / mAtt) * 100) : 0;
        const bAcc = bAtt > 0 ? Math.round((b.correct / bAtt) * 100) : 0;
        return {
          subject: sub,
          myAcc: mAcc,
          buddyAcc: bAcc,
          mySolved: mAtt,
          buddySolved: bAtt,
          delta: mAtt > 0 && bAtt > 0 ? mAcc - bAcc : null,
        };
      }),
    [myStats, buddyStats]
  );

  const accDelta = myStats.attempted > 0 && buddyStats.attempted > 0 ? myStats.accuracy - buddyStats.accuracy : null;

  return (
    <div className="space-y-4">
      {/* Head-to-Head Hero Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-900 shadow-xs space-y-1">
          <div className="font-bold text-[#3555e8]">{studentName} (You)</div>
          <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white tabular-nums">
            {myStats.attempted > 0 ? `${myStats.accuracy}% acc` : 'No Practice Yet'}
          </div>
          <div className="text-slate-500 font-mono tabular-nums">
            {myStats.correct} correct / {myStats.attempted} solved · {myStats.sessions} sessions ·{' '}
            {formatHoursMin(myStats.totalTimeSec)}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900 shadow-xs space-y-1">
          <div className="font-bold text-emerald-700 dark:text-emerald-400">{buddyName} (Shared)</div>
          <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white tabular-nums">
            {buddyStats.attempted > 0 ? `${buddyStats.accuracy}% acc` : 'Awaiting Logs'}
          </div>
          <div className="text-slate-500 font-mono tabular-nums">
            {buddyStats.correct} correct / {buddyStats.attempted} solved · {buddyStats.sessions} shared ·{' '}
            {formatHoursMin(buddyStats.totalTimeSec)}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#3555e8]" />
            Practice Head-to-Head Edge
          </div>
          <div className="text-xl font-extrabold text-slate-900 dark:text-white">
            {accDelta === null
              ? 'Awaiting Both Students'
              : accDelta > 0
              ? `${studentName} leads (+${accDelta}%)`
              : accDelta < 0
              ? `${buddyName} leads (+${Math.abs(accDelta)}%)`
              : 'Tied Exactly'}
          </div>
          <div className="text-slate-500">
            Volume difference: {myStats.attempted - buddyStats.attempted >= 0 ? '+' : ''}
            {myStats.attempted - buddyStats.attempted} questions
          </div>
        </div>
      </div>

      {/* Subject Accuracy Comparison Chart */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Subject Accuracy Comparison — {studentName} vs {buddyName}
            </h4>
            <p className="text-xs text-slate-500">
              Side-by-side practice accuracy across Physics, Chemistry &amp; Mathematics
            </p>
          </div>
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={subjectCompareData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
              <Tooltip />
              <Bar dataKey="myAcc" name={`${studentName} Acc %`} fill="#3555e8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="buddyAcc" name={`${buddyName} Acc %`} fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Subject-Wise Head-to-Head Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs overflow-x-auto space-y-3">
        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
          Subject-Wise Practice Ledger ({studentName} vs {buddyName})
        </h4>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
              {[
                'Subject',
                `${studentName} Solved`,
                `${studentName} Acc`,
                `${buddyName} Solved`,
                `${buddyName} Acc`,
                'Delta',
                'Leader',
              ].map((h) => (
                <th key={h} className="py-2 px-2 text-left font-semibold whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
            {subjectCompareData.map((row) => (
              <tr key={row.subject}>
                <td className="py-2.5 px-2 font-sans font-bold text-slate-900 dark:text-white">{row.subject}</td>
                <td className="py-2.5 px-2">{row.mySolved}</td>
                <td className="py-2.5 px-2 font-bold text-[#3555e8]">
                  {row.mySolved > 0 ? `${row.myAcc}%` : '—'}
                </td>
                <td className="py-2.5 px-2">{row.buddySolved}</td>
                <td className="py-2.5 px-2 font-bold text-emerald-600">
                  {row.buddySolved > 0 ? `${row.buddyAcc}%` : '—'}
                </td>
                <td
                  className={`py-2.5 px-2 font-bold ${
                    row.delta === null
                      ? 'text-slate-400'
                      : row.delta >= 0
                      ? 'text-emerald-600'
                      : 'text-rose-600'
                  }`}
                >
                  {row.delta === null ? '—' : row.delta >= 0 ? `+${row.delta}%` : `${row.delta}%`}
                </td>
                <td className="py-2.5 px-2 font-sans text-slate-600 dark:text-slate-300">
                  {row.delta === null
                    ? 'Awaiting data'
                    : row.delta > 0
                    ? studentName
                    : row.delta < 0
                    ? buddyName
                    : 'Tied'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
