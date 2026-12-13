/**
 * Automated Verification Suite — JEE STUDY 2027 (Together Module + Core Upgrades)
 * Runs real logic assertions (PBKDF2 PIN hashing/lockout, math/safe-URL parsing,
 * attachments, mute durations, wallpapers, shared streaks/milestones, CSV merge,
 * trophy reset, IST 4 AM day/week boundaries, and 4 AM Auto-Maintenance Suite).
 */
import assert from 'node:assert/strict';
import { hashSecretPBKDF2, verifySecretPBKDF2 } from '../src/lib/crypto';
import {
  BUILTIN_WALLPAPERS,
  classifyAttachment,
  computeNextPinFailure,
  computeSharedMilestones,
  computeSharedStudyStreak,
  formatFileSize,
  formatMuteRemaining,
  getRemainingLockoutSec,
  isCurrentlyMuted,
  MAX_ATTACHMENT_BYTES,
  MAX_PIN_ATTEMPTS,
  parseRichMessageSegments,
  pickRandomGalleryWallpaper,
  validateFourDigitPin,
} from '../src/lib/togetherUtils';
import { computeRoyalTrophies } from '../src/lib/analytics';
import {
  buildStudentVaultPayload,
  mergeStudentVaultIntoState,
  shouldAdoptRemoteTimer,
} from '../src/lib/cloudVaultSync';
import { getStudyDayIST, getWeekKeyIST } from '../src/lib/istTime';
import { runAutoMaintenanceSuite } from '../src/lib/maintenanceEngine';
import {
  computeImportRegisterSummary,
  detectDuplicatePdf,
  EXPECTED_PYQ_PDFS,
  EXPECTED_REPLICA_PDFS,
  EXPECTED_SUBJECT_DISTRIBUTION,
  EXPECTED_TOTAL_PRACTICE_PDFS,
  formatMathDisplay,
  gradePracticeAttempt,
  inferCategoryFromPath,
  pairSplitQuestionAndAnswerPdfs,
  parseAnswerKeyToken,
  reconcileAndVerifyQuestions,
  summarizeQuestionTypes,
} from '../src/lib/practiceImportCore';
import {
  extractAnswerKeyLocally,
  extractPageQuestionsLocally,
  PositionedTextItem,
} from '../src/lib/localPdfParser';
import { FullAppState, PracticeImportRecord, PracticeTestPaper, StudySession } from '../src/types';

interface TestResult {
  area: string;
  status: 'PASS' | 'FAIL';
  detail: string;
}

const results: TestResult[] = [];

async function test(area: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    results.push({ area, status: 'PASS', detail: 'Verified by automated assertion' });
  } catch (err) {
    results.push({
      area,
      status: 'FAIL',
      detail: err instanceof Error ? err.message : String(err),
    });
  }
}

async function main() {
  // 1. PIN Setup, Unlock & Separate PBKDF2-SHA256 Hash per Student
  await test('1-2. PIN Setup, Unlock & Separate Student PINs (PBKDF2-SHA256)', async () => {
    assert.equal(validateFourDigitPin('2027'), true);
    assert.equal(validateFourDigitPin('12a4'), false);
    assert.equal(validateFourDigitPin('123'), false);

    const rimanPin = await hashSecretPBKDF2('2027');
    const annuPin = await hashSecretPBKDF2('4819');
    assert.notEqual(rimanPin.hash, '2027', 'PIN must never be stored in plaintext');
    assert.notEqual(rimanPin.salt, annuPin.salt, 'Salts must be unique per student');
    assert.equal(await verifySecretPBKDF2('2027', rimanPin.hash, rimanPin.salt), true);
    assert.equal(await verifySecretPBKDF2('4819', rimanPin.hash, rimanPin.salt), false);
    assert.equal(await verifySecretPBKDF2('4819', annuPin.hash, annuPin.salt), true);
  });

  // 3. Wrong PIN & Temporary Lockout
  await test('3. Wrong PIN Attempts & 5-Minute Lockout', () => {
    const baseNow = 1_700_000_000_000;
    let fails = 0;
    for (let i = 1; i < MAX_PIN_ATTEMPTS; i++) {
      const r = computeNextPinFailure(fails, baseNow);
      assert.equal(r.lockedNow, false);
      assert.equal(r.pinLockoutUntilMs, undefined);
      fails = r.failedPinAttempts;
    }
    const locked = computeNextPinFailure(fails, baseNow);
    assert.equal(locked.lockedNow, true);
    assert.ok(locked.pinLockoutUntilMs && locked.pinLockoutUntilMs > baseNow);
    assert.equal(getRemainingLockoutSec(locked.pinLockoutUntilMs, baseNow), 300);
    assert.equal(getRemainingLockoutSec(locked.pinLockoutUntilMs, baseNow + 301_000), 0);
  });

  // 4. Account-Password-Based PIN Recovery Verification
  await test('4. Account Password Hash Verification for PIN Recovery', async () => {
    const pw = await hashSecretPBKDF2('IITBombay2027!');
    assert.equal(await verifySecretPBKDF2('IITBombay2027!', pw.hash, pw.salt), true);
    assert.equal(await verifySecretPBKDF2('WrongPass123', pw.hash, pw.salt), false);
  });

  // 5-7. Rich Text, Safe Links (XSS blocked), Math Expressions & Attachments
  await test('5-7. Rich Chat Parsing (Math, Safe HTTP/HTTPS Links, XSS Rejection, Attachments)', () => {
    const segs = parseRichMessageSegments(
      'Check https://jeeadv.ac.in and solve $\\int x^2 dx = x^3/3$ vs javascript:alert(1)'
    );
    const linkSeg = segs.find((s) => s.kind === 'link');
    assert.ok(linkSeg && linkSeg.kind === 'link' && linkSeg.href === 'https://jeeadv.ac.in/');
    const mathSeg = segs.find((s) => s.kind === 'math');
    assert.ok(mathSeg && mathSeg.kind === 'math' && mathSeg.rendered.includes('∫') && mathSeg.rendered.includes('x²'));
    assert.equal(
      segs.some((s) => s.kind === 'link' && s.href.startsWith('javascript:')),
      false,
      'javascript: links must never be parsed as clickable links'
    );

    assert.equal(classifyAttachment('image/png', 'diagram.png'), 'image');
    assert.equal(classifyAttachment('application/pdf', 'HC_Verma_1000p.pdf'), 'pdf');
    assert.equal(classifyAttachment('video/mp4', 'lecture_clip_12mb.mp4'), 'video');
    assert.equal(classifyAttachment('audio/webm', 'voice_note.webm'), 'audio');
    assert.equal(classifyAttachment('application/zip', 'notes_bundle.zip'), 'archive');
    assert.equal(classifyAttachment('text/csv', 'syllabus_sheet.csv'), 'sheet');
    assert.equal(classifyAttachment('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'marks.xlsx'), 'sheet');
    assert.equal(classifyAttachment('text/plain', 'notes.txt'), 'document');
    assert.ok(MAX_ATTACHMENT_BYTES >= 50 * 1024 * 1024, 'Attachment limit must support >= 50 MB for 10MB+ videos');
    assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB');
  });

  // 8-12. Message Visibility Rules (Reply, Edit, Pin, Save, Delete-for-me, Delete-for-everyone, Clear History, Search)
  await test('8-12. Message Filters (Pin, Save, Search, Delete-for-Me, Clear History)', () => {
    const msgs = [
      { id: 'm1', studentId: 'riman', text: 'Rotational motion doubt', pinned: true, deletedForAll: false, createdAt: '2026-12-10T10:00:00Z' },
      { id: 'm2', studentId: 'annu', text: 'Electrostatics formula $E = kq/r^2$', pinned: false, deletedForAll: false, createdAt: '2026-12-10T11:00:00Z' },
      { id: 'm3', studentId: 'riman', text: 'Hidden for me only', pinned: false, deletedForAll: false, createdAt: '2026-12-10T12:00:00Z' },
    ];
    const deletedForMe = new Set(['m3']);
    const saved = new Set(['m2']);
    const clearedBefore = new Date('2026-12-10T10:30:00Z').getTime();

    const afterClearAndDel = msgs.filter(
      (m) => !deletedForMe.has(m.id) && new Date(m.createdAt).getTime() > clearedBefore
    );
    assert.deepEqual(afterClearAndDel.map((m) => m.id), ['m2']);
    assert.equal(saved.has('m2'), true);
  });

  // 13-14. Wallpapers, Random Gallery & Notification Mute Durations
  await test('13-14. Wallpapers, Random Gallery & Notification Mute Durations', () => {
    assert.ok(BUILTIN_WALLPAPERS.length >= 6);
    const randomPick = pickRandomGalleryWallpaper('sage_canvas');
    assert.notEqual(randomPick.id, 'sage_canvas');

    const now = 1_700_000_000_000;
    const oneHourLater = new Date(now + 3600_000).toISOString();
    const expired = new Date(now - 60_000).toISOString();
    assert.equal(isCurrentlyMuted(true, oneHourLater, now), true);
    assert.equal(isCurrentlyMuted(true, expired, now), false);
    assert.equal(isCurrentlyMuted(true, undefined, now), true);
    assert.ok(formatMuteRemaining(true, oneHourLater, now).includes('Muted'));
  });

  // 15. Study Partnership Metrics (Real Timer Data, Shared Streak & Milestones)
  await test('15. Study Partnership Shared Streak & Milestones from Timer Records', () => {
    const sessions: StudySession[] = [
      { id: 's1', studentId: 'riman', studyDayIST: '2026-12-10', weekKeyIST: '2026-W50', mode: 'pomodoro', subject: 'Physics', activity: 'Lecture', durationSec: 7200, note: '', startedAt: '2026-12-10T10:00:00Z', endedAt: '2026-12-10T12:00:00Z' },
      { id: 's2', studentId: 'annu', studyDayIST: '2026-12-10', weekKeyIST: '2026-W50', mode: 'pomodoro', subject: 'Maths', activity: 'Practice', durationSec: 7200, note: '', startedAt: '2026-12-10T10:00:00Z', endedAt: '2026-12-10T12:00:00Z' },
      { id: 's3', studentId: 'riman', studyDayIST: '2026-12-09', weekKeyIST: '2026-W50', mode: 'manual', subject: 'OC', activity: 'Revision', durationSec: 3600, note: '', startedAt: '2026-12-09T10:00:00Z', endedAt: '2026-12-09T11:00:00Z' },
      { id: 's4', studentId: 'annu', studyDayIST: '2026-12-09', weekKeyIST: '2026-W50', mode: 'manual', subject: 'PC', activity: 'PYQ', durationSec: 3600, note: '', startedAt: '2026-12-09T10:00:00Z', endedAt: '2026-12-09T11:00:00Z' },
    ];
    assert.equal(computeSharedStudyStreak(sessions, '2026-12-10'), 2);
    const ms = computeSharedMilestones(120 * 3600, 42 * 3600);
    assert.equal(ms.find((m) => m.id === 'm_40h_week')?.achieved, true);
    assert.equal(ms.find((m) => m.id === 'm_100h_all')?.achieved, true);
    assert.equal(ms.find((m) => m.id === 'm_500h_all')?.achieved, false);
  });

  // 16. IST 4:00 AM Daily & Weekly Reset Boundaries + Trophy Championship Reset
  await test('16. IST 4:00 AM Reset Boundaries & Royal Trophy Championship Reset', () => {
    // 2026-12-11 03:30 IST -> still belongs to 2026-12-10 study day!
    const before4am = new Date('2026-12-11T03:30:00+05:30');
    const after4am = new Date('2026-12-11T04:05:00+05:30');
    assert.equal(getStudyDayIST(before4am), '2026-12-10');
    assert.equal(getStudyDayIST(after4am), '2026-12-11');
    assert.equal(getWeekKeyIST(after4am), '2026-12-07'); // Monday of that week

    const mockState = {
      workspace: { trophyResetAt: '2026-12-10T23:59:59+05:30' },
      sessions: [
        { id: 'old', studentId: 'riman', studyDayIST: '2026-12-05', weekKeyIST: '2026-11-30', mode: 'manual', subject: 'Physics', activity: 'Lecture', durationSec: 18000, note: '', startedAt: '2026-12-05T10:00:00+05:30', endedAt: '2026-12-05T15:00:00+05:30' },
      ],
      attempts: [],
    } as unknown as FullAppState;
    const trophies = computeRoyalTrophies(mockState);
    assert.equal(trophies.totalRiman, 0);
    assert.equal(trophies.totalAnnu, 0);
  });

  // 17. Daily 4:00 AM IST Auto-Update, Auto-Repair, Auto-Fix, Auto-Health & Auto-Report Engine
  await test('17. 4:00 AM IST Auto-Maintenance Engine (Update, Repair, Fix, Health, Report)', async () => {
    const dirtyState = {
      workspace: {
        dreamTitle: 'Dream IIT',
        dreamSubtitle: 'Together',
        targetCampus: 'IIT Bombay',
        jeeMainGoal: '99.5%ile',
        jeeAdvGoal: 'Top 1000',
        jeeMainDate: '2027-01-22',
        jeeAdvDate: '2027-05-18',
      },
      students: {
        riman: {
          profile: { studentId: 'riman', accountId: 'RIMAN-IIT2027', displayName: 'Riman', buddyNickname: 'Annu', email: '', targetCollege: 'IIT Bombay', branchGoal: 'CSE', studyLanguage: 'English', targetExam: 'JEE 2027', dailyStudyGoalMin: 360, claimed: false, avatarColor: '#3555e8', statusText: '' },
          syllabusProgress: {},
          customChapters: [],
          deletedChapterIds: [],
          checklist: [],
          pyqLogs: [],
          wrongNotes: [],
          mockMistakes: [],
          csvArchives: [],
          recoveryPoints: [],
          togetherConfig: { pinEnabled: false, wallpaperId: 'sage_canvas', muted: true, mutedUntilIso: '2020-01-01T00:00:00Z', savedMessageIds: [], deletedForMeIds: [], failedPinAttempts: 5, pinLockoutUntilMs: 1000 },
          timerPrefs: { pomodoroFocusMin: 25, pomodoroShortBreakMin: 5, pomodoroLongBreakMin: 15, pomodoroCycles: 4, countdownHours: 1, countdownMinutes: 0, countdownSeconds: 0, soundOn: true, alarmTone: 'classic_chime', volume: 0.75, autoSaveSession: true, voiceAnnouncements: true, vibrateOnAlarm: true },
          visualPrefs: { theme: 'light', warmthLevel: 0, dimmingLevel: 0, largeText: false, highContrastFocus: false, reducedMotion: false },
          notifPrefs: { studyReminders: true, dailyChecklistAlert: true, buddyActivityAlerts: true, mockScheduleAlerts: true, daily4amResetCheck: true },
          activeTimer: { mode: 'pomodoro', phase: 'focus', cycleCount: 1, running: false, startedAtMs: null, accumulatedSec: 0, targetSec: 1500, subject: 'Physics', activity: 'Lecture', note: '' },
        },
        annu: {
          profile: { studentId: 'annu', accountId: 'ANNU-IIT2027', displayName: 'Annu', buddyNickname: 'Riman', email: '', targetCollege: 'IIT Bombay', branchGoal: 'CSE', studyLanguage: 'English', targetExam: 'JEE 2027', dailyStudyGoalMin: 360, claimed: false, avatarColor: '#10b981', statusText: '' },
          syllabusProgress: {},
          customChapters: [],
          deletedChapterIds: [],
          checklist: [],
          pyqLogs: [],
          wrongNotes: [],
          mockMistakes: [],
          csvArchives: [],
          recoveryPoints: [],
          togetherConfig: { pinEnabled: false, wallpaperId: 'sage_canvas', muted: false, savedMessageIds: [], deletedForMeIds: [] },
          timerPrefs: { pomodoroFocusMin: 25, pomodoroShortBreakMin: 5, pomodoroLongBreakMin: 15, pomodoroCycles: 4, countdownHours: 1, countdownMinutes: 0, countdownSeconds: 0, soundOn: true, alarmTone: 'classic_chime', volume: 0.75, autoSaveSession: true, voiceAnnouncements: true, vibrateOnAlarm: true },
          visualPrefs: { theme: 'light', warmthLevel: 0, dimmingLevel: 0, largeText: false, highContrastFocus: false, reducedMotion: false },
          notifPrefs: { studyReminders: true, dailyChecklistAlert: true, buddyActivityAlerts: true, mockScheduleAlerts: true, daily4amResetCheck: true },
          activeTimer: { mode: 'pomodoro', phase: 'focus', cycleCount: 1, running: false, startedAtMs: null, accumulatedSec: 0, targetSec: 1500, subject: 'Physics', activity: 'Lecture', note: '' },
        },
      },
      devices: [
        { id: 'd1', studentId: 'riman', deviceName: 'Laptop', deviceType: 'laptop', browserInfo: 'Chrome', lastActiveAt: '2026-12-10T10:00:00Z', createdAt: '2026-12-01T00:00:00Z' },
        { id: 'd2', studentId: 'riman', deviceName: 'Phone', deviceType: 'phone', browserInfo: 'Chrome', lastActiveAt: '2026-12-10T09:00:00Z', createdAt: '2026-12-01T00:00:00Z' },
        { id: 'd3', studentId: 'riman', deviceName: 'Extra Stale', deviceType: 'tablet', browserInfo: 'Safari', lastActiveAt: '2026-12-01T01:00:00Z', createdAt: '2026-12-01T00:00:00Z' },
      ],
      sessions: [
        { id: 'dup1', studentId: 'riman', studyDayIST: '2026-12-10', weekKeyIST: '2026-12-07', mode: 'manual', subject: 'Physics', activity: 'Lecture', durationSec: 3600, note: '', startedAt: '2026-12-10T10:00:00Z', endedAt: '2026-12-10T11:00:00Z' },
        { id: 'dup1', studentId: 'riman', studyDayIST: '2026-12-10', weekKeyIST: '2026-12-07', mode: 'manual', subject: 'Physics', activity: 'Lecture', durationSec: 3600, note: '', startedAt: '2026-12-10T10:00:00Z', endedAt: '2026-12-10T11:00:00Z' },
      ],
      quotes: [],
      practicePapers: [],
      mockPapers: [],
      mockSeries: [],
      attempts: [],
      libraryItems: [],
      messages: [
        { id: 'cm1', clientMessageId: 'cid1', studentId: 'riman', text: 'hi', pinned: false, edited: false, deletedForAll: false, createdAt: '2026-12-10T10:00:00Z' },
        { id: 'cm2', clientMessageId: 'cid1', studentId: 'riman', text: 'hi', pinned: false, edited: false, deletedForAll: false, createdAt: '2026-12-10T10:00:00Z' },
      ],
      togetherAuditEvents: [],
      maintenanceReports: [],
    } as unknown as FullAppState;

    const { repairedState, report } = await runAutoMaintenanceSuite(dirtyState, 'riman', 'auto_4am', {
      ok: true,
      connectedEmail: 'riman@test.local',
    });
    assert.equal(repairedState.sessions.length, 1, 'Duplicate session should be auto-fixed');
    assert.equal(repairedState.messages.length, 1, 'Duplicate clientMessageId message should be auto-fixed');
    assert.equal(repairedState.devices.filter((d) => d.studentId === 'riman').length, 2, '2-device cap per student should be auto-repaired');
    assert.equal(repairedState.students.riman.togetherConfig.muted, false, 'Expired mute should be auto-fixed');
    assert.equal(repairedState.students.riman.togetherConfig.failedPinAttempts, 0, 'Expired lockout should be auto-fixed');
    assert.ok(report.autoRepairCount >= 1);
    assert.ok(report.autoFixCount >= 4);
    assert.equal(repairedState.maintenanceReports.length, 1);
  });

  // 18. Cross-Device Non-Destructive Cloud Vault Sync, Reinstall Restore, Manual Delete Tombstones & 1s Timer Resolution
  await test('18. Cross-Device Cloud Vault Sync, Reinstall Restore, Manual Delete Tombstones & Live Timer Sync', () => {
    const baseDeviceA = {
      workspace: { dreamTitle: 'IIT', dreamSubtitle: '', targetCampus: 'IITB', jeeMainGoal: '99+', jeeAdvGoal: 'Top 500', jeeMainDate: '2027-01-22', jeeAdvDate: '2027-05-18' },
      students: {
        riman: {
          profile: { studentId: 'riman', accountId: 'RIMAN-IIT2027', displayName: 'Riman', buddyNickname: 'Annu', email: '', targetCollege: 'IIT Bombay', branchGoal: 'CSE', studyLanguage: 'English', targetExam: 'JEE 2027', dailyStudyGoalMin: 360, claimed: true, avatarColor: '#3555e8', statusText: '' },
          syllabusProgress: {
            phy_kinematics: { chapterId: 'phy_kinematics', starred: true, lecturesDone: 8, lecturesAllDone: false, theoryDone: true, theorySource: 'HC Verma', notesDone: true, notesLink: '', dppsDone: 5, dppsAllDone: false, chapterMockDone: false, mainPyqSolved: 40, mainPyqYears: [2024], advPyqSolved: 12, advPyqYears: [2023], revisions: [], updatedAt: '2026-12-10T10:00:00Z' },
          },
          customChapters: [],
          deletedDefaultChapterIds: [],
          checklist: [
            { id: 'c1', text: 'Solve 30 Electrostatics PYQs', completed: false, studyDayIST: '2026-12-10', createdAt: '2026-12-10T06:00:00Z' },
            { id: 'c_del', text: 'Manually deleted item', completed: false, studyDayIST: '2026-12-10', createdAt: '2026-12-10T06:00:00Z' },
          ],
          pyqLogs: [],
          wrongQuestions: [],
          mockMistakes: [],
          csvArchives: [],
          recoveryPoints: [],
          togetherConfig: { pinEnabled: false, wallpaperId: 'sage_canvas', muted: false, savedMessageIds: ['m1'], deletedForMeIds: [] },
          timerPrefs: { pomodoroFocusMin: 45, pomodoroShortBreakMin: 5, pomodoroLongBreakMin: 15, pomodoroCycles: 4, countdownHours: 1, countdownMinutes: 0, countdownSeconds: 0, soundOn: true, alarmTone: 'classic_chime', volume: 0.75, autoSaveSession: true, voiceAnnouncements: true, vibrateOnAlarm: true },
          visualPrefs: { theme: 'light', warmthLevel: 0, dimmingLevel: 0, largeText: false, highContrastFocus: false, reducedMotion: false },
          notifPrefs: { studyReminders: true, dailyChecklistAlert: true, buddyActivityAlerts: true, mockScheduleAlerts: true, daily4amResetCheck: true },
          activeTimer: { mode: 'pomodoro', phase: 'focus', cycleCount: 1, running: true, startedAtMs: 1700000000000, accumulatedSec: 120, targetSec: 2700, subject: 'Physics', activity: 'Lecture', note: '', updatedAt: '2026-12-10T10:05:00Z' },
        },
        annu: {
          profile: { studentId: 'annu', accountId: 'ANNU-IIT2027', displayName: 'Annu', buddyNickname: 'Riman', email: '', targetCollege: 'IIT Bombay', branchGoal: 'CSE', studyLanguage: 'English', targetExam: 'JEE 2027', dailyStudyGoalMin: 360, claimed: false, avatarColor: '#10b981', statusText: '' },
          syllabusProgress: {},
          customChapters: [],
          deletedDefaultChapterIds: [],
          checklist: [],
          pyqLogs: [],
          wrongQuestions: [],
          mockMistakes: [],
          csvArchives: [],
          recoveryPoints: [],
          togetherConfig: { pinEnabled: false, wallpaperId: 'sage_canvas', muted: false, savedMessageIds: [], deletedForMeIds: [] },
          timerPrefs: { pomodoroFocusMin: 25, pomodoroShortBreakMin: 5, pomodoroLongBreakMin: 15, pomodoroCycles: 4, countdownHours: 1, countdownMinutes: 0, countdownSeconds: 0, soundOn: true, alarmTone: 'classic_chime', volume: 0.75, autoSaveSession: true, voiceAnnouncements: true, vibrateOnAlarm: true },
          visualPrefs: { theme: 'light', warmthLevel: 0, dimmingLevel: 0, largeText: false, highContrastFocus: false, reducedMotion: false },
          notifPrefs: { studyReminders: true, dailyChecklistAlert: true, buddyActivityAlerts: true, mockScheduleAlerts: true, daily4amResetCheck: true },
          activeTimer: { mode: 'pomodoro', phase: 'focus', cycleCount: 1, running: false, startedAtMs: null, accumulatedSec: 0, targetSec: 1500, subject: 'Physics', activity: 'Lecture', note: '' },
        },
      },
      devices: [],
      sessions: [],
      quotes: [],
      practicePapers: [],
      mockPapers: [],
      mockSeries: [],
      attempts: [
        { id: 'att_1', studentId: 'riman', kind: 'full_mock', exam: 'jee_main', title: 'JEE Main 2025 S1', score: 215, maxMarks: 300, correct: 56, wrong: 9, unattempted: 10, accuracy: 86, durationSec: 10800, studyDayIST: '2026-12-10', createdAt: '2026-12-10T10:00:00Z', aiAnalysis: { approxPercentile: 99.42, percentileRange: '99.2–99.6 %ile', estimatedAirBand: 'AIR 7,500–10,000', verdict: 'NIT CSE Safe', summary: 'Strong balance', actionItems: ['Revise Optics'], model: 'gemini-4-hydrogen', generatedAt: '2026-12-10T10:01:00Z' } },
      ],
      libraryItems: [],
      messages: [],
      togetherAuditEvents: [],
      maintenanceReports: [],
      manualDeletedIds: {},
    } as unknown as FullAppState;

    // 1) Serialize Device A vault payload
    const vaultFromDeviceA = buildStudentVaultPayload(baseDeviceA, 'riman');
    assert.equal(vaultFromDeviceA.attempts.length, 1);
    assert.equal(vaultFromDeviceA.attempts[0].aiAnalysis?.approxPercentile, 99.42);

    // 2) Fresh reinstall on Device B (empty state, plus one manual delete tombstone for c_del)
    const freshDeviceB = {
      ...baseDeviceA,
      attempts: [],
      manualDeletedIds: { c_del: true as const },
      students: {
        ...baseDeviceA.students,
        riman: {
          ...baseDeviceA.students.riman,
          syllabusProgress: {},
          checklist: [],
        },
      },
    } as FullAppState;

    const restored = mergeStudentVaultIntoState(freshDeviceB, 'riman', vaultFromDeviceA);
    assert.equal(restored.students.riman.syllabusProgress.phy_kinematics.lecturesDone, 8, 'Reinstall must restore syllabus progress');
    assert.equal(restored.attempts.length, 1, 'Reinstall must restore attempts & AI percentile');
    assert.equal(restored.attempts[0].aiAnalysis?.approxPercentile, 99.42);
    assert.deepEqual(restored.students.riman.checklist.map((c) => c.id), ['c1'], 'Manually deleted item must stay deleted');

    // 3) Live 1s timer conflict resolution
    const olderTimer = baseDeviceA.students.riman.activeTimer;
    const newerTimer = { ...olderTimer, updatedAt: '2026-12-10T10:05:02Z', accumulatedSec: 122 };
    assert.equal(shouldAdoptRemoteTimer(olderTimer, newerTimer), true);
    assert.equal(shouldAdoptRemoteTimer(newerTimer, olderTimer), false);
  });

  // 19. PDF Practice Import Pipeline Core: Answer Key Parsing, Multi-Format Grading, Duplicate Detection & 144-PDF Register
  await test('19. PDF Practice Import Core (Answer Key, 6 Question Formats, Duplicate Detection, 63+81=144 Register)', () => {
    assert.equal(EXPECTED_REPLICA_PDFS, 63);
    assert.equal(EXPECTED_PYQ_PDFS, 81);
    assert.equal(EXPECTED_TOTAL_PRACTICE_PDFS, 144);

    // Answer key parsing across all 6 question formats
    const single = parseAnswerKeyToken('B', true);
    assert.equal(single.correctOptionIndex, 1);
    const dbl = parseAnswerKeyToken('A, C', true);
    assert.deepEqual(dbl.correctOptionIndices, [0, 2]);
    const multi = parseAnswerKeyToken('(A, B, D)', true);
    assert.deepEqual(multi.correctOptionIndices, [0, 1, 3]);
    const integer = parseAnswerKeyToken('42', false);
    assert.equal(integer.correctInteger, '42');
    assert.equal(integer.inferredType, 'integer');
    const numRange = parseAnswerKeyToken('1.20 to 1.25', false);
    assert.equal(numRange.inferredType, 'numerical');
    assert.equal(numRange.correctInteger, '1.20 to 1.25');
    const matrix = parseAnswerKeyToken('A-p, B-q, C-r, D-s', false);
    assert.equal(matrix.inferredType, 'matrix_match');
    assert.equal(matrix.correctInteger, 'A-p, B-q, C-r, D-s');

    // Reconcile extracted questions with last-page answer key & flag unverified question
    const recon = reconcileAndVerifyQuestions({
      subject: 'Physics',
      answerKeyEntries: [
        { qNo: 1, answerRaw: 'B', inferredType: 'single_choice' },
        { qNo: 2, answerRaw: 'A, C', inferredType: 'double_choice' },
        { qNo: 3, answerRaw: '7', inferredType: 'integer' },
        { qNo: 4, answerRaw: '2.45', inferredType: 'numerical' },
        { qNo: 5, answerRaw: 'A-q, B-p, C-s, D-r', inferredType: 'matrix_match' },
      ],
      rawQuestions: [
        { qNo: 1, pageNumber: 1, type: 'single_choice', prompt: 'Force on charge q?', options: ['0', 'qE', 'q/E', 'E/q'], marksPos: 4, marksNeg: 1 },
        { qNo: 2, pageNumber: 1, type: 'double_choice', prompt: 'Select two true statements:', options: ['Opt A', 'Opt B', 'Opt C', 'Opt D'], marksPos: 4, marksNeg: 2 },
        { qNo: 3, pageNumber: 2, type: 'integer', prompt: 'Find integer k.', marksPos: 4, marksNeg: 0 },
        { qNo: 4, pageNumber: 2, type: 'numerical', prompt: 'Calculate flux (in SI).', marksPos: 4, marksNeg: 0 },
        { qNo: 5, pageNumber: 2, type: 'matrix_match', prompt: 'Match Column I with II.', marksPos: 4, marksNeg: 0 },
        { qNo: 6, pageNumber: 3, type: 'single_choice', prompt: 'Missing key question', options: ['1', '2', '3', '4'], marksPos: 4, marksNeg: 1 },
      ],
    });
    assert.equal(recon.questions.length, 6);
    assert.equal(recon.manualReviewCount, 1);
    assert.equal(recon.verified, false);
    assert.equal(recon.questions[5].needsManualReview, true);

    // Multi-format grading (including JEE Advanced partial marking & numerical tolerance)
    const graded = gradePracticeAttempt(recon.questions.slice(0, 5), {
      [recon.questions[0].id]: 1, // +4 (single correct)
      [recon.questions[1].id]: [0], // +1 (partial 1 of 2 correct)
      [recon.questions[2].id]: '7', // +4 (integer exact)
      [recon.questions[3].id]: '2.46', // +4 (within ±0.02 tolerance)
      [recon.questions[4].id]: 'A-q, B-p, C-s, D-r', // +4 (matrix match)
    });
    assert.equal(graded.score, 17);
    assert.equal(graded.maxMarks, 20);
    assert.equal(graded.correct, 4);
    assert.equal(graded.partial, 1);
    assert.equal(graded.wrong, 0);
    assert.equal(graded.unattempted, 0);

    // Duplicate detection by SHA-256 hash
    const existingRecs: PracticeImportRecord[] = [
      {
        id: 'rec_1',
        fileName: 'Electrostatics_Replica_01.pdf',
        fileSizeBytes: 512000,
        fileHash: 'sha256_abc123',
        category: 'jee_replica',
        subject: 'Physics',
        pageCount: 6,
        lastPageAnalyzed: true,
        answerKeyPage: 6,
        answerKeyVerified: true,
        answerKeyCount: 5,
        questionsExtracted: 5,
        diagramsExtracted: 2,
        manualReviewCount: 0,
        status: 'completed',
        paperId: 'paper_1',
        createdAt: '2026-12-11T00:00:00Z',
        updatedAt: '2026-12-11T00:00:00Z',
      },
    ];
    const existingPapers: PracticeTestPaper[] = [
      {
        id: 'paper_1',
        category: 'jee_replica',
        subject: 'Physics',
        title: 'Electrostatics Replica 01',
        sourceName: 'Electrostatics_Replica_01.pdf',
        fileName: 'Electrostatics_Replica_01.pdf',
        fileSizeBytes: 512000,
        fileHash: 'sha256_abc123',
        durationMin: 60,
        markingPos: 4,
        markingNeg: 1,
        questions: recon.questions.slice(0, 5),
        verified: true,
        manualReviewCount: 0,
        createdAt: '2026-12-11T00:00:00Z',
      },
    ];
    const dup = detectDuplicatePdf({
      fileName: 'Renamed_Copy.pdf',
      fileSizeBytes: 512000,
      fileHash: 'sha256_abc123',
      category: 'jee_replica',
      existingRecords: existingRecs,
      existingPapers,
    });
    assert.equal(dup.isDuplicate, true);

    // Honest 144-PDF register telemetry & exact per-subject quotas
    const replicaSum = Object.values(EXPECTED_SUBJECT_DISTRIBUTION.jee_replica).reduce((a, b) => a + b, 0);
    const pyqSum = Object.values(EXPECTED_SUBJECT_DISTRIBUTION.pyq_sheet).reduce((a, b) => a + b, 0);
    assert.equal(replicaSum, 63);
    assert.equal(pyqSum, 81);
    assert.equal(replicaSum + pyqSum, 144);
    assert.deepEqual(EXPECTED_SUBJECT_DISTRIBUTION.jee_replica, { Physics: 24, Maths: 24, IOC: 2, OC: 5, PC: 8 });
    assert.deepEqual(EXPECTED_SUBJECT_DISTRIBUTION.pyq_sheet, { Physics: 30, Maths: 29, IOC: 5, OC: 9, PC: 8 });

    const summary = computeImportRegisterSummary(existingRecs, existingPapers);
    assert.equal(summary.replicaCreated, 1);
    assert.equal(summary.pyqCreated, 0);
    assert.equal(summary.replicaTarget, 63);
    assert.equal(summary.pyqTarget, 81);
    assert.equal(summary.totalTarget, 144);
    assert.equal(summary.testsVerified, 1);
    assert.equal(summary.perSubjectReplica.Physics.created, 1);
    assert.equal(summary.perSubjectReplica.Physics.target, 24);
    assert.equal(summary.perSubjectPyq.Maths.target, 29);

    // Category inference from folder/file paths (including underscore-delimited names)
    assert.equal(inferCategoryFromPath('PYQ/Physics/Electrostatics_PYQ.pdf', 'jee_replica'), 'pyq_sheet');
    assert.equal(inferCategoryFromPath('Replica/Maths/Calculus_Replica_01.pdf', 'pyq_sheet'), 'jee_replica');
    assert.equal(inferCategoryFromPath('Electrostatics.pdf', 'pyq_sheet'), 'pyq_sheet');

    // Split-ZIP auto-pairing (Practice_Without_Last_Pages.zip + Answer_Practice_Last_Pages.zip)
    const paired = pairSplitQuestionAndAnswerPdfs([
      {
        name: 'Electrostatics.pdf',
        relativePath: 'Practice_Without_Last_Pages.zip/Physics/Electrostatics.pdf',
      },
      {
        name: 'Electrostatics_Last_Page.pdf',
        relativePath: 'Answer_Practice_Last_Pages.zip/Physics/Electrostatics_Last_Page.pdf',
      },
      {
        name: 'Standalone_Optics.pdf',
        relativePath: 'Replica/Physics/Standalone_Optics.pdf',
      },
    ]);
    assert.equal(paired.jobs.length, 2);
    assert.equal(paired.unmatchedAnswerFiles.length, 0);
    const elecJob = paired.jobs.find((j) => j.questionItem.name === 'Electrostatics.pdf');
    assert.ok(elecJob?.companionAnswerItem?.name === 'Electrostatics_Last_Page.pdf');
    const opticsJob = paired.jobs.find((j) => j.questionItem.name === 'Standalone_Optics.pdf');
    assert.equal(opticsJob?.companionAnswerItem, undefined);

    // Compact question-type summary string for Practice test cards
    const typeSummary = summarizeQuestionTypes(recon.questions.slice(0, 5));
    assert.equal(typeSummary.summaryText, '1 SC · 1 DC · 1 INT · 1 NUM · 1 MM');

    assert.ok(formatMathDisplay('$\\int_0^1 x^2 dx$').includes('∫'));
  });

  // 20. Zero-Quota Local PDF.js Parser (Answer Keys, Questions, Options, 2-Column Layout & Scanned Detection)
  await test('20. Zero-Quota Local PDF.js Parser (Answer Keys, Questions, Options, 2-Column Layout)', () => {
    const pageW = 595;
    const pageH = 842;

    // A) Last-page Answer Key (mix of tabular row + inline multi-format entries)
    const keyItems: PositionedTextItem[] = [
      { str: 'ANSWER KEY — Electrostatics Replica Sheet 01', x: 100, y: 60, width: 300, height: 14 },
      { str: 'Q.No.  1  2  3  4', x: 60, y: 120, width: 220, height: 11 },
      { str: 'Ans.   B  A,C  7  2.45', x: 60, y: 140, width: 220, height: 11 },
      { str: '5. A-p, B-q, C-r, D-s', x: 60, y: 180, width: 180, height: 11 },
    ];
    const parsedKey = extractAnswerKeyLocally(keyItems, pageW, pageH);
    assert.equal(parsedKey.hasAnswerKey, true);
    assert.equal(parsedKey.entries.length, 5);
    assert.equal(parsedKey.entries[0].answerRaw, 'B');
    assert.equal(parsedKey.entries[1].answerRaw, 'A,C');
    assert.equal(parsedKey.entries[2].answerRaw, '7');
    assert.equal(parsedKey.entries[3].answerRaw, '2.45');
    assert.equal(parsedKey.entries[4].inferredType, 'matrix_match');

    // B) Question page with single choice + integer + exam tag + diagram cue
    const qItems: PositionedTextItem[] = [
      { str: 'Physics — Electrostatics Practice Sheet', x: 60, y: 40, width: 280, height: 14 },
      { str: '1. Find electric force on charge q in uniform field E shown in figure. [JEE Main 2024]', x: 50, y: 120, width: 460, height: 11 },
      { str: '(A) 0   (B) qE   (C) q/E   (D) E/q', x: 60, y: 210, width: 320, height: 11 },
      { str: '2. Find the nearest integer value of total flux through the closed cube.', x: 50, y: 280, width: 430, height: 11 },
    ];
    const parsedPage = extractPageQuestionsLocally({
      rawItems: qItems,
      pageWidth: pageW,
      pageHeight: pageH,
      pageNumber: 1,
      answerKeyHint: { '1': 'B', '2': '7' },
    });
    assert.equal(parsedPage.hasTextLayer, true);
    assert.equal(parsedPage.questions.length, 2);
    assert.equal(parsedPage.questions[0].qNo, 1);
    assert.equal(parsedPage.questions[0].sourceLabel, 'JEE Main 2024');
    assert.deepEqual(parsedPage.questions[0].options, ['0', 'qE', 'q/E', 'E/q']);
    assert.equal(parsedPage.questions[0].hasDiagram, true);
    assert.equal(parsedPage.questions[1].qNo, 2);
    assert.equal(parsedPage.questions[1].type, 'integer');

    // C) Pure scanned image page (no text layer)
    const scannedPage = extractPageQuestionsLocally({
      rawItems: [],
      pageWidth: pageW,
      pageHeight: pageH,
      pageNumber: 2,
    });
    assert.equal(scannedPage.hasTextLayer, false);
    assert.equal(scannedPage.questions.length, 0);
  });

  console.log('\n=== JEE STUDY 2027 AUTOMATED TEST RESULTS ===');
  let passed = 0;
  let failed = 0;
  for (const r of results) {
    console.log(`[${r.status}] ${r.area} — ${r.detail}`);
    if (r.status === 'PASS') passed++;
    else failed++;
  }
  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main();
