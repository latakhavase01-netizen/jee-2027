import {
  ActiveTimerState,
  ChapterProgress,
  FullAppState,
  StudentId,
  StudentWorkspaceData,
} from '../types';

export interface CloudVaultPayload {
  version: number;
  studentId: StudentId;
  syncedAtIso: string;
  profile: Partial<StudentWorkspaceData['profile']>;
  syllabusProgress: Record<string, ChapterProgress>;
  customChapters: StudentWorkspaceData['customChapters'];
  deletedDefaultChapterIds: string[];
  checklist: StudentWorkspaceData['checklist'];
  pyqLogs: StudentWorkspaceData['pyqLogs'];
  wrongQuestions: StudentWorkspaceData['wrongQuestions'];
  mockMistakes: StudentWorkspaceData['mockMistakes'];
  csvArchives: StudentWorkspaceData['csvArchives'];
  togetherConfig: StudentWorkspaceData['togetherConfig'];
  timerPrefs: StudentWorkspaceData['timerPrefs'];
  visualPrefs: StudentWorkspaceData['visualPrefs'];
  notifPrefs: StudentWorkspaceData['notifPrefs'];
  practicePapers: FullAppState['practicePapers'];
  practiceImportRecords: NonNullable<FullAppState['practiceImportRecords']>;
  mockPapers: FullAppState['mockPapers'];
  mockSeries: FullAppState['mockSeries'];
  attempts: FullAppState['attempts'];
  manualDeletedIds: Record<string, true>;
}

function mergeById<T extends { id: string; updatedAt?: string; createdAt?: string }>(
  localList: T[],
  remoteList: T[],
  deletedIds: Record<string, true>
): T[] {
  const map = new Map<string, T>();
  for (const item of localList || []) {
    if (item?.id && !deletedIds[item.id]) map.set(item.id, item);
  }
  for (const item of remoteList || []) {
    if (!item?.id || deletedIds[item.id]) continue;
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
    } else {
      const prevTime = Date.parse(prev.updatedAt || prev.createdAt || '') || 0;
      const nextTime = Date.parse(item.updatedAt || item.createdAt || '') || 0;
      map.set(item.id, nextTime >= prevTime ? { ...prev, ...item } : { ...item, ...prev });
    }
  }
  return Array.from(map.values());
}

export function buildStudentVaultPayload(
  state: FullAppState,
  studentId: StudentId
): CloudVaultPayload {
  const stu = state.students[studentId];
  // Strip any oversized base64 snapshots; keep all study data intact
  const payload: CloudVaultPayload = {
    version: 2,
    studentId,
    syncedAtIso: new Date().toISOString(),
    profile: {
      displayName: stu.profile.displayName,
      buddyNickname: stu.profile.buddyNickname,
      email: stu.profile.email,
      targetCollege: stu.profile.targetCollege,
      branchGoal: stu.profile.branchGoal,
      studyLanguage: stu.profile.studyLanguage,
      targetExam: stu.profile.targetExam,
      dailyStudyGoalMin: stu.profile.dailyStudyGoalMin,
      avatarColor: stu.profile.avatarColor,
      avatarDataUrl:
        stu.profile.avatarDataUrl && stu.profile.avatarDataUrl.length <= 200000
          ? stu.profile.avatarDataUrl
          : undefined,
      statusText: stu.profile.statusText,
      claimed: stu.profile.claimed,
      passwordHash: stu.profile.passwordHash,
      passwordSalt: stu.profile.passwordSalt,
      recoveryKeyHash: stu.profile.recoveryKeyHash,
      recoveryKeySalt: stu.profile.recoveryKeySalt,
    },
    syllabusProgress: stu.syllabusProgress || {},
    customChapters: stu.customChapters || [],
    deletedDefaultChapterIds: stu.deletedDefaultChapterIds || [],
    checklist: stu.checklist || [],
    pyqLogs: stu.pyqLogs || [],
    wrongQuestions: stu.wrongQuestions || [],
    mockMistakes: stu.mockMistakes || [],
    csvArchives: (stu.csvArchives || []).slice(0, 24),
    togetherConfig: stu.togetherConfig,
    timerPrefs: stu.timerPrefs,
    visualPrefs: stu.visualPrefs,
    notifPrefs: stu.notifPrefs,
    practicePapers: (state.practicePapers || []).map((p) => ({
      ...p,
      // Keep base64 diagram/fallback crops reasonable for cloud vault doc size limits
      questions: (p.questions || []).map((q) => ({
        ...q,
        diagramDataUrl:
          q.diagramDataUrl && q.diagramDataUrl.length <= 60000 ? q.diagramDataUrl : undefined,
        fallbackPageImageDataUrl:
          q.fallbackPageImageDataUrl && q.fallbackPageImageDataUrl.length <= 60000
            ? q.fallbackPageImageDataUrl
            : undefined,
      })),
    })),
    practiceImportRecords: state.practiceImportRecords || [],
    mockPapers: state.mockPapers || [],
    mockSeries: state.mockSeries || [],
    attempts: (state.attempts || []).filter((a) => a.studentId === studentId),
    manualDeletedIds: state.manualDeletedIds || {},
  };
  return payload;
}

export function mergeStudentVaultIntoState(
  prev: FullAppState,
  studentId: StudentId,
  remote: Partial<CloudVaultPayload>
): FullAppState {
  const stu = prev.students[studentId];
  const mergedDeleted: Record<string, true> = {
    ...(prev.manualDeletedIds || {}),
    ...(remote.manualDeletedIds || {}),
  };

  // Merge 86-chapter syllabus progress by newest updatedAt per chapter (never wipes progress)
  const mergedSyllabus: Record<string, ChapterProgress> = { ...(stu.syllabusProgress || {}) };
  if (remote.syllabusProgress && typeof remote.syllabusProgress === 'object') {
    for (const [chId, remProg] of Object.entries(remote.syllabusProgress)) {
      const locProg = mergedSyllabus[chId];
      if (!locProg) {
        mergedSyllabus[chId] = remProg;
      } else {
        const locMs = Date.parse(locProg.updatedAt || '') || 0;
        const remMs = Date.parse(remProg.updatedAt || '') || 0;
        if (remMs >= locMs) {
          mergedSyllabus[chId] = {
            ...locProg,
            ...remProg,
            mainPyqYears: Array.from(new Set([...(locProg.mainPyqYears || []), ...(remProg.mainPyqYears || [])])),
            advPyqYears: Array.from(new Set([...(locProg.advPyqYears || []), ...(remProg.advPyqYears || [])])),
          };
        }
      }
    }
  }

  const mergedCustomChapters = mergeById(
    stu.customChapters || [],
    remote.customChapters || [],
    mergedDeleted
  );
  const mergedDeletedDefaultIds = Array.from(
    new Set([...(stu.deletedDefaultChapterIds || []), ...(remote.deletedDefaultChapterIds || [])])
  );
  const mergedChecklist = mergeById(stu.checklist || [], remote.checklist || [], mergedDeleted);
  const mergedPyqLogs = mergeById(stu.pyqLogs || [], remote.pyqLogs || [], mergedDeleted);
  const mergedWrongQs = mergeById(stu.wrongQuestions || [], remote.wrongQuestions || [], mergedDeleted);
  const mergedMistakes = mergeById(stu.mockMistakes || [], remote.mockMistakes || [], mergedDeleted);
  const mergedCsvArchives = mergeById(stu.csvArchives || [], remote.csvArchives || [], mergedDeleted);

  const mergedPracticePapers = mergeById(
    prev.practicePapers || [],
    remote.practicePapers || [],
    mergedDeleted
  );
  const mergedPracticeImportRecords = mergeById(
    prev.practiceImportRecords || [],
    remote.practiceImportRecords || [],
    mergedDeleted
  );
  const mergedMockPapers = mergeById(
    prev.mockPapers || [],
    remote.mockPapers || [],
    mergedDeleted
  );
  const mergedMockSeries = mergeById(
    prev.mockSeries || [],
    remote.mockSeries || [],
    mergedDeleted
  );

  // Merge student attempts without touching buddy attempts
  const otherAttempts = (prev.attempts || []).filter((a) => a.studentId !== studentId);
  const myLocalAttempts = (prev.attempts || []).filter((a) => a.studentId === studentId);
  const myMergedAttempts = mergeById(myLocalAttempts, remote.attempts || [], mergedDeleted);
  const allAttempts = [...myMergedAttempts, ...otherAttempts].sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );

  const mergedTogether = remote.togetherConfig
    ? {
        ...stu.togetherConfig,
        ...remote.togetherConfig,
        savedMessageIds: Array.from(
          new Set([
            ...(stu.togetherConfig.savedMessageIds || []),
            ...(remote.togetherConfig.savedMessageIds || []),
          ])
        ),
        deletedForMeIds: Array.from(
          new Set([
            ...(stu.togetherConfig.deletedForMeIds || []),
            ...(remote.togetherConfig.deletedForMeIds || []),
          ])
        ),
      }
    : stu.togetherConfig;

  return {
    ...prev,
    manualDeletedIds: mergedDeleted,
    practicePapers: mergedPracticePapers,
    practiceImportRecords: mergedPracticeImportRecords,
    mockPapers: mergedMockPapers,
    mockSeries: mergedMockSeries,
    attempts: allAttempts,
    students: {
      ...prev.students,
      [studentId]: {
        ...stu,
        profile: remote.profile ? { ...stu.profile, ...remote.profile } : stu.profile,
        syllabusProgress: mergedSyllabus,
        customChapters: mergedCustomChapters,
        deletedDefaultChapterIds: mergedDeletedDefaultIds,
        checklist: mergedChecklist,
        pyqLogs: mergedPyqLogs,
        wrongQuestions: mergedWrongQs,
        mockMistakes: mergedMistakes,
        csvArchives: mergedCsvArchives,
        togetherConfig: mergedTogether,
        timerPrefs: remote.timerPrefs ? { ...stu.timerPrefs, ...remote.timerPrefs } : stu.timerPrefs,
        visualPrefs: remote.visualPrefs ? { ...stu.visualPrefs, ...remote.visualPrefs } : stu.visualPrefs,
        notifPrefs: remote.notifPrefs ? { ...stu.notifPrefs, ...remote.notifPrefs } : stu.notifPrefs,
      },
    },
  };
}

export function shouldAdoptRemoteTimer(
  localTimer: ActiveTimerState | undefined,
  remoteTimer: ActiveTimerState | undefined
): boolean {
  if (!remoteTimer) return false;
  if (!localTimer) return true;
  const localMs = Date.parse(localTimer.updatedAt || '') || 0;
  const remoteMs = Date.parse(remoteTimer.updatedAt || '') || 0;
  return remoteMs > localMs;
}
