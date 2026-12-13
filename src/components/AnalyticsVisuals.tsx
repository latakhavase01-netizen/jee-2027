import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AiPercentileAnalysis, SubjectKey, TestAttempt } from '../types';

export interface GrowthPoint {
  label: string;
  subLabel?: string;
  primary: number; // 0..100
  secondary?: number | null; // 0..100
}

export const SUBJECT_META: Array<{ key: SubjectKey; short: string; label: string; color: string }> = [
  { key: 'Physics', short: 'PHY', label: 'Physics', color: '#3555e8' },
  { key: 'Maths', short: 'MATH', label: 'Mathematics', color: '#7c3aed' },
  { key: 'IOC', short: 'IOC', label: 'Inorganic Chem', color: '#0891b2' },
  { key: 'OC', short: 'OC', label: 'Organic Chem', color: '#d97706' },
  { key: 'PC', short: 'PC', label: 'Physical Chem', color: '#059669' },
];

export function estimateJeeBand(attempt: TestAttempt): { label: string; detail: string } {
  if (attempt.percentile && attempt.percentile.trim()) {
    return { label: `${attempt.percentile.trim()} %ile`, detail: 'Logged NTA Percentile' };
  }
  const pct = Math.max(0, Math.min(100, (attempt.score / Math.max(1, attempt.maxMarks)) * 100));
  if (attempt.exam === 'jee_advanced') {
    if (pct >= 75) return { label: 'AIR < 250', detail: 'Est. IIT Top-Branch Band' };
    if (pct >= 62) return { label: 'AIR 250–1,000', detail: 'Est. Old IIT Core Band' };
    if (pct >= 50) return { label: 'AIR 1,000–3,000', detail: 'Est. Top IIT Band' };
    if (pct >= 38) return { label: 'AIR 3,000–7,500', detail: 'Est. IIT Qualifier Band' };
    if (pct >= 28) return { label: 'AIR 7,500–15k', detail: 'Est. Borderline IIT Band' };
    return { label: 'Building Base', detail: 'Target 38%+ for safe IIT rank' };
  }
  if (pct >= 83) return { label: '99.8+ %ile', detail: 'Est. JEE Main Top Rank' };
  if (pct >= 73) return { label: '99.3–99.8 %ile', detail: 'Est. Top NIT CSE Band' };
  if (pct >= 63) return { label: '98.5–99.3 %ile', detail: 'Est. 99%ile Trajectory' };
  if (pct >= 52) return { label: '96.5–98.5 %ile', detail: 'Est. NIT Safe Zone' };
  if (pct >= 40) return { label: '93–96.5 %ile', detail: 'Est. Adv Cutoff Cleared' };
  return { label: '< 93 %ile', detail: 'Push towards 160+/300' };
}

export const DualLineGrowthChart: React.FC<{
  title: string;
  subtitle?: string;
  points: GrowthPoint[];
  primaryLabel: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  emptyText?: string;
}> = ({
  title,
  subtitle,
  points,
  primaryLabel,
  secondaryLabel,
  primaryColor = '#3555e8',
  secondaryColor = '#10b981',
  emptyText = 'Log attempts to plot your growth curve.',
}) => {
  const width = 560;
  const height = 210;
  const padL = 36;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const hasSecondary = Boolean(secondaryLabel && points.some((p) => p.secondary !== null && p.secondary !== undefined));

  const xAt = (idx: number, total: number) =>
    total <= 1 ? padL + plotW / 2 : padL + (idx / (total - 1)) * plotW;
  const yAt = (val: number) => padT + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;

  const primaryPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i, points.length).toFixed(1)} ${yAt(p.primary).toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length >= 2
      ? `${primaryPath} L ${xAt(points.length - 1, points.length).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xAt(0, points.length).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const secondarySegments: string[] = [];
  if (hasSecondary) {
    let seg = '';
    points.forEach((p, i) => {
      if (p.secondary !== null && p.secondary !== undefined) {
        seg += `${seg ? ' L ' : 'M '}${xAt(i, points.length).toFixed(1)} ${yAt(p.secondary).toFixed(1)}`;
      } else if (seg) {
        secondarySegments.push(seg);
        seg = '';
      }
    });
    if (seg) secondarySegments.push(seg);
  }

  const delta =
    points.length >= 2 ? Math.round(points[points.length - 1].primary - points[0].primary) : null;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h4>
          {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: primaryColor }} />
            {primaryLabel}
          </span>
          {hasSecondary && secondaryLabel && (
            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: secondaryColor }} />
              {secondaryLabel}
            </span>
          )}
          {delta !== null && (
            <span
              className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md font-mono font-bold ${
                delta >= 0
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300'
              }`}
            >
              {delta >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {delta >= 0 ? `+${delta}%` : `${delta}%`}
            </span>
          )}
        </div>
      </div>

      {points.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          {emptyText}
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-52 min-w-[340px]">
            <defs>
              <linearGradient id={`grad-${title.replace(/\W+/g, '')}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={primaryColor} stopOpacity="0.22" />
                <stop offset="100%" stopColor={primaryColor} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines */}
            {[0, 25, 50, 75, 100].map((tick) => {
              const y = yAt(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={width - padR}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeDasharray={tick === 0 ? undefined : '3 3'}
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 6}
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-slate-400 text-[9.5px] font-mono"
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            {/* Area fill under primary line */}
            {areaPath && (
              <path d={areaPath} fill={`url(#grad-${title.replace(/\W+/g, '')})`} />
            )}

            {/* Secondary line */}
            {secondarySegments.map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="none"
                stroke={secondaryColor}
                strokeWidth="2.2"
                strokeDasharray="5 3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {/* Primary line */}
            {points.length >= 2 && (
              <path
                d={primaryPath}
                fill="none"
                stroke={primaryColor}
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Data points & X labels */}
            {points.map((p, i) => {
              const cx = xAt(i, points.length);
              const cy = yAt(p.primary);
              const showLabel = points.length <= 8 || i === 0 || i === points.length - 1 || i % Math.ceil(points.length / 6) === 0;
              return (
                <g key={`${p.label}-${i}`}>
                  {hasSecondary && p.secondary !== null && p.secondary !== undefined && (
                    <circle
                      cx={cx}
                      cy={yAt(p.secondary)}
                      r="3.5"
                      fill="#ffffff"
                      stroke={secondaryColor}
                      strokeWidth="2"
                    >
                      <title>{`${p.label} — ${secondaryLabel}: ${Math.round(p.secondary)}%`}</title>
                    </circle>
                  )}
                  <circle cx={cx} cy={cy} r="4" fill="#ffffff" stroke={primaryColor} strokeWidth="2.4">
                    <title>{`${p.label}${p.subLabel ? ` (${p.subLabel})` : ''} — ${primaryLabel}: ${Math.round(p.primary)}%`}</title>
                  </circle>
                  {points.length <= 10 && (
                    <text
                      x={cx}
                      y={cy - 8}
                      textAnchor="middle"
                      className="fill-slate-700 dark:fill-slate-200 text-[9px] font-mono font-bold"
                    >
                      {Math.round(p.primary)}%
                    </text>
                  )}
                  {showLabel && (
                    <text
                      x={cx}
                      y={height - 10}
                      textAnchor="middle"
                      className="fill-slate-400 text-[9.5px] font-medium"
                    >
                      {p.label.length > 10 ? `${p.label.slice(0, 9)}…` : p.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};

export const SubjectDualBarChart: React.FC<{
  title: string;
  subtitle?: string;
  seriesALabel: string;
  seriesBLabel: string;
  seriesAColor?: string;
  seriesBColor?: string;
  data: Array<{
    subject: SubjectKey;
    label: string;
    aVal: number | null;
    bVal: number | null;
  }>;
}> = ({
  title,
  subtitle,
  seriesALabel,
  seriesBLabel,
  seriesAColor = '#3555e8',
  seriesBColor = '#10b981',
  data,
}) => {
  const hasAny = data.some((d) => d.aVal !== null || d.bVal !== null);
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h4>
          {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
            <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: seriesAColor }} />
            {seriesALabel}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
            <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: seriesBColor }} />
            {seriesBLabel}
          </span>
        </div>
      </div>

      {!hasAny ? (
        <div className="h-48 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          Add subject marks or subject tests to view the 5-subject bar graph.
        </div>
      ) : (
        <div className="h-48 pt-6 pb-2 flex items-end justify-between gap-3">
          {data.map((d) => {
            const a = d.aVal !== null ? Math.max(0, Math.min(100, Math.round(d.aVal))) : null;
            const b = d.bVal !== null ? Math.max(0, Math.min(100, Math.round(d.bVal))) : null;
            return (
              <div key={d.subject} className="flex-1 flex flex-col items-center h-full justify-end gap-1.5">
                <div className="w-full flex items-end justify-center gap-1.5 flex-1 max-w-[68px]">
                  <div className="flex-1 flex flex-col items-center justify-end h-full">
                    <span className="text-[9.5px] font-mono font-bold text-slate-600 dark:text-slate-300 mb-0.5">
                      {a !== null ? `${a}%` : '—'}
                    </span>
                    <div
                      className="w-full rounded-t-md transition-all"
                      style={{
                        height: `${a !== null ? Math.max(4, a) : 2}%`,
                        backgroundColor: a !== null ? seriesAColor : '#e2e8f0',
                      }}
                    />
                  </div>
                  <div className="flex-1 flex flex-col items-center justify-end h-full">
                    <span className="text-[9.5px] font-mono font-bold text-slate-600 dark:text-slate-300 mb-0.5">
                      {b !== null ? `${b}%` : '—'}
                    </span>
                    <div
                      className="w-full rounded-t-md transition-all"
                      style={{
                        height: `${b !== null ? Math.max(4, b) : 2}%`,
                        backgroundColor: b !== null ? seriesBColor : '#e2e8f0',
                      }}
                    />
                  </div>
                </div>
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 text-center">
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const DetailedAnalysisModal: React.FC<{
  attempt: TestAttempt;
  allMyAttempts: TestAttempt[];
  allBuddyAttempts: TestAttempt[];
  myName: string;
  buddyName: string;
  onClose: () => void;
  onQuickLogMistake?: (attemptTitle: string, subject: SubjectKey) => void;
}> = ({
  attempt: initialAttempt,
  allMyAttempts,
  allBuddyAttempts,
  myName,
  buddyName,
  onClose,
  onQuickLogMistake,
}) => {
  const { state, updateTestAttemptAiAnalysis } = useApp();
  const attempt = state.attempts.find((a) => a.id === initialAttempt.id) || initialAttempt;

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const autoRequestedForIdRef = useRef<string | null>(null);

  const pct = Math.round((attempt.score / Math.max(1, attempt.maxMarks)) * 100);
  const attempted = attempt.correct + attempt.wrong;
  const totalQ = Math.max(1, attempted + attempt.unattempted);
  const attemptRate = Math.round((attempted / totalQ) * 100);
  const negMarksLost = attempt.wrong; // standard -1 indicator
  const potentialScore = Math.min(attempt.maxMarks, attempt.score + negMarksLost * 5);
  const secPerAttempted = attempted > 0 ? Math.round(attempt.durationSec / attempted) : 0;
  const band = estimateJeeBand(attempt);

  // Previous attempt comparison
  const olderAttempts = allMyAttempts.filter((a) => a.id !== attempt.id);
  const myAvgPct =
    olderAttempts.length > 0
      ? Math.round(
          olderAttempts.reduce((acc, a) => acc + (a.score / Math.max(1, a.maxMarks)) * 100, 0) /
            olderAttempts.length
        )
      : null;
  const deltaVsAvg = myAvgPct !== null ? pct - myAvgPct : null;

  const buddyAvgPct =
    allBuddyAttempts.length > 0
      ? Math.round(
          allBuddyAttempts.reduce((acc, a) => acc + (a.score / Math.max(1, a.maxMarks)) * 100, 0) /
            allBuddyAttempts.length
        )
      : null;

  const computeCalibratedPercentile = useCallback((): AiPercentileAnalysis => {
    const scorePct = Math.max(0, Math.min(100, (attempt.score / Math.max(1, attempt.maxMarks)) * 100));
    const equiv300 = (scorePct / 100) * 300;

    // Calibrated NTA JEE Main (2024-2026) piecewise linear marks-vs-percentile curve
    const mainCurve: Array<[number, number]> = [
      [0, 12.0],
      [25, 42.0],
      [50, 68.5],
      [75, 84.2],
      [90, 90.4],
      [110, 93.8],
      [130, 96.1],
      [150, 97.6],
      [175, 98.75],
      [200, 99.35],
      [225, 99.68],
      [250, 99.88],
      [275, 99.96],
      [300, 100.0],
    ];
    let approxPctile = 12.0;
    for (let i = 1; i < mainCurve.length; i++) {
      const [m0, p0] = mainCurve[i - 1];
      const [m1, p1] = mainCurve[i];
      if (equiv300 <= m1) {
        const t = (equiv300 - m0) / Math.max(1, m1 - m0);
        approxPctile = p0 + t * (p1 - p0);
        break;
      }
      approxPctile = p1;
    }

    // Slight accuracy & negative-mark discipline adjustment (+/- 0.15)
    if (attempted > 0) {
      if (attempt.accuracy >= 88) approxPctile += 0.12;
      else if (attempt.accuracy < 60) approxPctile -= 0.15;
    }
    approxPctile = Math.max(0, Math.min(100, Number(approxPctile.toFixed(2))));

    const low = Math.max(0, approxPctile - (approxPctile >= 98 ? 0.25 : 0.7)).toFixed(2);
    const high = Math.min(100, approxPctile + (approxPctile >= 98 ? 0.2 : 0.6)).toFixed(2);
    const percentileRange = `${low} – ${high} %ile`;

    let estimatedAirBand: string;
    let verdict: string;
    if (attempt.exam === 'jee_advanced') {
      if (scorePct >= 65) {
        estimatedAirBand = 'IIT AIR < 600';
        verdict = 'IIT Bombay / Delhi CSE Band';
      } else if (scorePct >= 52) {
        estimatedAirBand = 'IIT AIR 700 – 2,200';
        verdict = 'Top-7 IIT Circuital Ready';
      } else if (scorePct >= 40) {
        estimatedAirBand = 'IIT AIR 2,500 – 6,500';
        verdict = 'Old IIT Core Branch Band';
      } else if (scorePct >= 30) {
        estimatedAirBand = 'IIT AIR 7,000 – 14,000';
        verdict = 'IIT Qualified — Push Speed';
      } else {
        estimatedAirBand = 'Below IIT Adv Cutoff';
        verdict = 'Strengthen Core Concepts';
      }
    } else {
      const estRank = Math.max(1, Math.round(((100 - approxPctile) / 100) * 1400000));
      const rLow = Math.max(1, Math.round(estRank * 0.85));
      const rHigh = Math.max(rLow + 50, Math.round(estRank * 1.18));
      estimatedAirBand = `AIR ${rLow.toLocaleString('en-IN')} – ${rHigh.toLocaleString('en-IN')}`;
      verdict =
        approxPctile >= 99.3
          ? 'Top NIT CSE / IIIT-H Ready'
          : approxPctile >= 98.5
          ? 'NIT Top Branch / Adv Safe'
          : approxPctile >= 95
          ? 'NIT Core / JEE Adv Cutoff'
          : approxPctile >= 90
          ? 'JEE Adv Borderline — Push +25'
          : 'Foundation Building Phase';
    }

    const negSwing = attempt.wrong * 5;
    const trendNote =
      deltaVsAvg === null
        ? 'This establishes your baseline benchmark.'
        : deltaVsAvg >= 0
        ? `You improved by +${deltaVsAvg}% compared to your previous average (${myAvgPct}%).`
        : `You scored ${Math.abs(deltaVsAvg)}% below your prior average (${myAvgPct}%), indicating avoidable slip-ups or harder shift difficulty.`;

    const summary = `Scored ${attempt.score}/${attempt.maxMarks} (${pct}%) with ${attempt.accuracy}% accuracy (${attempt.correct}C / ${attempt.wrong}W / ${attempt.unattempted}U). ${trendNote}`;

    const actionItems: string[] = [];
    if (attempt.wrong >= 4) {
      actionItems.push(
        `Eliminate ${attempt.wrong} wrong responses (-${attempt.wrong} negative marks; ${negSwing}-mark swing) by logging each error in Mistake Tracker before the next test.`
      );
    } else {
      actionItems.push(
        `Maintain your strong ${attempt.accuracy}% accuracy while gradually increasing attempted questions from ${attemptRate}% toward 80%+.`
      );
    }
    if (attempt.unattempted > Math.max(5, totalQ * 0.3)) {
      actionItems.push(
        `Re-attempt the ${attempt.unattempted} skipped questions untimed first to separate knowledge gaps from time-pressure misses.`
      );
    } else {
      actionItems.push(
        `Optimize pacing (${secPerAttempted > 0 ? `${Math.floor(secPerAttempted / 60)}m ${secPerAttempted % 60}s/Q` : 'steady speed'}) using a 2-round scan: easy sitters first, lengthy derivations second.`
      );
    }
    const subEntries = SUBJECT_META.map((m) => {
      const e = attempt.subjectBreakdown?.[m.key];
      return e && e.maxMarks > 0 ? { label: m.label, pct: Math.round((e.score / e.maxMarks) * 100) } : null;
    }).filter((x): x is { label: string; pct: number } => Boolean(x));
    if (subEntries.length > 0) {
      const weakest = [...subEntries].sort((a, b) => a.pct - b.pct)[0];
      actionItems.push(
        `Prioritize ${weakest.label} (${weakest.pct}% in this paper) with 2 timed PYQ sets and short-notes revision over the next 48 hours.`
      );
    } else {
      actionItems.push(
        `Revise weak chapters from this test via R1–R5 active recall and re-solve wrong questions after 72 hours.`
      );
    }

    return {
      approxPercentile: approxPctile,
      percentileRange,
      estimatedAirBand,
      verdict,
      summary,
      actionItems,
      model: 'NTA/IIT Calibrated Formula (Offline)',
      generatedAt: new Date().toISOString(),
    };
  }, [attempt, attempted, attemptRate, deltaVsAvg, myAvgPct, pct, secPerAttempted, totalQ]);

  const runCalibratedAnalysis = useCallback(() => {
    setAiLoading(true);
    setAiError(null);
    const analysis = computeCalibratedPercentile();
    updateTestAttemptAiAnalysis(attempt.id, analysis);
    setAiLoading(false);
  }, [attempt.id, computeCalibratedPercentile, updateTestAttemptAiAnalysis]);

  useEffect(() => {
    if (attempt.aiAnalysis) return;
    if (autoRequestedForIdRef.current === attempt.id) return;
    autoRequestedForIdRef.current = attempt.id;
    runCalibratedAnalysis();
  }, [attempt.id, attempt.aiAnalysis, runCalibratedAnalysis]);

  const ai = attempt.aiAnalysis;

  const subjectEntries = SUBJECT_META.map((m) => {
    const entry = attempt.subjectBreakdown?.[m.key];
    if (!entry || entry.maxMarks <= 0) return null;
    const subPct = Math.round((entry.score / entry.maxMarks) * 100);
    return { ...m, score: entry.score, maxMarks: entry.maxMarks, pct: subPct };
  }).filter(Boolean) as Array<{
    key: SubjectKey;
    short: string;
    label: string;
    color: string;
    score: number;
    maxMarks: number;
    pct: number;
  }>;

  const weakestSub =
    subjectEntries.length > 0
      ? [...subjectEntries].sort((a, b) => a.pct - b.pct)[0]
      : null;
  const strongestSub =
    subjectEntries.length > 0
      ? [...subjectEntries].sort((a, b) => b.pct - a.pct)[0]
      : null;

  // Actionable diagnostic insights
  const insights: Array<{ tone: 'good' | 'warn' | 'info'; text: string }> = [];
  if (attempt.accuracy >= 85 && attempted > 0) {
    insights.push({
      tone: 'good',
      text: `Strong accuracy discipline (${attempt.accuracy}%). You avoided negative-marking traps effectively.`,
    });
  } else if (attempted > 0 && attempt.wrong / attempted > 0.25) {
    insights.push({
      tone: 'warn',
      text: `High negative-mark leakage: ${attempt.wrong} wrong answers cost you -${negMarksLost} marks directly (and ~${negMarksLost * 5} swing marks). Audit every wrong question in Mistake Tracker.`,
    });
  }
  if (attemptRate < 65) {
    insights.push({
      tone: 'info',
      text: `Attempt rate was ${attemptRate}% (${attempt.unattempted} unattempted). Practice 2-round paper scanning so easy questions are never left unseen.`,
    });
  }
  if (weakestSub && weakestSub.pct < 55) {
    insights.push({
      tone: 'warn',
      text: `${weakestSub.label} was your lowest-scoring section (${weakestSub.score}/${weakestSub.maxMarks} · ${weakestSub.pct}%). Schedule 2 focused revision + PYQ blocks before the next mock.`,
    });
  }
  if (strongestSub && strongestSub.pct >= 70) {
    insights.push({
      tone: 'good',
      text: `${strongestSub.label} led your score (${strongestSub.score}/${strongestSub.maxMarks} · ${strongestSub.pct}%). Keep it sharp with quick R3–R5 formula drills.`,
    });
  }
  if (insights.length === 0) {
    insights.push({
      tone: 'info',
      text: 'Solid balanced attempt. Review skipped questions to identify quick-gain chapters for +15–20 marks next paper.',
    });
  }

  const sourceLabel =
    attempt.sourceType === 'yearwise'
      ? 'Year-Wise Official Paper'
      : attempt.sourceType === 'series'
      ? 'Mock Test Series'
      : attempt.kind === 'practice_cbt'
      ? attempt.category === 'pyq_sheet'
        ? 'PYQ Practice Sheet'
        : 'JEE Replica Practice'
      : attempt.kind === 'chapter_mock'
      ? 'Chapter-Wise Mock'
      : 'Full-Syllabus Mock';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-[#3555e8] text-[10.5px] font-bold">
                {sourceLabel}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10.5px] font-semibold">
                {attempt.exam === 'jee_main'
                  ? 'JEE Main'
                  : attempt.exam === 'jee_advanced'
                  ? 'JEE Advanced'
                  : attempt.subject || 'Practice'}
              </span>
              {attempt.chapterName && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-semibold">
                  {attempt.chapterName}
                </span>
              )}
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
              Post-Test Detailed Analysis — {attempt.title}
            </h3>
            <p className="text-[11.5px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-3">
              <span>{attempt.studyDayIST}</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" /> {Math.round(attempt.durationSec / 60)} min total
                {secPerAttempted > 0 && ` · ${Math.floor(secPerAttempted / 60)}m ${secPerAttempted % 60}s / Q`}
              </span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Analysis Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {/* 5-KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800">
              <div className="text-[10.5px] font-semibold text-slate-500">Total Score</div>
              <div className="text-lg font-extrabold text-[#3555e8] font-mono mt-0.5">
                {attempt.score}/{attempt.maxMarks}
              </div>
              <div className="text-[10.5px] font-bold text-slate-600 dark:text-slate-300">{pct}% overall</div>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800">
              <div className="text-[10.5px] font-semibold text-slate-500">Accuracy</div>
              <div className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300 font-mono mt-0.5">
                {attempt.accuracy}%
              </div>
              <div className="text-[10.5px] text-slate-500">{attemptRate}% attempted</div>
            </div>
            <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800">
              <div className="text-[10.5px] font-semibold text-slate-500 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-indigo-600" /> Approx %ile
              </div>
              <div className="text-base font-extrabold text-indigo-700 dark:text-indigo-300 font-mono mt-0.5">
                {ai
                  ? `${ai.approxPercentile.toFixed(2)} %ile`
                  : aiLoading
                  ? 'Calculating…'
                  : band.label}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {ai ? ai.estimatedAirBand : band.detail}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800">
              <div className="text-[10.5px] font-semibold text-slate-500">Negative Loss</div>
              <div className="text-lg font-extrabold text-rose-600 font-mono mt-0.5">-{negMarksLost}</div>
              <div className="text-[10px] text-slate-500">Zero-error cap: {potentialScore}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
              <div className="text-[10.5px] font-semibold text-slate-500">vs History Avg</div>
              <div
                className={`text-lg font-extrabold font-mono mt-0.5 ${
                  deltaVsAvg === null
                    ? 'text-slate-500'
                    : deltaVsAvg >= 0
                    ? 'text-emerald-600'
                    : 'text-rose-600'
                }`}
              >
                {deltaVsAvg === null ? 'Baseline' : deltaVsAvg >= 0 ? `+${deltaVsAvg}%` : `${deltaVsAvg}%`}
              </div>
              <div className="text-[10px] text-slate-500">
                {buddyAvgPct !== null ? `${buddyName} avg: ${buddyAvgPct}%` : `${myName} baseline`}
              </div>
            </div>
          </div>

          {/* Automatic AI Approximate JEE Percentile & Rank Analysis Card */}
          <div className="p-4 rounded-xl border border-indigo-200/80 dark:border-indigo-900 bg-gradient-to-br from-indigo-50/70 via-white to-blue-50/50 dark:from-indigo-950/40 dark:via-slate-900 dark:to-blue-950/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#3555e8] text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-extrabold text-slate-900 dark:text-white text-[13px]">
                    Approximate JEE Percentile &amp; Rank Estimate
                  </div>
                  <div className="text-[10.5px] text-slate-500">
                    Instant offline calculation · calibrated to NTA JEE Main &amp; IIT JEE Advanced marks curves
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={aiLoading}
                onClick={runCalibratedAnalysis}
                className="px-2.5 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 text-[11px] font-semibold text-[#3555e8] dark:text-indigo-300 inline-flex items-center gap-1 hover:bg-indigo-50 disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${aiLoading ? 'animate-spin' : ''}`} />
                {ai ? 'Recalculate' : 'Calculate %ile'}
              </button>
            </div>

            {aiLoading && !ai ? (
              <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-indigo-100 dark:border-indigo-900/60 flex items-center gap-3 text-slate-600 dark:text-slate-300">
                <Loader2 className="w-4 h-4 text-[#3555e8] animate-spin shrink-0" />
                <span>Calculating approximate JEE percentile, expected AIR band, and study actions…</span>
              </div>
            ) : aiError && !ai ? (
              <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-amber-900 dark:text-amber-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>{aiError}</span>
                </div>
                <button
                  type="button"
                  onClick={runCalibratedAnalysis}
                  className="px-3 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700"
                >
                  Recalculate
                </button>
              </div>
            ) : ai ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/70">
                    <div className="text-[10.5px] font-semibold text-slate-500">Estimated Approx %ile</div>
                    <div className="text-xl font-extrabold font-mono text-[#3555e8] dark:text-blue-400 mt-0.5">
                      {ai.approxPercentile.toFixed(2)} %ile
                    </div>
                    <div className="text-[10.5px] text-slate-500">Range: {ai.percentileRange}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/70">
                    <div className="text-[10.5px] font-semibold text-slate-500">Estimated AIR Band</div>
                    <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
                      {ai.estimatedAirBand}
                    </div>
                    <div className="text-[10.5px] text-slate-500">Based on score, accuracy &amp; paper</div>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/70">
                    <div className="text-[10.5px] font-semibold text-slate-500">Readiness Verdict</div>
                    <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300 mt-1">
                      {ai.verdict}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">Saved permanently with test</div>
                  </div>
                </div>

                {ai.summary && (
                  <p className="text-[11.5px] leading-relaxed text-slate-700 dark:text-slate-200 bg-white/80 dark:bg-slate-900/60 p-3 rounded-xl border border-indigo-100/80 dark:border-indigo-900/60">
                    {ai.summary}
                  </p>
                )}

                {ai.actionItems && ai.actionItems.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      High-Impact Next Steps
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {ai.actionItems.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2 p-2 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 text-[11.5px] text-slate-700 dark:text-slate-200"
                        >
                          <span className="w-4 h-4 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-[#3555e8] dark:text-indigo-300 font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {aiError && (
                  <div className="text-[11px] text-amber-600 font-medium">
                    Last refresh failed: {aiError}
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {/* Question Outcome Distribution Bar */}
          <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                <Target className="w-4 h-4 text-[#3555e8]" /> Question Attempt Breakdown ({totalQ} Qs)
              </span>
              <div className="flex items-center gap-3 text-[11px] font-mono font-bold">
                <span className="text-emerald-600">{attempt.correct} Correct</span>
                <span className="text-rose-600">{attempt.wrong} Wrong</span>
                <span className="text-slate-500">{attempt.unattempted} Skipped</span>
              </div>
            </div>
            <div className="h-3.5 rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
              <div
                className="bg-emerald-500 h-full"
                style={{ width: `${(attempt.correct / totalQ) * 100}%` }}
                title={`Correct: ${attempt.correct}`}
              />
              <div
                className="bg-rose-500 h-full"
                style={{ width: `${(attempt.wrong / totalQ) * 100}%` }}
                title={`Wrong: ${attempt.wrong}`}
              />
              <div
                className="bg-slate-300 dark:bg-slate-700 h-full"
                style={{ width: `${(attempt.unattempted / totalQ) * 100}%` }}
                title={`Unattempted: ${attempt.unattempted}`}
              />
            </div>
          </div>

          {/* Subject-Wise Breakdown (if logged) */}
          {subjectEntries.length > 0 && (
            <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-[#3555e8]" /> Subject-Wise Score Breakdown
                </span>
                {strongestSub && weakestSub && strongestSub.key !== weakestSub.key && (
                  <span className="text-[11px] text-slate-500">
                    Top: <strong className="text-emerald-600">{strongestSub.label}</strong> · Focus:{' '}
                    <strong className="text-rose-600">{weakestSub.label}</strong>
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {subjectEntries.map((s) => (
                  <div
                    key={s.key}
                    className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 dark:text-slate-100">{s.label}</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {s.score}/{s.maxMarks} ({s.pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.max(2, s.pct)}%`, backgroundColor: s.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actionable Diagnosis & Next Steps */}
          <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-2.5 bg-slate-50/40 dark:bg-slate-800/25">
            <div className="font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-500" /> Post-Test Diagnosis &amp; Next-Paper Action Plan
            </div>
            <div className="space-y-2">
              {insights.map((ins, i) => (
                <div
                  key={i}
                  className={`p-2.5 rounded-lg border flex items-start gap-2 text-[11.5px] ${
                    ins.tone === 'good'
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/70 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : ins.tone === 'warn'
                      ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200/70 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                      : 'bg-blue-50/60 dark:bg-blue-950/25 border-blue-200/70 dark:border-blue-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {ins.tone === 'good' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  )}
                  <span>{ins.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-800/30">
          {onQuickLogMistake ? (
            <button
              onClick={() => {
                onQuickLogMistake(attempt.title, weakestSub?.key || 'Physics');
                onClose();
              }}
              className="px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-100"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Mistakes from This Paper
            </button>
          ) : (
            <span className="text-[11px] text-slate-400">Synced with Comparison &amp; Progress Analytics</span>
          )}
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
