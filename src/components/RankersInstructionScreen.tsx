import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Info,
  Play,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { RankersTestDef } from '../data/rankers/types';

interface RankersInstructionScreenProps {
  test: RankersTestDef;
  hasSavedDraft: boolean;
  onStartFresh: () => void;
  onResumeDraft: () => void;
  onBack: () => void;
}

export const RankersInstructionScreen: React.FC<RankersInstructionScreenProps> = ({
  test,
  hasSavedDraft,
  onStartFresh,
  onResumeDraft,
  onBack,
}) => {
  const [readConfirmed, setReadConfirmed] = useState(false);
  const testCode = test.testCode || `JRTS-${String(test.paperNumber).padStart(3, '0')}`;

  return (
    <div className="fixed inset-0 z-[95] bg-[#f4f6fa] dark:bg-slate-950 overflow-y-auto">
      {/* Clean Top Bar Matching 02_instruction_page.png */}
      <div className="sticky top-0 z-20 bg-white dark:bg-slate-900 border-b border-slate-200/90 dark:border-slate-800">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors shrink-0"
              title="Back to Test Series"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0f2342] dark:text-white">
                JEE RANKERS · {testCode}
              </div>
              <div className="text-[11px] text-slate-500 truncate">{test.seriesLabel}</div>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
              test.isFullSyllabus
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
            }`}
          >
            {test.badge}
          </span>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5 pb-28">
        {/* Heading + Test ID + Badge */}
        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            JEE Rankers Test Series {test.paperNumber}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-block px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${
                test.isFullSyllabus
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900'
                  : 'bg-blue-50 text-blue-700 border border-blue-200/70 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900'
              }`}
            >
              {test.badge}
            </span>
            <span className="inline-block px-2.5 py-1 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono text-[10px] font-extrabold">
              Test ID: {testCode}
            </span>
            <span className="inline-block px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
              JEE Main CBT Pattern
            </span>
          </div>
        </div>

        {/* 3 Large Stat Cards: 180 MINUTES / 75 QUESTIONS / 300 MARKS */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 text-center shadow-xs">
            <div className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0f2342] dark:text-white">
              {test.durationMin}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">
              MINUTES
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 text-center shadow-xs">
            <div className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0f2342] dark:text-white">
              {test.totalQuestions}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">
              QUESTIONS
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 text-center shadow-xs">
            <div className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0f2342] dark:text-white">
              {test.maxMarks}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">
              MARKS
            </div>
          </div>
        </div>

        {/* Subject Distribution Card (Matching 02_instruction_page.png) */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Subject distribution</h2>
            <span className="text-[11px] font-mono text-slate-500">60 MCQs + 15 Numerical</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
            {[
              { name: 'Physics', range: 'Q1–Q25', mcq: '20 MCQ (Q1–20)', int: '5 Numerical (Q21–25)' },
              { name: 'Chemistry', range: 'Q26–Q50', mcq: '20 MCQ (Q26–45)', int: '5 Numerical (Q46–50)' },
              { name: 'Mathematics', range: 'Q51–Q75', mcq: '20 MCQ (Q51–70)', int: '5 Numerical (Q71–75)' },
            ].map((row) => (
              <div key={row.name} className="py-2.5 grid grid-cols-4 items-center gap-2">
                <span className="font-bold text-slate-800 dark:text-slate-100">{row.name}</span>
                <span className="font-mono text-slate-500 text-xs">{row.range}</span>
                <span className="text-slate-500 text-xs">{row.mcq}</span>
                <span className="text-slate-500 text-xs text-right">{row.int}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Marking Scheme Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Marking scheme</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">Correct answer</span>
              <span className="font-mono font-extrabold text-emerald-600">+4</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">Incorrect answer</span>
              <span className="font-mono font-extrabold text-rose-600">−1</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">Unattempted</span>
              <span className="font-mono font-extrabold text-slate-500">0</span>
            </div>
          </div>
        </div>

        {/* Question Navigation Palette Colour Legend & General Instructions */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Question Navigation Colour Legend
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-slate-200 text-slate-700 font-mono font-bold inline-flex items-center justify-center shrink-0">
                1
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                <b>Grey</b> — You have not visited the question yet.
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-rose-500 text-white font-mono font-bold inline-flex items-center justify-center shrink-0">
                2
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                <b>Red</b> — Visited, but not answered yet.
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white font-mono font-bold inline-flex items-center justify-center shrink-0">
                3
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                <b>Green</b> — Answered and saved for evaluation.
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-violet-600 text-white font-mono font-bold inline-flex items-center justify-center shrink-0">
                4
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                <b>Purple</b> — Marked for review (unanswered).
              </span>
            </div>
            <div className="sm:col-span-2 flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-violet-600 ring-2 ring-emerald-400 text-white font-mono font-bold inline-flex items-center justify-center shrink-0">
                5
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                <b>Green + Purple</b> — Answered and marked for review (will be evaluated).
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="font-extrabold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              General Examination Instructions
            </div>
            <ul className="list-disc pl-5 space-y-1">
              <li>The 180-minute countdown timer begins only after clicking <b>Start Test</b>.</li>
              <li>Your responses and remaining timer auto-save locally so you will not lose progress on refresh.</li>
              <li>Use <b>Save &amp; Next</b>, <b>Mark for Review &amp; Next</b>, <b>Clear Response</b>, or jump directly via the Question Palette.</li>
              <li>Correct answers and solutions remain strictly hidden until final submission; answers lock once submitted.</li>
            </ul>
          </div>
        </div>

        {/* Syllabus Section: Full Syllabus Amber Note for Papers 5-14 OR Exact Printed Chapters for Papers 1-4 */}
        {test.isFullSyllabus ? (
          <div className="rounded-2xl border border-amber-200/90 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/25 p-4 sm:p-5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800 dark:text-amber-300">
              <Info className="w-4 h-4 shrink-0" />
              Syllabus note
            </div>
            <p className="text-xs text-amber-900/85 dark:text-amber-200/90 leading-relaxed">
              This source paper ({testCode}) is classified as a <b>Full Syllabus Test</b> covering complete JEE Main
              Physics, Chemistry, and Mathematics. No separate chapter-wise list is printed on its first page.
            </p>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#0f2342] dark:text-blue-400" />
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Complete Syllabus — {test.shortName}
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-slate-400">Printed Page-1 Syllabus</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(['Physics', 'Chemistry', 'Mathematics'] as const).map((sub) => (
                <div
                  key={sub}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2"
                >
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#0f2342] dark:text-blue-300">
                    {sub}
                  </div>
                  <ul className="space-y-1.5">
                    {test.syllabus[sub].map((chapter) => (
                      <li
                        key={chapter}
                        className="flex items-start gap-1.5 text-xs text-slate-700 dark:text-slate-200 leading-snug"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{chapter}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mandatory Declaration Checkbox + START TEST CTA */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={readConfirmed}
              onChange={(e) => setReadConfirmed(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#0f2342] rounded cursor-pointer shrink-0"
            />
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-relaxed">
              I HAVE READ AND UNDERSTOOD THE INSTRUCTIONS — I agree to the JEE Main CBT pattern (+4 / −1 / 0),
              180-minute timed session, and automated evaluation rules for {test.name} ({testCode}).
            </span>
          </label>

          <div className="space-y-2.5">
            {hasSavedDraft && (
              <button
                type="button"
                disabled={!readConfirmed}
                onClick={onResumeDraft}
                className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Resume Saved Attempt
              </button>
            )}
            <button
              type="button"
              disabled={!readConfirmed}
              onClick={onStartFresh}
              className="w-full py-3.5 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-md transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              Start Test
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
