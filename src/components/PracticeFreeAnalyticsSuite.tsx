import React, { useMemo, useState } from 'react';
import {
  Award,
  Calculator,
  Flame,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { predictFreePracticeSheetProjection } from '../data/rankers';
import { PracticeTestPaper, SubjectKey, TestAttempt } from '../types';

interface PracticeFreeAnalyticsSuiteProps {
  myAttempts: TestAttempt[];
  buddyAttempts: TestAttempt[];
  papers: PracticeTestPaper[];
  myName: string;
  buddyName: string;
  selectedSubject: SubjectKey;
  compact?: boolean;
}

const SUBJECTS: Array<{ key: SubjectKey; label: string }> = [
  { key: 'Physics', label: 'Physics' },
  { key: 'Maths', label: 'Mathematics' },
  { key: 'IOC', label: 'Inorganic Chem' },
  { key: 'OC', label: 'Organic Chem' },
  { key: 'PC', label: 'Physical Chem' },
];

function classifyAttemptCategory(
  attempt: TestAttempt,
  paperCategoryMap: Map<string, 'jee_replica' | 'pyq_sheet'>
): 'jee_replica' | 'pyq_sheet' {
  if (attempt.category === 'pyq_sheet') return 'pyq_sheet';
  if (attempt.category === 'jee_replica') return 'jee_replica';
  if (attempt.paperId && paperCategoryMap.has(attempt.paperId)) {
    return paperCategoryMap.get(attempt.paperId)!;
  }
  if (/pyq|previous\s*year|\b20\d{2}\b/i.test(attempt.title)) return 'pyq_sheet';
  return 'jee_replica';
}

export const PracticeFreeAnalyticsSuite: React.FC<PracticeFreeAnalyticsSuiteProps> = ({
  myAttempts,
  buddyAttempts,
  papers,
  myName,
  buddyName,
  selectedSubject,
  compact = false,
}) => {
  const [simScore, setSimScore] = useState('72');
  const [simMax, setSimMax] = useState('100');
  const [simAcc, setSimAcc] = useState('82');
  const [simMode, setSimMode] = useState<'jee_replica' | 'pyq_sheet'>('jee_replica');

  const paperCategoryMap = useMemo(() => {
    const map = new Map<string, 'jee_replica' | 'pyq_sheet'>();
    papers.forEach((p) => map.set(p.id, p.category));
    return map;
  }, [papers]);

  const summary = useMemo(() => {
    const replica: TestAttempt[] = [];
    const pyq: TestAttempt[] = [];
    for (const a of myAttempts) {
      if (classifyAttemptCategory(a, paperCategoryMap) === 'pyq_sheet') pyq.push(a);
      else replica.push(a);
    }

    const computeStats = (list: TestAttempt[]) => {
      if (list.length === 0) return null;
      const avgPct = Math.round(
        list.reduce((s, a) => s + (a.score / Math.max(1, a.maxMarks)) * 100, 0) / list.length
      );
      const avgAcc = Math.round(list.reduce((s, a) => s + a.accuracy, 0) / list.length);
      const totalWrong = list.reduce((s, a) => s + a.wrong, 0);
      const totalCorrect = list.reduce((s, a) => s + a.correct, 0);
      const proj = predictFreePracticeSheetProjection(avgPct, 100, avgAcc);
      return { count: list.length, avgPct, avgAcc, totalWrong, totalCorrect, proj };
    };

    const replicaStats = computeStats(replica);
    const pyqStats = computeStats(pyq);
    const buddyStats = computeStats(buddyAttempts);

    // Subject-wise Replica vs PYQ breakdown
    const subjectRows = SUBJECTS.map((sub) => {
      const rList = replica.filter((a) => a.subject === sub.key);
      const pList = pyq.filter((a) => a.subject === sub.key);
      const rPct = rList.length
        ? Math.round(rList.reduce((s, a) => s + (a.score / Math.max(1, a.maxMarks)) * 100, 0) / rList.length)
        : null;
      const pPct = pList.length
        ? Math.round(pList.reduce((s, a) => s + (a.score / Math.max(1, a.maxMarks)) * 100, 0) / pList.length)
        : null;
      const combinedList = [...rList, ...pList];
      const avgAcc = combinedList.length
        ? Math.round(combinedList.reduce((s, a) => s + a.accuracy, 0) / combinedList.length)
        : null;
      const combinedPct = combinedList.length
        ? Math.round(
            combinedList.reduce((s, a) => s + (a.score / Math.max(1, a.maxMarks)) * 100, 0) / combinedList.length
          )
        : null;
      const estPctile =
        combinedPct !== null
          ? predictFreePracticeSheetProjection(combinedPct, 100, avgAcc ?? 75).approxPercentile
          : null;
      return {
        ...sub,
        rCount: rList.length,
        pCount: pList.length,
        rPct,
        pPct,
        avgAcc,
        estPctile,
      };
    });

    // Intelligent free offline diagnosis comparing Replica vs PYQ
    const insights: string[] = [];
    if (replicaStats && pyqStats) {
      const gap = replicaStats.avgPct - pyqStats.avgPct;
      if (gap >= 8) {
        insights.push(
          `JEE Replica avg (${replicaStats.avgPct}%) leads PYQ Sheets (${pyqStats.avgPct}%) by +${gap}%. Focus on authentic NTA PYQ trick options and multi-step wording.`
        );
      } else if (gap <= -8) {
        insights.push(
          `PYQ Sheets avg (${pyqStats.avgPct}%) beats JEE Replica (${replicaStats.avgPct}%) by +${Math.abs(
            gap
          )}%. Practice fresh unseen Replica problems to handle unfamiliar JEE variations.`
        );
      } else {
        insights.push(
          `Balanced performance across JEE Replica (${replicaStats.avgPct}%) and PYQ Sheets (${pyqStats.avgPct}%) — projected JEE Main band: ${replicaStats.proj.approxPercentile.toFixed(
            2
          )} %ile.`
        );
      }
    } else if (replicaStats) {
      insights.push(
        `Based on ${replicaStats.count} JEE Replica sheet(s) (${replicaStats.avgPct}% avg, ${replicaStats.avgAcc}% acc), your projected JEE Main standing is ${replicaStats.proj.approxPercentile.toFixed(
          2
        )} %ile (${replicaStats.proj.estimatedAirBand}). Add PYQ sheets to unlock Replica-vs-PYQ benchmarking.`
      );
    } else if (pyqStats) {
      insights.push(
        `Based on ${pyqStats.count} PYQ sheet(s) (${pyqStats.avgPct}% avg, ${pyqStats.avgAcc}% acc), your projected JEE Main standing is ${pyqStats.proj.approxPercentile.toFixed(
          2
        )} %ile (${pyqStats.proj.estimatedAirBand}). Pair with JEE Replica sheets to test unseen twists.`
      );
    } else {
      insights.push(
        `Use the interactive 100% free simulator below anytime, or log/attempt any JEE Replica or PYQ sheet to unlock automatic Percentile, AIR Rank & Replica-vs-PYQ Paper Analysis.`
      );
    }

    const activeSubRow = subjectRows.find((r) => r.key === selectedSubject);
    if (activeSubRow && activeSubRow.avgAcc !== null) {
      insights.push(
        `${activeSubRow.label} (${activeSubRow.rCount} Replica · ${activeSubRow.pCount} PYQ): ${activeSubRow.avgAcc}% accuracy, projected ${activeSubRow.estPctile?.toFixed(
          2
        )} %ile.`
      );
    }

    return { replicaStats, pyqStats, buddyStats, subjectRows, insights };
  }, [myAttempts, buddyAttempts, paperCategoryMap, selectedSubject]);

  const liveProjection = useMemo(() => {
    const sc = Number(simScore);
    const mx = Math.max(1, Number(simMax) || 100);
    const ac = Math.max(0, Math.min(100, Number(simAcc) || 75));
    return predictFreePracticeSheetProjection(Number.isFinite(sc) ? sc : 0, mx, ac);
  }, [simScore, simMax, simAcc]);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              Free Percentile Calculator, AIR Rank Predictor &amp; Replica vs PYQ Paper Analysis
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Calibrated NTA JEE Main projection &amp; comparison engine for JEE Replica &amp; PYQ Practice Sheets
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-extrabold">
          100% Free · Offline AI Engine · Zero API Key
        </span>
      </div>

      {/* Live Replica vs PYQ Projection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/25 border border-blue-200/70 dark:border-blue-900 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-[#0f2342] dark:text-blue-200">JEE Replica Sheets</span>
            <span className="font-mono text-[10px] text-slate-500">
              {summary.replicaStats ? `${summary.replicaStats.count} attempts` : '0 attempts'}
            </span>
          </div>
          {summary.replicaStats ? (
            <>
              <div className="text-xl font-extrabold font-mono text-[#0f2342] dark:text-white">
                {summary.replicaStats.proj.approxPercentile.toFixed(2)} %ile
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                Avg {summary.replicaStats.avgPct}% · Acc {summary.replicaStats.avgAcc}% ·{' '}
                <b>~AIR {summary.replicaStats.proj.estimatedAir.toLocaleString('en-IN')}</b>
              </div>
            </>
          ) : (
            <div className="text-[11px] text-slate-500 pt-1">
              Attempt or log any JEE Replica sheet to track projected %ile &amp; AIR.
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-900 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-emerald-800 dark:text-emerald-300">PYQ Practice Sheets</span>
            <span className="font-mono text-[10px] text-slate-500">
              {summary.pyqStats ? `${summary.pyqStats.count} attempts` : '0 attempts'}
            </span>
          </div>
          {summary.pyqStats ? (
            <>
              <div className="text-xl font-extrabold font-mono text-emerald-800 dark:text-emerald-200">
                {summary.pyqStats.proj.approxPercentile.toFixed(2)} %ile
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                Avg {summary.pyqStats.avgPct}% · Acc {summary.pyqStats.avgAcc}% ·{' '}
                <b>~AIR {summary.pyqStats.proj.estimatedAir.toLocaleString('en-IN')}</b>
              </div>
            </>
          ) : (
            <div className="text-[11px] text-slate-500 pt-1">
              Attempt or log any PYQ Practice sheet to benchmark against real NTA papers.
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-slate-800 dark:text-slate-100">
              {myName} vs {buddyName}
            </span>
            <TrendingUp className="w-3.5 h-3.5 text-[#3555e8]" />
          </div>
          {summary.buddyStats ? (
            <>
              <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-white">
                {buddyName}: {summary.buddyStats.proj.approxPercentile.toFixed(2)} %ile
              </div>
              <div className="text-[11px] text-slate-500">
                {summary.buddyStats.count} shared · Avg {summary.buddyStats.avgPct}% · Acc{' '}
                {summary.buddyStats.avgAcc}%
              </div>
            </>
          ) : (
            <div className="text-[11px] text-slate-500 pt-1">
              Shared {buddyName} practice sheets appear here automatically for head-to-head %ile comparison.
            </div>
          )}
        </div>
      </div>

      {/* Interactive 100% Free Percentile & AIR Calculator for Any Replica / PYQ Sheet */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/35 p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-extrabold text-[#0f2342] dark:text-white inline-flex items-center gap-1.5">
            <Calculator className="w-4 h-4 text-[#3555e8]" />
            Instant Practice Sheet Percentile &amp; AIR Calculator
          </span>
          <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setSimMode('jee_replica')}
              className={`px-2.5 py-1 rounded-md text-[10px] font-bold ${
                simMode === 'jee_replica' ? 'bg-[#0f2342] text-white' : 'text-slate-500'
              }`}
            >
              JEE Replica
            </button>
            <button
              type="button"
              onClick={() => setSimMode('pyq_sheet')}
              className={`px-2.5 py-1 rounded-md text-[10px] font-bold ${
                simMode === 'pyq_sheet' ? 'bg-emerald-600 text-white' : 'text-slate-500'
              }`}
            >
              PYQ Sheet
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Sheet Score</label>
            <input
              type="number"
              value={simScore}
              onChange={(e) => setSimScore(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Max Marks</label>
            <input
              type="number"
              min={1}
              value={simMax}
              onChange={(e) => setSimMax(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Accuracy (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={simAcc}
              onChange={(e) => setSimAcc(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold text-slate-400">300-Mark Equivalent</div>
            <div className="text-base font-extrabold font-mono text-slate-900 dark:text-white">
              {liveProjection.projectedScoreOutOf300} / 300
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold text-slate-400">Predicted Percentile</div>
            <div className="text-base font-extrabold font-mono text-emerald-700 dark:text-emerald-300">
              {liveProjection.approxPercentile.toFixed(2)} %ile
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold text-slate-400">Estimated AIR</div>
            <div className="text-base font-extrabold font-mono text-[#0f2342] dark:text-blue-300">
              ~{liveProjection.estimatedAir.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold text-slate-400">Shift Range</div>
            <div className="text-[11px] font-extrabold font-mono text-slate-700 dark:text-slate-200 mt-1">
              {liveProjection.percentileRange}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300 pt-0.5">
          <span className="inline-flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <b>{liveProjection.categoryBand}</b> ({simMode === 'jee_replica' ? 'Replica' : 'PYQ'} projection)
          </span>
          <span className="text-slate-500">{liveProjection.actionTip}</span>
        </div>
      </div>

      {/* Automated Paper Analysis Insights */}
      <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/60 space-y-1.5 text-xs">
        <div className="font-extrabold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5">
          <Flame className="w-3.5 h-3.5" /> Free Offline Paper Analysis &amp; Replica-vs-PYQ Insights
        </div>
        <ul className="space-y-1 text-slate-700 dark:text-slate-200">
          {summary.insights.map((line) => (
            <li key={line}>• {line}</li>
          ))}
        </ul>
      </div>

      {/* Subject-Wise Replica vs PYQ Comparison Table (Full mode) */}
      {!compact && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-[#0f2342] text-white">
                <th className="py-2.5 px-3 font-bold">Subject</th>
                <th className="py-2.5 px-2.5 font-bold text-center">Replica Avg %</th>
                <th className="py-2.5 px-2.5 font-bold text-center">PYQ Avg %</th>
                <th className="py-2.5 px-2.5 font-bold text-center">Gap (R − P)</th>
                <th className="py-2.5 px-2.5 font-bold text-center">Avg Accuracy</th>
                <th className="py-2.5 px-3 font-bold text-right">Projected %ile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {summary.subjectRows.map((row) => {
                const gap = row.rPct !== null && row.pPct !== null ? row.rPct - row.pPct : null;
                return (
                  <tr key={row.key}>
                    <td className="py-2.5 px-3 font-sans font-bold text-slate-800 dark:text-slate-100">
                      {row.label}
                    </td>
                    <td className="py-2.5 px-2.5 text-center">
                      {row.rPct !== null ? `${row.rPct}% (${row.rCount})` : '—'}
                    </td>
                    <td className="py-2.5 px-2.5 text-center">
                      {row.pPct !== null ? `${row.pPct}% (${row.pCount})` : '—'}
                    </td>
                    <td
                      className={`py-2.5 px-2.5 text-center font-bold ${
                        gap === null ? 'text-slate-400' : gap >= 0 ? 'text-emerald-600' : 'text-amber-600'
                      }`}
                    >
                      {gap === null ? '—' : gap >= 0 ? `+${gap}%` : `${gap}%`}
                    </td>
                    <td className="py-2.5 px-2.5 text-center">
                      {row.avgAcc !== null ? `${row.avgAcc}%` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-700 dark:text-emerald-300">
                      {row.estPctile !== null ? `${row.estPctile.toFixed(2)}%` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
