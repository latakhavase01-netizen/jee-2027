const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_RESET_HOUR_IST = 4; // 4:00 AM IST study day boundary

export function toISTDate(date: Date = new Date()): Date {
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60 * 1000;
  return new Date(utcMs + IST_OFFSET_MS);
}

/**
 * Returns the study day in YYYY-MM-DD using the 4:00 AM IST boundary.
 * Between 00:00 and 03:59:59 IST, the session belongs to the previous calendar day.
 */
export function getStudyDayIST(date: Date = new Date()): string {
  const ist = toISTDate(date);
  if (ist.getHours() < DAY_RESET_HOUR_IST) {
    ist.setDate(ist.getDate() - 1);
  }
  const y = ist.getFullYear();
  const m = String(ist.getMonth() + 1).padStart(2, '0');
  const d = String(ist.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns the Monday study-day key (YYYY-MM-DD) for the weekly championship cycle
 * (Monday 4:00 AM IST -> next Monday 3:59:59 AM IST).
 */
export function getWeekKeyIST(date: Date = new Date()): string {
  const studyDay = getStudyDayIST(date);
  const [y, m, d] = studyDay.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay(); // 0=Sun, 1=Mon...
  const diffToMon = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMon);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function formatWeekRangeIST(weekKey: string): string {
  const [y, m, d] = weekKey.split('-').map(Number);
  const start = new Date(y, m - 1, d);
  const end = new Date(y, m - 1, d + 7);
  const fmt = (dt: Date) =>
    dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  return `Mon ${fmt(start)} 4:00 AM – Mon ${fmt(end)} 3:59 AM IST`;
}

export function formatISTClock(date: Date = new Date()): string {
  const ist = toISTDate(date);
  return ist.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function formatISTDateReadable(studyDay: string): string {
  const [y, m, d] = studyDay.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getMonthKeyFromStudyDay(studyDay: string): string {
  return studyDay.slice(0, 7); // YYYY-MM
}

export function getDaysInMonth(monthKey: string): string[] {
  const [y, m] = monthKey.split('-').map(Number);
  const totalDays = new Date(y, m, 0).getDate();
  return Array.from({ length: totalDays }, (_, i) => {
    const day = String(i + 1).padStart(2, '0');
    return `${y}-${String(m).padStart(2, '0')}-${day}`;
  });
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatDurationHM(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}

export function formatDurationHMS(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getCountdownParts(targetIso: string, nowMs: number = Date.now()) {
  const targetMs = new Date(targetIso).getTime();
  const diff = Math.max(0, targetMs - nowMs);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, passed: targetMs <= nowMs };
}

const THOUGHTS_OF_THE_DAY = [
  { text: 'Consistency compounds quietly; every focused problem solved today sharpens exam-day intuition.', author: 'IIT 2027 Desk' },
  { text: 'Master the fundamentals so deeply that unfamiliar JEE Advanced problems feel like variations of old friends.', author: 'Preparation Principle' },
  { text: 'Speed without accuracy loses marks; accuracy built through calm practice naturally creates speed.', author: 'Exam Strategy' },
  { text: 'Treat every mock mistake as a gift discovered before exam day, not a verdict on your potential.', author: 'Revision Rule' },
  { text: 'Five honest revisions of 86 chapters beat fifty rushed readings of new books.', author: 'Five-Cycle Philosophy' },
  { text: 'Show up for the first hour when motivation is low; discipline carries the rest of the day.', author: 'Daily Streak' },
  { text: 'Derive formulas from first principles once a week so exam pressure can never erase them.', author: 'Physics & Maths Habit' },
  { text: 'Inorganic exceptions and Organic mechanisms reward spaced recall more than midnight cramming.', author: 'Chemistry Craft' },
  { text: 'Two disciplined minds pushing each other kindly achieve what neither would alone.', author: 'Shared IIT Dream' },
  { text: 'Protect your deep-work blocks; one uninterrupted 90-minute PYQ set beats four distracted hours.', author: 'Focus Rule' },
];

export function getThoughtOfTheDay(studyDayIST: string): { text: string; author: string } {
  let hash = 0;
  for (let i = 0; i < studyDayIST.length; i++) {
    hash = (hash * 31 + studyDayIST.charCodeAt(i)) >>> 0;
  }
  return THOUGHTS_OF_THE_DAY[hash % THOUGHTS_OF_THE_DAY.length];
}
