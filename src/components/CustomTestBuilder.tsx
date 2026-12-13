import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  Play,
  Sliders,
} from 'lucide-react';
import {
  filterQuestionsForCustomTest,
  generateCustomTestSnapshot,
  mapSubjectKeyToPracticeSubject,
  PRACTICE_SUBJECTS,
} from '../lib/practiceQuestionBank';
import { SyllabusChapterDef } from '../types';
import {
  CustomTestConfig,
  CustomTestMarkingScheme,
  CustomTestSnapshot,
  ExamPattern,
  PracticeSubject,
  UnifiedQuestion,
  UnifiedQuestionSource,
  UnifiedQuestionType,
} from '../types/practiceEngine';

interface CustomTestBuilderProps {
  allQuestions: UnifiedQuestion[];
  studentChapters: SyllabusChapterDef[];
  onGeneratedSnapshot: (snapshot: CustomTestSnapshot) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const STEPS = [
  { id: 1, title: 'Subjects' },
  { id: 2, title: 'Chapters' },
  { id: 3, title: 'Count' },
  { id: 4, title: 'Difficulty' },
  { id: 5, title: 'Type' },
  { id: 6, title: 'Mode' },
  { id: 7, title: 'Marking' },
  { id: 8, title: 'Generate' },
];

const ALL_SOURCES: UnifiedQuestionSource[] = [
  'rankers_series',
  'replica_pyq',
  'yearwise_paper',
  'online_free',
  'manual',
  'library_book',
];

export const CustomTestBuilder: React.FC<CustomTestBuilderProps> = ({
  allQuestions,
  studentChapters,
  onGeneratedSnapshot,
  onToast,
}) => {
  const [step, setStep] = useState<number>(1);

  // Core Builder State
  const [examPattern, setExamPattern] = useState<ExamPattern>('jee_main');
  const [testTitle, setTestTitle] = useState('');
  const [subjects, setSubjects] = useState<PracticeSubject[]>(['Physics', 'Chemistry', 'Mathematics']);
  const [chapterIds, setChapterIds] = useState<string[]>([]); // empty = all chapters in selected subjects
  const [includeFullSyllabusPool, setIncludeFullSyllabusPool] = useState<boolean>(true);
  const [expandedSubjectGroups, setExpandedSubjectGroups] = useState<Record<string, boolean>>({
    Physics: true,
    PC: true,
    IOC: false,
    OC: false,
    Maths: true,
  });

  const [questionCount, setQuestionCount] = useState<number>(25);
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard' | 'Mixed'>('Mixed');
  const [easyPct, setEasyPct] = useState<number>(30);
  const [mediumPct, setMediumPct] = useState<number>(40);
  const [hardPct, setHardPct] = useState<number>(30);

  const [questionTypes, setQuestionTypes] = useState<UnifiedQuestionType[]>([
    'single_correct_mcq',
    'integer_type',
  ]);
  const [mode, setMode] = useState<'timed_cbt' | 'instant_practice'>('timed_cbt');
  const [durationMin, setDurationMin] = useState<number>(60);
  const [markingPreset, setMarkingPreset] = useState<CustomTestMarkingScheme['preset']>('jee_main');
  const [customPos, setCustomPos] = useState<number>(4);
  const [customNeg, setCustomNeg] = useState<number>(-1);
  const [partialMulti, setPartialMulti] = useState<boolean>(true);

  const markingScheme: CustomTestMarkingScheme = useMemo(() => {
    if (markingPreset === 'no_negative') {
      return { preset: 'no_negative', correct: 4, incorrect: 0, unattempted: 0, partialMulti: false };
    }
    if (markingPreset === 'jee_advanced') {
      return { preset: 'jee_advanced', correct: 4, incorrect: -2, unattempted: 0, partialMulti };
    }
    if (markingPreset === 'custom') {
      return {
        preset: 'custom',
        correct: Math.max(1, customPos),
        incorrect: Math.min(0, customNeg),
        unattempted: 0,
        partialMulti: examPattern === 'jee_advanced' && partialMulti,
      };
    }
    return { preset: 'jee_main', correct: 4, incorrect: -1, unattempted: 0, partialMulti: false };
  }, [markingPreset, customPos, customNeg, partialMulti, examPattern]);

  const currentConfig: CustomTestConfig = useMemo(
    () => ({
      title:
        testTitle.trim() ||
        `${examPattern === 'jee_advanced' ? 'JEE Advanced' : 'JEE Main'} Custom ${
          mode === 'timed_cbt' ? 'Test' : 'Practice'
        } (${questionCount} Qs)`,
      examPattern,
      subjects,
      chapterIds,
      includeFullSyllabusPool,
      sources: ALL_SOURCES,
      questionCount,
      difficulty,
      mixedDistribution: { easyPct, mediumPct, hardPct },
      questionTypes,
      mode,
      durationMin,
      markingScheme,
    }),
    [
      testTitle,
      examPattern,
      subjects,
      chapterIds,
      includeFullSyllabusPool,
      questionCount,
      difficulty,
      easyPct,
      mediumPct,
      hardPct,
      questionTypes,
      mode,
      durationMin,
      markingScheme,
    ]
  );

  const matchingPool = useMemo(
    () => filterQuestionsForCustomTest(allQuestions, currentConfig),
    [allQuestions, currentConfig]
  );

  const subjectChapterGroups = useMemo(() => {
    const groups: Array<{
      key: string;
      label: string;
      parentSubject: PracticeSubject;
      chapters: SyllabusChapterDef[];
    }> = [];
    if (subjects.includes('Physics')) {
      groups.push({
        key: 'Physics',
        label: 'Physics',
        parentSubject: 'Physics',
        chapters: studentChapters.filter((c) => c.subject === 'Physics'),
      });
    }
    if (subjects.includes('Chemistry')) {
      groups.push(
        {
          key: 'PC',
          label: 'Physical Chemistry',
          parentSubject: 'Chemistry',
          chapters: studentChapters.filter((c) => c.subject === 'PC'),
        },
        {
          key: 'IOC',
          label: 'Inorganic Chemistry',
          parentSubject: 'Chemistry',
          chapters: studentChapters.filter((c) => c.subject === 'IOC'),
        },
        {
          key: 'OC',
          label: 'Organic Chemistry',
          parentSubject: 'Chemistry',
          chapters: studentChapters.filter((c) => c.subject === 'OC'),
        }
      );
    }
    if (subjects.includes('Mathematics')) {
      groups.push({
        key: 'Maths',
        label: 'Mathematics',
        parentSubject: 'Mathematics',
        chapters: studentChapters.filter((c) => c.subject === 'Maths'),
      });
    }
    return groups;
  }, [subjects, studentChapters]);

  const toggleSubject = (sub: PracticeSubject) => {
    setSubjects((prev) => {
      if (prev.includes(sub)) {
        if (prev.length === 1) return prev; // Keep at least 1 subject
        const next = prev.filter((s) => s !== sub);
        setChapterIds((cids) =>
          cids.filter((id) => {
            const ch = studentChapters.find((x) => x.id === id);
            return ch ? next.includes(mapSubjectKeyToPracticeSubject(ch.subject)) : false;
          })
        );
        return next;
      }
      return [...prev, sub];
    });
  };

  const toggleChapter = (id: string) => {
    setChapterIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAllInGroup = (groupChapters: SyllabusChapterDef[]) => {
    const ids = groupChapters.map((c) => c.id);
    const allSelected = ids.every((id) => chapterIds.includes(id));
    if (allSelected) {
      setChapterIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setChapterIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const handleGenerate = () => {
    const res = generateCustomTestSnapshot(allQuestions, currentConfig, 'custom_test');
    if (!res.snapshot) {
      onToast(res.error || 'Unable to generate custom test.', 'error');
      return;
    }
    onGeneratedSnapshot(res.snapshot);
  };

  return (
    <div className="space-y-4">
      {/* Top Wizard Header + Exam Pattern Switcher (Main vs Advanced) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Custom Test Builder (JEE Main &amp; JEE Advanced)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Build balanced, duplicate-free randomized tests with permanent snapshots — 100% free &amp; offline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1">
              {(
                [
                  { id: 'jee_main', label: 'JEE Main' },
                  { id: 'jee_advanced', label: 'JEE Advanced' },
                ] as const
              ).map((pat) => (
                <button
                  key={pat.id}
                  type="button"
                  onClick={() => {
                    setExamPattern(pat.id);
                    if (pat.id === 'jee_advanced') {
                      setMarkingPreset('jee_advanced');
                      setQuestionTypes(['single_correct_mcq', 'multiple_correct_mcq', 'integer_type']);
                    } else {
                      setMarkingPreset('jee_main');
                      setQuestionTypes(['single_correct_mcq', 'integer_type']);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    examPattern === pat.id
                      ? 'bg-[#0f2342] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {pat.label}
                </button>
              ))}
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono tabular-nums font-bold text-slate-800 dark:text-slate-100">
              Available: <span className="text-[#3555e8]">{matchingPool.length}</span> Qs
            </div>
          </div>
        </div>

        {/* 8-Step Horizontal Stepper */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {STEPS.map((s) => {
            const active = step === s.id;
            const done = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors border ${
                  active
                    ? 'bg-[#0f2342] text-white border-[#0f2342]'
                    : done
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900'
                    : 'bg-white dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700 hover:text-slate-800'
                }`}
              >
                <span className="font-mono">{s.id}.</span>
                <span>{s.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Content Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-5 shadow-xs">
        {/* STEP 1: SELECT SUBJECTS */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Step 1: Select Subjects
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Choose a single subject, any 2-subject combination, or all three PCM subjects.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PRACTICE_SUBJECTS.map((sub) => {
                const active = subjects.includes(sub);
                const subCount = allQuestions.filter((q) => !q.linkOnly && q.subject === sub).length;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => toggleSubject(sub)}
                    className={`p-4 rounded-xl border text-left transition-all flex items-center justify-between ${
                      active
                        ? 'bg-blue-50/70 dark:bg-blue-950/30 border-[#3555e8] ring-1 ring-[#3555e8]/30'
                        : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white">{sub}</div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">{subCount} Qs in bank</div>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                        active ? 'bg-[#3555e8] border-[#3555e8] text-white' : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quick Combinations */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-[11px] font-bold text-slate-500">Quick Presets</div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { label: 'Physics Only', subs: ['Physics'] },
                    { label: 'Chemistry Only', subs: ['Chemistry'] },
                    { label: 'Mathematics Only', subs: ['Mathematics'] },
                    { label: 'Physics + Chemistry', subs: ['Physics', 'Chemistry'] },
                    { label: 'Physics + Mathematics', subs: ['Physics', 'Mathematics'] },
                    { label: 'Chemistry + Mathematics', subs: ['Chemistry', 'Mathematics'] },
                    { label: 'All Three (PCM)', subs: ['Physics', 'Chemistry', 'Mathematics'] },
                  ] as Array<{ label: string; subs: PracticeSubject[] }>
                ).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setSubjects(preset.subs)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: SELECT CHAPTERS */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Step 2: Select Chapters ({chapterIds.length === 0 ? 'All Chapters' : `${chapterIds.length} Selected`})
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Powered by your app's exact JEE 2027 syllabus database. Leave unchecked to include all chapters.
                </p>
              </div>
              {chapterIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setChapterIds([])}
                  className="text-xs font-bold text-rose-600 hover:underline"
                >
                  Clear Selection (Use All)
                </button>
              )}
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={includeFullSyllabusPool}
                onChange={(e) => setIncludeFullSyllabusPool(e.target.checked)}
                className="mt-0.5 rounded accent-[#3555e8]"
              />
              <span className="text-slate-700 dark:text-slate-200">
                <strong>Include Full Syllabus Rankers Pool (Papers 5–14)</strong> alongside exact chapter-tagged questions (Papers 1–4, Manual, Replica/PYQ, Library). Turn off to restrict strictly to chapter-tagged questions only.
              </span>
            </label>

            <div className="space-y-2.5">
              {subjectChapterGroups.map((group) => {
                const open = Boolean(expandedSubjectGroups[group.key]);
                const selectedInGroup = group.chapters.filter((c) => chapterIds.includes(c.id)).length;
                return (
                  <div
                    key={group.key}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                  >
                    <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSubjectGroups((prev) => ({ ...prev, [group.key]: !prev[group.key] }))
                        }
                        className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white"
                      >
                        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        {group.label} ({group.chapters.length} chapters
                        {selectedInGroup > 0 ? ` · ${selectedInGroup} selected` : ''})
                      </button>
                      <button
                        type="button"
                        onClick={() => selectAllInGroup(group.chapters)}
                        className="text-[11px] font-bold text-[#3555e8] hover:underline"
                      >
                        {selectedInGroup === group.chapters.length ? 'Deselect All' : 'Select Entire Unit'}
                      </button>
                    </div>
                    {open && (
                      <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {group.chapters.map((ch) => {
                          const checked = chapterIds.includes(ch.id);
                          const chCount = allQuestions.filter((q) => !q.linkOnly && q.chapterId === ch.id).length;
                          return (
                            <label
                              key={ch.id}
                              className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-blue-50/70 dark:bg-blue-950/30 border-[#3555e8]'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleChapter(ch.id)}
                                  className="rounded accent-[#3555e8] shrink-0"
                                />
                                <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                                  {ch.name}
                                </span>
                              </span>
                              <span className="font-mono text-[10px] text-slate-400 shrink-0">{chCount}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 3: NUMBER OF QUESTIONS */}
        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Step 3: Number of Questions
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Unique matching questions available: <strong className="font-mono text-[#3555e8]">{matchingPool.length}</strong>. The builder never duplicates questions to inflate test count.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[25, 50, 75].map((n) => {
                const tooMany = n > matchingPool.length;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setQuestionCount(n);
                      setDurationMin(Math.round(n * 2.4));
                    }}
                    className={`p-4 rounded-xl border text-center transition-all ${
                      questionCount === n
                        ? 'bg-[#0f2342] text-white border-[#0f2342]'
                        : tooMany
                        ? 'bg-slate-50 dark:bg-slate-800/40 text-slate-400 border-slate-200 dark:border-slate-800'
                        : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-slate-200 dark:border-slate-700 hover:border-[#3555e8]'
                    }`}
                  >
                    <div className="text-xl font-extrabold font-mono tabular-nums">{n}</div>
                    <div className="text-[11px] mt-0.5 opacity-80">
                      Questions {tooMany ? '(Exceeds pool)' : ''}
                    </div>
                  </button>
                );
              })}
            </div>

            {questionCount > matchingPool.length && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Only <strong>{matchingPool.length}</strong> unique questions match your selected filters. Choose a smaller test count or expand your chapters/subjects.
                  </span>
                </div>
                {matchingPool.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuestionCount(matchingPool.length);
                      setDurationMin(Math.max(10, Math.round(matchingPool.length * 2.4)));
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold shrink-0"
                  >
                    Use All {matchingPool.length} Available
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 text-xs pt-2">
              <label className="font-bold text-slate-700 dark:text-slate-300">Custom Count:</label>
              <input
                type="number"
                min={1}
                max={Math.max(1, matchingPool.length)}
                value={questionCount}
                onChange={(e) => {
                  const val = Math.max(1, Number(e.target.value) || 1);
                  setQuestionCount(val);
                  setDurationMin(Math.max(10, Math.round(val * 2.4)));
                }}
                className="w-24 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono font-bold"
              />
              {[10, 15, 30].map((quick) => (
                <button
                  key={quick}
                  type="button"
                  onClick={() => {
                    setQuestionCount(quick);
                    setDurationMin(Math.max(15, Math.round(quick * 2.4)));
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono font-semibold text-slate-700 dark:text-slate-200"
                >
                  {quick} Qs
                </button>
              ))}
            </div>
          </div>
        )}

        {/* STEP 4: DIFFICULTY SELECTION */}
        {step === 4 && (
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Step 4: Difficulty Selection
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Uses genuine difficulty tags only. Untagged source questions are included cleanly under Mixed Difficulty without fabricating labels.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(['Mixed', 'Easy', 'Medium', 'Hard'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`p-3.5 rounded-xl border text-xs font-extrabold transition-colors ${
                    difficulty === d
                      ? 'bg-[#0f2342] text-white border-[#0f2342]'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {d === 'Mixed' ? 'Mixed Difficulty' : d}
                </button>
              ))}
            </div>

            {difficulty === 'Mixed' && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3 text-xs">
                <div className="font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-[#3555e8]" />
                  Configurable Mixed Distribution (Default 30% / 40% / 30%)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="flex justify-between font-semibold mb-1">
                      <span>Easy</span>
                      <span className="font-mono">{easyPct}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={easyPct}
                      onChange={(e) => setEasyPct(Number(e.target.value))}
                      className="w-full accent-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between font-semibold mb-1">
                      <span>Medium</span>
                      <span className="font-mono">{mediumPct}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={mediumPct}
                      onChange={(e) => setMediumPct(Number(e.target.value))}
                      className="w-full accent-[#3555e8]"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between font-semibold mb-1">
                      <span>Hard</span>
                      <span className="font-mono">{hardPct}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={hardPct}
                      onChange={(e) => setHardPct(Number(e.target.value))}
                      className="w-full accent-rose-600"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 5: QUESTION TYPE */}
        {step === 5 && (
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Step 5: Question Type
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Choose Single Correct MCQ, Numerical/Integer Type, Both, or include Multiple Correct MCQs for JEE Advanced.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                [
                  {
                    label: 'MCQ Single Correct Only',
                    types: ['single_correct_mcq'] as UnifiedQuestionType[],
                  },
                  {
                    label: 'Numerical / Integer Only',
                    types: ['integer_type'] as UnifiedQuestionType[],
                  },
                  {
                    label:
                      examPattern === 'jee_advanced'
                        ? 'All Types (Single + Multi + Numerical)'
                        : 'Both (Single MCQ + Numerical)',
                    types:
                      examPattern === 'jee_advanced'
                        ? (['single_correct_mcq', 'multiple_correct_mcq', 'integer_type'] as UnifiedQuestionType[])
                        : (['single_correct_mcq', 'integer_type'] as UnifiedQuestionType[]),
                  },
                ]
              ).map((opt) => {
                const isActive =
                  opt.types.length === questionTypes.length &&
                  opt.types.every((t) => questionTypes.includes(t));
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setQuestionTypes(opt.types)}
                    className={`p-4 rounded-xl border text-left text-xs font-extrabold transition-colors ${
                      isActive
                        ? 'bg-[#0f2342] text-white border-[#0f2342]'
                        : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 6: TEST MODE */}
        {step === 6 && (
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Step 6: Test Mode
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Choose strict JEE Timed CBT simulation or untimed Instant Practice with immediate solutions.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setMode('timed_cbt')}
                className={`p-4 rounded-xl border text-left space-y-1.5 ${
                  mode === 'timed_cbt'
                    ? 'bg-blue-50/70 dark:bg-blue-950/30 border-[#3555e8]'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                  A. JEE Timed Test Mode
                </div>
                <p className="text-xs text-slate-500">
                  Countdown timer, question navigation palette, Save &amp; Next, Mark for Review, Clear Response, hidden answers until submission, and full result analytics.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('instant_practice')}
                className={`p-4 rounded-xl border text-left space-y-1.5 ${
                  mode === 'instant_practice'
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                  B. Practice Mode
                </div>
                <p className="text-xs text-slate-500">
                  Instant answer checking, immediate solution display, no forced countdown, retry incorrect questions, and Smart Revision rating.
                </p>
              </button>
            </div>

            {mode === 'timed_cbt' && (
              <div className="flex items-center gap-3 text-xs pt-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Duration (Minutes):</label>
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={durationMin}
                  onChange={(e) => setDurationMin(Math.max(5, Number(e.target.value) || 60))}
                  className="w-24 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono font-bold"
                />
                {[30, 60, 120, 180].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDurationMin(m)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono font-semibold"
                  >
                    {m}m
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 7: MARKING SCHEME */}
        {step === 7 && (
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Step 7: Marking Scheme
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Standard JEE Main (+4 / -1 / 0), JEE Advanced (+4 / -2 with optional partial marking), No Negative, or Custom.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              {(
                [
                  { id: 'jee_main', label: 'JEE Main Default', sub: '+4 Correct · -1 Wrong · 0 Skip' },
                  { id: 'jee_advanced', label: 'JEE Advanced', sub: '+4 Correct · -2 Wrong · Partial Multi' },
                  { id: 'no_negative', label: 'No Negative Marking', sub: '+4 Correct · 0 Wrong · 0 Skip' },
                  { id: 'custom', label: 'Custom Scheme', sub: 'Set custom + / - values' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMarkingPreset(m.id)}
                  className={`p-3.5 rounded-xl border text-left ${
                    markingPreset === m.id
                      ? 'bg-[#0f2342] text-white border-[#0f2342]'
                      : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="font-extrabold">{m.label}</div>
                  <div className="text-[11px] opacity-80 mt-0.5">{m.sub}</div>
                </button>
              ))}
            </div>

            {markingPreset === 'custom' && (
              <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs">
                <div className="flex items-center gap-2">
                  <label className="font-bold">Correct (+):</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={customPos}
                    onChange={(e) => setCustomPos(Number(e.target.value) || 4)}
                    className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono font-bold"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="font-bold">Incorrect (-):</label>
                  <input
                    type="number"
                    min={-5}
                    max={0}
                    value={customNeg}
                    onChange={(e) => setCustomNeg(Number(e.target.value) || 0)}
                    className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono font-bold"
                  />
                </div>
              </div>
            )}

            {examPattern === 'jee_advanced' && (
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={partialMulti}
                  onChange={(e) => setPartialMulti(e.target.checked)}
                  className="rounded accent-[#3555e8]"
                />
                <span>Enable JEE Advanced partial marking for Multiple Correct MCQs (+1 per correct option if no wrong choice)</span>
              </label>
            )}
          </div>
        )}

        {/* STEP 8: REVIEW & GENERATE CUSTOM TEST */}
        {step === 8 && (
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Step 8: Review &amp; Generate Permanent Custom Test Snapshot
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Questions are balanced across selected subjects &amp; chapters with zero duplicates and locked into a permanent snapshot.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Custom Test Name (Optional)
              </label>
              <input
                value={testTitle}
                onChange={(e) => setTestTitle(e.target.value)}
                placeholder={`${examPattern === 'jee_advanced' ? 'JEE Advanced' : 'JEE Main'} Custom ${
                  mode === 'timed_cbt' ? 'Mock Test' : 'Practice'
                } (${Math.min(questionCount, matchingPool.length)} Qs)`}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
                <div className="text-slate-500 text-[11px]">Exam Pattern</div>
                <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {examPattern === 'jee_advanced' ? 'JEE Advanced' : 'JEE Main'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
                <div className="text-slate-500 text-[11px]">Questions</div>
                <div className="font-extrabold font-mono text-slate-900 dark:text-white mt-0.5">
                  {questionCount} (Pool: {matchingPool.length})
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
                <div className="text-slate-500 text-[11px]">Mode &amp; Duration</div>
                <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {mode === 'timed_cbt' ? `Timed (${durationMin}m)` : 'Instant Practice'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
                <div className="text-slate-500 text-[11px]">Marking Scheme</div>
                <div className="font-extrabold font-mono text-slate-900 dark:text-white mt-0.5">
                  +{markingScheme.correct} / {markingScheme.incorrect} / 0
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <div>
                <strong>Subjects:</strong> {subjects.join(', ')}
              </div>
              <div>
                <strong>Chapters:</strong>{' '}
                {chapterIds.length === 0 ? 'All Chapters' : `${chapterIds.length} selected chapters`}
                {includeFullSyllabusPool ? ' (+ Full Syllabus Rankers pool)' : ''}
              </div>
              <div>
                <strong>Difficulty:</strong> {difficulty}
                {difficulty === 'Mixed' ? ` (${easyPct}% Easy / ${mediumPct}% Med / ${hardPct}% Hard)` : ''}
              </div>
            </div>

            {questionCount > matchingPool.length && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
                <span>
                  Requested {questionCount} questions, but only {matchingPool.length} unique questions are available.
                </span>
                {matchingPool.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setQuestionCount(matchingPool.length)}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold shrink-0"
                  >
                    Set to {matchingPool.length}
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerate}
              disabled={matchingPool.length === 0 || questionCount > matchingPool.length}
              className="w-full py-3.5 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] disabled:opacity-45 text-white text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              Generate &amp; Launch Custom Test ({questionCount} Questions)
            </button>
          </div>
        )}

        {/* Footer Stepper Controls */}
        <div className="flex items-center justify-between gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Previous Step
          </button>

          {step < 8 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(8, s + 1))}
              className="px-5 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              Next Step ({STEPS[step]?.title}) <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1"
            >
              <Layers className="w-3.5 h-3.5" /> Edit From Step 1
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
