import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  History,
  Play,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  buildRankersSubjectBreakdownForStorage,
  evaluateRankersAttempt,
  predictFreeJeeMainPercentile,
  RANKERS_SUBJECTS,
  RANKERS_TEST_SERIES,
  RankersTestDef,
} from '../data/rankers';
import {
  computeQuestionHash,
  mapRankersSubjectToSubSubject,
  matchChapterToSyllabus,
} from '../lib/practiceQuestionBank';
import { recordMistakesIntoPracticeStore } from '../lib/practiceStore';
import { StudentId, SyllabusChapterDef, TestAttempt } from '../types';
import { UnifiedQuestion } from '../types/practiceEngine';
import { hasRankersDraft, RankersCbtExamEngine } from './RankersCbtExamEngine';
import { RankersInstructionScreen } from './RankersInstructionScreen';
import { RankersResultReviewModal } from './RankersResultReviewModal';

interface RankersTestSeriesSectionProps {
  studentId: StudentId;
  studentChapters: SyllabusChapterDef[];
  myMocks: TestAttempt[];
  buddyMocks: TestAttempt[];
  myName: string;
  buddyName: string;
  searchQuery: string;
  onSaveRankersAttempt: (
    payload: Omit<TestAttempt, 'id' | 'studentId' | 'studyDayIST' | 'weekKeyIST' | 'createdAt'>
  ) => TestAttempt | null;
  onRetryWrongQuestions?: (wrongQuestions: UnifiedQuestion[], sourceTitle: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const RankersTestSeriesSection: React.FC<RankersTestSeriesSectionProps> = ({
  studentId,
  studentChapters,
  myMocks,
  buddyMocks,
  myName,
  buddyName,
  searchQuery,
  onSaveRankersAttempt,
  onRetryWrongQuestions,
  onToast,
}) => {
  const [seriesFilter, setSeriesFilter] = useState<'all' | 'full' | 'part'>('all');
  const [instructionTest, setInstructionTest] = useState<RankersTestDef | null>(null);
  const [activeExam, setActiveExam] = useState<{ test: RankersTestDef; resumeDraft: boolean } | null>(null);
  const [reviewState, setReviewState] = useState<{ test: RankersTestDef; attempt: TestAttempt } | null>(null);
  const [showComparePanel, setShowComparePanel] = useState(false);
  const [calcScoreInput, setCalcScoreInput] = useState('195');

  const filteredTests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return RANKERS_TEST_SERIES.filter((t) => {
      if (seriesFilter === 'full' && !t.isFullSyllabus) return false;
      if (seriesFilter === 'part' && t.isFullSyllabus) return false;
      if (!q) return true;
      if (
        t.name.toLowerCase().includes(q) ||
        t.shortName.toLowerCase().includes(q) ||
        t.badge.toLowerCase().includes(q) ||
        (t.testCode || '').toLowerCase().includes(q)
      ) {
        return true;
      }
      const allSyllabus = [...t.syllabus.Physics, ...t.syllabus.Chemistry, ...t.syllabus.Mathematics]
        .join(' ')
        .toLowerCase();
      return allSyllabus.includes(q);
    });
  }, [searchQuery, seriesFilter]);

  const attemptsByTest = useMemo(() => {
    const map: Record<string, { mine: TestAttempt[]; buddy: TestAttempt[] }> = {};
    for (const t of RANKERS_TEST_SERIES) {
      map[t.id] = {
        mine: myMocks.filter((a) => a.paperId === t.id),
        buddy: buddyMocks.filter((a) => a.paperId === t.id),
      };
    }
    return map;
  }, [myMocks, buddyMocks]);

  const seriesComparison = useMemo(() => {
    const rows = RANKERS_TEST_SERIES.map((t) => {
      const myList = attemptsByTest[t.id].mine;
      const buddyList = attemptsByTest[t.id].buddy;
      const myLatest = myList[0] || null;
      const myBest = myList.length
        ? myList.reduce((best, cur) => (cur.score > best.score ? cur : best), myList[0])
        : null;
      const buddyBest = buddyList.length
        ? buddyList.reduce((best, cur) => (cur.score > best.score ? cur : best), buddyList[0])
        : null;
      const myEval = myLatest ? evaluateRankersAttempt(t, myLatest.answers) : null;
      return { test: t, myList, myLatest, myBest, buddyBest, myEval };
    });

    const attemptedRows = rows.filter((r) => r.myEval !== null);
    const avgScore = attemptedRows.length
      ? Math.round(attemptedRows.reduce((s, r) => s + r.myEval!.totalScore, 0) / attemptedRows.length)
      : null;
    const avgPercentile = avgScore !== null ? predictFreeJeeMainPercentile(avgScore) : null;

    const chapterAgg = new Map<
      string,
      { chapter: string; subject: string; correct: number; incorrect: number; total: number; score: number }
    >();
    const subjectTotals: Record<string, { score: number; count: number }> = {
      Physics: { score: 0, count: 0 },
      Chemistry: { score: 0, count: 0 },
      Mathematics: { score: 0, count: 0 },
    };

    for (const r of attemptedRows) {
      const ev = r.myEval!;
      for (const s of RANKERS_SUBJECTS) {
        subjectTotals[s].score += ev.subjects[s].score;
        subjectTotals[s].count += 1;
      }
      if (r.test.hasVerifiedChapters) {
        for (const ch of ev.chapters) {
          if (ch.correct + ch.incorrect === 0) continue;
          const key = `${ch.subject}::${ch.chapter}`;
          const prev = chapterAgg.get(key) || {
            chapter: ch.chapter,
            subject: ch.subject,
            correct: 0,
            incorrect: 0,
            total: 0,
            score: 0,
          };
          prev.correct += ch.correct;
          prev.incorrect += ch.incorrect;
          prev.total += ch.total;
          prev.score += ch.score;
          chapterAgg.set(key, prev);
        }
      }
    }

    const weakChapters = Array.from(chapterAgg.values())
      .map((c) => ({
        ...c,
        acc: c.correct + c.incorrect > 0 ? Math.round((c.correct / (c.correct + c.incorrect)) * 100) : 0,
      }))
      .filter((c) => c.acc < 60 || c.score <= 0)
      .sort((a, b) => a.acc - b.acc)
      .slice(0, 6);

    const strongChapters = Array.from(chapterAgg.values())
      .map((c) => ({
        ...c,
        acc: c.correct + c.incorrect > 0 ? Math.round((c.correct / (c.correct + c.incorrect)) * 100) : 0,
      }))
      .filter((c) => c.acc >= 75 && c.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    const improvementDelta =
      attemptedRows.length >= 2
        ? attemptedRows[attemptedRows.length - 1].myEval!.totalScore - attemptedRows[0].myEval!.totalScore
        : null;

    return {
      rows,
      attemptedCount: attemptedRows.length,
      avgScore,
      avgPercentile,
      subjectTotals,
      weakChapters,
      strongChapters,
      improvementDelta,
    };
  }, [attemptsByTest]);

  const liveCalcPred = useMemo(() => {
    const parsed = Number(calcScoreInput);
    return predictFreeJeeMainPercentile(Number.isFinite(parsed) ? parsed : 0);
  }, [calcScoreInput]);

  const convertRankersWrongToUnified = (
    test: RankersTestDef,
    answers: TestAttempt['answers']
  ): Array<{ question: UnifiedQuestion; reason: 'incorrect' | 'skipped' }> => {
    const ev = evaluateRankersAttempt(test, answers);
    const testCode = test.testCode || `JRTS-${String(test.paperNumber).padStart(3, '0')}`;
    const items: Array<{ question: UnifiedQuestion; reason: 'incorrect' | 'skipped' }> = [];

    for (const q of test.questions) {
      const qr = ev.questionResults[q.qNo - 1];
      if (!qr || qr.status === 'correct') continue;
      const mapped = test.hasVerifiedChapters
        ? matchChapterToSyllabus(q.chapter, q.subject, studentChapters)
        : {
            chapterId: undefined,
            subSubject: mapRankersSubjectToSubSubject(q.subject),
            chapterName: q.chapter || `Full Syllabus (${q.subject})`,
          };

      items.push({
        reason: qr.status === 'incorrect' ? 'incorrect' : 'skipped',
        question: {
          id: `rankers::${test.id}::q${q.qNo}`,
          dedupeHash: computeQuestionHash(q.questionText || `${test.id}_q${q.qNo}`),
          source: 'rankers_series',
          sourceId: test.id,
          sourceLabel: `${testCode} · Rankers Paper ${String(test.paperNumber).padStart(2, '0')} · Q${q.qNo}`,
          examLevel: 'jee_main',
          rankersPaperNumber: test.paperNumber,
          subject: q.subject,
          subSubject: mapped.subSubject,
          chapterId: mapped.chapterId,
          chapterName: mapped.chapterName,
          hasVerifiedChapter: Boolean(test.hasVerifiedChapters && mapped.chapterId),
          difficulty: 'Untagged',
          type: q.type === 'integer_type' ? 'integer_type' : 'single_correct_mcq',
          questionText: q.questionText || `Refer to the printed expression / diagram below for Question ${q.qNo}.`,
          pdfUrl: test.pdfUrl,
          figureSlice: q.figureSlice,
          slices: q.slices,
          options: q.options?.map((o) => ({
            label: o.label,
            optionNumber: o.optionNumber,
            text: o.text,
            figureSlice: o.figureSlice,
          })),
          correctOption: q.correctOption,
          correctInteger: q.correctInteger,
          answerVerified: q.correctOption !== undefined || q.correctInteger !== undefined,
          solution: q.solution,
          concept: test.hasVerifiedChapters ? mapped.chapterName : undefined,
        },
      });
    }
    return items;
  };

  const handleExamSubmit = (
    test: RankersTestDef,
    payload: {
      answers: Record<string, string | number>;
      questionTimeSec: Record<number, number>;
      startedAt: string;
      durationSec: number;
      autoSubmitted: boolean;
    }
  ) => {
    const evaluation = evaluateRankersAttempt(test, payload.answers, payload.questionTimeSec);
    const saved = onSaveRankersAttempt({
      kind: 'full_mock',
      exam: 'jee_main',
      sourceType: 'series',
      paperId: test.id,
      title: test.name,
      subject: 'Full Syllabus',
      score: evaluation.totalScore,
      maxMarks: test.maxMarks,
      correct: evaluation.correct,
      wrong: evaluation.incorrect,
      unattempted: evaluation.unattempted,
      accuracy: evaluation.accuracy,
      durationSec: payload.durationSec,
      startedAt: payload.startedAt,
      questionTimeSec: payload.questionTimeSec,
      percentile: `${evaluation.percentileReport.approxPercentile.toFixed(2)}`,
      shareWithBuddy: true,
      answers: payload.answers,
      subjectBreakdown: buildRankersSubjectBreakdownForStorage(evaluation),
      aiAnalysis: {
        approxPercentile: evaluation.percentileReport.approxPercentile,
        percentileRange: evaluation.percentileReport.percentileRange,
        estimatedAirBand: evaluation.percentileReport.estimatedAirBand,
        verdict: evaluation.percentileReport.verdict,
        summary: evaluation.percentileReport.summary,
        actionItems: evaluation.percentileReport.actionItems,
        model: 'NTA Calibrated Free Offline Engine',
        generatedAt: new Date().toISOString(),
      },
    });

    // Automatically sync incorrect & skipped questions into Practice's Mistake Notebook
    const mistakeEntries = convertRankersWrongToUnified(test, payload.answers);
    if (mistakeEntries.length > 0) {
      void recordMistakesIntoPracticeStore({
        studentId,
        sourceContext: 'mock_test',
        sourceTestName: test.name,
        items: mistakeEntries,
      });
    }

    setActiveExam(null);
    onToast(
      payload.autoSubmitted
        ? `Time expired — ${test.shortName} auto-submitted (${evaluation.totalScore}/300). ${mistakeEntries.length} wrong/skipped Qs added to Mistake Notebook.`
        : `${test.shortName} submitted! Score: ${evaluation.totalScore}/300. ${mistakeEntries.length} wrong/skipped Qs synced to Mistake Notebook.`,
      'success'
    );

    if (saved) {
      setReviewState({ test, attempt: saved });
    }
  };

  return (
    <div className="space-y-4">
      {/* CLEAN JEE RANKERS HEADER BAR (Matching Reference 01_test_series_dashboard) */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0f2342] via-[#132d57] to-[#1b3a6d] text-white p-5 shadow-md space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-300">
                JEE RANKERS
              </span>
              <span className="text-white/30">·</span>
              <span className="text-[11px] font-semibold text-blue-100">
                JEE Rankers Test Series 2026
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-400/20 border border-emerald-300/30 text-emerald-200 text-[10px] font-bold inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> 14 Papers · 1,050 Verified Qs · KaTeX CBT
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">
              JEE Rankers Mock Tests (Papers 01 – 14)
            </h3>
            <p className="text-xs text-blue-100/85 max-w-2xl">
              4 Part Syllabus Mock Tests (JRTS-001 to JRTS-004) + 10 Full Syllabus Mock Tests (JRTS-005 to JRTS-014).
              Typed KaTeX questions, clickable A/B/C/D cards, tight separate diagrams + individual printed question
              previews, verified official answers, and 100% free Percentile &amp; AIR analytics.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowComparePanel((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-white text-[#0f2342] hover:bg-blue-50 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            {showComparePanel ? 'Hide Comparison & %ile Calculator' : '14-Test Comparison & Free %ile Calculator'}
          </button>
        </div>

        {/* Filter Tabs + Progress Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-white/15">
          <div className="inline-flex items-center gap-1 bg-white/10 p-1 rounded-xl">
            {(
              [
                { id: 'all', label: 'All 14 Tests' },
                { id: 'full', label: 'Full Syllabus (5–14)' },
                { id: 'part', label: 'Part Syllabus (1–4)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSeriesFilter(tab.id)}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  seriesFilter === tab.id
                    ? 'bg-white text-[#0f2342] shadow-xs'
                    : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-blue-100">
            <span>
              Completed: <b className="font-mono text-white">{seriesComparison.attemptedCount} / 14</b>
            </span>
            {seriesComparison.avgScore !== null && seriesComparison.avgPercentile && (
              <>
                <span>
                  Avg Score: <b className="font-mono text-white">{seriesComparison.avgScore}/300</b>
                </span>
                <span>
                  Est. %ile:{' '}
                  <b className="font-mono text-emerald-300">
                    {seriesComparison.avgPercentile.approxPercentile.toFixed(2)}%
                  </b>
                </span>
              </>
            )}
            {seriesComparison.improvementDelta !== null && (
              <span>
                Trend:{' '}
                <b
                  className={`font-mono ${
                    seriesComparison.improvementDelta >= 0 ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {seriesComparison.improvementDelta >= 0
                    ? `+${seriesComparison.improvementDelta}`
                    : seriesComparison.improvementDelta}{' '}
                  marks
                </b>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 14-TEST COMPARISON + FREE PERCENTILE & AIR CALCULATOR PANEL */}
      {showComparePanel && (
        <div className="bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#0f2342] dark:text-blue-300" />
                All 14 Rankers Papers — Score, PCM Breakdown &amp; {buddyName} Comparison
              </h4>
              <span className="text-[11px] text-slate-500">100% Free · Zero API Key</span>
            </div>

            <div className="overflow-x-auto bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#0f2342] text-white">
                    <th className="py-2.5 px-3 font-bold">Test</th>
                    <th className="py-2.5 px-2.5 font-bold">Type</th>
                    <th className="py-2.5 px-2.5 font-bold text-center">Score</th>
                    <th className="py-2.5 px-2.5 font-bold text-center">Phy /100</th>
                    <th className="py-2.5 px-2.5 font-bold text-center">Chem /100</th>
                    <th className="py-2.5 px-2.5 font-bold text-center">Math /100</th>
                    <th className="py-2.5 px-2.5 font-bold text-center">Est. %ile</th>
                    <th className="py-2.5 px-2.5 font-bold text-center">{buddyName}</th>
                    <th className="py-2.5 px-3 font-bold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {seriesComparison.rows.map(({ test, myLatest, myEval, buddyBest }) => (
                    <tr key={test.id}>
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                        Test Series {test.paperNumber}
                      </td>
                      <td className="py-2.5 px-2.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            test.isFullSyllabus
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                          }`}
                        >
                          {test.isFullSyllabus ? 'Full Syllabus' : 'Part Syllabus'}
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-mono font-extrabold text-[#0f2342] dark:text-blue-300">
                        {myEval ? `${myEval.totalScore}/300` : '—'}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-mono">
                        {myEval ? myEval.subjects.Physics.score : '—'}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-mono">
                        {myEval ? myEval.subjects.Chemistry.score : '—'}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-mono">
                        {myEval ? myEval.subjects.Mathematics.score : '—'}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-mono font-bold text-emerald-700 dark:text-emerald-300">
                        {myEval ? `${myEval.percentileReport.approxPercentile.toFixed(2)}%` : '—'}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-mono text-slate-600 dark:text-slate-300">
                        {buddyBest ? `${buddyBest.score}/300` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {myLatest ? (
                          <button
                            type="button"
                            onClick={() => setReviewState({ test, attempt: myLatest })}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold hover:bg-emerald-100"
                          >
                            Review
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setInstructionTest(test)}
                            className="px-2.5 py-1 rounded-lg bg-[#0f2342] text-white font-bold hover:bg-[#1a3460]"
                          >
                            Start
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-xs">
              <div className="font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                <Target className="w-4 h-4 text-rose-600" />
                Verified Chapter Strengths &amp; Weaknesses ({myName})
              </div>
              {seriesComparison.weakChapters.length === 0 && seriesComparison.strongChapters.length === 0 ? (
                <p className="text-slate-500">
                  Attempt Papers 01–04 (Part Syllabus with verified Page-1 chapter tags) to map chapter-wise strengths
                  and priority revision topics automatically.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-rose-600">Weak Chapters</div>
                    {seriesComparison.weakChapters.length === 0 ? (
                      <div className="text-slate-400">None flagged yet.</div>
                    ) : (
                      seriesComparison.weakChapters.map((c) => (
                        <div
                          key={`${c.subject}-${c.chapter}`}
                          className="p-2 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900 flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                            {c.chapter}
                          </span>
                          <span className="font-mono font-bold text-rose-700 shrink-0">{c.acc}%</span>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-emerald-700">Strongest Chapters</div>
                    {seriesComparison.strongChapters.length === 0 ? (
                      <div className="text-slate-400">Build accuracy &ge;75%.</div>
                    ) : (
                      seriesComparison.strongChapters.map((c) => (
                        <div
                          key={`${c.subject}-${c.chapter}`}
                          className="p-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900 flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                            {c.chapter}
                          </span>
                          <span className="font-mono font-bold text-emerald-700 shrink-0">{c.acc}%</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-[#0f2342] dark:text-blue-200 inline-flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 text-emerald-600" />
                  100% Free JEE Main Percentile &amp; AIR Simulator
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                  Instant Offline
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="font-semibold text-slate-600 dark:text-slate-300">Score (/300):</label>
                <input
                  type="number"
                  min={-75}
                  max={300}
                  value={calcScoreInput}
                  onChange={(e) => setCalcScoreInput(e.target.value)}
                  className="w-24 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-mono font-extrabold text-sm text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800"
                />
                <input
                  type="range"
                  min={0}
                  max={300}
                  value={Math.max(0, Math.min(300, Number(calcScoreInput) || 0))}
                  onChange={(e) => setCalcScoreInput(e.target.value)}
                  className="flex-1 min-w-[120px] accent-[#0f2342]"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                  <div className="text-[10px] font-bold text-slate-500">Est. Percentile</div>
                  <div className="text-base font-extrabold font-mono text-[#0f2342] dark:text-white">
                    {liveCalcPred.approxPercentile.toFixed(2)}%
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                  <div className="text-[10px] font-bold text-slate-500">Est. AIR</div>
                  <div className="text-base font-extrabold font-mono text-emerald-700 dark:text-emerald-300">
                    ~{liveCalcPred.estimatedAir.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                  <div className="text-[10px] font-bold text-slate-500">Shift Band</div>
                  <div className="text-[11px] font-extrabold font-mono text-slate-700 dark:text-slate-200 mt-1">
                    {liveCalcPred.percentileRange}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                <b>{liveCalcPred.categoryBand}:</b> {liveCalcPred.verdict}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CLEAN INDIVIDUAL TEST CARDS (Matching Reference 01_test_series_dashboard.png) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredTests.map((test) => {
          const myAttempts = attemptsByTest[test.id].mine;
          const buddyAttempts = attemptsByTest[test.id].buddy;
          const latestAttempt = myAttempts[0] || null;
          const bestScore = myAttempts.length ? Math.max(...myAttempts.map((a) => a.score)) : null;
          const draftExists = hasRankersDraft(test.id);
          const paddedNum = String(test.paperNumber).padStart(2, '0');

          return (
            <div
              key={test.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 hover:border-[#0f2342]/40 shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                {/* Top Row: FULL/PART SYLLABUS Badge + Test Code JRTS-001..014 + Paper Number */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${
                        test.isFullSyllabus
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                      }`}
                    >
                      {test.isFullSyllabus ? 'FULL SYLLABUS' : 'PART SYLLABUS'}
                    </span>
                    <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-[10px] font-bold">
                      {test.testCode || `JRTS-${String(test.paperNumber).padStart(3, '0')}`}
                    </span>
                  </div>
                  <span className="font-mono text-xl font-extrabold text-emerald-700 dark:text-emerald-400 leading-none">
                    {paddedNum}
                  </span>
                </div>

                {/* Test Title + Compact Metadata Line matching mockup */}
                <div>
                  <h4 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
                    JEE Rankers Test Series {test.paperNumber}
                  </h4>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                    75 Questions <span className="mx-1 text-slate-300">|</span> 300 Marks{' '}
                    <span className="mx-1 text-slate-300">|</span> 180 Minutes
                  </div>
                  <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                    Physics, Chemistry, Mathematics · JEE Main CBT Pattern
                  </div>
                </div>

                {/* Syllabus Preview (Part Syllabus shows Page-1 chapters; Full Syllabus stays clean) */}
                {!test.isFullSyllabus && (
                  <div className="pt-1 space-y-1 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
                    <div className="line-clamp-1">
                      <b className="text-slate-700 dark:text-slate-300">Phy:</b> {test.syllabus.Physics.join(', ')}
                    </div>
                    <div className="line-clamp-1">
                      <b className="text-slate-700 dark:text-slate-300">Chem:</b> {test.syllabus.Chemistry.join(', ')}
                    </div>
                    <div className="line-clamp-1">
                      <b className="text-slate-700 dark:text-slate-300">Math:</b> {test.syllabus.Mathematics.join(', ')}
                    </div>
                  </div>
                )}

                {/* Attempt / Draft Status Badges */}
                {(latestAttempt || buddyAttempts.length > 0 || draftExists) && (
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    {draftExists && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold">
                        In-Progress Draft
                      </span>
                    )}
                    {latestAttempt && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 font-mono font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Latest: {latestAttempt.score}/300
                        {bestScore !== null && myAttempts.length > 1 ? ` · Best: ${bestScore}` : ''}
                      </span>
                    )}
                    {buddyAttempts.length > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-mono font-bold inline-flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {buddyName}: {buddyAttempts[0].score}/300
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons (Dark Navy VIEW DETAILS / START TEST matching mockup) */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setInstructionTest(test)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] text-white text-xs font-extrabold tracking-wide uppercase inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {draftExists ? 'Resume / Start Test' : latestAttempt ? 'View Details / Reattempt' : 'View Details / Start Test'}
                </button>

                {latestAttempt && (
                  <button
                    type="button"
                    onClick={() => setReviewState({ test, attempt: latestAttempt })}
                    className="py-2.5 px-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 text-xs font-extrabold inline-flex items-center gap-1.5 border border-emerald-200/80 dark:border-emerald-800"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Analysis
                  </button>
                )}

                {myAttempts.length > 1 && (
                  <span
                    title={`${myAttempts.length} saved attempts`}
                    className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1"
                  >
                    <History className="w-3 h-3" /> {myAttempts.length}×
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* SEPARATE INSTRUCTION SCREEN */}
      {instructionTest && (
        <RankersInstructionScreen
          test={instructionTest}
          hasSavedDraft={hasRankersDraft(instructionTest.id)}
          onStartFresh={() => {
            const t = instructionTest;
            setInstructionTest(null);
            setActiveExam({ test: t, resumeDraft: false });
          }}
          onResumeDraft={() => {
            const t = instructionTest;
            setInstructionTest(null);
            setActiveExam({ test: t, resumeDraft: true });
          }}
          onBack={() => setInstructionTest(null)}
        />
      )}

      {/* TYPED KATEX CBT EXAMINATION ENGINE */}
      {activeExam && (
        <RankersCbtExamEngine
          test={activeExam.test}
          resumeDraft={activeExam.resumeDraft}
          onSubmit={(payload) => handleExamSubmit(activeExam.test, payload)}
          onExitWithoutSubmit={() => {
            setActiveExam(null);
            onToast('Exam draft saved. You can resume anytime from Start Test.', 'info');
          }}
        />
      )}

      {/* RESULT, FREE PERCENTILE/RANK/PAPER ANALYSIS & SOLUTIONS MODAL */}
      {reviewState && (
        <RankersResultReviewModal
          test={reviewState.test}
          attempt={reviewState.attempt}
          onRetake={() => {
            const t = reviewState.test;
            setReviewState(null);
            setInstructionTest(t);
          }}
          onRetryWrongQuestions={
            onRetryWrongQuestions
              ? () => {
                  const entries = convertRankersWrongToUnified(
                    reviewState.test,
                    reviewState.attempt.answers
                  );
                  if (entries.length === 0) {
                    onToast('No wrong or skipped questions to retry!', 'success');
                    return;
                  }
                  void recordMistakesIntoPracticeStore({
                    studentId,
                    sourceContext: 'mock_test',
                    sourceTestName: reviewState.test.name,
                    items: entries,
                  });
                  const name = reviewState.test.name;
                  setReviewState(null);
                  onRetryWrongQuestions(
                    entries.map((e) => e.question),
                    name
                  );
                }
              : undefined
          }
          onClose={() => setReviewState(null)}
        />
      )}
    </div>
  );
};
