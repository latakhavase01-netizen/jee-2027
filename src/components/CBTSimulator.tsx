import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { formatDurationHMS } from '../lib/istTime';
import { TestQuestion } from '../types';

export interface CBTResult {
  score: number;
  maxMarks: number;
  correct: number;
  wrong: number;
  unattempted: number;
  accuracy: number;
  durationSec: number;
  answers: Record<string, string | number | number[]>;
  shareWithBuddy: boolean;
}

interface CBTSimulatorProps {
  title: string;
  subtitle: string;
  durationMin: number;
  questions: TestQuestion[];
  onFinish: (result: CBTResult) => void;
  onExit: () => void;
}

export const CBTSimulator: React.FC<CBTSimulatorProps> = ({
  title,
  subtitle,
  durationMin,
  questions,
  onFinish,
  onExit,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | number | number[]>>({});
  const [markedReview, setMarkedReview] = useState<Set<string>>(() => new Set());
  const [visited, setVisited] = useState<Set<string>>(() => new Set(questions[0] ? [questions[0].id] : []));
  const [remainingSec, setRemainingSec] = useState(durationMin * 60);
  const [submittedResult, setSubmittedResult] = useState<CBTResult | null>(null);
  const [shareWithBuddy, setShareWithBuddy] = useState(true);

  const startedAtRef = useMemo(() => Date.now(), []);

  useEffect(() => {
    if (submittedResult) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [submittedResult]);

  useEffect(() => {
    if (remainingSec === 0 && !submittedResult) {
      handleSubmit();
    }
  }, [remainingSec, submittedResult]);

  const q = questions[currentIdx];

  const goTo = (idx: number) => {
    if (idx < 0 || idx >= questions.length) return;
    setCurrentIdx(idx);
    setVisited((prev) => new Set(prev).add(questions[idx].id));
  };

  const isAnswered = (qid: string): boolean => {
    const val = answers[qid];
    if (val === undefined || val === '') return false;
    if (Array.isArray(val)) return val.length > 0;
    return true;
  };

  const evaluateQuestion = (question: TestQuestion, ans: string | number | number[] | undefined): 'correct' | 'wrong' | 'unattempted' => {
    if (ans === undefined || ans === '' || (Array.isArray(ans) && ans.length === 0)) return 'unattempted';
    if (question.type === 'single_choice') {
      return Number(ans) === question.correctOptionIndex ? 'correct' : 'wrong';
    }
    if (question.type === 'multiple_choice') {
      const selected = Array.isArray(ans) ? [...ans].sort((a, b) => a - b) : [];
      const expected = [...(question.correctOptionIndices || [])].sort((a, b) => a - b);
      return JSON.stringify(selected) === JSON.stringify(expected) ? 'correct' : 'wrong';
    }
    // integer / numerical
    const cleanAns = String(ans).trim();
    const cleanExp = String(question.correctInteger ?? '').trim();
    if (cleanAns === cleanExp) return 'correct';
    const numA = Number(cleanAns);
    const numE = Number(cleanExp);
    if (!Number.isNaN(numA) && !Number.isNaN(numE) && Math.abs(numA - numE) < 0.01) return 'correct';
    return 'wrong';
  };

  const handleSubmit = () => {
    let score = 0;
    let maxMarks = 0;
    let correct = 0;
    let wrong = 0;
    let unattempted = 0;

    for (const item of questions) {
      maxMarks += item.marksPos;
      const ans = answers[item.id];
      const status = evaluateQuestion(item, ans);
      if (status === 'unattempted') {
        unattempted += 1;
      } else if (status === 'correct') {
        correct += 1;
        score += item.marksPos;
      } else {
        // Check JEE Advanced partial marking for multiple choice if enabled
        if (item.type === 'multiple_choice' && item.partialMarks && Array.isArray(ans) && item.correctOptionIndices) {
          const expectedSet = new Set(item.correctOptionIndices);
          const allChosenCorrect = ans.every((idx) => expectedSet.has(idx));
          if (allChosenCorrect && ans.length > 0) {
            score += ans.length; // +1 per correctly chosen option
            correct += 1;
            continue;
          }
        }
        wrong += 1;
        score -= Math.abs(item.marksNeg);
      }
    }

    const attempted = correct + wrong;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef) / 1000));

    const result: CBTResult = {
      score,
      maxMarks: Math.max(1, maxMarks),
      correct,
      wrong,
      unattempted,
      accuracy,
      durationSec,
      answers,
      shareWithBuddy,
    };
    setSubmittedResult(result);
  };

  // RESULT & QUESTION REVIEW SCREEN
  if (submittedResult) {
    return (
      <div className="fixed inset-0 z-50 bg-[#f8fafc] dark:bg-[#090d16] overflow-y-auto p-4 sm:p-6">
        <div className="max-w-4xl mx-auto space-y-5">
          <div className="rounded-2xl bg-[#0f172a] text-white p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-blue-300 uppercase tracking-wider">CBT Assessment Result</div>
              <h2 className="text-xl font-extrabold mt-1">{title}</h2>
              <p className="text-xs text-slate-300 mt-0.5">{subtitle}</p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-extrabold font-mono font-tabular text-emerald-400">
                {submittedResult.score} / {submittedResult.maxMarks}
              </div>
              <div className="text-xs text-slate-300 mt-0.5">
                Accuracy: {submittedResult.accuracy}% · Time: {formatDurationHMS(submittedResult.durationSec)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 text-center">
              <div className="text-xs text-slate-500">Correct</div>
              <div className="text-2xl font-extrabold font-mono text-emerald-600">{submittedResult.correct}</div>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 text-center">
              <div className="text-xs text-slate-500">Wrong</div>
              <div className="text-2xl font-extrabold font-mono text-rose-600">{submittedResult.wrong}</div>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 text-center">
              <div className="text-xs text-slate-500">Unattempted</div>
              <div className="text-2xl font-extrabold font-mono text-slate-500">{submittedResult.unattempted}</div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={shareWithBuddy}
                onChange={(e) => setShareWithBuddy(e.target.checked)}
              />
              Share this result in Study Buddy Comparison
            </label>
            <button
              onClick={() => onFinish({ ...submittedResult, shareWithBuddy })}
              className="rounded-xl bg-[#2b50ec] hover:bg-blue-700 text-white px-5 py-2.5 text-sm font-bold flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Save Result & Return
            </button>
          </div>

          {/* Question-by-Question Review */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold">Question-by-Question Review</h3>
            {questions.map((item, idx) => {
              const ans = submittedResult.answers[item.id];
              const status = evaluateQuestion(item, ans);
              return (
                <div
                  key={item.id}
                  className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold">
                      Q{idx + 1}. ({item.subject} · {item.type.replace('_', ' ')})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold ${
                        status === 'correct'
                          ? 'bg-emerald-50 text-emerald-700'
                          : status === 'wrong'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {status.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap">{item.prompt}</p>
                  {item.options && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {item.options.map((opt, oIdx) => {
                        const isCorrectOpt =
                          item.type === 'single_choice'
                            ? item.correctOptionIndex === oIdx
                            : item.correctOptionIndices?.includes(oIdx);
                        const isPicked =
                          item.type === 'single_choice'
                            ? ans === oIdx
                            : Array.isArray(ans) && ans.includes(oIdx);
                        return (
                          <div
                            key={oIdx}
                            className={`rounded-lg border px-2.5 py-1.5 ${
                              isCorrectOpt
                                ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 font-semibold'
                                : isPicked
                                ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/30'
                                : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            ({String.fromCharCode(65 + oIdx)}) {opt}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {item.type === 'integer' && (
                    <div className="font-mono">
                      Your Answer: <strong>{ans !== undefined && ans !== '' ? String(ans) : '—'}</strong> · Official Answer:{' '}
                      <strong className="text-emerald-600">{item.correctInteger}</strong>
                    </div>
                  )}
                  {item.solution && (
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-2.5 text-slate-600 dark:text-slate-300">
                      <strong>Solution:</strong> {item.solution}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (!q) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#f8fafc] dark:bg-[#090d16] flex flex-col">
      {/* Top NTA/JEE Exam Header */}
      <header className="bg-[#0f172a] text-white px-4 sm:px-6 h-14 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="font-bold text-sm truncate">{title}</div>
          <div className="text-[11px] text-slate-300 truncate">{subtitle}</div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono font-bold font-tabular text-sm ${remainingSec < 300 ? 'bg-rose-600' : 'bg-slate-800'}`}>
            <Clock className="w-4 h-4" />
            {formatDurationHMS(remainingSec)}
          </div>
          <button
            onClick={onExit}
            className="rounded-lg border border-slate-600 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold"
          >
            Save & Exit
          </button>
          <button
            onClick={handleSubmit}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> Submit
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Question Viewport */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-8 flex flex-col justify-between">
          <div className="max-w-3xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-[#2b50ec] text-white font-mono font-bold text-xs">
                  Q.{currentIdx + 1} / {questions.length}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                  {q.subject}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold capitalize">
                  {q.type.replace('_', ' ')}
                </span>
              </div>
              <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300">
                +{q.marksPos} / -{Math.abs(q.marksNeg)}
              </span>
            </div>

            <div className="text-base leading-relaxed text-slate-900 dark:text-white whitespace-pre-wrap">
              {q.prompt}
            </div>

            {/* Answer Controls */}
            {q.type === 'single_choice' && q.options && (
              <div className="space-y-2.5">
                {q.options.map((opt, oIdx) => {
                  const selected = answers[q.id] === oIdx;
                  return (
                    <button
                      key={oIdx}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                      className={`w-full text-left rounded-xl border p-3.5 text-sm flex items-center gap-3 transition ${
                        selected
                          ? 'border-[#2b50ec] bg-blue-50 dark:bg-blue-950/40 ring-2 ring-[#2b50ec]/20 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-300'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full border flex items-center justify-center text-xs font-bold shrink-0 ${
                          selected ? 'bg-[#2b50ec] border-[#2b50ec] text-white' : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {String.fromCharCode(65 + oIdx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {q.type === 'multiple_choice' && q.options && (
              <div className="space-y-2.5">
                <div className="text-xs text-slate-500">Select one or more correct options:</div>
                {q.options.map((opt, oIdx) => {
                  const arr = Array.isArray(answers[q.id]) ? (answers[q.id] as number[]) : [];
                  const selected = arr.includes(oIdx);
                  return (
                    <button
                      key={oIdx}
                      onClick={() => {
                        const next = selected ? arr.filter((x) => x !== oIdx) : [...arr, oIdx];
                        setAnswers((prev) => ({ ...prev, [q.id]: next }));
                      }}
                      className={`w-full text-left rounded-xl border p-3.5 text-sm flex items-center gap-3 transition ${
                        selected
                          ? 'border-[#2b50ec] bg-blue-50 dark:bg-blue-950/40 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-300'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-md border flex items-center justify-center text-xs font-bold shrink-0 ${
                          selected ? 'bg-[#2b50ec] border-[#2b50ec] text-white' : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {String.fromCharCode(65 + oIdx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {q.type === 'integer' && (
              <div className="max-w-xs space-y-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Enter Numerical / Integer Answer
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={typeof answers[q.id] === 'string' ? (answers[q.id] as string) : ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="e.g. 42 or 3.14"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-lg font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#2b50ec]"
                />
              </div>
            )}
          </div>

          {/* Bottom Action Bar */}
          <div className="mt-8 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => {
                  setMarkedReview((prev) => {
                    const next = new Set(prev);
                    if (next.has(q.id)) next.delete(q.id);
                    else next.add(q.id);
                    return next;
                  });
                  if (currentIdx < questions.length - 1) goTo(currentIdx + 1);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 dark:border-violet-800 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 px-3.5 py-2 text-xs font-semibold"
              >
                <Flag className="w-3.5 h-3.5" /> Mark for Review & Next
              </button>
              <button
                onClick={() =>
                  setAnswers((prev) => {
                    const next = { ...prev };
                    delete next[q.id];
                    return next;
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Clear Response
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => goTo(currentIdx - 1)}
                disabled={currentIdx === 0}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <button
                onClick={() => (currentIdx < questions.length - 1 ? goTo(currentIdx + 1) : handleSubmit())}
                className="inline-flex items-center gap-1 rounded-xl bg-[#2b50ec] hover:bg-blue-700 text-white px-5 py-2 text-xs font-bold"
              >
                {currentIdx < questions.length - 1 ? 'Save & Next' : 'Finish & Review'}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Question Palette */}
        <aside className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f1623] p-4 overflow-y-auto shrink-0">
          <div className="text-xs font-bold mb-3">Question Palette</div>
          <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-5 gap-2 mb-4">
            {questions.map((item, idx) => {
              const ans = isAnswered(item.id);
              const rev = markedReview.has(item.id);
              const vis = visited.has(item.id);
              let cls = 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
              if (ans && rev) cls = 'bg-violet-600 text-white border-violet-600 ring-2 ring-emerald-400';
              else if (rev) cls = 'bg-violet-600 text-white border-violet-600';
              else if (ans) cls = 'bg-emerald-600 text-white border-emerald-600';
              else if (vis) cls = 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-300';

              return (
                <button
                  key={item.id}
                  onClick={() => goTo(idx)}
                  className={`h-9 rounded-lg border font-mono text-xs font-bold transition ${cls} ${
                    idx === currentIdx ? 'ring-2 ring-[#2b50ec] ring-offset-1' : ''
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-emerald-600 inline-block" /> Answered</div>
            <div className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-rose-200 border border-rose-300 inline-block" /> Visited, Not Answered</div>
            <div className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-violet-600 inline-block" /> Marked for Review</div>
            <div className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-slate-200 dark:bg-slate-700 inline-block" /> Not Visited</div>
          </div>
        </aside>
      </div>
    </div>
  );
};
