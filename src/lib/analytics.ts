import { SYLLABUS_86 } from '../data/syllabus86';
import {
  ChapterProgress,
  FullAppState,
  StudentId,
  StudySession,
  SubjectKey,
  SyllabusChapterDef,
} from '../types';
import { getDaysInMonth, getMonthKeyFromStudyDay, getStudyDayIST, getWeekKeyIST } from './istTime';

export function getStudentChapters(state: FullAppState, studentId: StudentId): SyllabusChapterDef[] {
  const student = state.students[studentId];
  const deleted = new Set(student.deletedDefaultChapterIds || []);
  const defaults = SYLLABUS_86.filter((c) => !deleted.has(c.id));
  return [...defaults, ...(student.customChapters || [])];
}

export function getChapterCompletionPct(ch: SyllabusChapterDef, prog?: ChapterProgress): number {
  if (!prog) return 0;
  let score = 0;
  const lecPct = ch.totalLectures > 0 ? Math.min(1, prog.lecturesDone / ch.totalLectures) : prog.lecturesAllDone ? 1 : 0;
  score += lecPct * 25;
  if (prog.theoryDone) score += 10;
  if (prog.notesDone) score += 10;
  const dppPct = ch.dppTarget > 0 ? Math.min(1, prog.dppsDone / ch.dppTarget) : prog.dppsAllDone ? 1 : 0;
  score += dppPct * 15;
  const revDone = (prog.revisions || []).filter((r) => r.completed).length;
  score += (revDone / 5) * 15;
  const mainPct = ch.mainPyqTarget > 0 ? Math.min(1, prog.mainPyqSolved / ch.mainPyqTarget) : 1;
  const advPct = ch.advPyqTarget > 0 ? Math.min(1, prog.advPyqSolved / ch.advPyqTarget) : 1;
  score += ((mainPct + advPct) / 2) * 15;
  if (prog.chapterMockDone) score += 10;
  return Math.round(score);
}

export interface SubjectStats {
  subject: SubjectKey;
  chapterCount: number;
  completedChapters: number;
  masteryPct: number;
  lecturePct: number;
  loggedSec: number;
}

export function computeSubjectStats(state: FullAppState, studentId: StudentId): Record<SubjectKey, SubjectStats> {
  const chapters = getStudentChapters(state, studentId);
  const progressMap = state.students[studentId].syllabusProgress;
  const sessions = state.sessions.filter((s) => s.studentId === studentId);
  const subjects: SubjectKey[] = ['Physics', 'Maths', 'IOC', 'OC', 'PC'];

  const out = {} as Record<SubjectKey, SubjectStats>;
  for (const subject of subjects) {
    const subChaps = chapters.filter((c) => c.subject === subject);
    let totalPct = 0;
    let totalLecTarget = 0;
    let totalLecDone = 0;
    let completedChapters = 0;

    for (const ch of subChaps) {
      const p = progressMap[ch.id];
      const pct = getChapterCompletionPct(ch, p);
      totalPct += pct;
      if (pct >= 80) completedChapters += 1;
      totalLecTarget += ch.totalLectures;
      totalLecDone += Math.min(ch.totalLectures, p?.lecturesDone || 0);
    }

    const loggedSec = sessions
      .filter((s) => s.subject === subject)
      .reduce((acc, s) => acc + s.durationSec, 0);

    out[subject] = {
      subject,
      chapterCount: subChaps.length,
      completedChapters,
      masteryPct: subChaps.length > 0 ? Math.round(totalPct / subChaps.length) : 0,
      lecturePct: totalLecTarget > 0 ? Math.round((totalLecDone / totalLecTarget) * 100) : 0,
      loggedSec,
    };
  }
  return out;
}

export interface PreparationMeterBreakdown {
  overallPct: number;
  syllabusMasteryPct: number;   // 40% weight
  pyqAccuracyPct: number;       // 25% weight
  fiveCycleRevPct: number;      // 20% weight
  mockAveragePct: number;       // 15% weight
  chaptersTracked: number;
  totalChapters: number;
  revisionsCompleted: number;
  totalRevisionSlots: number;
  pyqSolved: number;
  pyqCorrect: number;
  mocksCount: number;
}

export function computePreparationMeter(
  state: FullAppState,
  studentId: StudentId,
  track: 'main' | 'advanced'
): PreparationMeterBreakdown {
  const allChapters = getStudentChapters(state, studentId);
  const relevantChapters = allChapters.filter((ch) =>
    track === 'main' ? ch.scope !== 'Adv Only' : ch.scope !== 'Main Only'
  );
  const progressMap = state.students[studentId].syllabusProgress;

  let masterySum = 0;
  let revisionsCompleted = 0;
  let chaptersTracked = 0;

  for (const ch of relevantChapters) {
    const p = progressMap[ch.id];
    const pct = getChapterCompletionPct(ch, p);
    masterySum += pct;
    if (pct > 0) chaptersTracked += 1;
    revisionsCompleted += (p?.revisions || []).filter((r) => r.completed).length;
  }

  const totalChapters = relevantChapters.length;
  const totalRevisionSlots = totalChapters * 5;
  const syllabusMasteryPct = totalChapters > 0 ? Math.round(masterySum / totalChapters) : 0;
  const fiveCycleRevPct = totalRevisionSlots > 0 ? Math.round((revisionsCompleted / totalRevisionSlots) * 100) : 0;

  const examKey = track === 'main' ? 'jee_main' : 'jee_advanced';
  const pyqLogs = state.students[studentId].pyqLogs.filter((l) => l.exam === examKey);
  const pyqSolved = pyqLogs.reduce((acc, l) => acc + l.solved, 0);
  const pyqCorrect = pyqLogs.reduce((acc, l) => acc + l.correct, 0);
  const pyqAccuracyPct = pyqSolved > 0 ? Math.round((pyqCorrect / pyqSolved) * 100) : 0;

  const mockAttempts = state.attempts.filter(
    (a) => a.studentId === studentId && a.kind === 'full_mock' && a.exam === examKey
  );
  const mockAveragePct =
    mockAttempts.length > 0
      ? Math.round(
          mockAttempts.reduce((acc, a) => acc + Math.max(0, (a.score / Math.max(1, a.maxMarks)) * 100), 0) /
            mockAttempts.length
        )
      : 0;

  const overallPct = Math.round(
    syllabusMasteryPct * 0.4 +
      pyqAccuracyPct * 0.25 +
      fiveCycleRevPct * 0.2 +
      mockAveragePct * 0.15
  );

  return {
    overallPct,
    syllabusMasteryPct,
    pyqAccuracyPct,
    fiveCycleRevPct,
    mockAveragePct,
    chaptersTracked,
    totalChapters,
    revisionsCompleted,
    totalRevisionSlots,
    pyqSolved,
    pyqCorrect,
    mocksCount: mockAttempts.length,
  };
}

/**
 * Study streak: consecutive IST 4:00 AM study days with >= 3600 seconds (1 hour) logged.
 */
export function computeStudyStreak(sessions: StudySession[], studentId: StudentId): {
  currentStreak: number;
  bestStreak: number;
  todayQualified: boolean;
} {
  const byDay = new Map<string, number>();
  for (const s of sessions) {
    if (s.studentId !== studentId) continue;
    byDay.set(s.studyDayIST, (byDay.get(s.studyDayIST) || 0) + s.durationSec);
  }

  const today = getStudyDayIST();
  const todaySec = byDay.get(today) || 0;
  const todayQualified = todaySec >= 3600;

  // Walk backwards from today (or yesterday if today not yet 1hr)
  const parseDay = (d: string) => {
    const [y, m, day] = d.split('-').map(Number);
    return new Date(y, m - 1, day);
  };
  const fmtDay = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

  let currentStreak = 0;
  const cursor = parseDay(today);
  if (!todayQualified) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while ((byDay.get(fmtDay(cursor)) || 0) >= 3600) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Best streak across all logged days
  const qualifiedDays = Array.from(byDay.entries())
    .filter(([, sec]) => sec >= 3600)
    .map(([d]) => d)
    .sort();

  let bestStreak = 0;
  let run = 0;
  for (let i = 0; i < qualifiedDays.length; i++) {
    if (i === 0) {
      run = 1;
    } else {
      const prev = parseDay(qualifiedDays[i - 1]);
      prev.setDate(prev.getDate() + 1);
      run = fmtDay(prev) === qualifiedDays[i] ? run + 1 : 1;
    }
    if (run > bestStreak) bestStreak = run;
  }

  return { currentStreak, bestStreak: Math.max(bestStreak, currentStreak), todayQualified };
}

export interface WeeklyTrophyRow {
  weekKey: string;
  rimanTrophies: number;
  annuTrophies: number;
  rimanLectures: number;
  annuLectures: number;
  rimanDpps: number;
  annuDpps: number;
  rimanMocks: number;
  annuMocks: number;
  rimanStudySec: number;
  annuStudySec: number;
}

export function computeRoyalTrophies(state: FullAppState): {
  currentWeek: WeeklyTrophyRow;
  history: WeeklyTrophyRow[];
  totalRiman: number;
  totalAnnu: number;
} {
  const currentWeekKey = getWeekKeyIST();
  const resetMs = state.workspace.trophyResetAt ? Date.parse(state.workspace.trophyResetAt) : 0;
  const activeSessions = resetMs
    ? state.sessions.filter((s) => {
        const ts = Date.parse(s.endedAt || s.startedAt || '');
        return !Number.isNaN(ts) && ts >= resetMs;
      })
    : state.sessions;
  const activeAttempts = resetMs
    ? state.attempts.filter((a) => {
        const ts = Date.parse(a.createdAt || '');
        return !Number.isNaN(ts) && ts >= resetMs;
      })
    : state.attempts;

  const weekSet = new Set<string>([currentWeekKey]);
  activeSessions.forEach((s) => weekSet.add(s.weekKeyIST));
  activeAttempts.forEach((a) => weekSet.add(a.weekKeyIST));

  const weeks = Array.from(weekSet).sort().reverse();
  const rows: WeeklyTrophyRow[] = weeks.map((wk) => {
    const wkSessions = activeSessions.filter((s) => s.weekKeyIST === wk);
    const wkAttempts = activeAttempts.filter((a) => a.weekKeyIST === wk);

    const rimanLectures = wkSessions.filter((s) => s.studentId === 'riman' && s.activity === 'Lecture').length;
    const annuLectures = wkSessions.filter((s) => s.studentId === 'annu' && s.activity === 'Lecture').length;
    const rimanDpps = wkSessions.filter((s) => s.studentId === 'riman' && (s.activity === 'Practice' || s.activity === 'PYQ')).length;
    const annuDpps = wkSessions.filter((s) => s.studentId === 'annu' && (s.activity === 'Practice' || s.activity === 'PYQ')).length;
    const rimanMocks = wkAttempts.filter((a) => a.studentId === 'riman' && (a.kind === 'full_mock' || a.kind === 'chapter_mock')).length;
    const annuMocks = wkAttempts.filter((a) => a.studentId === 'annu' && (a.kind === 'full_mock' || a.kind === 'chapter_mock')).length;

    const rimanStudySec = wkSessions.filter((s) => s.studentId === 'riman').reduce((a, b) => a + b.durationSec, 0);
    const annuStudySec = wkSessions.filter((s) => s.studentId === 'annu').reduce((a, b) => a + b.durationSec, 0);

    let rimanTrophies = 0;
    let annuTrophies = 0;
    if (rimanLectures > annuLectures) rimanTrophies += 1;
    else if (annuLectures > rimanLectures) annuTrophies += 1;

    if (rimanDpps > annuDpps) rimanTrophies += 1;
    else if (annuDpps > rimanDpps) annuTrophies += 1;

    if (rimanMocks > annuMocks) rimanTrophies += 1;
    else if (annuMocks > rimanMocks) annuTrophies += 1;

    return {
      weekKey: wk,
      rimanTrophies,
      annuTrophies,
      rimanLectures,
      annuLectures,
      rimanDpps,
      annuDpps,
      rimanMocks,
      annuMocks,
      rimanStudySec,
      annuStudySec,
    };
  });

  const currentWeek = rows.find((r) => r.weekKey === currentWeekKey) || rows[0];
  const totalRiman = rows.reduce((a, r) => a + r.rimanTrophies, 0);
  const totalAnnu = rows.reduce((a, r) => a + r.annuTrophies, 0);

  return { currentWeek, history: rows, totalRiman, totalAnnu };
}

export interface DailyRecordRow {
  day: string;
  Physics: number;
  Maths: number;
  IOC: number;
  OC: number;
  PC: number;
  'Mock Test': number;
  totalSec: number;
}

export function computeMonthlyDailyRecord(
  sessions: StudySession[],
  studentId: StudentId,
  monthKey: string
): {
  rows: DailyRecordRow[];
  totals: Record<SubjectKey | 'Mock Test', number> & { totalSec: number };
  daysLogged: number;
  avgPerLoggedDaySec: number;
} {
  const days = getDaysInMonth(monthKey);
  const map = new Map<string, DailyRecordRow>();

  for (const day of days) {
    map.set(day, {
      day,
      Physics: 0,
      Maths: 0,
      IOC: 0,
      OC: 0,
      PC: 0,
      'Mock Test': 0,
      totalSec: 0,
    });
  }

  for (const s of sessions) {
    if (s.studentId !== studentId) continue;
    if (getMonthKeyFromStudyDay(s.studyDayIST) !== monthKey) continue;
    const row = map.get(s.studyDayIST);
    if (!row) continue;
    row[s.subject] += s.durationSec;
    row.totalSec += s.durationSec;
  }

  const rows = days.map((d) => map.get(d)!);
  const totals = {
    Physics: 0,
    Maths: 0,
    IOC: 0,
    OC: 0,
    PC: 0,
    'Mock Test': 0,
    totalSec: 0,
  };
  let daysLogged = 0;

  for (const r of rows) {
    totals.Physics += r.Physics;
    totals.Maths += r.Maths;
    totals.IOC += r.IOC;
    totals.OC += r.OC;
    totals.PC += r.PC;
    totals['Mock Test'] += r['Mock Test'];
    totals.totalSec += r.totalSec;
    if (r.totalSec > 0) daysLogged += 1;
  }

  return {
    rows,
    totals,
    daysLogged,
    avgPerLoggedDaySec: daysLogged > 0 ? Math.round(totals.totalSec / daysLogged) : 0,
  };
}

export function formatHoursCell(sec: number, showZeroAsBlank = true): string {
  if (sec <= 0) return showZeroAsBlank ? '' : '0.0';
  const hrs = sec / 3600;
  return hrs.toFixed(2);
}

function formatCsvDayLabel(isoDay: string): string {
  const [y, m, d] = isoDay.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const mon = dt.toLocaleDateString('en-GB', { month: 'short' });
  return `"${d} ${mon}"`;
}

export function buildCombinedMonthlyRecordCsv(
  rimanRows: DailyRecordRow[],
  sbRows: DailyRecordRow[]
): string {
  const header = [
    'Date',
    'Physics (Riman)',
    'Physics (SB)',
    'Maths (Riman)',
    'Maths (SB)',
    'IOC (Riman)',
    'IOC (SB)',
    'OC (Riman)',
    'OC (SB)',
    'PC (Riman)',
    'PC (SB)',
    'Mock Test (Riman)',
    'Mock Test (SB)',
    'Daily Total (Riman)',
    'Daily Total (SB)',
  ];
  const lines = [header.join(',')];
  const sbMap = new Map(sbRows.map((r) => [r.day, r]));
  const h = (sec: number) => (sec / 3600).toFixed(2);
  for (const r of rimanRows) {
    const s = sbMap.get(r.day) || {
      day: r.day,
      Physics: 0,
      Maths: 0,
      IOC: 0,
      OC: 0,
      PC: 0,
      'Mock Test': 0,
      totalSec: 0,
    };
    lines.push(
      [
        formatCsvDayLabel(r.day),
        h(r.Physics),
        h(s.Physics),
        h(r.Maths),
        h(s.Maths),
        h(r.IOC),
        h(s.IOC),
        h(r.OC),
        h(s.OC),
        h(r.PC),
        h(s.PC),
        h(r['Mock Test']),
        h(s['Mock Test']),
        h(r.totalSec),
        h(s.totalSec),
      ].join(',')
    );
  }
  return lines.join('\n');
}

export function buildMonthlyRecordCsv(
  studentName: string,
  _monthKey: string,
  rows: DailyRecordRow[]
): string {
  const h = (sec: number) => (sec / 3600).toFixed(2);
  const header = [
    'Date',
    `Physics (${studentName})`,
    `Maths (${studentName})`,
    `IOC (${studentName})`,
    `OC (${studentName})`,
    `PC (${studentName})`,
    `Mock Test (${studentName})`,
    `Daily Total (${studentName})`,
  ];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(
      [
        formatCsvDayLabel(r.day),
        h(r.Physics),
        h(r.Maths),
        h(r.IOC),
        h(r.OC),
        h(r.PC),
        h(r['Mock Test']),
        h(r.totalSec),
      ].join(',')
    );
  }
  return lines.join('\n');
}
