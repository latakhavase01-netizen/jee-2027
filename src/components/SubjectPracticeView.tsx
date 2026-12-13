import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Atom,
  BookOpen,
  Calculator,
  Check,
  ChevronRight,
  FlaskConical,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import {
  generateCustomTestSnapshot,
  mapSubjectKeyToPracticeSubject,
} from '../lib/practiceQuestionBank';
import { SubjectKey, SyllabusChapterDef } from '../types';
import {
  ChapterMasteryStat,
  CustomTestConfig,
  CustomTestSnapshot,
  PracticeSubject,
  UnifiedQuestion,
  UnifiedQuestionSource,
  UnifiedQuestionType,
} from '../types/practiceEngine';

interface SubjectPracticeViewProps {
  allQuestions: UnifiedQuestion[];
  studentChapters: SyllabusChapterDef[];
  chapterStats: ChapterMasteryStat[];
  onStartSnapshot: (snapshot: CustomTestSnapshot) => void;
  onOpenManualSheets?: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const SUBJECT_CARDS: Array<{
  subject: PracticeSubject;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}> = [
  {
    subject: 'Physics',
    subtitle: 'Mechanics, Electrodynamics, Optics, Thermodynamics & Modern Physics',
    icon: Atom,
    accentClass: 'text-blue-600 dark:text-blue-400',
  },
  {
    subject: 'Chemistry',
    subtitle: 'Physical, Inorganic & Organic Chemistry across all JEE syllabus units',
    icon: FlaskConical,
    accentClass: 'text-teal-600 dark:text-teal-400',
  },
  {
    subject: 'Mathematics',
    subtitle: 'Algebra, Calculus, Coordinate Geometry, Vectors & 3D, Probability',
    icon: Calculator,
    accentClass: 'text-indigo-600 dark:text-indigo-400',
  },
];

const ALL_SOURCES: UnifiedQuestionSource[] = [
  'replica_pyq',
  'rankers_series',
  'yearwise_paper',
  'online_free',
  'manual',
  'library_book',
];

export const SubjectPracticeView: React.FC<SubjectPracticeViewProps> = ({
  allQuestions,
  studentChapters,
  chapterStats,
  onStartSnapshot,
  onOpenManualSheets,
  onToast,
}) => {
  const [selectedSubject, setSelectedSubject] = useState<PracticeSubject | null>(null);
  const [chemBranchFilter, setChemBranchFilter] = useState<'ALL' | 'PC' | 'IOC' | 'OC'>('ALL');
  const [selectedChapter, setSelectedChapter] = useState<SyllabusChapterDef | null>(null);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [topicScope, setTopicScope] = useState<'entire_chapter' | 'selected_topics'>('entire_chapter');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard' | 'Mixed'>('Mixed');
  const [qTypeFilter, setQTypeFilter] = useState<'all' | 'mcq' | 'integer' | 'multi'>('all');
  const [practiceMode, setPracticeMode] = useState<'instant_practice' | 'timed_cbt'>('instant_practice');
  const [questionCount, setQuestionCount] = useState<number>(15);
  const [includeFullSyllabusFallback, setIncludeFullSyllabusFallback] = useState<boolean>(false);

  const statsByChapterId = useMemo(
    () => new Map(chapterStats.map((s) => [s.chapterId, s])),
    [chapterStats]
  );

  const questionCountsBySubject = useMemo(() => {
    const map: Record<PracticeSubject, number> = { Physics: 0, Chemistry: 0, Mathematics: 0 };
    for (const q of allQuestions) {
      if (!q.linkOnly) map[q.subject] += 1;
    }
    return map;
  }, [allQuestions]);

  const questionCountsByChapter = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of allQuestions) {
      if (q.chapterId && !q.linkOnly) {
        map.set(q.chapterId, (map.get(q.chapterId) || 0) + 1);
      }
    }
    return map;
  }, [allQuestions]);

  const subjectChapters = useMemo(() => {
    if (!selectedSubject) return [];
    return studentChapters.filter((ch) => {
      if (mapSubjectKeyToPracticeSubject(ch.subject) !== selectedSubject) return false;
      if (selectedSubject === 'Chemistry' && chemBranchFilter !== 'ALL' && ch.subject !== chemBranchFilter) {
        return false;
      }
      return true;
    });
  }, [selectedSubject, studentChapters, chemBranchFilter]);

  const chapterMatchingQuestions = useMemo(() => {
    if (!selectedSubject || !selectedChapter) return [];
    const allowedTypes: UnifiedQuestionType[] =
      qTypeFilter === 'mcq'
        ? ['single_correct_mcq']
        : qTypeFilter === 'integer'
        ? ['integer_type']
        : qTypeFilter === 'multi'
        ? ['multiple_correct_mcq']
        : ['single_correct_mcq', 'multiple_correct_mcq', 'integer_type'];

    return allQuestions.filter((q) => {
      if (q.linkOnly) return false;
      if (q.subject !== selectedSubject) return false;
      if (!allowedTypes.includes(q.type)) return false;
      if (difficulty !== 'Mixed' && q.difficulty !== difficulty) return false;

      const matchesChapter = q.chapterId === selectedChapter.id;
      if (!matchesChapter && !(includeFullSyllabusFallback && !q.hasVerifiedChapter)) return false;

      if (topicScope === 'selected_topics' && selectedTopics.length > 0 && matchesChapter) {
        const hay = `${q.topic || ''} ${q.questionText} ${q.solution || ''}`.toLowerCase();
        const topicHit = selectedTopics.some((t) =>
          t
            .toLowerCase()
            .split(/[\s,&/]+/)
            .filter((w) => w.length >= 4)
            .some((w) => hay.includes(w))
        );
        if (!topicHit) return false;
      }
      return true;
    });
  }, [
    allQuestions,
    selectedSubject,
    selectedChapter,
    qTypeFilter,
    difficulty,
    includeFullSyllabusFallback,
    topicScope,
    selectedTopics,
  ]);

  const handleLaunchChapterPractice = () => {
    if (!selectedSubject || !selectedChapter) return;
    if (chapterMatchingQuestions.length === 0) {
      onToast(
        'No verified questions matched this chapter/filter yet. Enable Full Syllabus Rankers pool or add questions via Custom Test / Manual Bank.',
        'info'
      );
      return;
    }

    const actualCount = Math.min(questionCount, chapterMatchingQuestions.length);
    const allowedTypes: UnifiedQuestionType[] =
      qTypeFilter === 'mcq'
        ? ['single_correct_mcq']
        : qTypeFilter === 'integer'
        ? ['integer_type']
        : qTypeFilter === 'multi'
        ? ['multiple_correct_mcq']
        : ['single_correct_mcq', 'multiple_correct_mcq', 'integer_type'];

    const cfg: CustomTestConfig = {
      title:
        topicScope === 'selected_topics' && selectedTopics.length > 0
          ? `${selectedChapter.name} (${selectedTopics.length} Topic${selectedTopics.length === 1 ? '' : 's'})`
          : `${selectedChapter.name} — ${practiceMode === 'instant_practice' ? 'Instant Practice' : 'Chapter Exam'}`,
      examPattern: qTypeFilter === 'multi' ? 'jee_advanced' : 'jee_main',
      subjects: [selectedSubject],
      chapterIds: [selectedChapter.id],
      includeFullSyllabusPool: includeFullSyllabusFallback,
      sources: ALL_SOURCES,
      questionCount: actualCount,
      difficulty,
      mixedDistribution: { easyPct: 30, mediumPct: 40, hardPct: 30 },
      questionTypes: allowedTypes,
      mode: practiceMode,
      durationMin: Math.max(10, Math.round(actualCount * 2.4)),
      markingScheme: { preset: 'jee_main', correct: 4, incorrect: -1, unattempted: 0 },
    };

    const res = generateCustomTestSnapshot(chapterMatchingQuestions, cfg, 'subject_practice');
    if (!res.snapshot) {
      onToast(res.error || 'Unable to generate practice session.', 'error');
      return;
    }
    onStartSnapshot(res.snapshot);
  };

  // LEVEL 1: 3 SUBJECT CARDS (Physics, Chemistry, Mathematics)
  if (!selectedSubject) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SUBJECT_CARDS.map((card) => {
            const Icon = card.icon;
            const chaptersForSub = studentChapters.filter(
              (c) => mapSubjectKeyToPracticeSubject(c.subject) === card.subject
            );
            const totalQs = questionCountsBySubject[card.subject];
            const practisedCount = chapterStats.filter(
              (s) => s.subject === card.subject && s.attempted > 0
            ).length;

            return (
              <button
                key={card.subject}
                type="button"
                onClick={() => {
                  setSelectedSubject(card.subject);
                  setSelectedChapter(null);
                  setSelectedTopics([]);
                }}
                className="text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-[#3555e8] p-5 shadow-xs transition-all flex flex-col justify-between gap-4 group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                      <Icon className={`w-5 h-5 ${card.accentClass}`} />
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#3555e8] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {card.subject}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {card.subtitle}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
                  <span>{chaptersForSub.length} chapters</span>
                  <span>{totalQs} Qs in bank</span>
                  <span>{practisedCount} practised</span>
                </div>
              </button>
            );
          })}
        </div>

        {onOpenManualSheets && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Saved JEE Replica &amp; PYQ Practice Sheets
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Access your manually created Replica sheets, PYQ sheets, and quick score logger.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenManualSheets}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#3555e8] hover:text-[#3555e8] inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Open Replica &amp; PYQ Sheets
            </button>
          </div>
        )}
      </div>
    );
  }

  // LEVEL 2: COMPLETE CHAPTER LIST FOR SELECTED SUBJECT
  if (!selectedChapter) {
    return (
      <div className="space-y-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedSubject(null)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {selectedSubject} — Complete Chapter List ({subjectChapters.length})
              </h3>
              <p className="text-xs text-slate-500">
                Select any chapter from your JEE 2027 syllabus to practise by topic or full chapter.
              </p>
            </div>
          </div>

          {selectedSubject === 'Chemistry' && (
            <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1">
              {(
                [
                  { id: 'ALL', label: 'All Chemistry' },
                  { id: 'PC', label: 'Physical' },
                  { id: 'IOC', label: 'Inorganic' },
                  { id: 'OC', label: 'Organic' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChemBranchFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    chemBranchFilter === tab.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {subjectChapters.map((ch) => {
            const qCount = questionCountsByChapter.get(ch.id) || 0;
            const st = statsByChapterId.get(ch.id);
            const branchLabel: Record<SubjectKey, string> = {
              Physics: 'Physics',
              Maths: 'Mathematics',
              PC: 'Physical Chem',
              IOC: 'Inorganic Chem',
              OC: 'Organic Chem',
            };
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setSelectedChapter(ch);
                  setSelectedTopics([]);
                  setTopicScope('entire_chapter');
                  setIncludeFullSyllabusFallback(qCount === 0);
                }}
                className="text-left bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#3555e8] p-4 transition-all flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-500">
                      {branchLabel[ch.subject]} · {ch.defaultSubtopics.length} topics
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 leading-snug">
                      {ch.name}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span>{qCount} tagged Qs</span>
                  <span>
                    {st && st.attempted > 0
                      ? `${st.accuracy}% acc (${st.attempted} att)`
                      : 'Not practised'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // LEVEL 3: CHAPTER TOPICS, FILTERS & PRACTICE MODE LAUNCHER
  const toggleTopic = (t: string) => {
    setTopicScope('selected_topics');
    setSelectedTopics((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedChapter(null)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="text-xs font-semibold text-slate-500">
                {selectedSubject} / Chapter Practice
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                {selectedChapter.name}
              </h3>
            </div>
          </div>

          <div className="text-xs font-mono tabular-nums font-bold text-[#3555e8]">
            {chapterMatchingQuestions.length} matching question{chapterMatchingQuestions.length === 1 ? '' : 's'}
          </div>
        </div>

        {/* Topic Selector: Entire Chapter vs Selected Topics */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              1. Choose Practice Scope (Entire Chapter or Topics)
            </div>
            <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg gap-1">
              <button
                type="button"
                onClick={() => {
                  setTopicScope('entire_chapter');
                  setSelectedTopics([]);
                }}
                className={`px-3 py-1 rounded-md text-[11px] font-bold ${
                  topicScope === 'entire_chapter'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Entire Chapter
              </button>
              <button
                type="button"
                onClick={() => setTopicScope('selected_topics')}
                className={`px-3 py-1 rounded-md text-[11px] font-bold ${
                  topicScope === 'selected_topics'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Selected Topics ({selectedTopics.length})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {selectedChapter.defaultSubtopics.map((topic) => {
              const active = topicScope === 'entire_chapter' || selectedTopics.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() => toggleTopic(topic)}
                  className={`p-3 rounded-xl border text-left text-xs font-semibold flex items-center gap-2.5 transition-colors ${
                    active
                      ? 'bg-blue-50/70 dark:bg-blue-950/30 border-[#3555e8] text-slate-900 dark:text-white'
                      : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                      active ? 'bg-[#3555e8] border-[#3555e8] text-white' : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" />}
                  </span>
                  <span className="truncate">{topic}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filters Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          {/* Difficulty */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" /> Difficulty
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['Mixed', 'Easy', 'Medium', 'Hard'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold border ${
                    difficulty === d
                      ? 'bg-[#0f2342] text-white border-[#0f2342]'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {d === 'Mixed' ? 'Mixed' : d}
                </button>
              ))}
            </div>
          </div>

          {/* Question Type */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200">Question Type</label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Types' },
                  { id: 'mcq', label: 'Single MCQ' },
                  { id: 'integer', label: 'Numerical' },
                  { id: 'multi', label: 'Multi-Correct' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setQTypeFilter(t.id)}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold border ${
                    qTypeFilter === t.id
                      ? 'bg-[#0f2342] text-white border-[#0f2342]'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Practice Mode */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200">Practice Mode</label>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setPracticeMode('instant_practice')}
                className={`w-full text-left p-2.5 rounded-lg border text-xs ${
                  practiceMode === 'instant_practice'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <div className="font-bold">A. Instant Practice</div>
                <div className="text-[10.5px] opacity-80">Immediate check, solution &amp; retry</div>
              </button>
              <button
                type="button"
                onClick={() => setPracticeMode('timed_cbt')}
                className={`w-full text-left p-2.5 rounded-lg border text-xs ${
                  practiceMode === 'timed_cbt'
                    ? 'bg-blue-50 dark:bg-blue-950/40 border-[#3555e8] text-slate-900 dark:text-white'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <div className="font-bold">B. Exam Practice</div>
                <div className="text-[10.5px] opacity-80">Answer full set first, submit for results</div>
              </button>
            </div>
          </div>
        </div>

        {/* Full-Syllabus Rankers Pool toggle + Question Count */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeFullSyllabusFallback}
              onChange={(e) => setIncludeFullSyllabusFallback(e.target.checked)}
              className="rounded accent-[#3555e8]"
            />
            <span>
              Include Full-Syllabus {selectedSubject} Rankers Papers (5–14) pool when chapter-tagged questions are limited
            </span>
          </label>

          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Questions:</span>
            {[10, 15, 25, 30].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setQuestionCount(n)}
                className={`px-2.5 py-1 rounded-lg font-mono font-bold border ${
                  questionCount === n
                    ? 'bg-[#3555e8] text-white border-[#3555e8]'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleLaunchChapterPractice}
          disabled={chapterMatchingQuestions.length === 0}
          className="w-full py-3 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] disabled:opacity-45 text-white text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
        >
          <Play className="w-4 h-4 fill-current" />
          Start {practiceMode === 'instant_practice' ? 'Instant Practice' : 'Exam Practice'} (
          {Math.min(questionCount, chapterMatchingQuestions.length)} Questions)
        </button>
      </div>
    </div>
  );
};
