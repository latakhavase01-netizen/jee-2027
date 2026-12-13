import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Image as ImageIcon,
  RotateCcw,
  ShieldCheck,
  Target,
  Timer,
  X,
} from 'lucide-react';
import {
  evaluateRankersAttempt,
  optionNumberToLabel,
  RANKERS_SUBJECTS,
  RankersSubject,
  RankersTestDef,
} from '../data/rankers';
import { TestAttempt } from '../types';
import { MathText } from './MathText';
import { PdfQuestionSliceViewer, PdfTightFigureCrop } from './PdfQuestionSliceViewer';

interface RankersResultReviewModalProps {
  test: RankersTestDef;
  attempt: TestAttempt;
  onRetake: () => void;
  onRetryWrongQuestions?: () => void;
  onClose: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${m}m ${rem}s`;
  if (m > 0) return `${m}m ${rem}s`;
  return `${rem}s`;
}

export const RankersResultReviewModal: React.FC<RankersResultReviewModalProps> = ({
  test,
  attempt,
  onRetake,
  onRetryWrongQuestions,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'solutions' | 'chapters'>('overview');
  const [solSubject, setSolSubject] = useState<'All' | RankersSubject>('All');
  const [solStatus, setSolStatus] = useState<'all' | 'correct' | 'incorrect' | 'unattempted'>('all');
  const [showAllOriginalPrints, setShowAllOriginalPrints] = useState<boolean>(false);
  const [showOriginalRefQs, setShowOriginalRefQs] = useState<Record<number, boolean>>({});
  const testCode = test.testCode || `JRTS-${String(test.paperNumber).padStart(3, '0')}`;

  const evaluation = useMemo(
    () => evaluateRankersAttempt(test, attempt.answers, attempt.questionTimeSec),
    [test, attempt.answers, attempt.questionTimeSec]
  );

  const filteredQuestions = useMemo(() => {
    return test.questions.filter((q) => {
      if (solSubject !== 'All' && q.subject !== solSubject) return false;
      const res = evaluation.questionResults[q.qNo - 1];
      if (solStatus !== 'all' && res.status !== solStatus) return false;
      return true;
    });
  }, [test.questions, solSubject, solStatus, evaluation.questionResults]);

  const timeMetrics = useMemo(() => {
    const totalDurationSec = Math.max(1, attempt.durationSec || 0);
    const attemptedCount = evaluation.correct + evaluation.incorrect;
    const avgTimeAllSec = Math.round(totalDurationSec / 75);
    const avgTimeAttemptedSec = attemptedCount > 0 ? Math.round(totalDurationSec / attemptedCount) : 0;

    const trackedQs = evaluation.questionResults
      .filter((r) => (r.timeSec || 0) > 0)
      .sort((a, b) => (b.timeSec || 0) - (a.timeSec || 0));

    const totalTrackedSec = trackedQs.reduce((s, q) => s + (q.timeSec || 0), 0);
    const mostTimeConsuming = trackedQs.slice(0, 6);

    return {
      totalDurationSec,
      avgTimeAllSec,
      avgTimeAttemptedSec,
      hasPerQuestionTime: trackedQs.length > 0,
      totalTrackedSec,
      mostTimeConsuming,
    };
  }, [attempt.durationSec, evaluation]);

  const { percentileReport } = evaluation;

  const tabs = [
    { id: 'overview' as const, label: 'Score, Charts & Time Analysis', icon: BarChart3 },
    ...(test.hasVerifiedChapters
      ? [{ id: 'chapters' as const, label: `Chapter Performance (${evaluation.chapters.length})`, icon: Target }]
      : []),
    { id: 'solutions' as const, label: 'Question-Wise Review & Solutions (75 Qs)', icon: BookOpen },
  ];

  const correctPct = Math.round((evaluation.correct / 75) * 100);
  const incorrectPct = Math.round((evaluation.incorrect / 75) * 100);
  const unattemptedPct = Math.max(0, 100 - correctPct - incorrectPct);

  return (
    <div className="fixed inset-0 z-[105] bg-[#f4f6fa] dark:bg-slate-950 overflow-y-auto">
      {/* Top Bar */}
      <div className="sticky top-0 z-20 bg-[#0f2342] text-white border-b border-slate-800 shadow-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                JEE RANKERS · {testCode} · Result &amp; Analysis
              </span>
              <span className="text-[10px] font-mono text-blue-200">{attempt.studyDayIST}</span>
            </div>
            <h1 className="text-sm sm:text-base font-extrabold truncate mt-0.5">
              JEE Rankers Test Series {test.paperNumber} — Mock Test Performance Summary
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onRetryWrongQuestions && evaluation.incorrect + evaluation.unattempted > 0 && (
              <button
                type="button"
                onClick={onRetryWrongQuestions}
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Target className="w-3.5 h-3.5" />
                Retry Wrong &amp; Skipped ({evaluation.incorrect + evaluation.unattempted})
              </button>
            )}
            <button
              type="button"
              onClick={onRetake}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retake Test
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/15 hover:bg-rose-500 text-white transition-colors"
              title="Close Analysis"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pb-2.5 flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                  active ? 'bg-white text-[#0f2342] shadow-xs' : 'bg-white/10 text-blue-100 hover:bg-white/20'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* BODY */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5 pb-16">
        {/* ================= TAB 1: OVERVIEW ================= */}
        {activeTab === 'overview' && (
          <>
            {/* Hero Score Card Matching 06_result_analysis.png + Percentage & Avg Time */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 text-center shadow-xs space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                FINAL SCORE ({testCode})
              </div>
              <div className="text-4xl sm:text-5xl font-extrabold font-mono text-[#0f2342] dark:text-white tracking-tight">
                {evaluation.totalScore}{' '}
                <span className="text-2xl sm:text-3xl text-slate-400">/ 300</span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-500 pt-1">
                <span>
                  Percentage:{' '}
                  <b className="font-mono text-[#0f2342] dark:text-white">{evaluation.percentage.toFixed(1)}%</b>
                </span>
                <span>
                  Accuracy: <b className="font-mono text-slate-800 dark:text-slate-200">{evaluation.accuracy}%</b>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Total time:{' '}
                  <b className="font-mono text-slate-800 dark:text-slate-200">
                    {formatDuration(timeMetrics.totalDurationSec)}
                  </b>
                </span>
                <span>
                  Avg / Q:{' '}
                  <b className="font-mono text-slate-800 dark:text-slate-200">
                    {formatDuration(timeMetrics.avgTimeAllSec)}
                  </b>
                </span>
                <span>
                  Est. Percentile:{' '}
                  <b className="font-mono text-emerald-700 dark:text-emerald-300">
                    {percentileReport.approxPercentile.toFixed(2)} %ile
                  </b>
                </span>
              </div>
            </div>

            {/* 3 Stat Cards + Correct / Incorrect / Unattempted Breakdown Bar Chart */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900 p-3.5 text-center">
                  <div className="text-2xl sm:text-3xl font-extrabold font-mono text-emerald-600">
                    {evaluation.correct}
                  </div>
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5">Correct</div>
                  <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 font-bold mt-0.5">
                    +{evaluation.correct * 4} marks ({correctPct}%)
                  </div>
                </div>
                <div className="rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900 p-3.5 text-center">
                  <div className="text-2xl sm:text-3xl font-extrabold font-mono text-rose-600">
                    {evaluation.incorrect}
                  </div>
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5">Incorrect</div>
                  <div className="text-[10px] font-mono text-rose-700 dark:text-rose-300 font-bold mt-0.5">
                    −{evaluation.incorrect} marks ({incorrectPct}%)
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-3.5 text-center">
                  <div className="text-2xl sm:text-3xl font-extrabold font-mono text-slate-600 dark:text-slate-300">
                    {evaluation.unattempted}
                  </div>
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5">Unattempted</div>
                  <div className="text-[10px] font-mono text-slate-500 font-bold mt-0.5">
                    0 marks ({unattemptedPct}%)
                  </div>
                </div>
              </div>

              {/* Proportional Stacked Breakdown Chart */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                  <span>Attempt Distribution (75 Questions)</span>
                  <span className="font-mono">
                    {evaluation.correct} Correct · {evaluation.incorrect} Incorrect · {evaluation.unattempted} Skipped
                  </span>
                </div>
                <div className="h-3.5 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                  {correctPct > 0 && (
                    <div
                      className="h-full bg-emerald-600 transition-all"
                      style={{ width: `${correctPct}%` }}
                      title={`Correct: ${evaluation.correct}`}
                    />
                  )}
                  {incorrectPct > 0 && (
                    <div
                      className="h-full bg-rose-500 transition-all"
                      style={{ width: `${incorrectPct}%` }}
                      title={`Incorrect: ${evaluation.incorrect}`}
                    />
                  )}
                  {unattemptedPct > 0 && (
                    <div
                      className="h-full bg-slate-300 dark:bg-slate-600 transition-all"
                      style={{ width: `${unattemptedPct}%` }}
                      title={`Unattempted: ${evaluation.unattempted}`}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Subject-wise Comparison Chart + Physics / Chemistry / Maths Cards */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  Subject-wise Performance &amp; Comparison
                </h2>
                <span className="text-xs font-mono text-slate-500">
                  MCQ: {evaluation.mcq.score}/240 ({evaluation.mcq.accuracy}% acc) · Integer:{' '}
                  {evaluation.integer.score}/60 ({evaluation.integer.accuracy}% acc)
                </span>
              </div>

              <div className="space-y-4">
                {RANKERS_SUBJECTS.map((sub) => {
                  const s = evaluation.subjects[sub];
                  const pct = Math.max(0, Math.min(100, Math.round((s.score / 100) * 100)));
                  return (
                    <div key={sub} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                        <span className="font-bold text-slate-800 dark:text-slate-100 w-28 shrink-0">{sub}</span>
                        <div className="flex-1 h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono font-extrabold text-slate-900 dark:text-white w-16 text-right shrink-0">
                          {s.score}/100
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 pl-0 sm:pl-31 gap-2">
                        <span>
                          Correct: <b className="text-emerald-600">{s.correct}</b> · Wrong:{' '}
                          <b className="text-rose-600">{s.incorrect}</b> · Skipped: {s.unattempted} · Acc:{' '}
                          <b>{s.accuracy}%</b>
                        </span>
                        <span className="font-mono">
                          MCQ {s.mcqCorrect}/20 · Int {s.intCorrect}/5
                          {s.timeSec > 0 ? ` · Time ${formatDuration(s.timeSec)}` : ''}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* TIME MANAGEMENT ANALYSIS & MOST TIME-CONSUMING QUESTIONS */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Timer className="w-4 h-4 text-[#0f2342] dark:text-blue-300" />
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                    Time Management Analysis
                  </h2>
                </div>
                <span className="text-xs font-mono text-slate-500">
                  Avg per Attempted Q: <b>{formatDuration(timeMetrics.avgTimeAttemptedSec)}</b>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* Per-Subject Time Share */}
                <div className="space-y-2.5">
                  <div className="font-extrabold text-slate-800 dark:text-slate-100">
                    Subject-Wise Time Allocation
                  </div>
                  {timeMetrics.hasPerQuestionTime ? (
                    <div className="space-y-2.5">
                      {RANKERS_SUBJECTS.map((sub) => {
                        const sec = evaluation.subjects[sub].timeSec || 0;
                        const share =
                          timeMetrics.totalTrackedSec > 0
                            ? Math.round((sec / timeMetrics.totalTrackedSec) * 100)
                            : 0;
                        return (
                          <div key={sub} className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">{sub}</span>
                              <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                                {formatDuration(sec)} ({share}%)
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#0f2342] dark:bg-blue-400"
                                style={{ width: `${share}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-slate-500 leading-relaxed">
                      Total exam duration: <b>{formatDuration(timeMetrics.totalDurationSec)}</b> (average{' '}
                      <b>{formatDuration(timeMetrics.avgTimeAllSec)}</b> per question across 75 questions). Detailed
                      per-question timing is automatically recorded for all new attempts.
                    </p>
                  )}
                </div>

                {/* Most Time-Consuming Questions */}
                <div className="space-y-2.5">
                  <div className="font-extrabold text-slate-800 dark:text-slate-100">
                    Most Time-Consuming Questions
                  </div>
                  {timeMetrics.mostTimeConsuming.length > 0 ? (
                    <div className="space-y-1.5">
                      {timeMetrics.mostTimeConsuming.map((q) => (
                        <div
                          key={q.qNo}
                          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono font-extrabold text-[#0f2342] dark:text-blue-300">
                              Q{String(q.qNo).padStart(2, '0')}
                            </span>
                            <span className="text-slate-600 dark:text-slate-300 truncate">{q.subject}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                q.status === 'correct'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : q.status === 'incorrect'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {q.status}
                            </span>
                          </div>
                          <span className="font-mono font-extrabold text-slate-800 dark:text-slate-100 shrink-0">
                            {formatDuration(q.timeSec || 0)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-slate-500 leading-relaxed">
                      Target keeping single-correct MCQs under <b>2m 00s</b> and numericals under <b>3m 00s</b> so you
                      finish all 75 questions with 15 minutes reserved for final review.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* 100% Free Percentile Calculator, AIR Predictor & Revision Recommendations */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                      100% Free Percentile Calculator, AIR Rank Predictor &amp; Revision Plan
                    </h2>
                    <p className="text-[11px] text-slate-500">{percentileReport.paperDifficultyNote}</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-extrabold">
                  100% Free · Zero API Key
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                  <div className="text-[11px] font-bold text-slate-500">Predicted NTA Percentile</div>
                  <div className="text-2xl font-extrabold font-mono text-[#0f2342] dark:text-white mt-1">
                    {percentileReport.approxPercentile.toFixed(2)} %ile
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Shift Band: {percentileReport.percentileRange}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900">
                  <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    Estimated All-India Rank (AIR)
                  </div>
                  <div className="text-xl font-extrabold font-mono text-emerald-900 dark:text-emerald-200 mt-1">
                    ~AIR {percentileReport.estimatedAir.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{percentileReport.estimatedAirBand}</div>
                </div>

                <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-900">
                  <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    Admission Band
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-1 leading-snug">
                    {percentileReport.categoryBand}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                    {percentileReport.verdict}
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                {percentileReport.summary}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-1.5">
                  <div className="font-extrabold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" /> Key Strengths
                  </div>
                  <ul className="space-y-1 text-slate-700 dark:text-slate-200">
                    {percentileReport.strengths.map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 space-y-1.5">
                  <div className="font-extrabold text-rose-800 dark:text-rose-300 inline-flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5" /> Revision Recommendations
                  </div>
                  <ul className="space-y-1 text-slate-700 dark:text-slate-200">
                    {percentileReport.actionItems.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('solutions')}
                className="w-full py-3 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] text-white text-xs font-extrabold uppercase tracking-wide inline-flex items-center justify-center gap-2 shadow-xs"
              >
                <BookOpen className="w-4 h-4" />
                Review All 75 Questions, Printed Pictures, Official Answers &amp; Solutions
              </button>
            </div>
          </>
        )}

        {/* ================= TAB 2: CHAPTER-WISE PERFORMANCE (Papers 1-4) ================= */}
        {activeTab === 'chapters' && test.hasVerifiedChapters && (
          <div className="space-y-4">
            {RANKERS_SUBJECTS.map((sub) => {
              const rows = evaluation.chapters.filter((c) => c.subject === sub);
              return (
                <div
                  key={sub}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {sub} — Chapter-Wise Analysis
                    </h3>
                    <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300">
                      {evaluation.subjects[sub].score} / 100
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                          <th className="py-2 pr-3 font-bold">Chapter</th>
                          <th className="py-2 px-2 font-bold text-center">Qs</th>
                          <th className="py-2 px-2 font-bold text-center">Correct</th>
                          <th className="py-2 px-2 font-bold text-center">Wrong</th>
                          <th className="py-2 px-2 font-bold text-center">Skipped</th>
                          <th className="py-2 px-2 font-bold text-right">Score</th>
                          <th className="py-2 pl-3 font-bold text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {rows.map((ch) => (
                          <tr key={ch.chapter}>
                            <td className="py-2.5 pr-3 font-semibold text-slate-800 dark:text-slate-100">
                              {ch.chapter}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono">{ch.total}</td>
                            <td className="py-2.5 px-2 text-center font-mono text-emerald-600 font-bold">
                              {ch.correct}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono text-rose-600 font-bold">
                              {ch.incorrect}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono text-slate-400">
                              {ch.unattempted}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-bold">
                              {ch.score}/{ch.maxMarks}
                            </td>
                            <td className="py-2.5 pl-3 text-right">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                                  ch.tag === 'Strength'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : ch.tag === 'Weakness'
                                    ? 'bg-rose-100 text-rose-800'
                                    : ch.tag === 'Average'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {ch.tag}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ================= TAB 3: QUESTION-WISE TYPED REVIEW & SOLUTIONS ================= */}
        {activeTab === 'solutions' && (
          <div className="space-y-4">
            {/* Filters + Show All Original Question Prints Toggle */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['All', ...RANKERS_SUBJECTS] as const).map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setSolSubject(sub)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                        solSubject === sub
                          ? 'bg-[#0f2342] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sub}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `All (${evaluation.questionResults.length})` },
                      { id: 'correct', label: `Correct (${evaluation.correct})` },
                      { id: 'incorrect', label: `Incorrect (${evaluation.incorrect})` },
                      { id: 'unattempted', label: `Unattempted (${evaluation.unattempted})` },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSolStatus(st.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                        solStatus === st.id
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-slate-500">
                  Showing <b>{filteredQuestions.length}</b> of 75 questions · Green = Correct, Red = Incorrect, Grey =
                  Unattempted
                </span>
                <button
                  type="button"
                  onClick={() => setShowAllOriginalPrints((v) => !v)}
                  className={`px-3 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors ${
                    showAllOriginalPrints
                      ? 'bg-[#0f2342] text-white border-[#0f2342]'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-blue-50'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  {showAllOriginalPrints ? 'Hide All Original Question Prints' : 'Show All Original Question Prints'}
                </button>
              </div>
            </div>

            {filteredQuestions.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
                No questions match the selected filter.
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredQuestions.map((q) => {
                  const res = evaluation.questionResults[q.qNo - 1];
                  const showRef = showAllOriginalPrints || Boolean(showOriginalRefQs[q.qNo]);
                  const userDisplay =
                    res.userAnswer === null || res.userAnswer === ''
                      ? 'Unattempted'
                      : q.type === 'single_correct_mcq'
                      ? `Option ${optionNumberToLabel(res.userAnswer)}`
                      : String(res.userAnswer);

                  const borderAccent =
                    res.status === 'correct'
                      ? 'border-l-4 border-l-emerald-500'
                      : res.status === 'incorrect'
                      ? 'border-l-4 border-l-rose-500'
                      : 'border-l-4 border-l-slate-300 dark:border-l-slate-700';

                  return (
                    <div
                      key={q.qNo}
                      className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 ${borderAccent} p-5 shadow-xs space-y-3.5`}
                    >
                      {/* Header Row */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-1 rounded-lg bg-[#0f2342] text-white font-mono text-xs font-extrabold">
                            Q{String(q.qNo).padStart(2, '0')}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold uppercase">
                            {q.subject}
                          </span>
                          {test.hasVerifiedChapters && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold">
                              {q.chapter}
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-slate-400">
                            {q.type === 'single_correct_mcq' ? 'MCQ' : 'Numerical'}
                          </span>
                          {(res.timeSec || 0) > 0 && (
                            <span className="text-[10px] font-mono text-slate-500 inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {formatDuration(res.timeSec || 0)}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold font-mono ${
                              res.status === 'correct'
                                ? 'bg-emerald-100 text-emerald-800'
                                : res.status === 'incorrect'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {res.status === 'correct'
                              ? 'Correct · +4'
                              : res.status === 'incorrect'
                              ? 'Incorrect · −1'
                              : 'Unattempted · 0'}
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              setShowOriginalRefQs((prev) => ({ ...prev, [q.qNo]: !prev[q.qNo] }))
                            }
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 inline-flex items-center gap-1"
                          >
                            {showRef ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            {showRef ? 'Hide Print' : 'Original Print'}
                          </button>
                        </div>
                      </div>

                      {/* Typed KaTeX Question Statement */}
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                        <MathText text={q.questionText || ''} />
                      </div>

                      {/* Separate Tight Figure if present */}
                      {q.figureSlice && (
                        <PdfTightFigureCrop
                          pdfUrl={test.pdfUrl}
                          slice={q.figureSlice}
                          alt={`Figure for Question ${q.qNo}`}
                          variant="figure"
                        />
                      )}

                      {/* Typed Options A/B/C/D Highlighting Correct & Selected */}
                      {q.type === 'single_correct_mcq' && q.options && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt) => {
                            const isCorrectOpt = opt.optionNumber === q.correctOption;
                            const isUserPick =
                              res.userAnswer !== null && Number(res.userAnswer) === opt.optionNumber;
                            let cls =
                              'border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30';
                            if (isCorrectOpt) {
                              cls =
                                'border-emerald-400 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/35';
                            } else if (isUserPick) {
                              cls = 'border-rose-400 bg-rose-50/70 dark:border-rose-700 dark:bg-rose-950/35';
                            }
                            return (
                              <div
                                key={opt.label}
                                className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center gap-2.5 ${cls}`}
                              >
                                <span className="font-mono font-extrabold text-slate-700 dark:text-slate-200 shrink-0">
                                  {opt.label}.
                                </span>
                                <div className="flex-1 min-w-0 text-slate-800 dark:text-slate-100">
                                  {opt.figureSlice ? (
                                    <PdfTightFigureCrop
                                      pdfUrl={test.pdfUrl}
                                      slice={opt.figureSlice}
                                      alt={`Option ${opt.label}`}
                                      variant="option"
                                    />
                                  ) : (
                                    <MathText text={opt.text} />
                                  )}
                                </div>
                                {isCorrectOpt && (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Individual Tightly-Cropped Original Printed Question & Options Picture */}
                      {showRef && (
                        <div className="pt-1 rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 p-3 space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#0f2342] dark:text-blue-200">
                            Original Printed Question &amp; Options — Q{String(q.qNo).padStart(2, '0')} (Tight Single-Question Crop)
                          </div>
                          <PdfQuestionSliceViewer
                            pdfUrl={test.pdfUrl}
                            slices={q.slices}
                            qNo={q.qNo}
                            compact
                            showFullPageButton={false}
                          />
                        </div>
                      )}

                      {/* Student Answer vs Official Correct Answer */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between">
                          <span className="text-slate-500 font-semibold">Your Answer</span>
                          <span
                            className={`font-mono font-extrabold ${
                              res.status === 'correct'
                                ? 'text-emerald-600'
                                : res.status === 'incorrect'
                                ? 'text-rose-600'
                                : 'text-slate-400'
                            }`}
                          >
                            {userDisplay}
                          </span>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900 flex items-center justify-between">
                          <span className="text-emerald-800 dark:text-emerald-300 font-semibold">
                            Official Answer Key (p.{test.answerKeyPage})
                          </span>
                          <span className="font-mono font-extrabold text-emerald-700 dark:text-emerald-300">
                            {res.correctAnswer}
                          </span>
                        </div>
                      </div>

                      {/* Verified Solution */}
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 space-y-1">
                        <div className="text-[10px] font-extrabold text-[#0f2342] dark:text-blue-300 uppercase tracking-wider">
                          Verified Solution
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                          <MathText text={q.solution} />
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
