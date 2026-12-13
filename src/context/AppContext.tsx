import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ActiveTimerState,
  AiPercentileAnalysis,
  ChapterProgress,
  ChatMessage,
  DailyChecklistItem,
  DailyQuote,
  DeepLinkIntent,
  DeviceRecord,
  FullAppState,
  LibraryItem,
  MaintenanceReport,
  MockMistakeEntry,
  MockPaperDef,
  MockSeriesItem,
  MonthlyCsvArchive,
  NavSection,
  NotificationPreferences,
  PracticeImportRecord,
  PracticeTestPaper,
  PyqYearLog,
  RecoveryPoint,
  StudentId,
  StudentProfile,
  StudentWorkspaceData,
  StudySession,
  SyllabusChapterDef,
  TestAttempt,
  TimerPreferences,
  TogetherAuditEvent,
  TogetherPersonalConfig,
  VisualPreferences,
  WorkspaceConfig,
  WrongQuestionNote,
} from '../types';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogleCloud,
  signOutGoogleCloud,
  testFirestoreConnection,
  WORKSPACE_ID,
} from '../lib/firebase';
import {
  generateRecoveryKey,
  generateSixDigitCode,
  hashSecretPBKDF2,
  sha256Hex,
  verifySecretPBKDF2,
} from '../lib/crypto';
import { buildCombinedMonthlyRecordCsv, computeMonthlyDailyRecord } from '../lib/analytics';
import { getStudyDayIST, getWeekKeyIST } from '../lib/istTime';
import { runAutoMaintenanceSuite } from '../lib/maintenanceEngine';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { idbDeleteKey, idbGetJson, idbSetJson } from '../lib/persistentStore';
import {
  buildStudentVaultPayload,
  CloudVaultPayload,
  mergeStudentVaultIntoState,
  shouldAdoptRemoteTimer,
} from '../lib/cloudVaultSync';
import { detectUrlAppIdentity, sendDeviceNotification } from '../lib/appIdentity';

const APP_IDENTITY_NS = typeof window !== 'undefined' ? detectUrlAppIdentity() : 'shared';
const LOCAL_STATE_KEY = 'jee_study_2027_workspace_v1';
const LOCAL_SESSION_KEY = APP_IDENTITY_NS === 'shared' ? 'jee_study_2027_session_v1' : `jee_study_2027_session_${APP_IDENTITY_NS}_v1`;
const IDB_STATE_KEY = 'durable_workspace_state_v1';
const IDB_SESSION_KEY = `durable_session_${APP_IDENTITY_NS}_v1`;
const DEVICE_ID_KEY = 'jee_study_2027_device_id';
const DEC_2026_CSV_MIGRATION_KEY = 'jee_study_2027_csv_2026_12_applied_v1';
const SYNC_CHANNEL_NAME = 'jee2027_live_sync_v1';

const SEEDED_DEC_2026_CSV = `Date,Physics (Riman),Physics (SB),Maths (Riman),Maths (SB),IOC (Riman),IOC (SB),OC (Riman),OC (SB),PC (Riman),PC (SB),Mock Test (Riman),Mock Test (SB),Daily Total (Riman),Daily Total (SB)
"1 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"2 Dec",0.01,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.01,0.00
"3 Dec",0.00,6.77,0.00,0.00,0.00,0.00,1.67,0.00,0.00,0.00,0.00,0.00,1.67,6.77
"4 Dec",0.00,6.00,0.00,0.00,0.00,0.00,1.50,0.00,0.00,0.00,0.00,0.00,1.50,6.00
"5 Dec",0.00,0.00,0.28,0.00,0.00,0.00,2.00,0.00,0.00,0.00,0.00,0.00,2.28,0.00
"6 Dec",0.00,0.00,2.78,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,2.78,0.00
"7 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"8 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"9 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,1.70,0.00,0.00,0.00,1.70,0.00
"10 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"11 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"12 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"13 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"14 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"15 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"16 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"17 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"18 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"19 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"20 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"21 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"22 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"23 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"24 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"25 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"26 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"27 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"28 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"29 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"30 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00
"31 Dec",0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00`;

function makeSeededDec2026Sessions(): StudySession[] {
  const entries: Array<{
    id: string;
    studentId: StudentId;
    day: string;
    subject: StudySession['subject'];
    hours: number;
  }> = [
    { id: 'csv_2026_12_02_riman_phy', studentId: 'riman', day: '2026-12-02', subject: 'Physics', hours: 0.01 },
    { id: 'csv_2026_12_03_annu_phy', studentId: 'annu', day: '2026-12-03', subject: 'Physics', hours: 6.77 },
    { id: 'csv_2026_12_03_riman_oc', studentId: 'riman', day: '2026-12-03', subject: 'OC', hours: 1.67 },
    { id: 'csv_2026_12_04_annu_phy', studentId: 'annu', day: '2026-12-04', subject: 'Physics', hours: 6.0 },
    { id: 'csv_2026_12_04_riman_oc', studentId: 'riman', day: '2026-12-04', subject: 'OC', hours: 1.5 },
    { id: 'csv_2026_12_05_riman_math', studentId: 'riman', day: '2026-12-05', subject: 'Maths', hours: 0.28 },
    { id: 'csv_2026_12_05_riman_oc', studentId: 'riman', day: '2026-12-05', subject: 'OC', hours: 2.0 },
    { id: 'csv_2026_12_06_riman_math', studentId: 'riman', day: '2026-12-06', subject: 'Maths', hours: 2.78 },
    { id: 'csv_2026_12_09_riman_pc', studentId: 'riman', day: '2026-12-09', subject: 'PC', hours: 1.7 },
  ];

  return entries.map((e) => {
    const [y, m, d] = e.day.split('-').map(Number);
    const weekKeyIST = getWeekKeyIST(new Date(y, m - 1, d, 12, 0, 0));
    const durationSec = Math.round(e.hours * 3600);
    const iso = `${e.day}T18:00:00+05:30`;
    return {
      id: e.id,
      studentId: e.studentId,
      studyDayIST: e.day,
      weekKeyIST,
      mode: 'manual',
      subject: e.subject,
      activity: 'Lecture',
      durationSec,
      note: 'Imported from December 2026 Daily Record CSV',
      startedAt: iso,
      endedAt: iso,
    };
  });
}

function makeSeededDec2026Archive(studentId: StudentId): MonthlyCsvArchive {
  return {
    id: `csv_archive_2026_12_${studentId}`,
    studentId,
    monthKey: '2026-12',
    label: 'December 2026 (22.7h)',
    csvContent: SEEDED_DEC_2026_CSV,
    createdAt: '2026-12-10T21:00:00+05:30',
  };
}

function getOrCreateLocalDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const next = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(DEVICE_ID_KEY, next);
    return next;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

export function detectDeviceDefaults(): { deviceName: string; deviceType: DeviceRecord['deviceType']; browserInfo: string } {
  if (typeof navigator === 'undefined') {
    return { deviceName: 'Study Workstation', deviceType: 'laptop', browserInfo: 'Browser' };
  }
  const ua = navigator.userAgent;
  const isPhone = /iphone|android.*mobile|mobile/i.test(ua);
  const isTablet = /ipad|tablet/i.test(ua);
  const browser = /edg/i.test(ua)
    ? 'Edge'
    : /chrome/i.test(ua)
    ? 'Chrome'
    : /safari/i.test(ua)
    ? 'Safari'
    : /firefox/i.test(ua)
    ? 'Firefox'
    : 'Browser';
  const os = /mac/i.test(ua)
    ? 'Mac'
    : /win/i.test(ua)
    ? 'Windows'
    : /android/i.test(ua)
    ? 'Android'
    : /iphone|ipad/i.test(ua)
    ? 'iOS'
    : 'Linux';

  return {
    deviceName: isPhone ? `${os} Phone` : isTablet ? `${os} Tablet` : `${os} Laptop`,
    deviceType: isPhone ? 'phone' : isTablet ? 'tablet' : 'laptop',
    browserInfo: `${browser} on ${os}`,
  };
}

function createDefaultTimerPrefs(): TimerPreferences {
  return {
    pomodoroFocusMin: 25,
    pomodoroShortBreakMin: 5,
    pomodoroLongBreakMin: 15,
    pomodoroCycles: 4,
    countdownHours: 1,
    countdownMinutes: 0,
    countdownSeconds: 0,
    autoSaveSession: true,
    soundOn: true,
    alarmTone: 'classic_chime',
    volume: 0.75,
    voiceAnnouncements: true,
    vibrateOnAlarm: true,
  };
}

function createDefaultVisualPrefs(): VisualPreferences {
  return {
    theme: 'light',
    warmthLevel: 35,
    dimmingLevel: 0,
    largeText: false,
    highContrastFocus: false,
    reducedMotion: false,
  };
}

function createDefaultNotifPrefs(): NotificationPreferences {
  return {
    studyReminders: true,
    dailyChecklistAlert: true,
    buddyActivityAlerts: true,
    mockScheduleAlerts: true,
    daily4amResetCheck: true,
  };
}

function createDefaultActiveTimer(): ActiveTimerState {
  return {
    running: false,
    mode: 'pomodoro',
    phase: 'focus',
    cycleCount: 1,
    subject: 'Physics',
    chapterId: '',
    chapterName: '',
    activity: 'Lecture',
    note: '',
    startedAtMs: null,
    accumulatedSec: 0,
    targetSec: 25 * 60,
    updatedAt: new Date().toISOString(),
  };
}

function createDefaultStudent(studentId: StudentId): StudentWorkspaceData {
  const isRiman = studentId === 'riman';
  return {
    profile: {
      studentId,
      accountId: isRiman ? 'RIMAN-IIT2027' : 'ANNU-IIT2027',
      displayName: isRiman ? 'Riman' : 'Annu',
      buddyNickname: 'Study Buddy',
      email: isRiman ? 'riman@jeestudy2027.app' : 'annu@jeestudy2027.app',
      targetCollege: 'IIT Bombay',
      branchGoal: 'Computer Science & Engineering',
      studyLanguage: 'English',
      targetExam: 'JEE Main & Advanced 2027',
      prepLevel: 'Class 12 / Dropper',
      dailyStudyGoalMin: 360,
      weeklyStudyGoalMin: 2520,
      defaultTimerMin: 25,
      statusText: 'Focused on JEE 2027',
      avatarColor: isRiman ? '#3555e8' : '#3555e8',
      claimed: false,
    },
    syllabusProgress: {},
    customChapters: [],
    deletedDefaultChapterIds: [],
    checklist: [],
    pyqLogs: [],
    wrongQuestions: [],
    mockMistakes: [],
    csvArchives: [makeSeededDec2026Archive(studentId)],
    togetherConfig: {
      pinEnabled: false,
      autoLockMinutes: 15,
      hidePreviews: false,
      biometricEnabled: false,
      failedPinAttempts: 0,
      wallpaperId: 'sage_canvas',
      randomGalleryEnabled: false,
      muted: false,
      mutedUntilIso: null,
      savedMessageIds: [],
      deletedForMeIds: [],
      shareActivityWithBuddy: {
        showOnline: true,
        showCurrentTimer: true,
        showTodayHours: true,
        showGoalProgress: true,
        showStreak: true,
      },
    },
    timerPrefs: createDefaultTimerPrefs(),
    visualPrefs: createDefaultVisualPrefs(),
    notifPrefs: createDefaultNotifPrefs(),
    activeTimer: createDefaultActiveTimer(),
    recoveryPoints: [],
  };
}

export function createInitialAppState(): FullAppState {
  return {
    workspace: {
      dreamTitle: 'IIT 2027 — Our Shared Engineering Dream',
      dreamSubtitle: 'JEE Main 99+ Percentile · JEE Advanced Top Rank · Built together, earned fairly.',
      targetCampus: 'IIT Bombay',
      jeeMainGoal: '99+ Percentile',
      jeeAdvGoal: 'Top Rank',
      jeeMainDate: '2027-01-22T09:00:00+05:30',
      jeeAdvDate: '2027-05-18T09:00:00+05:30',
      trophyResetAt: '2026-12-10T23:59:59+05:30',
      sharedDailyGoalMin: 720,
      sharedWeeklyGoalMin: 5040,
    },
    students: {
      riman: createDefaultStudent('riman'),
      annu: createDefaultStudent('annu'),
    },
    devices: [],
    sessions: makeSeededDec2026Sessions(),
    quotes: [],
    practicePapers: [],
    practiceImportRecords: [],
    mockPapers: [],
    mockSeries: [],
    attempts: [],
    libraryItems: [],
    messages: [],
    togetherAuditEvents: [],
    maintenanceReports: [],
  };
}

function loadLocalState(): FullAppState {
  const base = createInitialAppState();
  try {
    const raw = localStorage.getItem(LOCAL_STATE_KEY);
    if (!raw) {
      localStorage.setItem(DEC_2026_CSV_MIGRATION_KEY, 'v2_merged');
      return base;
    }
    const parsed = JSON.parse(raw) as Partial<FullAppState>;
    const merged: FullAppState = {
      ...base,
      ...parsed,
      workspace: { ...base.workspace, ...(parsed.workspace || {}) },
      students: {
        riman: {
          ...base.students.riman,
          ...(parsed.students?.riman || {}),
          profile: { ...base.students.riman.profile, ...(parsed.students?.riman?.profile || {}) },
          togetherConfig: {
            ...base.students.riman.togetherConfig,
            ...(parsed.students?.riman?.togetherConfig || {}),
            shareActivityWithBuddy: {
              ...base.students.riman.togetherConfig.shareActivityWithBuddy!,
              ...(parsed.students?.riman?.togetherConfig?.shareActivityWithBuddy || {}),
            },
          },
          timerPrefs: { ...base.students.riman.timerPrefs, ...(parsed.students?.riman?.timerPrefs || {}) },
          visualPrefs: { ...base.students.riman.visualPrefs, ...(parsed.students?.riman?.visualPrefs || {}) },
          notifPrefs: { ...base.students.riman.notifPrefs, ...(parsed.students?.riman?.notifPrefs || {}) },
          activeTimer: { ...base.students.riman.activeTimer, ...(parsed.students?.riman?.activeTimer || {}) },
        },
        annu: {
          ...base.students.annu,
          ...(parsed.students?.annu || {}),
          profile: { ...base.students.annu.profile, ...(parsed.students?.annu?.profile || {}) },
          togetherConfig: {
            ...base.students.annu.togetherConfig,
            ...(parsed.students?.annu?.togetherConfig || {}),
            shareActivityWithBuddy: {
              ...base.students.annu.togetherConfig.shareActivityWithBuddy!,
              ...(parsed.students?.annu?.togetherConfig?.shareActivityWithBuddy || {}),
            },
          },
          timerPrefs: { ...base.students.annu.timerPrefs, ...(parsed.students?.annu?.timerPrefs || {}) },
          visualPrefs: { ...base.students.annu.visualPrefs, ...(parsed.students?.annu?.visualPrefs || {}) },
          notifPrefs: { ...base.students.annu.notifPrefs, ...(parsed.students?.annu?.notifPrefs || {}) },
          activeTimer: { ...base.students.annu.activeTimer, ...(parsed.students?.annu?.activeTimer || {}) },
        },
      },
      devices: parsed.devices || [],
      sessions: parsed.sessions || [],
      quotes: parsed.quotes || [],
      practicePapers: parsed.practicePapers || [],
      practiceImportRecords: parsed.practiceImportRecords || [],
      mockPapers: parsed.mockPapers || [],
      mockSeries: parsed.mockSeries || [],
      attempts: parsed.attempts || [],
      libraryItems: parsed.libraryItems || [],
      messages: parsed.messages || [],
      togetherAuditEvents: parsed.togetherAuditEvents || [],
      maintenanceReports: parsed.maintenanceReports || [],
      lastAutoMaintenanceDayIST: parsed.lastAutoMaintenanceDayIST,
    };

    // Merge old sessions with attached sui_a421ec19.csv cleanly without wiping previous user sessions
    if (localStorage.getItem(DEC_2026_CSV_MIGRATION_KEY) !== 'v2_merged') {
      const seeded = makeSeededDec2026Sessions();
      const existingIds = new Set(merged.sessions.map((s) => s.id));
      const added = seeded.filter((s) => !existingIds.has(s.id));
      merged.sessions = [...merged.sessions, ...added];

      // Rebuild merged December 2026 CSV archive reflecting combined old + new data
      const rRec = computeMonthlyDailyRecord(merged.sessions, 'riman', '2026-12');
      const sbRec = computeMonthlyDailyRecord(merged.sessions, 'annu', '2026-12');
      const combinedCsv = buildCombinedMonthlyRecordCsv(rRec.rows, sbRec.rows);
      const totalH = (rRec.totals.totalSec + sbRec.totals.totalSec) / 3600;
      (['riman', 'annu'] as StudentId[]).forEach((sid) => {
        const others = (merged.students[sid].csvArchives || []).filter((a) => a.monthKey !== '2026-12');
        merged.students[sid].csvArchives = [
          {
            id: `csv_archive_2026_12_${sid}`,
            studentId: sid,
            monthKey: '2026-12',
            label: `December 2026 (${totalH.toFixed(1)}h)`,
            csvContent: combinedCsv,
            createdAt: new Date().toISOString(),
          },
          ...others,
        ];
      });
      // Reset trophy championship cleanly on this migration
      merged.workspace.trophyResetAt = '2026-12-10T23:59:59+05:30';
      localStorage.setItem(DEC_2026_CSV_MIGRATION_KEY, 'v2_merged');
    }
    return merged;
  } catch {
    return base;
  }
}

interface AuthSessionInfo {
  studentId: StudentId;
  deviceId: string;
  rememberDevice: boolean;
  signedInAt: string;
}

export interface SyncStatusInfo {
  isOnline: boolean;
  firebaseReachable: boolean;
  cloudConnected: boolean;
  firebaseUserEmail: string | null;
  lastSyncedAt: string | null;
  pendingWrites: number;
  syncError: string | null;
}

interface AppContextValue {
  state: FullAppState;
  currentStudentId: StudentId | null;
  buddyStudentId: StudentId | null;
  currentStudent: StudentWorkspaceData | null;
  buddyStudent: StudentWorkspaceData | null;
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  deepLink: DeepLinkIntent | null;
  navigateWithContext: (intent: DeepLinkIntent) => void;
  clearDeepLink: () => void;
  currentDeviceId: string;
  syncStatus: SyncStatusInfo;
  toast: { message: string; type: 'info' | 'success' | 'error' } | null;
  showToast: (message: string, type?: 'info' | 'success' | 'error') => void;

  // Auth & Device Management
  claimStudentAccount: (params: {
    studentId: StudentId;
    password: string;
    email?: string;
    deviceName: string;
    rememberDevice: boolean;
  }) => Promise<{ ok: boolean; recoveryKey?: string; error?: string; deviceLimitHit?: boolean }>;
  signInStudent: (params: {
    identifier: string; // 'riman' | 'annu' | accountId | email
    password: string;
    deviceName: string;
    rememberDevice: boolean;
    replaceDeviceId?: string;
  }) => Promise<{ ok: boolean; error?: string; deviceLimitHit?: boolean; studentId?: StudentId }>;
  connectGoogleCloudSync: (targetStudentId?: StudentId, deviceName?: string) => Promise<{ ok: boolean; error?: string }>;
  disconnectGoogleCloudSync: () => Promise<void>;
  signOut: () => void;
  recoverPasswordWithKey: (studentId: StudentId, recoveryKey: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  recoverPasswordWithBuddyCode: (studentId: StudentId, code: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  generateBuddyResetCode: () => string | null;
  regenerateRecoveryKey: () => Promise<string | null>;
  updatePassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  removeDevice: (deviceId: string) => void;
  removeOtherDevices: () => void;

  // Workspace & Dashboard
  updateWorkspace: (patch: Partial<WorkspaceConfig>) => void;
  resetTrophyChampionship: () => void;
  updateProfile: (patch: Partial<StudentProfile>) => void;
  verifyCurrentAccountPassword: (password: string) => Promise<boolean>;
  addChecklistItem: (text: string, subject?: DailyChecklistItem['subject']) => void;
  toggleChecklistItem: (id: string) => void;
  deleteChecklistItem: (id: string) => void;
  postDailyQuote: (quote: string, author: string) => { ok: boolean; error?: string };
  deleteDailyQuote: (id: string) => void;
  saveMonthlyCsvArchive: (archive: Omit<MonthlyCsvArchive, 'id' | 'createdAt'>) => void;
  deleteMonthlyCsvArchive: (id: string) => void;
  importMonthlyCsv: (monthKey: string, csvText: string, mode?: 'merge' | 'replace') => { ok: boolean; count: number; error?: string };

  // Timer & Sessions
  updateActiveTimer: (patch: Partial<ActiveTimerState>) => void;
  updateTimerPrefs: (patch: Partial<TimerPreferences>) => void;
  logStudySession: (session: Omit<StudySession, 'id' | 'studentId' | 'studyDayIST' | 'weekKeyIST'> & { studyDayIST?: string }) => void;
  deleteStudySession: (id: string) => void;
  clearWeeklySessions: (weekKeyIST: string) => void;

  // Syllabus
  updateChapterProgress: (chapterId: string, updater: (prev: ChapterProgress) => ChapterProgress) => void;
  addCustomChapter: (chapter: Omit<SyllabusChapterDef, 'id' | 'order' | 'isCustom'>) => void;
  updateCustomChapter: (chapterId: string, patch: Partial<SyllabusChapterDef>) => void;
  deleteChapter: (chapterId: string) => void;

  // PYQ Tracker
  logPyqYear: (entry: Omit<PyqYearLog, 'id' | 'studentId' | 'studyDayIST' | 'createdAt'>) => void;
  deletePyqLog: (id: string) => void;
  addWrongQuestion: (entry: Omit<WrongQuestionNote, 'id' | 'studentId' | 'createdAt'>) => void;
  toggleWrongQuestionRevised: (id: string) => void;
  deleteWrongQuestion: (id: string) => void;

  // Practice & Mock Tests (Strictly Separated)
  addPracticePaper: (
    paper: Omit<PracticeTestPaper, 'id' | 'createdBy' | 'createdAt'>,
    opts?: { silent?: boolean }
  ) => PracticeTestPaper | null;
  updatePracticePaper: (id: string, patch: Partial<PracticeTestPaper>) => void;
  deletePracticePaper: (id: string) => void;
  upsertPracticeImportRecord: (record: PracticeImportRecord) => void;
  deletePracticeImportRecord: (id: string) => void;
  addMockPaper: (paper: Omit<MockPaperDef, 'id' | 'createdBy' | 'createdAt'>) => MockPaperDef | null;
  updateMockPaper: (id: string, patch: Partial<MockPaperDef>) => void;
  deleteMockPaper: (id: string) => void;
  addMockSeriesItem: (item: Omit<MockSeriesItem, 'id' | 'createdBy' | 'createdAt'>) => MockSeriesItem | null;
  updateMockSeriesItem: (id: string, patch: Partial<MockSeriesItem>) => void;
  deleteMockSeriesItem: (id: string) => void;
  saveTestAttempt: (attempt: Omit<TestAttempt, 'id' | 'studentId' | 'studyDayIST' | 'weekKeyIST' | 'createdAt'>) => TestAttempt | null;
  updateTestAttemptAiAnalysis: (attemptId: string, analysis: AiPercentileAnalysis) => void;
  deleteTestAttempt: (id: string) => void;
  addMockMistake: (entry: Omit<MockMistakeEntry, 'id' | 'studentId' | 'createdAt'>) => void;
  toggleMockMistakeResolved: (id: string) => void;
  deleteMockMistake: (id: string) => void;

  // Shared Library
  addLibraryItem: (item: Omit<LibraryItem, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>) => void;
  updateLibraryItem: (id: string, patch: Partial<LibraryItem>) => void;
  deleteLibraryItem: (id: string) => void;

  // Together Chat
  sendChatMessage: (payload: {
    text: string;
    replyToId?: string;
    replyPreview?: string;
    attachmentName?: string;
    attachmentType?: string;
    attachmentSizeBytes?: number;
    attachmentBlobId?: string;
  }) => ChatMessage | null;
  retryQueuedMessage: (id: string) => void;
  markBuddyMessagesRead: () => void;
  editChatMessage: (id: string, text: string) => void;
  togglePinChatMessage: (id: string) => void;
  deleteChatMessageForEveryone: (id: string) => void;
  updateTogetherConfig: (patch: Partial<TogetherPersonalConfig>) => void;
  logTogetherAudit: (action: string, detail: string) => void;

  // Settings, Themes, Backups & Recovery
  updateVisualPrefs: (patch: Partial<VisualPreferences>) => void;
  updateNotifPrefs: (patch: Partial<NotificationPreferences>) => void;
  createRecoveryPoint: (label: string) => Promise<RecoveryPoint | null>;
  restoreFromFullState: (restored: FullAppState) => void;
  resetLocalStudyBucket: () => void;
  runHealthCheck: () => Promise<{ passed: boolean; checks: Array<{ name: string; ok: boolean; detail: string }> }>;
  runFullAutoMaintenance: (trigger?: 'auto_4am' | 'manual') => Promise<MaintenanceReport>;
  checkForStudioUpdateNow: (opts?: { silent?: boolean; autoReloadIfNew?: boolean }) => Promise<{ updated: boolean; version?: string }>;
  serverClockOffsetMs: number;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();
  const [state, setState] = useState<FullAppState>(() => loadLocalState());
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [deepLink, setDeepLink] = useState<DeepLinkIntent | null>(null);
  const navigateWithContext = useCallback((intent: DeepLinkIntent) => {
    setDeepLink(intent);
    setActiveNav(intent.targetNav);
  }, []);
  const clearDeepLink = useCallback(() => setDeepLink(null), []);
  const [currentDeviceId] = useState<string>(() => getOrCreateLocalDeviceId());
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseReachable, setFirebaseReachable] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [pendingWrites, setPendingWrites] = useState<number>(0);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState<number>(0);
  const [toast, setToast] = useState<{ message: string; type: 'info' | 'success' | 'error' } | null>(null);
  const vaultPushFingerprintRef = useRef<string>('');
  const syncChannelRef = useRef<BroadcastChannel | null>(null);

  const [session, setSession] = useState<AuthSessionInfo | null>(() => {
    try {
      const raw =
        localStorage.getItem(LOCAL_SESSION_KEY) ||
        localStorage.getItem('jee_study_2027_session_v1') ||
        sessionStorage.getItem(LOCAL_SESSION_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AuthSessionInfo;
    } catch {
      return null;
    }
  });

  const currentStudentId: StudentId | null = session?.studentId ?? null;
  const buddyStudentId: StudentId | null = currentStudentId ? (currentStudentId === 'riman' ? 'annu' : 'riman') : null;
  const currentStudent = currentStudentId ? state.students[currentStudentId] : null;
  const buddyStudent = buddyStudentId ? state.students[buddyStudentId] : null;

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    setToast({ message, type });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  // Hydrate durable IndexedDB session + state backup on boot (survives mobile OS localStorage eviction)
  useEffect(() => {
    let active = true;
    (async () => {
      if (!session) {
        const savedSession = await idbGetJson<AuthSessionInfo>(IDB_SESSION_KEY);
        if (active && savedSession?.studentId) {
          setSession(savedSession);
          try {
            localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(savedSession));
          } catch {
            // Ignore
          }
        }
      }
      const savedState = await idbGetJson<FullAppState>(IDB_STATE_KEY);
      if (active && savedState && savedState.students?.riman && savedState.students?.annu) {
        setState((prev) => {
          // Only recover from IDB if localStorage was wiped/fresher empty state
          const localHasData =
            prev.sessions.length > 0 ||
            Object.keys(prev.students.riman.syllabusProgress || {}).length > 0 ||
            Object.keys(prev.students.annu.syllabusProgress || {}).length > 0 ||
            prev.attempts.length > 0;
          if (!localHasData) return savedState;
          return prev;
        });
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Sync server clock offset & initial build version so timers tick identically across phone & laptop
  useEffect(() => {
    fetch('/api/app-version', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { buildVersion?: string; serverTimeMs?: number } | null) => {
        if (!data) return;
        if (typeof data.serverTimeMs === 'number') {
          setServerClockOffsetMs(data.serverTimeMs - Date.now());
        }
        if (data.buildVersion) {
          setState((prev) =>
            prev.lastServerBuildVersion ? prev : { ...prev, lastServerBuildVersion: data.buildVersion }
          );
        }
      })
      .catch(() => {});
  }, []);

  // Same-device instant 0ms BroadcastChannel + storage sync for live 1s timers & edits across tabs/windows
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let bc: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
      syncChannelRef.current = bc;
      bc.onmessage = (evt: MessageEvent) => {
        const msg = evt.data as
          | { type: 'timer_update'; studentId: StudentId; activeTimer: ActiveTimerState }
          | { type: 'state_pulse' }
          | undefined;
        if (!msg) return;
        if (msg.type === 'timer_update' && msg.studentId && msg.activeTimer) {
          setState((prev) => {
            const loc = prev.students[msg.studentId]?.activeTimer;
            if (!shouldAdoptRemoteTimer(loc, msg.activeTimer)) return prev;
            return {
              ...prev,
              students: {
                ...prev.students,
                [msg.studentId]: {
                  ...prev.students[msg.studentId],
                  activeTimer: msg.activeTimer,
                },
              },
            };
          });
        }
      };
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_STATE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as FullAppState;
          if (parsed?.students?.riman && parsed?.students?.annu) {
            setState((prev) => ({
              ...prev,
              students: {
                riman: shouldAdoptRemoteTimer(prev.students.riman.activeTimer, parsed.students.riman.activeTimer)
                  ? { ...prev.students.riman, activeTimer: parsed.students.riman.activeTimer }
                  : prev.students.riman,
                annu: shouldAdoptRemoteTimer(prev.students.annu.activeTimer, parsed.students.annu.activeTimer)
                  ? { ...prev.students.annu, activeTimer: parsed.students.annu.activeTimer }
                  : prev.students.annu,
              },
            }));
          }
        } catch {
          // Ignore malformed storage payload
        }
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener('storage', onStorage);
      if (bc) {
        bc.close();
        syncChannelRef.current = null;
      }
    };
  }, []);

  // Persist state locally immediately + mirror to durable IndexedDB
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors if localStorage is full; IndexedDB still persists full state
    }
    const t = window.setTimeout(() => {
      void idbSetJson(IDB_STATE_KEY, state);
    }, 400);
    return () => window.clearTimeout(t);
  }, [state]);

  // Apply Visual Preferences (Light / Dark / Eye-Comfort / Warmth / Dimming / Accessibility) to <html>
  useEffect(() => {
    const prefs = currentStudent?.visualPrefs || createDefaultVisualPrefs();
    const html = document.documentElement;
    html.classList.remove('dark', 'eye-comfort', 'large-text', 'high-contrast-focus', 'reduced-motion');
    if (prefs.theme === 'dark') html.classList.add('dark');
    if (prefs.theme === 'eye-comfort') html.classList.add('eye-comfort');
    if (prefs.largeText) html.classList.add('large-text');
    if (prefs.highContrastFocus) html.classList.add('high-contrast-focus');
    if (prefs.reducedMotion) html.classList.add('reduced-motion');

    // Apply real warmth & dimming CSS custom properties
    const warmthOpacity =
      prefs.theme === 'eye-comfort'
        ? Math.min(0.28, Math.max(0.03, (prefs.warmthLevel / 100) * 0.24))
        : 0;
    const dimOpacity = Math.min(0.45, Math.max(0, (prefs.dimmingLevel || 0) / 100));
    html.style.setProperty('--eye-warmth-opacity', warmthOpacity.toFixed(3));
    html.style.setProperty('--screen-dim-opacity', dimOpacity.toFixed(3));
  }, [currentStudent?.visualPrefs]);

  // Startup Firestore connectivity check + Auth subscription
  useEffect(() => {
    testFirestoreConnection().then((res) => {
      setFirebaseReachable(res.ok);
      if (!res.ok && res.reason) setSyncError(res.reason);
    });
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
    });
    return unsub;
  }, []);

  // Live Firestore subscriptions when signed into Google Cloud Sync AND workspace student is active
  useEffect(() => {
    if (!firebaseUser || !currentStudentId) return;
    const uid = firebaseUser.uid;
    const unsubs: Array<() => void> = [];

    const setupListeners = async () => {
      try {
        const wsRef = doc(db, 'workspaces', WORKSPACE_ID);
        const wsSnap = await getDoc(wsRef);
        if (!wsSnap.exists()) {
          await setDoc(wsRef, {
            ownerUid: uid,
            rimanUid: currentStudentId === 'riman' ? uid : '',
            annuUid: currentStudentId === 'annu' ? uid : '',
            dreamTitle: state.workspace.dreamTitle,
            dreamSubtitle: state.workspace.dreamSubtitle,
            targetCampus: state.workspace.targetCampus,
            jeeMainGoal: state.workspace.jeeMainGoal,
            jeeAdvGoal: state.workspace.jeeAdvGoal,
            jeeMainDate: state.workspace.jeeMainDate,
            jeeAdvDate: state.workspace.jeeAdvDate,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = wsSnap.data();
          if (currentStudentId === 'riman' && !data.rimanUid) {
            await updateDoc(wsRef, { rimanUid: uid, updatedAt: serverTimestamp() });
          } else if (currentStudentId === 'annu' && !data.annuUid) {
            await updateDoc(wsRef, { annuUid: uid, updatedAt: serverTimestamp() });
          }
        }

        const memberRef = doc(db, 'workspaces', WORKSPACE_ID, 'members', uid);
        const memberSnap = await getDoc(memberRef);
        const profile = state.students[currentStudentId].profile;
        if (!memberSnap.exists()) {
          await setDoc(memberRef, {
            ownerUid: uid,
            studentId: currentStudentId,
            accountId: profile.accountId,
            displayName: profile.displayName,
            targetCollege: profile.targetCollege,
            branchGoal: profile.branchGoal,
            statusText: profile.statusText,
            avatarColor: profile.avatarColor,
            activeTimer: state.students[currentStudentId].activeTimer,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        // Workspace listener
        unsubs.push(
          onSnapshot(
            wsRef,
            (snap) => {
              if (!snap.exists()) return;
              const d = snap.data();
              setState((prev) => ({
                ...prev,
                workspace: {
                  dreamTitle: d.dreamTitle || prev.workspace.dreamTitle,
                  dreamSubtitle: d.dreamSubtitle || prev.workspace.dreamSubtitle,
                  targetCampus: d.targetCampus || prev.workspace.targetCampus,
                  jeeMainGoal: d.jeeMainGoal || prev.workspace.jeeMainGoal,
                  jeeAdvGoal: d.jeeAdvGoal || prev.workspace.jeeAdvGoal,
                  jeeMainDate: d.jeeMainDate || prev.workspace.jeeMainDate,
                  jeeAdvDate: d.jeeAdvDate || prev.workspace.jeeAdvDate,
                },
              }));
              setLastSyncedAt(new Date().toISOString());
              setSyncError(null);
            },
            (err) => handleFirestoreError(err, OperationType.GET, `workspaces/${WORKSPACE_ID}`)
          )
        );

        // Study sessions listener
        const sessionsQ = query(
          collection(db, 'workspaces', WORKSPACE_ID, 'studySessions'),
          where('studentId', 'in', ['riman', 'annu']),
          orderBy('createdAt', 'desc'),
          limit(200)
        );
        unsubs.push(
          onSnapshot(
            sessionsQ,
            (snap) => {
              const cloudSessions: StudySession[] = snap.docs.map((d) => {
                const v = d.data();
                const createdIso = v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : new Date().toISOString();
                return {
                  id: d.id,
                  studentId: v.studentId,
                  studyDayIST: v.studyDayIST,
                  weekKeyIST: v.weekKeyIST,
                  mode: v.mode,
                  subject: v.subject,
                  chapterName: v.chapterName || '',
                  activity: v.activity,
                  durationSec: v.durationSec,
                  note: v.note || '',
                  startedAt: createdIso,
                  endedAt: createdIso,
                };
              });
              if (cloudSessions.length > 0) {
                setState((prev) => {
                  const merged = new Map<string, StudySession>();
                  prev.sessions.forEach((s) => merged.set(s.id, s));
                  cloudSessions.forEach((s) => merged.set(s.id, s));
                  return {
                    ...prev,
                    sessions: Array.from(merged.values()).sort((a, b) => b.endedAt.localeCompare(a.endedAt)),
                  };
                });
              }
              setLastSyncedAt(new Date().toISOString());
            },
            (err) => console.warn('Sessions sync warning:', err.message)
          )
        );

        // Devices listener (syncs all 4 paired workspace devices live)
        const devicesQ = query(
          collection(db, 'workspaces', WORKSPACE_ID, 'devices'),
          where('studentId', 'in', ['riman', 'annu']),
          limit(8)
        );
        unsubs.push(
          onSnapshot(
            devicesQ,
            (snap) => {
              const cloudDevs: DeviceRecord[] = snap.docs.map((d) => {
                const v = d.data();
                return {
                  id: d.id,
                  studentId: v.studentId as StudentId,
                  deviceName: v.deviceName || 'Device',
                  deviceType: v.deviceType || 'laptop',
                  browserInfo: v.browserInfo || '',
                  createdAt: v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : new Date().toISOString(),
                  lastActiveAt: v.lastActiveAt?.toDate ? v.lastActiveAt.toDate().toISOString() : new Date().toISOString(),
                };
              });
              if (cloudDevs.length > 0) {
                setState((prev) => {
                  const map = new Map<string, DeviceRecord>();
                  prev.devices.forEach((dev) => map.set(dev.id, dev));
                  cloudDevs.forEach((dev) => map.set(dev.id, dev));
                  return { ...prev, devices: Array.from(map.values()) };
                });
              }
            },
            (err) => console.warn('Devices sync warning:', err.message)
          )
        );

        // Messages listener (real-time + delivery/read status sync)
        const messagesQ = query(
          collection(db, 'workspaces', WORKSPACE_ID, 'messages'),
          where('studentId', 'in', ['riman', 'annu']),
          orderBy('createdAt', 'asc'),
          limit(200)
        );
        unsubs.push(
          onSnapshot(
            messagesQ,
            (snap) => {
              const cloudMsgs: ChatMessage[] = snap.docs.map((d) => {
                const v = d.data();
                const createdIso = v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : new Date().toISOString();
                const updatedIso = v.updatedAt?.toDate ? v.updatedAt.toDate().toISOString() : createdIso;
                return {
                  id: d.id,
                  clientMessageId: v.clientMessageId || d.id,
                  studentId: v.studentId,
                  text: v.text || '',
                  replyToId: v.replyToId || undefined,
                  replyPreview: v.replyPreview || undefined,
                  attachmentName: v.attachmentName || undefined,
                  attachmentType: v.attachmentType || undefined,
                  status: v.readByBuddyAt ? 'read' : 'delivered',
                  deliveredAt: v.deliveredAt || createdIso,
                  readByBuddyAt: v.readByBuddyAt || undefined,
                  pinned: !!v.pinned,
                  edited: !!v.edited,
                  deletedForAll: !!v.deletedForAll,
                  createdAt: createdIso,
                  updatedAt: updatedIso,
                };
              });
              if (cloudMsgs.length > 0) {
                setState((prev) => {
                  const merged = new Map<string, ChatMessage>();
                  prev.messages.forEach((m) => merged.set(m.id, m));
                  cloudMsgs.forEach((m) => {
                    const local = merged.get(m.id);
                    merged.set(m.id, {
                      ...m,
                      attachmentBlobId: local?.attachmentBlobId,
                      attachmentSizeBytes: local?.attachmentSizeBytes,
                    });
                  });
                  return {
                    ...prev,
                    messages: Array.from(merged.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
                  };
                });
                setLastSyncedAt(new Date().toISOString());
              }
            },
            (err) => console.warn('Messages sync warning:', err.message)
          )
        );

        // Members listener (live 1-second timer & profile sync across BOTH own devices AND Study Buddy)
        const membersQ = query(
          collection(db, 'workspaces', WORKSPACE_ID, 'members'),
          where('studentId', 'in', ['riman', 'annu']),
          limit(4)
        );
        unsubs.push(
          onSnapshot(
            membersQ,
            (snap) => {
              snap.docs.forEach((d) => {
                const v = d.data();
                const sid = v.studentId as StudentId;
                const remoteTimer = v.activeTimer as ActiveTimerState | undefined;
                setState((prev) => {
                  const existingStu = prev.students[sid];
                  if (!existingStu) return prev;
                  const adoptTimer = shouldAdoptRemoteTimer(existingStu.activeTimer, remoteTimer);
                  if (sid === currentStudentId) {
                    // Own second device (Phone <-> Laptop) live timer + avatar/profile sync
                    if (!adoptTimer && v.avatarDataUrl === existingStu.profile.avatarDataUrl) return prev;
                    return {
                      ...prev,
                      students: {
                        ...prev.students,
                        [sid]: {
                          ...existingStu,
                          profile: {
                            ...existingStu.profile,
                            displayName: v.displayName || existingStu.profile.displayName,
                            targetCollege: v.targetCollege || existingStu.profile.targetCollege,
                            branchGoal: v.branchGoal || existingStu.profile.branchGoal,
                            statusText: v.statusText ?? existingStu.profile.statusText,
                            avatarDataUrl:
                              v.avatarDataUrl !== undefined ? v.avatarDataUrl : existingStu.profile.avatarDataUrl,
                          },
                          activeTimer: adoptTimer && remoteTimer ? remoteTimer : existingStu.activeTimer,
                        },
                      },
                    };
                  }
                  return {
                    ...prev,
                    students: {
                      ...prev.students,
                      [sid]: {
                        ...existingStu,
                        profile: {
                          ...existingStu.profile,
                          displayName: v.displayName || existingStu.profile.displayName,
                          targetCollege: v.targetCollege || existingStu.profile.targetCollege,
                          branchGoal: v.branchGoal || existingStu.profile.branchGoal,
                          statusText: v.statusText || existingStu.profile.statusText,
                          avatarDataUrl:
                            v.avatarDataUrl !== undefined ? v.avatarDataUrl : existingStu.profile.avatarDataUrl,
                          claimed: true,
                        },
                        activeTimer: adoptTimer && remoteTimer ? remoteTimer : existingStu.activeTimer,
                      },
                    },
                  };
                });
              });
              setLastSyncedAt(new Date().toISOString());
            },
            (err) => console.warn('Members sync warning:', err.message)
          )
        );

        // Private Cloud Vault listener (full non-destructive cross-device & reinstall recovery)
        const vaultRef = doc(db, 'workspaces', WORKSPACE_ID, 'private', uid, 'vault', 'student_state');
        unsubs.push(
          onSnapshot(
            vaultRef,
            (snap) => {
              if (!snap.exists()) return;
              const v = snap.data();
              const payload = v?.payload as Partial<CloudVaultPayload> | undefined;
              if (!payload) return;
              setState((prev) => mergeStudentVaultIntoState(prev, currentStudentId, payload));
              setLastSyncedAt(new Date().toISOString());
            },
            (err) => console.warn('Cloud Vault sync warning:', err.message)
          )
        );

        // Shared Test Attempts listener (syncs mock & practice comparisons across both students & devices)
        const attemptsQ = query(
          collection(db, 'workspaces', WORKSPACE_ID, 'testAttempts'),
          orderBy('createdAt', 'desc'),
          limit(150)
        );
        unsubs.push(
          onSnapshot(
            attemptsQ,
            (snap) => {
              const cloudAttempts: TestAttempt[] = snap.docs.map((d) => {
                const v = d.data();
                const createdIso = v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : new Date().toISOString();
                return {
                  id: d.id,
                  studentId: v.studentId as StudentId,
                  kind: v.kind,
                  exam: v.exam,
                  title: v.title || 'Test',
                  subject: v.subject || 'Full Syllabus',
                  score: Number(v.score || 0),
                  maxMarks: Number(v.maxMarks || 100),
                  correct: Number(v.correct || 0),
                  wrong: Number(v.wrong || 0),
                  unattempted: Number(v.unattempted || 0),
                  accuracy: Number(v.accuracy || 0),
                  durationSec: Number(v.durationSec || 0),
                  studyDayIST: v.studyDayIST || getStudyDayIST(),
                  weekKeyIST: v.weekKeyIST || getWeekKeyIST(),
                  shareWithBuddy: !!v.shareWithBuddy,
                  createdAt: createdIso,
                };
              });
              if (cloudAttempts.length > 0) {
                setState((prev) => {
                  const deleted = prev.manualDeletedIds || {};
                  const merged = new Map<string, TestAttempt>();
                  prev.attempts.forEach((a) => {
                    if (!deleted[a.id]) merged.set(a.id, a);
                  });
                  cloudAttempts.forEach((a) => {
                    if (deleted[a.id]) return;
                    const existing = merged.get(a.id);
                    merged.set(a.id, existing ? { ...a, ...existing } : a);
                  });
                  return {
                    ...prev,
                    attempts: Array.from(merged.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
                  };
                });
              }
            },
            (err) => console.warn('TestAttempts sync warning:', err.message)
          )
        );

        // Daily Quotes listener
        const quotesQ = query(
          collection(db, 'workspaces', WORKSPACE_ID, 'dailyQuotes'),
          where('studentId', 'in', ['riman', 'annu']),
          orderBy('createdAt', 'desc'),
          limit(40)
        );
        unsubs.push(
          onSnapshot(
            quotesQ,
            (snap) => {
              const cloudQuotes: DailyQuote[] = snap.docs.map((d) => {
                const v = d.data();
                return {
                  id: d.id,
                  studentId: v.studentId as StudentId,
                  studyDayIST: v.studyDayIST,
                  quote: v.quote,
                  author: v.author || '',
                  createdAt: v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : new Date().toISOString(),
                };
              });
              if (cloudQuotes.length > 0) {
                setState((prev) => {
                  const deleted = prev.manualDeletedIds || {};
                  const map = new Map<string, DailyQuote>();
                  prev.quotes.forEach((q) => {
                    if (!deleted[q.id]) map.set(q.id, q);
                  });
                  cloudQuotes.forEach((q) => {
                    if (!deleted[q.id]) map.set(q.id, q);
                  });
                  return {
                    ...prev,
                    quotes: Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
                  };
                });
              }
            },
            (err) => console.warn('Quotes sync warning:', err.message)
          )
        );

        // Shared Library Items listener
        const libQ = query(
          collection(db, 'workspaces', WORKSPACE_ID, 'libraryItems'),
          where('scope', '==', 'shared'),
          orderBy('createdAt', 'desc'),
          limit(100)
        );
        unsubs.push(
          onSnapshot(
            libQ,
            (snap) => {
              const cloudLib: LibraryItem[] = snap.docs.map((d) => {
                const v = d.data();
                const createdIso = v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : new Date().toISOString();
                const updatedIso = v.updatedAt?.toDate ? v.updatedAt.toDate().toISOString() : createdIso;
                return {
                  id: d.id,
                  studentId: v.studentId as StudentId,
                  itemType: v.itemType,
                  scope: v.scope,
                  subject: v.subject || 'General',
                  title: v.title || 'Resource',
                  content: v.content || '',
                  url: v.url || '',
                  pinned: !!v.pinned,
                  archived: !!v.archived,
                  createdAt: createdIso,
                  updatedAt: updatedIso,
                };
              });
              if (cloudLib.length > 0) {
                setState((prev) => {
                  const deleted = prev.manualDeletedIds || {};
                  const map = new Map<string, LibraryItem>();
                  prev.libraryItems.forEach((it) => {
                    if (!deleted[it.id]) map.set(it.id, it);
                  });
                  cloudLib.forEach((it) => {
                    if (deleted[it.id]) return;
                    const existing = map.get(it.id);
                    map.set(it.id, existing ? { ...it, fileBlobId: existing.fileBlobId, fileName: existing.fileName, fileSizeBytes: existing.fileSizeBytes, mimeType: existing.mimeType } : it);
                  });
                  return {
                    ...prev,
                    libraryItems: Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
                  };
                });
              }
            },
            (err) => console.warn('Library sync warning:', err.message)
          )
        );
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        setSyncError(msg);
      }
    };

    setupListeners();
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseUser, currentStudentId]);

  // Debounced auto-push of full student state to Firestore Private Cloud Vault
  // Ensures edits on Phone immediately sync to Laptop & survive app uninstall/reinstall
  useEffect(() => {
    if (!firebaseUser || !currentStudentId || !isOnline) return;
    const payload = buildStudentVaultPayload(state, currentStudentId);
    const { syncedAtIso: _ignored, ...stableBody } = payload;
    const fingerprint = JSON.stringify(stableBody);
    if (fingerprint === vaultPushFingerprintRef.current) return;
    // Stay safely within Firestore 1 MB doc limit
    if (fingerprint.length > 850_000) return;

    const timer = window.setTimeout(() => {
      vaultPushFingerprintRef.current = fingerprint;
      setPendingWrites((p) => p + 1);
      setDoc(doc(db, 'workspaces', WORKSPACE_ID, 'private', firebaseUser.uid, 'vault', 'student_state'), {
        ownerUid: firebaseUser.uid,
        docType: 'student_state_v2',
        payload,
        updatedAt: serverTimestamp(),
      })
        .then(() => setLastSyncedAt(new Date().toISOString()))
        .catch((err) => console.warn('Cloud Vault save deferred:', err instanceof Error ? err.message : err))
        .finally(() => setPendingWrites((p) => Math.max(0, p - 1)));
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [state, firebaseUser, currentStudentId, isOnline]);

  // Periodic 15-second live timer heartbeat while running so both apps stay locked to the exact second
  useEffect(() => {
    if (!firebaseUser || !currentStudentId || !isOnline) return;
    const t = state.students[currentStudentId]?.activeTimer;
    if (!t?.running) return;
    const id = window.setInterval(() => {
      const liveTimer = state.students[currentStudentId]?.activeTimer;
      if (!liveTimer?.running) return;
      updateDoc(doc(db, 'workspaces', WORKSPACE_ID, 'members', firebaseUser.uid), {
        activeTimer: { ...liveTimer, updatedAt: new Date().toISOString() },
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }, 15_000);
    return () => window.clearInterval(id);
  }, [firebaseUser, currentStudentId, isOnline, state.students[currentStudentId || 'riman']?.activeTimer?.running]);

  const registerDevice = useCallback(
    (studentId: StudentId, deviceName: string, replaceDeviceId?: string): { ok: boolean; deviceLimitHit?: boolean } => {
      const defaults = detectDeviceDefaults();
      const now = new Date().toISOString();
      const studentDevices = state.devices.filter((d) => d.studentId === studentId);
      const alreadyRegistered = studentDevices.find((d) => d.id === currentDeviceId);

      if (!alreadyRegistered && studentDevices.length >= 2 && !replaceDeviceId) {
        return { ok: false, deviceLimitHit: true };
      }

      setState((prev) => {
        let nextDevices = prev.devices.filter((d) => d.id !== replaceDeviceId);
        const existingIdx = nextDevices.findIndex((d) => d.id === currentDeviceId && d.studentId === studentId);
        const rec: DeviceRecord = {
          id: currentDeviceId,
          studentId,
          deviceName: deviceName.trim() || defaults.deviceName,
          deviceType: defaults.deviceType,
          browserInfo: defaults.browserInfo,
          createdAt: existingIdx >= 0 ? nextDevices[existingIdx].createdAt : now,
          lastActiveAt: now,
        };
        if (existingIdx >= 0) {
          nextDevices[existingIdx] = rec;
        } else {
          nextDevices = [...nextDevices, rec];
        }
        return { ...prev, devices: nextDevices };
      });
      return { ok: true };
    },
    [state.devices, currentDeviceId]
  );

  const persistSession = (info: AuthSessionInfo | null) => {
    setSession(info);
    localStorage.removeItem(LOCAL_SESSION_KEY);
    localStorage.removeItem('jee_study_2027_session_v1');
    sessionStorage.removeItem(LOCAL_SESSION_KEY);
    if (info) {
      // Always persist permanently in localStorage + IndexedDB so neither app auto-logouts
      // until the user explicitly logs out or uninstalls the app.
      const permanentInfo: AuthSessionInfo = { ...info, rememberDevice: true };
      try {
        localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(permanentInfo));
      } catch {
        // Ignore storage quota issues; IndexedDB holds backup
      }
      void idbSetJson(IDB_SESSION_KEY, permanentInfo);
    } else {
      void idbDeleteKey(IDB_SESSION_KEY);
    }
  };

  const claimStudentAccount: AppContextValue['claimStudentAccount'] = async ({
    studentId,
    password,
    email,
    deviceName,
    rememberDevice,
  }) => {
    if (password.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters long.' };
    }
    const devRes = registerDevice(studentId, deviceName);
    if (!devRes.ok) {
      return { ok: false, deviceLimitHit: true, error: 'This student already has 2 active devices.' };
    }

    const pw = await hashSecretPBKDF2(password);
    const recoveryKey = generateRecoveryKey();
    const rk = await hashSecretPBKDF2(recoveryKey);

    setState((prev) => ({
      ...prev,
      students: {
        ...prev.students,
        [studentId]: {
          ...prev.students[studentId],
          profile: {
            ...prev.students[studentId].profile,
            email: email?.trim() || prev.students[studentId].profile.email,
            passwordHash: pw.hash,
            passwordSalt: pw.salt,
            recoveryKeyHash: rk.hash,
            recoveryKeySalt: rk.salt,
            claimed: true,
          },
        },
      },
    }));

    persistSession({
      studentId,
      deviceId: currentDeviceId,
      rememberDevice,
      signedInAt: new Date().toISOString(),
    });
    showToast(`Welcome, ${studentId === 'riman' ? 'Riman' : 'Annu'}! Save your recovery key safely.`, 'success');
    return { ok: true, recoveryKey };
  };

  const signInStudent: AppContextValue['signInStudent'] = async ({
    identifier,
    password,
    deviceName,
    rememberDevice,
    replaceDeviceId,
  }) => {
    const clean = identifier.trim().toLowerCase();
    let matchedId: StudentId | null = null;
    if (clean === 'riman' || clean === 'riman-iit2027' || (state.students.riman.profile.email && state.students.riman.profile.email.toLowerCase() === clean)) {
      matchedId = 'riman';
    } else if (clean === 'annu' || clean === 'annu-iit2027' || (state.students.annu.profile.email && state.students.annu.profile.email.toLowerCase() === clean)) {
      matchedId = 'annu';
    }

    if (!matchedId) {
      return { ok: false, error: 'Account not found. Use RIMAN-IIT2027, ANNU-IIT2027, or your registered email.' };
    }

    const prof = state.students[matchedId].profile;
    if (!prof.claimed || !prof.passwordHash || !prof.passwordSalt) {
      return { ok: false, studentId: matchedId, error: 'This student account has not been claimed yet. Complete First-Time Setup.' };
    }

    const valid = await verifySecretPBKDF2(password, prof.passwordHash, prof.passwordSalt);
    if (!valid) {
      return { ok: false, studentId: matchedId, error: 'Incorrect password. Use Forgot Password if you need recovery.' };
    }

    const devRes = registerDevice(matchedId, deviceName, replaceDeviceId);
    if (!devRes.ok) {
      return {
        ok: false,
        studentId: matchedId,
        deviceLimitHit: true,
        error: 'Device limit reached (max 2 devices per student). Choose a device below to replace.',
      };
    }

    persistSession({
      studentId: matchedId,
      deviceId: currentDeviceId,
      rememberDevice,
      signedInAt: new Date().toISOString(),
    });
    showToast(`Signed in as ${prof.displayName}`, 'success');
    return { ok: true, studentId: matchedId };
  };

  const connectGoogleCloudSync: AppContextValue['connectGoogleCloudSync'] = async (targetStudentId, deviceName) => {
    try {
      const user = await signInWithGoogleCloud();
      setFirebaseUser(user);
      const sid = targetStudentId || currentStudentId || 'riman';
      const defaults = detectDeviceDefaults();
      registerDevice(sid, deviceName || defaults.deviceName);
      setState((prev) => ({
        ...prev,
        students: {
          ...prev.students,
          [sid]: {
            ...prev.students[sid],
            profile: {
              ...prev.students[sid].profile,
              email: user.email || prev.students[sid].profile.email,
              firebaseUid: user.uid,
              claimed: true,
            },
          },
        },
      }));
      if (!currentStudentId) {
        persistSession({
          studentId: sid,
          deviceId: currentDeviceId,
          rememberDevice: true,
          signedInAt: new Date().toISOString(),
        });
      }
      showToast(`Google Cloud Sync connected (${user.email})`, 'success');
      return { ok: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Google sign-in failed.';
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const disconnectGoogleCloudSync = async () => {
    await signOutGoogleCloud();
    setFirebaseUser(null);
    showToast('Disconnected Google Cloud Sync. Local storage remains active.', 'info');
  };

  const signOut = () => {
    persistSession(null);
    setActiveNav('dashboard');
    showToast('Signed out cleanly.', 'info');
  };

  const recoverPasswordWithKey: AppContextValue['recoverPasswordWithKey'] = async (studentId, recoveryKey, newPassword) => {
    if (newPassword.length < 6) return { ok: false, error: 'New password must be at least 6 characters.' };
    const prof = state.students[studentId].profile;
    if (!prof.recoveryKeyHash || !prof.recoveryKeySalt) {
      return { ok: false, error: 'No recovery key configured for this account.' };
    }
    const ok = await verifySecretPBKDF2(recoveryKey.trim().toUpperCase(), prof.recoveryKeyHash, prof.recoveryKeySalt);
    if (!ok) return { ok: false, error: 'Invalid recovery key.' };

    const pw = await hashSecretPBKDF2(newPassword);
    setState((prev) => ({
      ...prev,
      students: {
        ...prev.students,
        [studentId]: {
          ...prev.students[studentId],
          profile: {
            ...prev.students[studentId].profile,
            passwordHash: pw.hash,
            passwordSalt: pw.salt,
          },
        },
      },
    }));
    showToast('Password reset successfully using Recovery Key.', 'success');
    return { ok: true };
  };

  const recoverPasswordWithBuddyCode: AppContextValue['recoverPasswordWithBuddyCode'] = async (studentId, code, newPassword) => {
    if (newPassword.length < 6) return { ok: false, error: 'New password must be at least 6 characters.' };
    const buddyId: StudentId = studentId === 'riman' ? 'annu' : 'riman';
    const record = state.students[buddyId].buddyResetCode;
    if (!record || record.forStudent !== studentId || record.code !== code.trim()) {
      return { ok: false, error: 'Invalid Study Buddy verification code.' };
    }
    if (new Date(record.expiresAt).getTime() < Date.now()) {
      return { ok: false, error: 'This 10-minute verification code has expired. Ask your Study Buddy to generate a new one.' };
    }

    const pw = await hashSecretPBKDF2(newPassword);
    setState((prev) => ({
      ...prev,
      students: {
        ...prev.students,
        [studentId]: {
          ...prev.students[studentId],
          profile: {
            ...prev.students[studentId].profile,
            passwordHash: pw.hash,
            passwordSalt: pw.salt,
          },
        },
        [buddyId]: {
          ...prev.students[buddyId],
          buddyResetCode: undefined,
        },
      },
    }));
    showToast('Password reset successfully using Study Buddy Code.', 'success');
    return { ok: true };
  };

  const generateBuddyResetCode = () => {
    if (!currentStudentId || !buddyStudentId) return null;
    const code = generateSixDigitCode();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    setState((prev) => ({
      ...prev,
      students: {
        ...prev.students,
        [currentStudentId]: {
          ...prev.students[currentStudentId],
          buddyResetCode: { code, expiresAt, forStudent: buddyStudentId },
        },
      },
    }));
    showToast(`Generated 10-minute recovery code for ${buddyStudentId === 'riman' ? 'Riman' : 'Annu'}.`, 'success');
    return code;
  };

  const regenerateRecoveryKey = async () => {
    if (!currentStudentId) return null;
    const key = generateRecoveryKey();
    const rk = await hashSecretPBKDF2(key);
    setState((prev) => ({
      ...prev,
      students: {
        ...prev.students,
        [currentStudentId]: {
          ...prev.students[currentStudentId],
          profile: {
            ...prev.students[currentStudentId].profile,
            recoveryKeyHash: rk.hash,
            recoveryKeySalt: rk.salt,
          },
        },
      },
    }));
    showToast('New personal Recovery Key generated. Store it safely.', 'success');
    return key;
  };

  const updatePassword: AppContextValue['updatePassword'] = async (currentPassword, newPassword) => {
    if (!currentStudentId) return { ok: false, error: 'Not signed in.' };
    if (newPassword.length < 6) return { ok: false, error: 'New password must be at least 6 characters.' };
    const prof = state.students[currentStudentId].profile;
    if (prof.passwordHash && prof.passwordSalt) {
      const ok = await verifySecretPBKDF2(currentPassword, prof.passwordHash, prof.passwordSalt);
      if (!ok) return { ok: false, error: 'Current password is incorrect.' };
    }
    const pw = await hashSecretPBKDF2(newPassword);
    setState((prev) => ({
      ...prev,
      students: {
        ...prev.students,
        [currentStudentId]: {
          ...prev.students[currentStudentId],
          profile: {
            ...prev.students[currentStudentId].profile,
            passwordHash: pw.hash,
            passwordSalt: pw.salt,
            claimed: true,
          },
        },
      },
    }));
    showToast('Account password updated securely.', 'success');
    return { ok: true };
  };

  const removeDevice = (deviceId: string) => {
    setState((prev) => ({
      ...prev,
      devices: prev.devices.filter((d) => d.id !== deviceId),
    }));
    if (deviceId === currentDeviceId) {
      signOut();
    } else {
      showToast('Device revoked.', 'info');
    }
  };

  const removeOtherDevices = () => {
    if (!currentStudentId) return;
    setState((prev) => ({
      ...prev,
      devices: prev.devices.filter((d) => d.studentId !== currentStudentId || d.id === currentDeviceId),
    }));
    showToast('Removed all other devices for your account.', 'info');
  };

  // Helper to update current student's slice cleanly
  const updateMyStudent = useCallback(
    (updater: (prev: StudentWorkspaceData) => StudentWorkspaceData) => {
      if (!currentStudentId) return;
      setState((prev) => ({
        ...prev,
        students: {
          ...prev.students,
          [currentStudentId]: updater(prev.students[currentStudentId]),
        },
      }));
    },
    [currentStudentId]
  );

  // Workspace & Dashboard actions
  const updateWorkspace = (patch: Partial<WorkspaceConfig>) => {
    setState((prev) => ({ ...prev, workspace: { ...prev.workspace, ...patch } }));
    if (firebaseUser) {
      setPendingWrites((p) => p + 1);
      updateDoc(doc(db, 'workspaces', WORKSPACE_ID), { ...patch, updatedAt: serverTimestamp() })
        .catch((e) => console.warn('Workspace cloud update deferred:', e.message))
        .finally(() => setPendingWrites((p) => Math.max(0, p - 1)));
    }
  };

  const resetTrophyChampionship = () => {
    const now = new Date().toISOString();
    updateWorkspace({ trophyResetAt: now });
    showToast('Royal Trophy Championship reset cleanly to 0–0.', 'success');
  };

  const updateProfile = (patch: Partial<StudentProfile>) => {
    updateMyStudent((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
    if (firebaseUser && currentStudentId) {
      const safePatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (patch.displayName !== undefined) safePatch.displayName = patch.displayName;
      if (patch.targetCollege !== undefined) safePatch.targetCollege = patch.targetCollege;
      if (patch.branchGoal !== undefined) safePatch.branchGoal = patch.branchGoal;
      if (patch.statusText !== undefined) safePatch.statusText = patch.statusText;
      if (patch.avatarColor !== undefined) safePatch.avatarColor = patch.avatarColor;
      if (patch.avatarDataUrl !== undefined && patch.avatarDataUrl.length <= 250000) {
        safePatch.avatarDataUrl = patch.avatarDataUrl;
      }
      updateDoc(doc(db, 'workspaces', WORKSPACE_ID, 'members', firebaseUser.uid), safePatch).catch(() => {});
    }
  };

  const verifyCurrentAccountPassword = async (password: string): Promise<boolean> => {
    if (!currentStudentId) return false;
    const p = state.students[currentStudentId].profile;
    if (!p.passwordHash || !p.passwordSalt) return false;
    return verifySecretPBKDF2(password, p.passwordHash, p.passwordSalt);
  };

  const addChecklistItem = (text: string, subject?: DailyChecklistItem['subject']) => {
    if (!currentStudentId || !text.trim()) return;
    const item: DailyChecklistItem = {
      id: `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      studentId: currentStudentId,
      studyDayIST: getStudyDayIST(),
      text: text.trim(),
      done: false,
      subject,
      createdAt: new Date().toISOString(),
    };
    updateMyStudent((s) => ({ ...s, checklist: [item, ...s.checklist] }));
  };

  const toggleChecklistItem = (id: string) => {
    updateMyStudent((s) => ({
      ...s,
      checklist: s.checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c)),
    }));
  };

  const deleteChecklistItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      manualDeletedIds: { ...(prev.manualDeletedIds || {}), [id]: true },
      students: currentStudentId
        ? {
            ...prev.students,
            [currentStudentId]: {
              ...prev.students[currentStudentId],
              checklist: prev.students[currentStudentId].checklist.filter((c) => c.id !== id),
            },
          }
        : prev.students,
    }));
  };

  const postDailyQuote = (quote: string, author: string) => {
    if (!currentStudentId) return { ok: false, error: 'Not signed in.' };
    const today = getStudyDayIST();
    const already = state.quotes.find((q) => q.studentId === currentStudentId && q.studyDayIST === today);
    if (already) {
      return { ok: false, error: 'You already posted your quote for today (resets at 4:00 AM IST).' };
    }
    const id = `qt_${Date.now().toString(36)}`;
    const next: DailyQuote = {
      id,
      studentId: currentStudentId,
      studyDayIST: today,
      quote: quote.trim().slice(0, 400),
      author: author.trim().slice(0, 80) || state.students[currentStudentId].profile.displayName,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, quotes: [next, ...prev.quotes] }));
    if (firebaseUser) {
      setDoc(doc(db, 'workspaces', WORKSPACE_ID, 'dailyQuotes', id), {
        ownerUid: firebaseUser.uid,
        studentId: currentStudentId,
        studyDayIST: today,
        quote: next.quote,
        author: next.author,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
    return { ok: true };
  };

  const deleteDailyQuote = (id: string) => {
    setState((prev) => ({ ...prev, quotes: prev.quotes.filter((q) => q.id !== id) }));
    if (firebaseUser) {
      deleteDoc(doc(db, 'workspaces', WORKSPACE_ID, 'dailyQuotes', id)).catch(() => {});
    }
  };

  const saveMonthlyCsvArchive = (archive: Omit<MonthlyCsvArchive, 'id' | 'createdAt'>) => {
    const entry: MonthlyCsvArchive = {
      ...archive,
      id: `csv_${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
    };
    updateMyStudent((s) => ({ ...s, csvArchives: [entry, ...s.csvArchives] }));
    showToast(`Saved "${archive.label}" to app archives.`, 'success');
  };

  const deleteMonthlyCsvArchive = (id: string) => {
    updateMyStudent((s) => ({ ...s, csvArchives: s.csvArchives.filter((a) => a.id !== id) }));
  };

  const importMonthlyCsv: AppContextValue['importMonthlyCsv'] = (monthKey, csvText, mode = 'merge') => {
    const lines = csvText.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return { ok: false, count: 0, error: 'CSV has no data rows.' };
    const [yearStr, monStr] = monthKey.split('-');
    const year = Number(yearStr);
    const mon = Number(monStr);
    const newSessions: StudySession[] = [];
    const subjects: Array<StudySession['subject']> = ['Physics', 'Maths', 'IOC', 'OC', 'PC', 'Mock Test'];
    const headerCols = lines[0].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
    const isCombined = headerCols.length >= 13;

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      if (cols.length < 7) continue;
      const dayMatch = cols[0].match(/^(\d{1,2})/);
      if (!dayMatch) continue;
      const dayNum = Number(dayMatch[1]);
      if (dayNum < 1 || dayNum > 31) continue;
      const studyDayIST = `${year}-${String(mon).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      const weekKeyIST = getWeekKeyIST(new Date(year, mon - 1, dayNum, 12, 0, 0));
      const iso = `${studyDayIST}T18:00:00+05:30`;

      if (isCombined) {
        subjects.forEach((subj, idx) => {
          const rHours = parseFloat(cols[1 + idx * 2] || '0');
          const sbHours = parseFloat(cols[2 + idx * 2] || '0');
          if (rHours > 0) {
            newSessions.push({
              id: `csv_imp_${studyDayIST}_riman_${subj}_${Date.now().toString(36)}_${i}`,
              studentId: 'riman',
              studyDayIST,
              weekKeyIST,
              mode: 'manual',
              subject: subj,
              activity: 'Lecture',
              durationSec: Math.round(rHours * 3600),
              note: `Merged from ${monthKey} CSV`,
              startedAt: iso,
              endedAt: iso,
            });
          }
          if (sbHours > 0) {
            newSessions.push({
              id: `csv_imp_${studyDayIST}_annu_${subj}_${Date.now().toString(36)}_${i}`,
              studentId: 'annu',
              studyDayIST,
              weekKeyIST,
              mode: 'manual',
              subject: subj,
              activity: 'Lecture',
              durationSec: Math.round(sbHours * 3600),
              note: `Merged from ${monthKey} CSV`,
              startedAt: iso,
              endedAt: iso,
            });
          }
        });
      } else {
        const targetSid: StudentId = currentStudentId || 'riman';
        subjects.forEach((subj, idx) => {
          const hrs = parseFloat(cols[1 + idx] || '0');
          if (hrs > 0) {
            newSessions.push({
              id: `csv_imp_${studyDayIST}_${targetSid}_${subj}_${Date.now().toString(36)}_${i}`,
              studentId: targetSid,
              studyDayIST,
              weekKeyIST,
              mode: 'manual',
              subject: subj,
              activity: 'Lecture',
              durationSec: Math.round(hrs * 3600),
              note: `Merged from ${monthKey} CSV`,
              startedAt: iso,
              endedAt: iso,
            });
          }
        });
      }
    }

    const monthLabel = new Date(year, mon - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    setState((prev) => {
      const kept =
        mode === 'replace'
          ? prev.sessions.filter((s) => !s.studyDayIST.startsWith(`${monthKey}-`))
          : prev.sessions;
      const mergedSessions = [...newSessions, ...kept];
      const rRec = computeMonthlyDailyRecord(mergedSessions, 'riman', monthKey);
      const sbRec = computeMonthlyDailyRecord(mergedSessions, 'annu', monthKey);
      const combinedCsv = buildCombinedMonthlyRecordCsv(rRec.rows, sbRec.rows);
      const combinedTotalH = (rRec.totals.totalSec + sbRec.totals.totalSec) / 3600;

      const nextStudents = { ...prev.students };
      (['riman', 'annu'] as StudentId[]).forEach((sid) => {
        const otherArchives = nextStudents[sid].csvArchives.filter((a) => a.monthKey !== monthKey);
        nextStudents[sid] = {
          ...nextStudents[sid],
          csvArchives: [
            {
              id: `csv_archive_${monthKey}_${sid}_${Date.now().toString(36)}`,
              studentId: sid,
              monthKey,
              label: `${monthLabel} (${combinedTotalH.toFixed(1)}h)`,
              csvContent: combinedCsv,
              createdAt: new Date().toISOString(),
            },
            ...otherArchives,
          ],
        };
      });
      return { ...prev, sessions: mergedSessions, students: nextStudents };
    });
    const addedH = newSessions.reduce((a, b) => a + b.durationSec, 0) / 3600;
    showToast(
      mode === 'merge'
        ? `Merged ${addedH.toFixed(1)}h from CSV with existing ${monthLabel} records.`
        : `Replaced ${monthLabel} records with CSV (${addedH.toFixed(1)}h).`,
      'success'
    );
    return { ok: true, count: newSessions.length };
  };

  // Timer & Sessions
  const updateActiveTimer = (patch: Partial<ActiveTimerState>) => {
    if (!currentStudentId) return;
    const nextTimer: ActiveTimerState = {
      ...state.students[currentStudentId].activeTimer,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    updateMyStudent((s) => ({ ...s, activeTimer: nextTimer }));
    // 0ms same-device sync via BroadcastChannel
    try {
      syncChannelRef.current?.postMessage({
        type: 'timer_update',
        studentId: currentStudentId,
        activeTimer: nextTimer,
      });
    } catch {
      // Ignore closed channel
    }
    if (firebaseUser) {
      updateDoc(doc(db, 'workspaces', WORKSPACE_ID, 'members', firebaseUser.uid), {
        activeTimer: nextTimer,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const updateTimerPrefs = (patch: Partial<TimerPreferences>) => {
    updateMyStudent((s) => ({ ...s, timerPrefs: { ...s.timerPrefs, ...patch } }));
  };

  const logStudySession: AppContextValue['logStudySession'] = (input) => {
    if (!currentStudentId || input.durationSec < 1) return;
    const studyDayIST = input.studyDayIST || getStudyDayIST();
    const [y, m, d] = studyDayIST.split('-').map(Number);
    const weekKeyIST = getWeekKeyIST(new Date(y, m - 1, d, 12, 0, 0));
    const id = `ses_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const sessionObj: StudySession = {
      id,
      studentId: currentStudentId,
      studyDayIST,
      weekKeyIST,
      mode: input.mode,
      subject: input.subject,
      chapterId: input.chapterId,
      chapterName: input.chapterName,
      activity: input.activity,
      durationSec: Math.round(input.durationSec),
      note: input.note.trim().slice(0, 500),
      startedAt: input.startedAt,
      endedAt: input.endedAt,
    };
    setState((prev) => ({ ...prev, sessions: [sessionObj, ...prev.sessions] }));
    if (firebaseUser) {
      setDoc(doc(db, 'workspaces', WORKSPACE_ID, 'studySessions', id), {
        ownerUid: firebaseUser.uid,
        studentId: currentStudentId,
        studyDayIST,
        weekKeyIST,
        mode: sessionObj.mode,
        subject: sessionObj.subject,
        chapterName: sessionObj.chapterName || '',
        activity: sessionObj.activity,
        durationSec: sessionObj.durationSec,
        note: sessionObj.note,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const deleteStudySession = (id: string) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== id),
      manualDeletedIds: { ...(prev.manualDeletedIds || {}), [id]: true },
    }));
    if (firebaseUser) {
      deleteDoc(doc(db, 'workspaces', WORKSPACE_ID, 'studySessions', id)).catch(() => {});
    }
  };

  const clearWeeklySessions = (weekKeyIST: string) => {
    if (!currentStudentId) return;
    const toDelete = state.sessions
      .filter((s) => s.studentId === currentStudentId && s.weekKeyIST === weekKeyIST)
      .map((s) => s.id);
    setState((prev) => {
      const nextDeleted: Record<string, true> = { ...(prev.manualDeletedIds || {}) };
      for (const id of toDelete) nextDeleted[id] = true;
      return {
        ...prev,
        sessions: prev.sessions.filter((s) => !(s.studentId === currentStudentId && s.weekKeyIST === weekKeyIST)),
        manualDeletedIds: nextDeleted,
      };
    });
    if (firebaseUser) {
      for (const id of toDelete) {
        deleteDoc(doc(db, 'workspaces', WORKSPACE_ID, 'studySessions', id)).catch(() => {});
      }
    }
    showToast('Weekly session log cleared cleanly.', 'info');
  };

  // Syllabus
  const createEmptyChapterProgress = (chapterId: string): ChapterProgress => ({
    chapterId,
    starred: false,
    lecturesDone: 0,
    lecturesAllDone: false,
    theoryDone: false,
    theorySource: '',
    notesDone: false,
    notesLink: '',
    dppsDone: 0,
    dppsAllDone: false,
    chapterMockDone: false,
    mainPyqSolved: 0,
    mainPyqYears: [],
    advPyqSolved: 0,
    advPyqYears: [],
    revisions: [
      { cycle: 1, completed: false },
      { cycle: 2, completed: false },
      { cycle: 3, completed: false },
      { cycle: 4, completed: false },
      { cycle: 5, completed: false },
    ],
    subtopics: [],
    personalNotes: '',
    mistakesLog: '',
    updatedAt: new Date().toISOString(),
  });

  const updateChapterProgress: AppContextValue['updateChapterProgress'] = (chapterId, updater) => {
    updateMyStudent((s) => {
      const existing: ChapterProgress = s.syllabusProgress[chapterId] || createEmptyChapterProgress(chapterId);
      const updated = { ...updater(existing), updatedAt: new Date().toISOString() };
      return {
        ...s,
        syllabusProgress: { ...s.syllabusProgress, [chapterId]: updated },
      };
    });
  };

  const addCustomChapter: AppContextValue['addCustomChapter'] = (chapter) => {
    updateMyStudent((s) => {
      const newChap: SyllabusChapterDef = {
        ...chapter,
        id: `custom_${Date.now().toString(36)}`,
        order: 100 + s.customChapters.length + 1,
        isCustom: true,
      };
      return { ...s, customChapters: [...s.customChapters, newChap] };
    });
    showToast(`Added chapter "${chapter.name}".`, 'success');
  };

  const updateCustomChapter: AppContextValue['updateCustomChapter'] = (chapterId, patch) => {
    updateMyStudent((s) => {
      const existsCustom = s.customChapters.some((c) => c.id === chapterId);
      if (existsCustom) {
        return {
          ...s,
          customChapters: s.customChapters.map((c) => (c.id === chapterId ? { ...c, ...patch } : c)),
        };
      }
      // Override default chapter by hiding default and storing edited copy
      return {
        ...s,
        deletedDefaultChapterIds: Array.from(new Set([...s.deletedDefaultChapterIds, chapterId])),
        customChapters: [
          ...s.customChapters,
          {
            id: chapterId,
            order: patch.order ?? 99,
            subject: patch.subject ?? 'Physics',
            name: patch.name ?? 'Updated Chapter',
            scope: patch.scope ?? 'Both',
            mainPriority: patch.mainPriority ?? 'Medium',
            advPriority: patch.advPriority ?? 'Medium',
            totalLectures: patch.totalLectures ?? 6,
            dppTarget: patch.dppTarget ?? 5,
            mainPyqTarget: patch.mainPyqTarget ?? 40,
            advPyqTarget: patch.advPyqTarget ?? 30,
            defaultSubtopics: patch.defaultSubtopics ?? [],
            isCustom: true,
          },
        ],
      };
    });
    showToast('Chapter details updated.', 'success');
  };

  const deleteChapter = (chapterId: string) => {
    updateMyStudent((s) => ({
      ...s,
      customChapters: s.customChapters.filter((c) => c.id !== chapterId),
      deletedDefaultChapterIds: chapterId.startsWith('custom_')
        ? s.deletedDefaultChapterIds
        : Array.from(new Set([...s.deletedDefaultChapterIds, chapterId])),
    }));
    showToast('Chapter removed from your syllabus view.', 'info');
  };

  // PYQ Tracker
  const logPyqYear: AppContextValue['logPyqYear'] = (entry) => {
    if (!currentStudentId) return;
    const next: PyqYearLog = {
      ...entry,
      id: `pyq_${Date.now().toString(36)}`,
      studentId: currentStudentId,
      studyDayIST: getStudyDayIST(),
      createdAt: new Date().toISOString(),
    };
    updateMyStudent((s) => ({ ...s, pyqLogs: [next, ...s.pyqLogs] }));
    showToast(`Logged ${entry.solved} PYQs (${entry.year}).`, 'success');
  };

  const deletePyqLog = (id: string) => {
    setState((prev) => ({
      ...prev,
      manualDeletedIds: { ...(prev.manualDeletedIds || {}), [id]: true },
      students: currentStudentId
        ? {
            ...prev.students,
            [currentStudentId]: {
              ...prev.students[currentStudentId],
              pyqLogs: prev.students[currentStudentId].pyqLogs.filter((l) => l.id !== id),
            },
          }
        : prev.students,
    }));
  };

  const addWrongQuestion: AppContextValue['addWrongQuestion'] = (entry) => {
    if (!currentStudentId) return;
    const next: WrongQuestionNote = {
      ...entry,
      id: `wq_${Date.now().toString(36)}`,
      studentId: currentStudentId,
      createdAt: new Date().toISOString(),
    };
    updateMyStudent((s) => ({ ...s, wrongQuestions: [next, ...s.wrongQuestions] }));
    showToast('Saved to Wrong-Question Notebook.', 'success');
  };

  const toggleWrongQuestionRevised = (id: string) => {
    updateMyStudent((s) => ({
      ...s,
      wrongQuestions: s.wrongQuestions.map((w) => (w.id === id ? { ...w, revised: !w.revised } : w)),
    }));
  };

  const deleteWrongQuestion = (id: string) => {
    setState((prev) => ({
      ...prev,
      manualDeletedIds: { ...(prev.manualDeletedIds || {}), [id]: true },
      students: currentStudentId
        ? {
            ...prev.students,
            [currentStudentId]: {
              ...prev.students[currentStudentId],
              wrongQuestions: prev.students[currentStudentId].wrongQuestions.filter((w) => w.id !== id),
            },
          }
        : prev.students,
    }));
  };

  // Practice & Mock Tests
  const addPracticePaper: AppContextValue['addPracticePaper'] = (paper, opts) => {
    if (!currentStudentId) return null;
    const nowIso = new Date().toISOString();
    const next: PracticeTestPaper = {
      ...paper,
      id: `prac_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      createdBy: currentStudentId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setState((prev) => ({ ...prev, practicePapers: [next, ...prev.practicePapers] }));
    if (!opts?.silent) {
      showToast(`Added practice paper "${paper.title}".`, 'success');
    }
    return next;
  };

  const updatePracticePaper: AppContextValue['updatePracticePaper'] = (id, patch) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      practicePapers: prev.practicePapers.map((p) =>
        p.id === id ? { ...p, ...patch, updatedAt: nowIso } : p
      ),
    }));
  };

  const deletePracticePaper = (id: string) => {
    setState((prev) => ({
      ...prev,
      manualDeletedIds: { ...(prev.manualDeletedIds || {}), [id]: true },
      practicePapers: prev.practicePapers.filter((p) => p.id !== id),
    }));
  };

  const upsertPracticeImportRecord: AppContextValue['upsertPracticeImportRecord'] = useCallback((record) => {
    setState((prev) => {
      const existing = prev.practiceImportRecords || [];
      const idx = existing.findIndex((r) => r.id === record.id);
      const nextList =
        idx >= 0
          ? existing.map((r, i) => (i === idx ? { ...r, ...record } : r))
          : [record, ...existing];
      return {
        ...prev,
        practiceImportRecords: nextList,
      };
    });
  }, []);

  const deletePracticeImportRecord = (id: string) => {
    setState((prev) => ({
      ...prev,
      manualDeletedIds: { ...(prev.manualDeletedIds || {}), [id]: true },
      practiceImportRecords: (prev.practiceImportRecords || []).filter((r) => r.id !== id),
    }));
  };

  const addMockPaper: AppContextValue['addMockPaper'] = (paper) => {
    if (!currentStudentId) return null;
    const next: MockPaperDef = {
      ...paper,
      id: `mockp_${Date.now().toString(36)}`,
      createdBy: currentStudentId,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, mockPapers: [next, ...prev.mockPapers] }));
    showToast(`Saved mock paper "${paper.title}".`, 'success');
    return next;
  };

  const updateMockPaper: AppContextValue['updateMockPaper'] = (id, patch) => {
    setState((prev) => ({
      ...prev,
      mockPapers: prev.mockPapers.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
    showToast('Updated mock paper.', 'success');
  };

  const deleteMockPaper = (id: string) => {
    setState((prev) => ({
      ...prev,
      manualDeletedIds: { ...(prev.manualDeletedIds || {}), [id]: true },
      mockPapers: prev.mockPapers.filter((p) => p.id !== id),
    }));
  };

  const addMockSeriesItem: AppContextValue['addMockSeriesItem'] = (item) => {
    if (!currentStudentId) return null;
    const next: MockSeriesItem = {
      ...item,
      id: `mser_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      createdBy: currentStudentId,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, mockSeries: [next, ...(prev.mockSeries || [])] }));
    showToast(`Added "${item.title}" to Mock Test Series.`, 'success');
    return next;
  };

  const updateMockSeriesItem: AppContextValue['updateMockSeriesItem'] = (id, patch) => {
    setState((prev) => ({
      ...prev,
      mockSeries: (prev.mockSeries || []).map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
    showToast('Updated mock test series item.', 'success');
  };

  const deleteMockSeriesItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      manualDeletedIds: { ...(prev.manualDeletedIds || {}), [id]: true },
      mockSeries: (prev.mockSeries || []).filter((item) => item.id !== id),
    }));
  };

  const saveTestAttempt: AppContextValue['saveTestAttempt'] = (attempt) => {
    if (!currentStudentId) return null;
    const id = `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const studyDayIST = getStudyDayIST();
    const weekKeyIST = getWeekKeyIST();
    const nowIso = new Date().toISOString();
    const next: TestAttempt = {
      ...attempt,
      id,
      studentId: currentStudentId,
      studyDayIST,
      weekKeyIST,
      createdAt: nowIso,
    };

    // Single atomic state update: saves attempt AND cross-links Practice -> Chapter-Wise Mock & Syllabus,
    // and PYQ Practice Sheet -> Year-Wise PYQ Tracker & Syllabus Main/Adv PYQ slots.
    setState((prev) => {
      const stu = prev.students[currentStudentId];
      let nextSyllabus = stu.syllabusProgress;
      let nextPyqLogs = stu.pyqLogs;

      const chId = next.chapterId;
      if (chId && (next.kind === 'practice_cbt' || next.kind === 'chapter_mock')) {
        const existingCh = nextSyllabus[chId] || createEmptyChapterProgress(chId);
        const solvedFromSheet = next.category === 'pyq_sheet' ? next.correct + next.wrong : 0;
        const pyqYr = next.year || new Date().getFullYear();
        const isAdv = next.exam === 'jee_advanced';
        nextSyllabus = {
          ...nextSyllabus,
          [chId]: {
            ...existingCh,
            chapterMockDone: true,
            chapterMockScore: next.score,
            ...(solvedFromSheet > 0
              ? isAdv
                ? {
                    advPyqSolved: (existingCh.advPyqSolved || 0) + solvedFromSheet,
                    advPyqYears: Array.from(new Set([...(existingCh.advPyqYears || []), pyqYr])),
                  }
                : {
                    mainPyqSolved: (existingCh.mainPyqSolved || 0) + solvedFromSheet,
                    mainPyqYears: Array.from(new Set([...(existingCh.mainPyqYears || []), pyqYr])),
                  }
              : {}),
            updatedAt: nowIso,
          },
        };
      }

      if (next.category === 'pyq_sheet' && next.correct + next.wrong > 0) {
        const pyqEntry: PyqYearLog = {
          id: `pyq_sheet_${id}`,
          studentId: currentStudentId,
          exam: next.exam === 'jee_advanced' ? 'jee_advanced' : 'jee_main',
          year: next.year || 2026,
          subject: next.subject && next.subject !== 'Full Syllabus' ? next.subject : 'Physics',
          chapterId: next.chapterId,
          solved: next.correct + next.wrong,
          correct: next.correct,
          studyDayIST,
          note: `${next.chapterName || next.title} (Synced from PYQ Practice Sheet)`,
          createdAt: nowIso,
        };
        nextPyqLogs = [pyqEntry, ...stu.pyqLogs];
      }

      return {
        ...prev,
        attempts: [next, ...prev.attempts],
        students: {
          ...prev.students,
          [currentStudentId]: {
            ...stu,
            syllabusProgress: nextSyllabus,
            pyqLogs: nextPyqLogs,
          },
        },
      };
    });

    if (firebaseUser) {
      setDoc(doc(db, 'workspaces', WORKSPACE_ID, 'testAttempts', id), {
        ownerUid: firebaseUser.uid,
        studentId: currentStudentId,
        kind: next.kind,
        exam: next.exam,
        title: next.title.slice(0, 160),
        subject: (next.subject || 'Full Syllabus').slice(0, 40),
        score: next.score,
        maxMarks: next.maxMarks,
        correct: next.correct,
        wrong: next.wrong,
        unattempted: next.unattempted,
        accuracy: next.accuracy,
        durationSec: next.durationSec,
        studyDayIST,
        weekKeyIST,
        shareWithBuddy: next.shareWithBuddy,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
    showToast(`Saved result for "${attempt.title}".`, 'success');
    return next;
  };

  const updateTestAttemptAiAnalysis = (attemptId: string, analysis: AiPercentileAnalysis) => {
    setState((prev) => ({
      ...prev,
      attempts: prev.attempts.map((a) =>
        a.id === attemptId
          ? {
              ...a,
              percentile: a.percentile || `${analysis.approxPercentile.toFixed(2)}`,
              aiAnalysis: analysis,
            }
          : a
      ),
    }));
  };

  const deleteTestAttempt = (id: string) => {
    setState((prev) => ({
      ...prev,
      manualDeletedIds: { ...(prev.manualDeletedIds || {}), [id]: true },
      attempts: prev.attempts.filter((a) => a.id !== id),
    }));
    if (firebaseUser) {
      deleteDoc(doc(db, 'workspaces', WORKSPACE_ID, 'testAttempts', id)).catch(() => {});
    }
  };

  const addMockMistake: AppContextValue['addMockMistake'] = (entry) => {
    if (!currentStudentId) return;
    const next: MockMistakeEntry = {
      ...entry,
      id: `mm_${Date.now().toString(36)}`,
      studentId: currentStudentId,
      createdAt: new Date().toISOString(),
    };
    updateMyStudent((s) => ({ ...s, mockMistakes: [next, ...s.mockMistakes] }));
    showToast('Logged mistake to Mistake Tracker.', 'success');
  };

  const toggleMockMistakeResolved = (id: string) => {
    updateMyStudent((s) => ({
      ...s,
      mockMistakes: s.mockMistakes.map((m) => (m.id === id ? { ...m, resolved: !m.resolved } : m)),
    }));
  };

  const deleteMockMistake = (id: string) => {
    setState((prev) => ({
      ...prev,
      manualDeletedIds: { ...(prev.manualDeletedIds || {}), [id]: true },
      students: currentStudentId
        ? {
            ...prev.students,
            [currentStudentId]: {
              ...prev.students[currentStudentId],
              mockMistakes: prev.students[currentStudentId].mockMistakes.filter((m) => m.id !== id),
            },
          }
        : prev.students,
    }));
  };

  // Shared Library
  const addLibraryItem: AppContextValue['addLibraryItem'] = (item) => {
    if (!currentStudentId) return;
    const now = new Date().toISOString();
    const id = `lib_${Date.now().toString(36)}`;
    const next: LibraryItem = {
      ...item,
      id,
      studentId: currentStudentId,
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({ ...prev, libraryItems: [next, ...prev.libraryItems] }));
    if (firebaseUser) {
      setDoc(doc(db, 'workspaces', WORKSPACE_ID, 'libraryItems', id), {
        ownerUid: firebaseUser.uid,
        studentId: currentStudentId,
        itemType: next.itemType,
        scope: next.scope,
        subject: next.subject,
        title: next.title.slice(0, 160),
        content: (next.content || '').slice(0, 20000),
        url: (next.url || '').slice(0, 1000),
        pinned: next.pinned,
        archived: next.archived,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    showToast(`Added "${item.title}" to Library.`, 'success');
  };

  const updateLibraryItem = (id: string, patch: Partial<LibraryItem>) => {
    setState((prev) => ({
      ...prev,
      libraryItems: prev.libraryItems.map((it) =>
        it.id === id ? { ...it, ...patch, updatedAt: new Date().toISOString() } : it
      ),
    }));
  };

  const deleteLibraryItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      manualDeletedIds: { ...(prev.manualDeletedIds || {}), [id]: true },
      libraryItems: prev.libraryItems.filter((it) => it.id !== id),
    }));
    if (firebaseUser) {
      deleteDoc(doc(db, 'workspaces', WORKSPACE_ID, 'libraryItems', id)).catch(() => {});
    }
  };

  // Together Chat (Offline Queue + Delivery/Read Receipts + Real Firestore Sync + Audit Log)
  const logTogetherAudit = useCallback(
    (action: string, detail: string) => {
      if (!currentStudentId) return;
      const evt: TogetherAuditEvent = {
        id: `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        studentId: currentStudentId,
        action: action.slice(0, 60),
        detail: detail.slice(0, 200),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        togetherAuditEvents: [evt, ...(prev.togetherAuditEvents || [])].slice(0, 100),
      }));
      if (firebaseUser) {
        setDoc(doc(db, 'workspaces', WORKSPACE_ID, 'auditEvents', evt.id), {
          ownerUid: firebaseUser.uid,
          studentId: currentStudentId,
          action: evt.action,
          detail: evt.detail,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
    },
    [currentStudentId, firebaseUser]
  );

  const pushChatMessageToCloud = useCallback(
    async (msg: ChatMessage) => {
      if (!firebaseUser || !isOnline) return false;
      try {
        await setDoc(doc(db, 'workspaces', WORKSPACE_ID, 'messages', msg.id), {
          ownerUid: firebaseUser.uid,
          studentId: msg.studentId,
          clientMessageId: msg.clientMessageId || msg.id,
          text: msg.text,
          replyToId: msg.replyToId || '',
          replyPreview: msg.replyPreview || '',
          attachmentName: msg.attachmentName || '',
          attachmentType: msg.attachmentType || '',
          pinned: msg.pinned,
          edited: msg.edited,
          deletedForAll: msg.deletedForAll,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setState((prev) => ({
          ...prev,
          messages: prev.messages.map((m) =>
            m.id === msg.id ? { ...m, status: 'delivered', deliveredAt: new Date().toISOString() } : m
          ),
        }));
        setLastSyncedAt(new Date().toISOString());
        return true;
      } catch {
        setState((prev) => ({
          ...prev,
          messages: prev.messages.map((m) => (m.id === msg.id ? { ...m, status: 'queued' } : m)),
        }));
        return false;
      }
    },
    [firebaseUser, isOnline]
  );

  const sendChatMessage: AppContextValue['sendChatMessage'] = (payload) => {
    if (!currentStudentId) return null;
    const now = new Date().toISOString();
    const id = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const initialStatus: ChatMessage['status'] = !isOnline ? 'queued' : firebaseUser ? 'sending' : 'sent';
    const msg: ChatMessage = {
      id,
      clientMessageId: id,
      studentId: currentStudentId,
      text: payload.text.trim().slice(0, 2000),
      replyToId: payload.replyToId,
      replyPreview: payload.replyPreview?.slice(0, 160),
      attachmentName: payload.attachmentName?.slice(0, 160),
      attachmentType: payload.attachmentType,
      attachmentSizeBytes: payload.attachmentSizeBytes,
      attachmentBlobId: payload.attachmentBlobId,
      status: initialStatus,
      deliveredAt: isOnline ? now : undefined,
      pinned: false,
      edited: false,
      deletedForAll: false,
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => {
      if (prev.messages.some((m) => m.id === id || m.clientMessageId === id)) return prev;
      return { ...prev, messages: [...prev.messages, msg] };
    });
    if (firebaseUser && isOnline) {
      void pushChatMessageToCloud(msg);
    }
    return msg;
  };

  const retryQueuedMessage = (id: string) => {
    const target = state.messages.find((m) => m.id === id);
    if (!target) return;
    if (!isOnline) {
      showToast('Still offline — message remains queued until connection returns.', 'info');
      return;
    }
    if (firebaseUser) {
      void pushChatMessageToCloud(target).then((ok) => {
        if (ok) showToast('Queued message delivered to cloud.', 'success');
      });
    } else {
      setState((prev) => ({
        ...prev,
        messages: prev.messages.map((m) =>
          m.id === id ? { ...m, status: 'sent', deliveredAt: new Date().toISOString() } : m
        ),
      }));
      showToast('Queued message marked sent locally.', 'success');
    }
  };

  // Auto-flush offline queued messages when browser reconnects
  useEffect(() => {
    if (!isOnline || !firebaseUser) return;
    const queued = state.messages.filter((m) => m.status === 'queued' && m.studentId === currentStudentId);
    queued.forEach((m) => {
      void pushChatMessageToCloud(m);
    });
  }, [isOnline, firebaseUser, currentStudentId]);

  const markBuddyMessagesRead = useCallback(() => {
    if (!currentStudentId) return;
    const now = new Date().toISOString();
    const unread = state.messages.filter((m) => m.studentId !== currentStudentId && !m.readByBuddyAt);
    if (unread.length === 0) return;
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.studentId !== currentStudentId && !m.readByBuddyAt
          ? { ...m, status: 'read', readByBuddyAt: now }
          : m
      ),
    }));
    if (firebaseUser && isOnline) {
      unread.forEach((m) => {
        updateDoc(doc(db, 'workspaces', WORKSPACE_ID, 'messages', m.id), {
          readByBuddyAt: now,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      });
    }
  }, [currentStudentId, state.messages, firebaseUser, isOnline]);

  const editChatMessage = (id: string, text: string) => {
    const clean = text.trim().slice(0, 2000);
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.id === id ? { ...m, text: clean, edited: true, updatedAt: new Date().toISOString() } : m
      ),
    }));
    if (firebaseUser && isOnline) {
      updateDoc(doc(db, 'workspaces', WORKSPACE_ID, 'messages', id), {
        text: clean,
        edited: true,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const togglePinChatMessage = (id: string) => {
    const target = state.messages.find((m) => m.id === id);
    const nextPinned = target ? !target.pinned : true;
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.id === id ? { ...m, pinned: nextPinned, updatedAt: new Date().toISOString() } : m
      ),
    }));
    if (firebaseUser && isOnline) {
      updateDoc(doc(db, 'workspaces', WORKSPACE_ID, 'messages', id), {
        pinned: nextPinned,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const deleteChatMessageForEveryone = (id: string) => {
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.id === id ? { ...m, text: '', deletedForAll: true, updatedAt: new Date().toISOString() } : m
      ),
    }));
    if (firebaseUser && isOnline) {
      updateDoc(doc(db, 'workspaces', WORKSPACE_ID, 'messages', id), {
        text: '',
        deletedForAll: true,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    logTogetherAudit('delete_for_everyone', `Deleted message ${id} for everyone`);
  };

  const updateTogetherConfig = (patch: Partial<TogetherPersonalConfig>) => {
    updateMyStudent((s) => ({ ...s, togetherConfig: { ...s.togetherConfig, ...patch } }));
  };

  // Settings, Themes, Recovery
  const updateVisualPrefs = (patch: Partial<VisualPreferences>) => {
    updateMyStudent((s) => ({ ...s, visualPrefs: { ...s.visualPrefs, ...patch } }));
  };

  const updateNotifPrefs = (patch: Partial<NotificationPreferences>) => {
    updateMyStudent((s) => ({ ...s, notifPrefs: { ...s.notifPrefs, ...patch } }));
  };

  const createRecoveryPoint = async (label: string): Promise<RecoveryPoint | null> => {
    if (!currentStudentId) return null;
    const snapshotJson = JSON.stringify(state);
    const hash = await sha256Hex(snapshotJson);
    const point: RecoveryPoint = {
      id: `rp_${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
      label: label.trim() || `Snapshot ${getStudyDayIST()}`,
      sha256: hash,
      recordCounts: {
        sessions: state.sessions.length,
        syllabusTracked: Object.keys(state.students[currentStudentId].syllabusProgress).length,
        pyqLogs: state.students[currentStudentId].pyqLogs.length,
        attempts: state.attempts.length,
        libraryItems: state.libraryItems.length,
        messages: state.messages.length,
      },
      snapshotJson,
    };
    updateMyStudent((s) => ({
      ...s,
      recoveryPoints: [point, ...s.recoveryPoints].slice(0, 8),
    }));
    showToast('SHA-256 verified recovery point created.', 'success');
    return point;
  };

  const restoreFromFullState = (restored: FullAppState) => {
    setState(restored);
    showToast('Workspace restored cleanly from verified backup.', 'success');
  };

  const resetLocalStudyBucket = () => {
    if (!currentStudentId) return;
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.studentId !== currentStudentId),
      attempts: prev.attempts.filter((a) => a.studentId !== currentStudentId),
      students: {
        ...prev.students,
        [currentStudentId]: {
          ...prev.students[currentStudentId],
          syllabusProgress: {},
          checklist: [],
          pyqLogs: [],
          wrongQuestions: [],
          mockMistakes: [],
        },
      },
    }));
    showToast('Local study bucket reset cleanly.', 'info');
  };

  const runFullAutoMaintenance = useCallback(
    async (trigger: 'auto_4am' | 'manual' = 'manual'): Promise<MaintenanceReport> => {
      const conn = await testFirestoreConnection();
      const { repairedState, report } = await runAutoMaintenanceSuite(
        state,
        currentStudentId,
        trigger,
        {
          ok: conn.ok,
          reason: conn.reason,
          connectedEmail: firebaseUser?.email || null,
        }
      );
      setState(repairedState);
      if (trigger === 'manual') {
        showToast(report.summary, report.healthPassed ? 'success' : 'info');
      }
      return report;
    },
    [state, currentStudentId, firebaseUser, showToast]
  );

  const checkForStudioUpdateNow: AppContextValue['checkForStudioUpdateNow'] = useCallback(
    async (opts) => {
      try {
        const res = await fetch('/api/app-version', { cache: 'no-store' });
        if (!res.ok) return { updated: false };
        const data = (await res.json()) as { buildVersion?: string; serverTimeMs?: number };
        if (typeof data.serverTimeMs === 'number') {
          setServerClockOffsetMs(data.serverTimeMs - Date.now());
        }
        const incomingVersion = data.buildVersion;
        const previousVersion = state.lastServerBuildVersion;
        if (window.__jeeCheckForAppUpdate) {
          await window.__jeeCheckForAppUpdate().catch(() => false);
        }
        if (incomingVersion && previousVersion && incomingVersion !== previousVersion) {
          setState((prev) => ({ ...prev, lastServerBuildVersion: incomingVersion }));
          if (!opts?.silent) {
            showToast('New Studio update installed! Refreshing while keeping your login & timers safe...', 'success');
          }
          void sendDeviceNotification(
            'JEE STUDY 2027 Updated',
            'Latest Studio changes were installed automatically at 4:00 AM IST. Your timers & data remain intact.'
          );
          if (opts?.autoReloadIfNew) {
            window.setTimeout(() => window.location.reload(), 1200);
          }
          return { updated: true, version: incomingVersion };
        }
        if (incomingVersion && !previousVersion) {
          setState((prev) => ({ ...prev, lastServerBuildVersion: incomingVersion }));
        }
        if (!opts?.silent) {
          showToast('App is up to date with the latest Studio build.', 'info');
        }
        return { updated: false, version: incomingVersion };
      } catch {
        if (!opts?.silent) {
          showToast('Update check skipped while offline. Will retry automatically at 4:00 AM IST.', 'info');
        }
        return { updated: false };
      }
    },
    [state.lastServerBuildVersion, showToast]
  );

  // Automatic 4:00 AM IST Auto-Update (pulls new Studio builds directly!), Auto-Repair, Auto-Fix, Auto-Health & Auto-Report Watcher
  const maintenanceRunningRef = useRef(false);
  useEffect(() => {
    if (!currentStudentId) return;
    const enabled = state.students[currentStudentId]?.notifPrefs?.daily4amResetCheck !== false;
    if (!enabled) return;

    const checkAndRun = async () => {
      if (maintenanceRunningRef.current) return;
      const todayIST = getStudyDayIST();
      if (state.lastAutoMaintenanceDayIST !== todayIST) {
        maintenanceRunningRef.current = true;
        try {
          await runFullAutoMaintenance('auto_4am');
          // Pull any new Studio update at 4:00 AM IST directly without losing login or running timers
          await checkForStudioUpdateNow({ silent: true, autoReloadIfNew: true });
        } finally {
          maintenanceRunningRef.current = false;
        }
      }
    };

    void checkAndRun();
    const timer = window.setInterval(() => {
      void checkAndRun();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [currentStudentId, state.lastAutoMaintenanceDayIST, checkForStudioUpdateNow]);

  const runHealthCheck = async () => {
    const report = await runFullAutoMaintenance('manual');
    return {
      passed: report.healthPassed,
      checks: report.checks.map((c) => ({ name: c.name, ok: c.ok, detail: c.detail })),
    };
  };

  const syncStatus: SyncStatusInfo = useMemo(
    () => ({
      isOnline,
      firebaseReachable,
      cloudConnected: !!firebaseUser,
      firebaseUserEmail: firebaseUser?.email || null,
      lastSyncedAt,
      pendingWrites,
      syncError,
    }),
    [isOnline, firebaseReachable, firebaseUser, lastSyncedAt, pendingWrites, syncError]
  );

  return (
    <AppContext.Provider
      value={{
        state,
        currentStudentId,
        buddyStudentId,
        currentStudent,
        buddyStudent,
        activeNav,
        setActiveNav,
        deepLink,
        navigateWithContext,
        clearDeepLink,
        currentDeviceId,
        syncStatus,
        toast,
        showToast,
        claimStudentAccount,
        signInStudent,
        connectGoogleCloudSync,
        disconnectGoogleCloudSync,
        signOut,
        recoverPasswordWithKey,
        recoverPasswordWithBuddyCode,
        generateBuddyResetCode,
        regenerateRecoveryKey,
        updatePassword,
        removeDevice,
        removeOtherDevices,
        updateWorkspace,
        resetTrophyChampionship,
        updateProfile,
        verifyCurrentAccountPassword,
        addChecklistItem,
        toggleChecklistItem,
        deleteChecklistItem,
        postDailyQuote,
        deleteDailyQuote,
        saveMonthlyCsvArchive,
        deleteMonthlyCsvArchive,
        importMonthlyCsv,
        updateActiveTimer,
        updateTimerPrefs,
        logStudySession,
        deleteStudySession,
        clearWeeklySessions,
        updateChapterProgress,
        addCustomChapter,
        updateCustomChapter,
        deleteChapter,
        logPyqYear,
        deletePyqLog,
        addWrongQuestion,
        toggleWrongQuestionRevised,
        deleteWrongQuestion,
        addPracticePaper,
        updatePracticePaper,
        deletePracticePaper,
        upsertPracticeImportRecord,
        deletePracticeImportRecord,
        addMockPaper,
        updateMockPaper,
        deleteMockPaper,
        addMockSeriesItem,
        updateMockSeriesItem,
        deleteMockSeriesItem,
        saveTestAttempt,
        updateTestAttemptAiAnalysis,
        deleteTestAttempt,
        addMockMistake,
        toggleMockMistakeResolved,
        deleteMockMistake,
        addLibraryItem,
        updateLibraryItem,
        deleteLibraryItem,
        sendChatMessage,
        retryQueuedMessage,
        markBuddyMessagesRead,
        editChatMessage,
        togglePinChatMessage,
        deleteChatMessageForEveryone,
        updateTogetherConfig,
        logTogetherAudit,
        updateVisualPrefs,
        updateNotifPrefs,
        createRecoveryPoint,
        restoreFromFullState,
        resetLocalStudyBucket,
        runHealthCheck,
        runFullAutoMaintenance,
        checkForStudioUpdateNow,
        serverClockOffsetMs,
      }}
    >
      {children}
      <div id="visual-warmth-overlay" aria-hidden="true" />
      <div id="visual-dim-overlay" aria-hidden="true" />
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
