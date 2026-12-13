export type StudentId = 'riman' | 'annu';

export type SubjectKey = 'Physics' | 'Maths' | 'IOC' | 'OC' | 'PC';
export type SessionSubject = SubjectKey | 'Mock Test';
export type ActivityCategory =
  | 'Lecture'
  | 'Theory'
  | 'Practice'
  | 'PYQ'
  | 'Revision'
  | 'Mock review';

export type NavSection =
  | 'dashboard'
  | 'timer'
  | 'syllabus'
  | 'pyq'
  | 'practice'
  | 'mock'
  | 'library'
  | 'together'
  | 'settings';

export interface DeepLinkIntent {
  targetNav: NavSection;
  subject?: SubjectKey;
  chapterId?: string;
  tab?: string;
}

export type PriorityLevel = 'High' | 'Medium' | 'Low';
export type ExamScope = 'Both' | 'Partial' | 'Main Only' | 'Adv Only';
export type ThemeMode = 'light' | 'dark' | 'eye-comfort';

export interface WorkspaceConfig {
  dreamTitle: string;
  dreamSubtitle: string;
  targetCampus: string;
  jeeMainGoal: string;
  jeeAdvGoal: string;
  jeeMainDate: string; // ISO date string e.g. 2027-01-22T09:00:00+05:30
  jeeAdvDate: string;  // ISO date string e.g. 2027-05-18T09:00:00+05:30
  trophyResetAt?: string;
  sharedDailyGoalMin?: number;
  sharedWeeklyGoalMin?: number;
}

export interface StudentProfile {
  studentId: StudentId;
  accountId: string; // RIMAN-IIT2027 | ANNU-IIT2027
  displayName: string;
  buddyNickname?: string;
  email: string;
  targetCollege: string;
  branchGoal: string;
  studyLanguage?: string;
  targetExam?: string;
  prepLevel?: string;
  dailyStudyGoalMin?: number;
  weeklyStudyGoalMin?: number;
  defaultTimerMin?: number;
  statusText: string;
  avatarColor: string;
  avatarDataUrl?: string;
  passwordHash?: string;
  passwordSalt?: string;
  recoveryKeyHash?: string;
  recoveryKeySalt?: string;
  claimed: boolean;
  firebaseUid?: string;
}

export interface DeviceRecord {
  id: string;
  studentId: StudentId;
  deviceName: string;
  deviceType: 'laptop' | 'phone' | 'tablet' | 'desktop';
  browserInfo: string;
  createdAt: string;
  lastActiveAt: string;
  isCurrent?: boolean;
}

export interface SubtopicItem {
  id: string;
  title: string;
  done: boolean;
  revisions?: number[]; // e.g., [1, 2] for R1, R2 linked with 5-cycle revision
}

export interface RevisionCycleEntry {
  cycle: 1 | 2 | 3 | 4 | 5;
  completed: boolean;
  completedDate?: string; // IST YYYY-MM-DD
  durationMin?: number;
  note?: string;
}

export interface SyllabusChapterDef {
  id: string;
  order: number;
  subject: SubjectKey;
  name: string;
  scope: ExamScope;
  mainPriority: PriorityLevel;
  advPriority: PriorityLevel;
  totalLectures: number;
  dppTarget: number;
  mainPyqTarget: number;
  advPyqTarget: number;
  defaultSubtopics: string[];
  isCustom?: boolean;
}

export interface ChapterProgress {
  chapterId: string;
  starred: boolean;
  lecturesDone: number;
  lecturesAllDone: boolean;
  theoryDone: boolean;
  theorySource: string;
  notesDone: boolean;
  notesLink: string;
  dppsDone: number;
  dppsAllDone: boolean;
  chapterMockDone: boolean;
  chapterMockScore?: number;
  mainPyqSolved: number;
  mainPyqYears: number[]; // 2016..2026
  advPyqSolved: number;
  advPyqYears: number[]; // 1979..2026
  revisions: RevisionCycleEntry[];
  subtopics: SubtopicItem[];
  personalNotes: string;
  mistakesLog: string;
  updatedAt: string;
}

export interface StudySession {
  id: string;
  studentId: StudentId;
  studyDayIST: string; // YYYY-MM-DD
  weekKeyIST: string;  // YYYY-Www or Monday date YYYY-MM-DD
  mode: 'pomodoro' | 'stopwatch' | 'countdown' | 'manual';
  subject: SessionSubject;
  chapterId?: string;
  chapterName?: string;
  activity: ActivityCategory;
  durationSec: number;
  note: string;
  startedAt: string;
  endedAt: string;
}

export interface ActiveTimerState {
  running: boolean;
  mode: 'pomodoro' | 'stopwatch' | 'countdown';
  phase?: 'focus' | 'short_break' | 'long_break';
  cycleCount?: number;
  subject: SessionSubject;
  chapterId?: string;
  chapterName?: string;
  activity: ActivityCategory;
  note: string;
  startedAtMs: number | null;
  accumulatedSec: number;
  targetSec: number;
  updatedAt: string;
}

export interface DailyChecklistItem {
  id: string;
  studentId: StudentId;
  studyDayIST: string;
  text: string;
  done: boolean;
  subject?: SubjectKey;
  createdAt: string;
}

export interface DailyQuote {
  id: string;
  studentId: StudentId;
  studyDayIST: string;
  quote: string;
  author: string;
  createdAt: string;
}

export interface MonthlyCsvArchive {
  id: string;
  studentId: StudentId;
  monthKey: string; // YYYY-MM
  label: string;
  csvContent: string;
  createdAt: string;
}

export interface PyqYearLog {
  id: string;
  studentId: StudentId;
  exam: 'jee_main' | 'jee_advanced';
  year: number;
  subject: SubjectKey | 'All';
  chapterId?: string;
  solved: number;
  correct: number;
  studyDayIST: string;
  note?: string;
  createdAt: string;
}

export interface WrongQuestionNote {
  id: string;
  studentId: StudentId;
  exam: 'jee_main' | 'jee_advanced' | 'practice';
  year?: number;
  subject: SubjectKey;
  chapterName: string;
  questionRef: string;
  mistakeSummary: string;
  correctionNote: string;
  revised: boolean;
  createdAt: string;
}

export type QuestionType =
  | 'single_choice'
  | 'double_choice'
  | 'multiple_choice'
  | 'integer'
  | 'numerical'
  | 'matrix_match';

export interface DiagramBoundingBox {
  yMin: number; // 0..1000 normalized PDF page coordinate
  xMin: number;
  yMax: number;
  xMax: number;
}

export interface TestQuestion {
  id: string;
  qNo: number;
  type: QuestionType;
  subject: SubjectKey;
  sourceLabel?: string;
  pageNumber?: number;
  prompt: string;
  options?: string[]; // Exact options from PDF (4 for MCQ, empty for integer/numerical)
  correctOptionIndex?: number; // 0..3 for single_choice
  correctOptionIndices?: number[]; // e.g. [0, 2] for double_choice / multiple_choice
  correctInteger?: string; // numeric or matrix match answer
  answerRaw?: string; // Exact raw string from PDF last-page answer key
  answerVerified?: boolean;
  hasDiagram?: boolean;
  diagramBox?: DiagramBoundingBox;
  diagramDataUrl?: string; // Exact cropped image from original PDF page
  diagramCaption?: string;
  fallbackPageImageDataUrl?: string; // Original PDF page snapshot preserved when extraction is uncertain
  needsManualReview?: boolean;
  reviewReason?: string;
  marksPos: number;
  marksNeg: number;
  partialMarks?: boolean;
  solution?: string;
}

export interface PracticeTestPaper {
  id: string;
  category: 'jee_replica' | 'pyq_sheet';
  subject: SubjectKey;
  chapterId?: string;
  chapterName?: string;
  title: string;
  sourceName: string;
  durationMin: number;
  durationSource?: 'official' | 'app_setting';
  markingPos: number;
  markingNeg: number;
  markingSource?: 'official' | 'app_setting';
  questions: TestQuestion[];
  pdfFileId?: string;
  fileName?: string;
  fileSizeBytes?: number;
  fileHash?: string;
  pageCount?: number;
  answerKeyPage?: number;
  answerKeyVerified?: boolean;
  answerKeyEntries?: Record<string, string>; // qNo string -> raw answer from last page
  verified?: boolean;
  manualReviewCount?: number;
  importRecordId?: string;
  createdBy: StudentId;
  createdAt: string;
  updatedAt?: string;
}

export type PracticeImportStatus =
  | 'queued'
  | 'validating'
  | 'extracting_answer_key'
  | 'extracting_questions'
  | 'verifying'
  | 'completed'
  | 'needs_review'
  | 'failed'
  | 'duplicate';

export interface PracticeImportRecord {
  id: string;
  category: 'jee_replica' | 'pyq_sheet';
  subject: SubjectKey;
  chapterId?: string;
  chapterName?: string;
  fileName: string;
  fileSizeBytes: number;
  fileHash?: string;
  pageCount: number;
  status: PracticeImportStatus;
  stageDetail?: string;
  progressPct: number;
  lastPageAnalyzed: boolean;
  answerKeyPage?: number;
  answerKeyVerified: boolean;
  answerKeyCount: number;
  questionsExtracted: number;
  manualReviewCount: number;
  diagramCount: number;
  questionTypeCounts?: Partial<Record<QuestionType, number>>;
  testCreated: boolean;
  testVerified: boolean;
  paperId?: string;
  pdfFileId?: string;
  duplicateOfPaperId?: string;
  duplicateOfTitle?: string;
  warnings?: string[];
  error?: string;
  createdBy: StudentId;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface MockPaperDef {
  id: string;
  exam: 'jee_main' | 'jee_advanced';
  year: number;
  shift: string;
  title: string;
  sourceName: string;
  durationMin: number;
  maxMarks: number;
  questions: TestQuestion[];
  pdfFileId?: string;
  createdBy: StudentId;
  createdAt: string;
}

export interface MockSeriesItem {
  id: string;
  seriesName: string;
  provider: string; // Allen, Resonance, FIITJEE, PW, MathonGo, Custom
  exam: 'jee_main' | 'jee_advanced';
  testNo: number;
  title: string;
  maxMarks: number;
  durationMin: number;
  scheduledDate?: string;
  pdfFileId?: string;
  pdfFileName?: string;
  sourceName?: string;
  syllabusScope?: string;
  notes?: string;
  questions?: TestQuestion[];
  createdBy: StudentId;
  createdAt: string;
}

export interface AiPercentileAnalysis {
  approxPercentile: number;
  percentileRange: string;
  estimatedAirBand: string;
  verdict: string;
  summary: string;
  actionItems: string[];
  model?: string;
  generatedAt: string;
}

export interface TestAttempt {
  id: string;
  studentId: StudentId;
  kind: 'practice_cbt' | 'chapter_mock' | 'full_mock';
  exam: 'jee_main' | 'jee_advanced' | 'practice';
  category?: 'jee_replica' | 'pyq_sheet';
  sourceType?: 'yearwise' | 'series' | 'custom';
  year?: number;
  percentile?: string;
  paperId?: string;
  title: string;
  subject?: SubjectKey | 'Full Syllabus';
  chapterId?: string;
  chapterName?: string;
  score: number;
  maxMarks: number;
  correct: number;
  wrong: number;
  unattempted: number;
  accuracy: number;
  durationSec: number;
  studyDayIST: string;
  weekKeyIST: string;
  shareWithBuddy: boolean;
  answers?: Record<string, string | number | number[]>;
  questionTimeSec?: Record<number, number>;
  startedAt?: string;
  subjectBreakdown?: Partial<Record<SubjectKey, { score: number; maxMarks: number }>>;
  aiAnalysis?: AiPercentileAnalysis;
  createdAt: string;
}

export type MistakeCategory =
  | 'Conceptual Gap'
  | 'Silly / Calculation Error'
  | 'Formula Forgotten'
  | 'Misread Question'
  | 'Time Pressure'
  | 'Guesswork / Negative Trap'
  | 'Revision Pending';

export interface MockMistakeEntry {
  id: string;
  studentId: StudentId;
  attemptId?: string;
  testTitle: string;
  subject: SubjectKey;
  topic: string;
  category: MistakeCategory;
  preventionNote: string;
  resolved: boolean;
  createdAt: string;
}

export interface LibraryItem {
  id: string;
  studentId: StudentId;
  itemType: 'note' | 'file' | 'link';
  scope: 'shared' | 'private';
  subject: SubjectKey | 'General';
  title: string;
  content?: string; // rich text / markdown note
  url?: string;
  fileName?: string;
  fileSizeBytes?: number;
  mimeType?: string;
  fileBlobId?: string; // IndexedDB key for binary PDF/file
  assetUrl?: string; // Optional static bundled asset URL (e.g. Rankers PDFs)
  folderPath?: string; // Optional virtual subfolder inside subject (e.g. rankers_test_series/question_papers | rankers_test_series/solutions)
  fileHash?: string;
  pinned: boolean;
  archived: boolean;
  lastOpenedPage?: number;
  bookmarks?: number[];
  personalReaderNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  clientMessageId?: string;
  studentId: StudentId;
  text: string;
  replyToId?: string;
  replyPreview?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentSizeBytes?: number;
  attachmentBlobId?: string;
  status?: 'sending' | 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
  deliveredAt?: string;
  readByBuddyAt?: string;
  pinned: boolean;
  edited: boolean;
  deletedForAll: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BuddyActivityPrivacy {
  showOnline: boolean;
  showCurrentTimer: boolean;
  showTodayHours: boolean;
  showGoalProgress: boolean;
  showStreak: boolean;
}

export interface TogetherPersonalConfig {
  pinEnabled: boolean;
  pinHash?: string;
  pinSalt?: string;
  autoLockMinutes: number; // 0 = manual, 5, 15, 30
  hidePreviews?: boolean;
  biometricEnabled?: boolean;
  biometricCredId?: string;
  failedPinAttempts?: number;
  pinLockoutUntilMs?: number;
  wallpaperId: string;
  customWallpaperDataUrl?: string;
  randomGalleryEnabled?: boolean;
  muted: boolean;
  mutedUntilIso?: string | null;
  savedMessageIds: string[];
  deletedForMeIds: string[];
  clearedBeforeIso?: string;
  shareActivityWithBuddy?: BuddyActivityPrivacy;
}

export interface TogetherAuditEvent {
  id: string;
  studentId: StudentId;
  action: string;
  detail: string;
  createdAt: string;
}

export interface MaintenanceReport {
  id: string;
  studyDayIST: string;
  runAtIso: string;
  trigger: 'auto_4am' | 'manual';
  autoUpdateOk: boolean;
  autoRepairCount: number;
  autoFixCount: number;
  healthPassed: boolean;
  checks: Array<{
    name: string;
    category: 'update' | 'repair' | 'fix' | 'health';
    ok: boolean;
    detail: string;
  }>;
  summary: string;
}

export interface TimerPreferences {
  pomodoroFocusMin: number;
  pomodoroShortBreakMin: number;
  pomodoroLongBreakMin: number;
  pomodoroCycles: number;
  countdownHours: number;
  countdownMinutes: number;
  countdownSeconds: number;
  autoSaveSession: boolean;
  soundOn: boolean;
  alarmTone: 'classic_chime' | 'soft_bell' | 'digital_beep' | 'focus_gong' | 'custom_ringtone' | 'custom_voice';
  volume: number; // 0..1
  voiceAnnouncements: boolean;
  vibrateOnAlarm: boolean;
  customRingtoneName?: string;
  customVoiceName?: string;
}

export interface VisualPreferences {
  theme: ThemeMode;
  warmthLevel: number; // 0..100 for eye-comfort
  dimmingLevel: number; // 0..50
  largeText: boolean;
  highContrastFocus: boolean;
  reducedMotion: boolean;
}

export interface NotificationPreferences {
  studyReminders: boolean;
  dailyChecklistAlert: boolean;
  buddyActivityAlerts: boolean;
  mockScheduleAlerts: boolean;
  daily4amResetCheck: boolean;
}

export interface RecoveryPoint {
  id: string;
  createdAt: string;
  label: string;
  sha256: string;
  recordCounts: {
    sessions: number;
    syllabusTracked: number;
    pyqLogs: number;
    attempts: number;
    libraryItems: number;
    messages: number;
  };
  snapshotJson: string;
}

export interface StudentWorkspaceData {
  profile: StudentProfile;
  syllabusProgress: Record<string, ChapterProgress>;
  customChapters: SyllabusChapterDef[];
  deletedDefaultChapterIds: string[];
  checklist: DailyChecklistItem[];
  pyqLogs: PyqYearLog[];
  wrongQuestions: WrongQuestionNote[];
  mockMistakes: MockMistakeEntry[];
  csvArchives: MonthlyCsvArchive[];
  togetherConfig: TogetherPersonalConfig;
  timerPrefs: TimerPreferences;
  visualPrefs: VisualPreferences;
  notifPrefs: NotificationPreferences;
  activeTimer: ActiveTimerState;
  buddyResetCode?: {
    code: string;
    expiresAt: string;
    forStudent: StudentId;
  };
  recoveryPoints: RecoveryPoint[];
  lastHealthCheckIST?: string;
}

export interface FullAppState {
  workspace: WorkspaceConfig;
  students: Record<StudentId, StudentWorkspaceData>;
  devices: DeviceRecord[];
  sessions: StudySession[];
  quotes: DailyQuote[];
  practicePapers: PracticeTestPaper[];
  practiceImportRecords?: PracticeImportRecord[];
  mockPapers: MockPaperDef[];
  mockSeries: MockSeriesItem[];
  attempts: TestAttempt[];
  libraryItems: LibraryItem[];
  messages: ChatMessage[];
  togetherAuditEvents: TogetherAuditEvent[];
  maintenanceReports: MaintenanceReport[];
  lastAutoMaintenanceDayIST?: string;
  lastServerBuildVersion?: string;
  manualDeletedIds?: Record<string, true>;
}
