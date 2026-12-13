import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Edit3,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { computeSubjectStats, getChapterCompletionPct, getStudentChapters } from '../lib/analytics';
import { formatDurationHM, getStudyDayIST } from '../lib/istTime';
import { ExamScope, PriorityLevel, SubjectKey, SyllabusChapterDef } from '../types';

const SUBJECT_TABS: Array<{ key: 'All' | SubjectKey; label: string }> = [
  { key: 'All', label: 'All Subjects' },
  { key: 'Physics', label: 'Physics' },
  { key: 'Maths', label: 'Mathematics' },
  { key: 'IOC', label: 'Inorganic Chemistry' },
  { key: 'OC', label: 'Organic Chemistry' },
  { key: 'PC', label: 'Physical Chemistry' },
];

function priorityPillClass(p: PriorityLevel) {
  if (p === 'High') return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800';
  if (p === 'Medium') return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
  return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
}

export const SyllabusModule: React.FC<{ initialSubject?: 'All' | SubjectKey }> = ({
  initialSubject = 'All',
}) => {
  const {
    state,
    currentStudentId,
    currentStudent,
    updateChapterProgress,
    addCustomChapter,
    updateCustomChapter,
    deleteChapter,
    deepLink,
    navigateWithContext,
    clearDeepLink,
    showToast,
  } = useApp();

  const myId = currentStudentId || 'riman';
  const allChapters = useMemo(() => getStudentChapters(state, myId), [state, myId]);
  const progressMap = currentStudent?.syllabusProgress || {};
  const pyqLogs = currentStudent?.pyqLogs || [];
  const myChapterAttempts = useMemo(
    () => state.attempts.filter((a) => a.studentId === myId && (a.kind === 'chapter_mock' || a.kind === 'practice_cbt')),
    [state.attempts, myId]
  );

  const [examTrack, setExamTrack] = useState<'all' | 'main' | 'advanced'>('all');
  const [activeTab, setActiveTab] = useState<'chapters' | 'revisions'>('chapters');
  const [subjectFilter, setSubjectFilter] = useState<'All' | SubjectKey>(initialSubject);
  const [starredOnly, setStarredOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mainPrioFilter, setMainPrioFilter] = useState<'All' | PriorityLevel>('All');
  const [advPrioFilter, setAdvPrioFilter] = useState<'All' | PriorityLevel>('All');
  const [scopeFilter, setScopeFilter] = useState<'All' | ExamScope>('All');

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [revNoteByChapter, setRevNoteByChapter] = useState<Record<string, string>>({});
  const [revMinByChapter, setRevMinByChapter] = useState<Record<string, number>>({});

  // Deep-link sync from PYQ Tracker / Practice / Dashboard
  useEffect(() => {
    if (deepLink?.targetNav === 'syllabus') {
      if (deepLink.subject) setSubjectFilter(deepLink.subject);
      if (deepLink.tab === 'revisions' || deepLink.tab === 'chapters') setActiveTab(deepLink.tab);
      if (deepLink.chapterId) setExpandedId(deepLink.chapterId);
      clearDeepLink();
    }
  }, [deepLink, clearDeepLink]);

  // Add / Edit Chapter Modal
  const [chapterModal, setChapterModal] = useState<{ open: boolean; editing?: SyllabusChapterDef }>({ open: false });
  const [chForm, setChForm] = useState({
    name: '',
    subject: 'Physics' as SubjectKey,
    scope: 'Both' as ExamScope,
    mainPriority: 'Medium' as PriorityLevel,
    advPriority: 'Medium' as PriorityLevel,
    totalLectures: 6,
    dppTarget: 5,
    mainPyqTarget: 40,
    advPyqTarget: 30,
  });

  const subjectCounts = useMemo(() => {
    const counts: Record<'All' | SubjectKey, number> = {
      All: allChapters.length,
      Physics: 0,
      Maths: 0,
      IOC: 0,
      OC: 0,
      PC: 0,
    };
    allChapters.forEach((c) => {
      counts[c.subject] += 1;
    });
    return counts;
  }, [allChapters]);

  const starredCount = useMemo(
    () => allChapters.filter((c) => progressMap[c.id]?.starred).length,
    [allChapters, progressMap]
  );

  // KPI Metrics
  const kpis = useMemo(() => {
    let pctSum = 0;
    let totalRevDone = 0;
    allChapters.forEach((ch) => {
      const p = progressMap[ch.id];
      pctSum += getChapterCompletionPct(ch, p);
      totalRevDone += (p?.revisions || []).filter((r) => r.completed).length;
    });
    const overallPct = allChapters.length > 0 ? Math.round(pctSum / allChapters.length) : 0;
    const pendingRevs = Math.max(0, allChapters.length * 5 - totalRevDone);
    const linkedSec = state.sessions
      .filter((s) => s.studentId === myId && s.subject !== 'Mock Test')
      .reduce((a, b) => a + b.durationSec, 0);

    const subStats = Object.values(computeSubjectStats(state, myId)).sort((a, b) => b.masteryPct - a.masteryPct);
    const strongest = subStats[0]?.subject || 'Physics';
    const weakest = subStats[subStats.length - 1]?.subject || 'PC';

    return { overallPct, linkedSec, pendingRevs, strongest, weakest };
  }, [allChapters, progressMap, state, myId]);

  const filteredChapters = useMemo(() => {
    return allChapters.filter((ch) => {
      if (examTrack === 'main' && ch.scope === 'Adv Only') return false;
      if (examTrack === 'advanced' && ch.scope === 'Main Only') return false;
      if (subjectFilter !== 'All' && ch.subject !== subjectFilter) return false;
      if (starredOnly && !progressMap[ch.id]?.starred) return false;
      if (mainPrioFilter !== 'All' && ch.mainPriority !== mainPrioFilter) return false;
      if (advPrioFilter !== 'All' && ch.advPriority !== advPrioFilter) return false;
      if (scopeFilter !== 'All' && ch.scope !== scopeFilter) return false;
      if (searchQuery.trim() && !ch.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [allChapters, examTrack, subjectFilter, starredOnly, mainPrioFilter, advPrioFilter, scopeFilter, searchQuery, progressMap]);

  const countCompletedTasks = (ch: SyllabusChapterDef) => {
    const p = progressMap[ch.id];
    if (!p) return 0;
    let done = 0;
    if (p.lecturesAllDone || (ch.totalLectures > 0 && p.lecturesDone >= ch.totalLectures)) done += 1;
    if (p.theoryDone) done += 1;
    if (p.notesDone) done += 1;
    if (p.dppsAllDone || (ch.dppTarget > 0 && p.dppsDone >= ch.dppTarget)) done += 1;
    if ((p.revisions || []).filter((r) => r.completed).length >= 5) done += 1;
    if (p.mainPyqSolved >= ch.mainPyqTarget && ch.mainPyqTarget > 0) done += 1;
    if (p.advPyqSolved >= ch.advPyqTarget && ch.advPyqTarget > 0) done += 1;
    if (p.chapterMockDone) done += 1;
    return done;
  };

  const openAddModal = () => {
    setChForm({
      name: '',
      subject: subjectFilter === 'All' ? 'Physics' : subjectFilter,
      scope: 'Both',
      mainPriority: 'Medium',
      advPriority: 'Medium',
      totalLectures: 6,
      dppTarget: 5,
      mainPyqTarget: 40,
      advPyqTarget: 30,
    });
    setChapterModal({ open: true });
  };

  const openEditModal = (ch: SyllabusChapterDef) => {
    setChForm({
      name: ch.name,
      subject: ch.subject,
      scope: ch.scope,
      mainPriority: ch.mainPriority,
      advPriority: ch.advPriority,
      totalLectures: ch.totalLectures,
      dppTarget: ch.dppTarget,
      mainPyqTarget: ch.mainPyqTarget,
      advPyqTarget: ch.advPyqTarget,
    });
    setChapterModal({ open: true, editing: ch });
  };

  const handleSaveChapter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chForm.name.trim()) return;
    if (chapterModal.editing) {
      updateCustomChapter(chapterModal.editing.id, { ...chapterModal.editing, ...chForm });
    } else {
      addCustomChapter({ ...chForm, defaultSubtopics: [] });
    }
    setChapterModal({ open: false });
  };

  const toggleRevisionCycle = (ch: SyllabusChapterDef, cycleNum: 1 | 2 | 3 | 4 | 5) => {
    const note = revNoteByChapter[ch.id] || '';
    const mins = revMinByChapter[ch.id] ?? 30;
    updateChapterProgress(ch.id, (prev) => {
      const targetDone = !prev.revisions.find((r) => r.cycle === cycleNum)?.completed;
      const baseSubs =
        prev.subtopics && prev.subtopics.length > 0
          ? prev.subtopics
          : ch.defaultSubtopics.map((t, i) => ({ id: `${ch.id}_st_${i}`, title: t, done: false, revisions: [] as number[] }));
      return {
        ...prev,
        revisions: prev.revisions.map((r) =>
          r.cycle === cycleNum
            ? {
                ...r,
                completed: targetDone,
                completedDate: targetDone ? getStudyDayIST() : undefined,
                durationMin: targetDone ? mins : undefined,
                note: targetDone ? note : undefined,
              }
            : r
        ),
        // Sync chapter R1-R5 directly with subtopic revision slots
        subtopics: baseSubs.map((st) => {
          const curRevs = new Set(st.revisions || []);
          if (targetDone) curRevs.add(cycleNum);
          else curRevs.delete(cycleNum);
          return { ...st, revisions: Array.from(curRevs).sort() };
        }),
      };
    });
  };

  const toggleSubtopicRevision = (ch: SyllabusChapterDef, subtopicId: string, cycleNum: 1 | 2 | 3 | 4 | 5) => {
    updateChapterProgress(ch.id, (prev) => {
      const baseSubs =
        prev.subtopics && prev.subtopics.length > 0
          ? prev.subtopics
          : ch.defaultSubtopics.map((t, i) => ({ id: `${ch.id}_st_${i}`, title: t, done: false, revisions: [] as number[] }));
      const nextSubs = baseSubs.map((st) => {
        if (st.id !== subtopicId) return st;
        const cur = new Set(st.revisions || []);
        if (cur.has(cycleNum)) cur.delete(cycleNum);
        else cur.add(cycleNum);
        return { ...st, revisions: Array.from(cur).sort() };
      });
      // If all subtopics have cycleNum revised, mark chapter's cycleNum done too!
      const allHaveCycle = nextSubs.length > 0 && nextSubs.every((st) => (st.revisions || []).includes(cycleNum));
      return {
        ...prev,
        subtopics: nextSubs,
        revisions: prev.revisions.map((r) =>
          r.cycle === cycleNum && allHaveCycle && !r.completed
            ? { ...r, completed: true, completedDate: getStudyDayIST(), durationMin: revMinByChapter[ch.id] ?? 30 }
            : r
        ),
      };
    });
  };

  return (
    <div className="space-y-4">
      {/* UNIFIED TOP WHITE CONTROL CARD */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
        {/* Title + Track Toggle + Add Chapter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-slate-900 dark:text-white">Syllabus Tracker</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              86 IIT-JEE chapters · 8 core study tasks &amp; 5-cycle spaced revision
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl">
              {[
                { id: 'all', label: 'All Tracks' },
                { id: 'main', label: 'JEE Main' },
                { id: 'advanced', label: 'JEE Advanced' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setExamTrack(t.id as typeof examTrack)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    examTrack === t.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              onClick={openAddModal}
              className="px-3.5 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Chapter
            </button>
          </div>
        </div>

        {/* 4 KPI Mini-Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Overall Syllabus</div>
            <div className="text-xl font-extrabold text-[#3555e8] mt-1">{kpis.overallPct}%</div>
          </div>
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Timer Hours Linked</div>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">{formatDurationHM(kpis.linkedSec)}</div>
          </div>
          <div className="rounded-xl border border-orange-200/70 dark:border-orange-900/50 bg-orange-50/40 dark:bg-orange-950/20 p-3.5">
            <div className="text-[11px] font-semibold text-orange-700 dark:text-orange-400">Pending Revisions</div>
            <div className="text-xl font-extrabold text-orange-600 mt-1">{kpis.pendingRevs}</div>
          </div>
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Strongest vs Weakest</div>
            <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-1.5">
              <span className="text-emerald-600">{kpis.strongest}</span>
              <span className="text-slate-400 mx-1.5">vs</span>
              <span className="text-rose-600">{kpis.weakest}</span>
            </div>
          </div>
        </div>

        {/* Full-Width 2-Tab Bar */}
        <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('chapters')}
            className={`py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'chapters'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Chapters &amp; Subtopics
          </button>
          <button
            onClick={() => setActiveTab('revisions')}
            className={`py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'revisions'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Five-Time Revision
          </button>
        </div>

        {/* Subject Pills + All / Starred */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {SUBJECT_TABS.map((s) => (
              <button
                key={s.key}
                onClick={() => setSubjectFilter(s.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  subjectFilter === s.key
                    ? 'bg-[#3555e8] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70'
                }`}
              >
                {s.label} ({subjectCounts[s.key]})
              </button>
            ))}
          </div>
          <div className="inline-flex items-center gap-1.5">
            <button
              onClick={() => setStarredOnly(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                !starredOnly
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              All Chapters
            </button>
            <button
              onClick={() => setStarredOnly(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                starredOnly
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Star className="w-3.5 h-3.5" />
              Starred ({starredCount})
            </button>
          </div>
        </div>

        {/* Search + 3 Filter Dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chapter..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800"
            />
          </div>
          <select
            value={mainPrioFilter}
            onChange={(e) => setMainPrioFilter(e.target.value as typeof mainPrioFilter)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">JEE Main Priority: All</option>
            <option value="High">Main: High</option>
            <option value="Medium">Main: Medium</option>
            <option value="Low">Main: Low</option>
          </select>
          <select
            value={advPrioFilter}
            onChange={(e) => setAdvPrioFilter(e.target.value as typeof advPrioFilter)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">JEE Adv Priority: All</option>
            <option value="High">Adv: High</option>
            <option value="Medium">Adv: Medium</option>
            <option value="Low">Adv: Low</option>
          </select>
          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value as typeof scopeFilter)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">Scope: All</option>
            <option value="Both">Both Main &amp; Adv</option>
            <option value="Partial">Partially in Syllabus</option>
            <option value="Main Only">Main Only</option>
            <option value="Adv Only">Adv Only</option>
          </select>
        </div>
      </div>

      {/* CHAPTERS & SUBTOPICS TAB */}
      {activeTab === 'chapters' ? (
        <div className="space-y-2.5">
          {filteredChapters.map((ch, idx) => {
            const p = progressMap[ch.id];
            const pct = getChapterCompletionPct(ch, p);
            const tasksDone = countCompletedTasks(ch);
            const revDone = (p?.revisions || []).filter((r) => r.completed).length;
            const isExpanded = expandedId === ch.id;
            const subtopics =
              p?.subtopics && p.subtopics.length > 0
                ? p.subtopics
                : ch.defaultSubtopics.map((t, i) => ({
                    id: `${ch.id}_st_${i}`,
                    title: t,
                    done: false,
                    revisions: [] as number[],
                  }));
            const subDone = subtopics.filter((s) => s.done).length;

            return (
              <div
                key={ch.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden"
              >
                {/* Chapter Row Header */}
                <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div
                    className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                    onClick={() => setExpandedId(isExpanded ? null : ch.id)}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateChapterProgress(ch.id, (prev) => ({ ...prev, starred: !prev.starred }));
                      }}
                      className="text-slate-400 hover:text-amber-500 shrink-0"
                    >
                      <Star className={`w-4 h-4 ${p?.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-400">
                          #{idx + 1}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800 text-[10.5px] font-bold text-[#3555e8] dark:text-blue-300 uppercase">
                          {ch.subject === 'Physics' ? 'PHY' : ch.subject === 'Maths' ? 'MATH' : ch.subject}
                        </span>
                        <span className="text-[14.5px] font-bold text-slate-900 dark:text-white">{ch.name}</span>
                        {ch.scope !== 'Both' && (
                          <span className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800 text-[10.5px] font-semibold">
                            {ch.scope}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        <span className={`px-2 py-0.5 rounded-md border text-[10.5px] font-semibold ${priorityPillClass(ch.mainPriority)}`}>
                          Main: {ch.mainPriority}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border text-[10.5px] font-semibold ${priorityPillClass(ch.advPriority)}`}>
                          Adv: {ch.advPriority}
                        </span>
                        <span className="text-[11.5px] font-mono text-slate-500">
                          {p?.lecturesDone || 0}/{ch.totalLectures} lec · {p?.dppsDone || 0}/{ch.dppTarget} DPP · R{revDone}/5
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Mastery % Bar + Action Buttons */}
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="w-28">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="font-semibold text-slate-500">Mastery</span>
                        <span className="font-bold text-[#3555e8]">{pct}%</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-1.5">
                        <div
                          className="h-full bg-[#3555e8] rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <button
                      onClick={() => openEditModal(ch)}
                      className="p-2 rounded-lg text-slate-400 hover:text-[#3555e8] hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Edit chapter"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => deleteChapter(ch.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      title="Delete chapter"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : ch.id)}
                      className="p-2 rounded-xl bg-slate-100/80 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white"
                    >
                      {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* EXPANDED CHAPTER WORKBENCH */}
                {isExpanded && (
                  <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 p-5 space-y-5">
                    {/* Priority Assessment Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        Exam Priority Assessment (Independent &amp; Auditable)
                      </span>
                      <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${priorityPillClass(ch.mainPriority)}`}>
                          JEE Main: {ch.mainPriority}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${priorityPillClass(ch.advPriority)}`}>
                          JEE Advanced: {ch.advPriority}
                        </span>
                      </div>
                    </div>

                    {/* Eight Core Task Categories */}
                    <div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2.5">
                        Eight Core Task Categories
                      </div>
                      {/* Top Row: 1. Lecture, 2. Theory, 3. Notes, 4. DPP */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-3 text-xs">
                        {/* 1. Lectures */}
                        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2">
                          <div className="font-bold text-slate-800 dark:text-white">1. Lectures</div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Done / Target</span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                max={99}
                                value={p?.lecturesDone || 0}
                                onChange={(e) =>
                                  updateChapterProgress(ch.id, (prev) => ({
                                    ...prev,
                                    lecturesDone: Math.max(0, Number(e.target.value) || 0),
                                  }))
                                }
                                className="w-12 px-1.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 text-center font-bold bg-transparent"
                              />
                              <span className="text-slate-400">/ {ch.totalLectures}</span>
                            </div>
                          </div>
                          <button
                            onClick={() =>
                              updateChapterProgress(ch.id, (prev) => ({
                                ...prev,
                                lecturesAllDone: !prev.lecturesAllDone,
                                lecturesDone: !prev.lecturesAllDone ? ch.totalLectures : prev.lecturesDone,
                              }))
                            }
                            className={`w-full py-1.5 rounded-lg font-semibold ${
                              p?.lecturesAllDone
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {p?.lecturesAllDone ? '✓ All Lectures Done' : 'Mark All Done'}
                          </button>
                        </div>

                        {/* 2. Theory */}
                        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2">
                          <div className="font-bold text-slate-800 dark:text-white">2. Theory</div>
                          <input
                            type="text"
                            value={p?.theorySource || ''}
                            onChange={(e) => updateChapterProgress(ch.id, (prev) => ({ ...prev, theorySource: e.target.value }))}
                            placeholder="Source (NCERT / HC Verma)"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
                          />
                          <button
                            onClick={() => updateChapterProgress(ch.id, (prev) => ({ ...prev, theoryDone: !prev.theoryDone }))}
                            className={`w-full py-1.5 rounded-lg font-semibold ${
                              p?.theoryDone
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {p?.theoryDone ? '✓ Theory Complete' : 'Mark Theory Done'}
                          </button>
                        </div>

                        {/* 3. Notes */}
                        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2">
                          <div className="font-bold text-slate-800 dark:text-white">3. Short Notes</div>
                          <input
                            type="text"
                            value={p?.notesLink || ''}
                            onChange={(e) => updateChapterProgress(ch.id, (prev) => ({ ...prev, notesLink: e.target.value }))}
                            placeholder="Formula sheet / Library ref"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
                          />
                          <button
                            onClick={() => updateChapterProgress(ch.id, (prev) => ({ ...prev, notesDone: !prev.notesDone }))}
                            className={`w-full py-1.5 rounded-lg font-semibold ${
                              p?.notesDone
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {p?.notesDone ? '✓ Notes Ready' : 'Mark Notes Done'}
                          </button>
                        </div>

                        {/* 4. DPP */}
                        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2">
                          <div className="font-bold text-slate-800 dark:text-white">4. DPP / Sheet</div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Solved / Target</span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                max={99}
                                value={p?.dppsDone || 0}
                                onChange={(e) =>
                                  updateChapterProgress(ch.id, (prev) => ({
                                    ...prev,
                                    dppsDone: Math.max(0, Number(e.target.value) || 0),
                                  }))
                                }
                                className="w-12 px-1.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 text-center font-bold bg-transparent"
                              />
                              <span className="text-slate-400">/ {ch.dppTarget}</span>
                            </div>
                          </div>
                          <button
                            onClick={() =>
                              updateChapterProgress(ch.id, (prev) => ({
                                ...prev,
                                dppsAllDone: !prev.dppsAllDone,
                                dppsDone: !prev.dppsAllDone ? ch.dppTarget : prev.dppsDone,
                              }))
                            }
                            className={`w-full py-1.5 rounded-lg font-semibold ${
                              p?.dppsAllDone
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {p?.dppsAllDone ? '✓ All DPPs Done' : 'Mark All Done'}
                          </button>
                        </div>
                      </div>

                      {/* Bottom Row: 6. Main PYQ (Linked), 7. Adv PYQ (Linked), Combined 5. Revision & 8. Chapter Mock (Linked) */}
                      {(() => {
                        const chMainLogs = pyqLogs.filter((l) => l.exam === 'jee_main' && (l.chapterId === ch.id || (l.note === ch.name && l.subject === ch.subject)));
                        const chAdvLogs = pyqLogs.filter((l) => l.exam === 'jee_advanced' && (l.chapterId === ch.id || (l.note === ch.name && l.subject === ch.subject)));
                        const chMainAcc = chMainLogs.reduce((a, b) => a + b.solved, 0) > 0
                          ? Math.round((chMainLogs.reduce((a, b) => a + b.correct, 0) / chMainLogs.reduce((a, b) => a + b.solved, 0)) * 100)
                          : null;
                        const chAdvAcc = chAdvLogs.reduce((a, b) => a + b.solved, 0) > 0
                          ? Math.round((chAdvLogs.reduce((a, b) => a + b.correct, 0) / chAdvLogs.reduce((a, b) => a + b.solved, 0)) * 100)
                          : null;
                        const chLinkedAttempts = myChapterAttempts.filter((a) => a.chapterId === ch.id);
                        const bestMockPct = chLinkedAttempts.length > 0
                          ? Math.max(...chLinkedAttempts.map((a) => Math.round((a.score / Math.max(1, a.maxMarks)) * 100)))
                          : null;
                        return (
                          <div className="grid grid-cols-1 lg:grid-cols-4 gap-3 text-xs">
                            {/* 6. JEE Main PYQ — Linked Directly to Year-Wise Tracker */}
                            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2">
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-bold text-slate-800 dark:text-white">6. JEE Main PYQ</span>
                                <button
                                  type="button"
                                  onClick={() => navigateWithContext({ targetNav: 'pyq', tab: 'yearwise', subject: ch.subject, chapterId: ch.id })}
                                  className="text-[10.5px] font-semibold text-[#3555e8] hover:underline inline-flex items-center gap-0.5"
                                >
                                  Year Tracker <ArrowUpRight className="w-3 h-3" />
                                </button>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-slate-500">Questions Solved</span>
                                <input
                                  type="number"
                                  min={0}
                                  value={p?.mainPyqSolved || 0}
                                  onChange={(e) =>
                                    updateChapterProgress(ch.id, (prev) => ({
                                      ...prev,
                                      mainPyqSolved: Math.max(0, Number(e.target.value) || 0),
                                    }))
                                  }
                                  className="w-16 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-right font-bold bg-transparent"
                                />
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center justify-between">
                                <span>Target: {ch.mainPyqTarget} Qs</span>
                                <span className="font-mono text-[#3555e8] font-semibold">
                                  {(p?.mainPyqYears || []).length}/11 yrs{chMainAcc !== null ? ` · ${chMainAcc}%` : ''}
                                </span>
                              </div>
                            </div>

                            {/* 7. JEE Advanced PYQ — Linked Directly to Year-Wise Tracker */}
                            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2">
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-bold text-slate-800 dark:text-white">7. JEE Advanced PYQ</span>
                                <button
                                  type="button"
                                  onClick={() => navigateWithContext({ targetNav: 'pyq', tab: 'yearwise', subject: ch.subject, chapterId: ch.id })}
                                  className="text-[10.5px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-0.5"
                                >
                                  Year Tracker <ArrowUpRight className="w-3 h-3" />
                                </button>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-slate-500">Questions Solved</span>
                                <input
                                  type="number"
                                  min={0}
                                  value={p?.advPyqSolved || 0}
                                  onChange={(e) =>
                                    updateChapterProgress(ch.id, (prev) => ({
                                      ...prev,
                                      advPyqSolved: Math.max(0, Number(e.target.value) || 0),
                                    }))
                                  }
                                  className="w-16 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-right font-bold bg-transparent"
                                />
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center justify-between">
                                <span>Target: {ch.advPyqTarget} Qs</span>
                                <span className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
                                  {(p?.advPyqYears || []).length}/48 yrs{chAdvAcc !== null ? ` · ${chAdvAcc}%` : ''}
                                </span>
                              </div>
                            </div>

                            {/* 5. Five-Time Revision & 8. Chapter-Wise Mock (Linked Directly to Practice & PYQ Chapter Mock) */}
                            <div className="lg:col-span-2 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-slate-800 dark:text-white">
                                  5. Revision ({revDone}/5 · Synced with 5× Tab &amp; Subtopics) &amp; 8. Chapter Mock
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => navigateWithContext({ targetNav: 'practice', subject: ch.subject, chapterId: ch.id })}
                                    className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[10.5px] font-semibold hover:bg-slate-200/80 inline-flex items-center gap-0.5"
                                  >
                                    Practice <ArrowUpRight className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => navigateWithContext({ targetNav: 'pyq', tab: 'chapter_mock', subject: ch.subject, chapterId: ch.id })}
                                    className="px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#3555e8] text-[10.5px] font-semibold hover:bg-blue-100 inline-flex items-center gap-0.5"
                                  >
                                    Ch. Mock ({chLinkedAttempts.length}) <ArrowUpRight className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateChapterProgress(ch.id, (prev) => ({
                                        ...prev,
                                        chapterMockDone: !prev.chapterMockDone,
                                      }))
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold ${
                                      p?.chapterMockDone
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                                    }`}
                                  >
                                    {p?.chapterMockDone
                                      ? `✓ Mock${bestMockPct !== null ? ` (${bestMockPct}%)` : ' Done'}`
                                      : 'Mark Mock'}
                                  </button>
                                </div>
                              </div>
                              <div className="grid grid-cols-5 gap-1.5">
                                {([1, 2, 3, 4, 5] as const).map((cNum) => {
                                  const entry = p?.revisions?.find((r) => r.cycle === cNum);
                                  const done = !!entry?.completed;
                                  return (
                                    <button
                                      key={cNum}
                                      onClick={() => toggleRevisionCycle(ch, cNum)}
                                      className={`py-1.5 rounded-lg border text-xs font-bold transition-all ${
                                        done
                                          ? 'bg-emerald-600 border-emerald-600 text-white'
                                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                      }`}
                                      title={done ? `Completed ${entry?.completedDate || ''}` : `Toggle Cycle R${cNum} (syncs with 5-Time Revision & subtopics)`}
                                    >
                                      R{cNum}
                                    </button>
                                  );
                                })}
                              </div>
                              {chLinkedAttempts.length > 0 && (
                                <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
                                  <span>Latest Linked Practice / Chapter Mock:</span>
                                  <span className="font-mono font-bold text-[#3555e8]">
                                    {chLinkedAttempts[0].score}/{chLinkedAttempts[0].maxMarks} ({chLinkedAttempts[0].accuracy}% acc)
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Subtopics with Direct 5-Cycle Revision Slots */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          Subtopics &amp; Subtopic Revision Slots ({subDone}/{subtopics.length} mastered)
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('revisions')}
                          className="text-[11px] font-semibold text-[#3555e8] hover:underline inline-flex items-center gap-0.5"
                        >
                          Open Five-Time Revision Tab <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {subtopics.map((st) => {
                          const stRevs = st.revisions || [];
                          return (
                            <div
                              key={st.id}
                              className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition-all ${
                                st.done
                                  ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  updateChapterProgress(ch.id, (prev) => {
                                    const currentList =
                                      prev.subtopics && prev.subtopics.length > 0 ? prev.subtopics : subtopics;
                                    return {
                                      ...prev,
                                      subtopics: currentList.map((item) =>
                                        item.id === st.id ? { ...item, done: !item.done } : item
                                      ),
                                    };
                                  })
                                }
                                className="flex items-center gap-2 text-left min-w-0 flex-1 font-medium text-slate-800 dark:text-slate-200"
                              >
                                <span
                                  className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                                    st.done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 dark:border-slate-600'
                                  }`}
                                >
                                  {st.done && <Check className="w-2.5 h-2.5" />}
                                </span>
                                <span className="truncate">{st.title}</span>
                              </button>
                              <div className="flex items-center gap-1 shrink-0">
                                {([1, 2, 3, 4, 5] as const).map((cNum) => {
                                  const revDoneFlag = stRevs.includes(cNum);
                                  return (
                                    <button
                                      key={cNum}
                                      type="button"
                                      onClick={() => toggleSubtopicRevision(ch, st.id, cNum)}
                                      className={`w-6 h-5 rounded text-[10px] font-mono font-bold transition-colors ${
                                        revDoneFlag
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-blue-50 hover:text-[#3555e8]'
                                      }`}
                                      title={`Subtopic Revision R${cNum} (linked to 5-Time Revision)`}
                                    >
                                      R{cNum}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Personal Chapter Notes & Mistakes */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Personal Chapter Notes
                        </label>
                        <textarea
                          rows={2}
                          value={p?.personalNotes || ''}
                          onChange={(e) =>
                            updateChapterProgress(ch.id, (prev) => ({ ...prev, personalNotes: e.target.value }))
                          }
                          placeholder="Key formulas, exceptions, tricky graphs..."
                          className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Common Mistakes to Avoid
                        </label>
                        <textarea
                          rows={2}
                          value={p?.mistakesLog || ''}
                          onChange={(e) =>
                            updateChapterProgress(ch.id, (prev) => ({ ...prev, mistakesLog: e.target.value }))
                          }
                          placeholder="Sign errors, boundary conditions, unit conversions..."
                          className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* FIVE-TIME REVISION TAB */
        <div className="space-y-3">
          {filteredChapters.map((ch, idx) => {
            const p = progressMap[ch.id];
            const revDone = (p?.revisions || []).filter((r) => r.completed).length;
            return (
              <div
                key={ch.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[11px] font-bold text-slate-500">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{ch.name}</span>
                    <span className="text-xs font-semibold text-[#3555e8]">{ch.subject}</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 text-xs font-bold">
                    {revDone}/5 Revisions Done
                  </span>
                </div>

                {/* Single-row Revision Note + 30 min input */}
                <div className="flex flex-wrap gap-2 text-xs">
                  <input
                    type="text"
                    value={revNoteByChapter[ch.id] || ''}
                    onChange={(e) => setRevNoteByChapter({ ...revNoteByChapter, [ch.id]: e.target.value })}
                    placeholder="Optional revision note (e.g., formulas + PYQ mistakes)..."
                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800"
                  />
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <input
                      type="number"
                      min={5}
                      max={300}
                      value={revMinByChapter[ch.id] ?? 30}
                      onChange={(e) =>
                        setRevMinByChapter({ ...revMinByChapter, [ch.id]: Math.max(5, Number(e.target.value) || 30) })
                      }
                      className="w-12 text-right font-bold bg-transparent focus:outline-none"
                    />
                    <span className="text-slate-500">min</span>
                  </div>
                </div>

                {/* 5 Horizontal Cycle Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {([1, 2, 3, 4, 5] as const).map((cNum) => {
                    const entry = p?.revisions?.find((r) => r.cycle === cNum);
                    const done = !!entry?.completed;
                    return (
                      <button
                        key={cNum}
                        onClick={() => {
                          toggleRevisionCycle(ch, cNum);
                          showToast(`${ch.name}: Cycle R${cNum} ${done ? 'unchecked' : 'completed'} (synced with subtopics).`, 'info');
                        }}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          done
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                            : 'bg-slate-50/60 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-[#3555e8]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-bold ${done ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-800 dark:text-slate-200'}`}>
                            Cycle R{cNum}
                          </span>
                          <span
                            className={`w-4 h-4 rounded-full flex items-center justify-center ${
                              done ? 'bg-emerald-600 text-white' : 'border border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {done && <Check className="w-2.5 h-2.5" />}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-slate-500 mt-1.5 truncate">
                          {done ? `${entry?.completedDate || 'Done'} · ${entry?.durationMin || 30}m` : 'Click to log'}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Linked Subtopic Revision Slots */}
                {(() => {
                  const chSubs =
                    p?.subtopics && p.subtopics.length > 0
                      ? p.subtopics
                      : ch.defaultSubtopics.map((t, i) => ({ id: `${ch.id}_st_${i}`, title: t, done: false, revisions: [] as number[] }));
                  if (chSubs.length === 0) return null;
                  return (
                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-500">
                          Linked Subtopic Revision Slots ({chSubs.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setExpandedId(ch.id);
                            setActiveTab('chapters');
                          }}
                          className="font-semibold text-[#3555e8] hover:underline inline-flex items-center gap-0.5"
                        >
                          Open Chapter Slot <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {chSubs.map((st) => {
                          const cnt = (st.revisions || []).length;
                          return (
                            <div
                              key={st.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-[11px]"
                            >
                              <span className="font-medium text-slate-700 dark:text-slate-200 max-w-[160px] truncate">{st.title}</span>
                              <span className="font-mono text-[10px] font-bold text-emerald-600">{cnt}/5</span>
                              <div className="flex items-center gap-0.5">
                                {([1, 2, 3, 4, 5] as const).map((cNum) => (
                                  <button
                                    key={cNum}
                                    type="button"
                                    onClick={() => toggleSubtopicRevision(ch, st.id, cNum)}
                                    className={`w-4 h-4 rounded text-[9px] font-bold ${
                                      (st.revisions || []).includes(cNum)
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-400'
                                    }`}
                                  >
                                    {cNum}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}

      {/* ADD / EDIT CHAPTER MODAL */}
      {chapterModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveChapter}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {chapterModal.editing ? 'Edit Chapter' : 'Add Custom Chapter'}
              </h3>
              <button type="button" onClick={() => setChapterModal({ open: false })} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Chapter Title</label>
              <input
                value={chForm.name}
                onChange={(e) => setChForm({ ...chForm, name: e.target.value })}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Subject</label>
                <select
                  value={chForm.subject}
                  onChange={(e) => setChForm({ ...chForm, subject: e.target.value as SubjectKey })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {(['Physics', 'Maths', 'IOC', 'OC', 'PC'] as SubjectKey[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Scope</label>
                <select
                  value={chForm.scope}
                  onChange={(e) => setChForm({ ...chForm, scope: e.target.value as ExamScope })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="Both">Both Main &amp; Adv</option>
                  <option value="Partial">Partially in Syllabus</option>
                  <option value="Main Only">Main Only</option>
                  <option value="Adv Only">Adv Only</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">JEE Main Priority</label>
                <select
                  value={chForm.mainPriority}
                  onChange={(e) => setChForm({ ...chForm, mainPriority: e.target.value as PriorityLevel })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">JEE Adv Priority</label>
                <select
                  value={chForm.advPriority}
                  onChange={(e) => setChForm({ ...chForm, advPriority: e.target.value as PriorityLevel })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <button type="button" onClick={() => setChapterModal({ open: false })} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#3555e8] text-white font-semibold">
                Save Chapter
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
