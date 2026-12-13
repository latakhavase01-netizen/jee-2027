import { PdfQuestionSlice } from '../data/rankers/types';
import { StudentId, SubjectKey } from '../types';

export type PracticeSubject = 'Physics' | 'Chemistry' | 'Mathematics';
export type ExamPattern = 'jee_main' | 'jee_advanced';
export type UnifiedQuestionSource =
  | 'replica_pyq'
  | 'rankers_series'
  | 'yearwise_paper'
  | 'online_free'
  | 'manual'
  | 'library_book';

export type UnifiedQuestionType =
  | 'single_correct_mcq'
  | 'multiple_correct_mcq'
  | 'integer_type';

export type QuestionDifficulty = 'Easy' | 'Medium' | 'Hard' | 'Untagged';

export type MistakeNotebookCategory =
  | 'Conceptual Mistakes'
  | 'Calculation Mistakes'
  | 'Formula Mistakes'
  | 'Silly Mistakes'
  | 'Time Management Mistakes';

export type SpacedRevisionRating =
  | 'Easy'
  | 'Understood'
  | 'Difficult'
  | 'Need to Revise';

export interface UnifiedOption {
  label: 'A' | 'B' | 'C' | 'D';
  optionNumber: 1 | 2 | 3 | 4;
  text: string;
  figureSlice?: PdfQuestionSlice;
}

export interface UnifiedQuestion {
  id: string;
  dedupeHash: string;
  source: UnifiedQuestionSource;
  sourceLabel: string;
  sourceId: string;
  sourceUrl?: string;
  /** True when external source does not allow copying text; opens external link instead */
  linkOnly?: boolean;
  licenseNote?: string;
  examLevel: 'jee_main' | 'jee_advanced' | 'both';
  /** Original PYQ / Year-wise metadata attached to every question */
  year?: number;
  session?: string; // e.g., 'January' | 'April'
  examDate?: string; // e.g., '2025-01-22'
  shift?: string; // e.g., 'Shift 1' | 'Shift 2'
  language?: string; // e.g., 'English'
  paperType?: string; // e.g., 'Paper 1 (B.E./B.Tech)'
  /** Rankers paper number 1..14 if from Rankers series */
  rankersPaperNumber?: number;
  /** Library item id if extracted from Library book */
  libraryBookId?: string;
  libraryBookTitle?: string;
  pageNumber?: number;

  subject: PracticeSubject;
  subSubject?: SubjectKey; // Physics | Maths | PC | IOC | OC
  chapterId?: string; // Matches SYLLABUS_86 / custom chapter id when verified
  chapterName: string;
  hasVerifiedChapter: boolean;
  topic?: string;
  difficulty: QuestionDifficulty;
  type: UnifiedQuestionType;

  questionText: string;
  pdfUrl?: string;
  figureSlice?: PdfQuestionSlice;
  diagramDataUrl?: string;
  slices?: PdfQuestionSlice[];
  options?: UnifiedOption[];

  correctOption?: 1 | 2 | 3 | 4;
  correctOptions?: number[]; // 1..4 for multiple_correct_mcq (JEE Advanced)
  correctInteger?: number | string;
  answerVerified: boolean;
  needsReview?: boolean;
  solution?: string;
  concept?: string;

  isPrivate?: boolean;
  createdBy?: StudentId;
  createdAt?: string;
}

export interface CustomTestMarkingScheme {
  preset: 'jee_main' | 'jee_advanced' | 'no_negative' | 'custom';
  correct: number;
  incorrect: number;
  unattempted: number;
  partialMulti?: boolean; // JEE Advanced partial marking for multi-correct
}

export interface CustomTestConfig {
  title: string;
  examPattern: ExamPattern;
  subjects: PracticeSubject[];
  chapterIds: string[]; // selected chapter IDs from SYLLABUS_86 / custom chapters
  includeFullSyllabusPool: boolean; // allows pulling from Rankers 5-14 full-syllabus questions
  sources: UnifiedQuestionSource[];
  /** Optional fine-grained source filters */
  rankersPaperNumbers?: number[]; // subset of 1..14
  pyqYears?: number[];
  pyqSession?: string;
  pyqShift?: string;
  libraryBookIds?: string[];
  questionCount: number;
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Mixed';
  mixedDistribution: {
    easyPct: number;
    mediumPct: number;
    hardPct: number;
  };
  questionTypes: UnifiedQuestionType[];
  mode: 'timed_cbt' | 'instant_practice';
  durationMin: number;
  markingScheme: CustomTestMarkingScheme;
}

export interface CustomTestSnapshot {
  id: string;
  title: string;
  kind:
    | 'subject_practice'
    | 'custom_test'
    | 'daily_challenge'
    | 'mistake_retry'
    | 'weak_chapter_drill'
    | 'smart_revision';
  examPattern: ExamPattern;
  mode: 'timed_cbt' | 'instant_practice';
  durationMin: number;
  markingScheme: CustomTestMarkingScheme;
  subjects: PracticeSubject[];
  chapters: string[];
  sources: UnifiedQuestionSource[];
  config?: CustomTestConfig;
  questions: UnifiedQuestion[];
  offlineSaved?: boolean;
  createdAt: string;
}

export type UnifiedAnswerValue = string | number | number[] | null;

export interface PracticeAttemptRecord {
  id: string;
  studentId: StudentId;
  snapshotId: string;
  title: string;
  kind: CustomTestSnapshot['kind'];
  examPattern: ExamPattern;
  mode: 'timed_cbt' | 'instant_practice';
  subjects: PracticeSubject[];
  chapters: string[];
  sources: UnifiedQuestionSource[];
  totalQuestions: number;
  score: number;
  maxMarks: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  accuracy: number;
  timeSpentSec: number;
  status: 'in_progress' | 'completed';
  answers: Record<string, UnifiedAnswerValue>;
  markedForReview: string[];
  visited: string[];
  currentIndex: number;
  remainingSec: number;
  questionTimeSec: Record<string, number>;
  startedAt: string;
  completedAt?: string;
  studyDayIST: string;
  /** Kept inline so attempt review works even if snapshot is deleted */
  snapshot: CustomTestSnapshot;
}

export interface MistakeNotebookItem {
  id: string;
  questionId: string;
  question: UnifiedQuestion;
  reason: 'incorrect' | 'skipped' | 'bookmarked' | 'reported';
  sourceContext: 'mock_test' | 'practice';
  sourceTestName: string;
  mistakeCategory: MistakeNotebookCategory;
  personalNote: string;
  wrongCount: number;
  skipCount: number;
  resolved: boolean;
  lastSeenAt: string;
  createdAt: string;
}

export interface RevisionScheduleItem {
  questionId: string;
  question: UnifiedQuestion;
  rating: SpacedRevisionRating;
  intervalDays: 1 | 3 | 7 | 14 | 30;
  dueDateIST: string;
  reviewCount: number;
  correctStreak: number;
  lastReviewedAt: string;
}

export interface QuestionBookmarkItem {
  questionId: string;
  question: UnifiedQuestion;
  note: string;
  createdAt: string;
}

export interface QuestionReportItem {
  id: string;
  questionId: string;
  questionPreview: string;
  sourceLabel: string;
  reason: string;
  createdAt: string;
}

export interface DailyChallengeRecord {
  studyDayIST: string;
  snapshotId: string;
  attemptId?: string;
  totalQuestions: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  accuracy: number;
  score: number;
  maxMarks: number;
  completed: boolean;
  questionIds: string[];
  completedAt?: string;
}

export interface StudentPracticeStore {
  version: number;
  studentId: StudentId;
  dailyQuestionGoal: number;
  manualQuestions: UnifiedQuestion[]; // Source E (private)
  onlineFreeQuestions: UnifiedQuestion[]; // Source D (verified open-license or link-only)
  libraryExtractedQuestions: UnifiedQuestion[]; // Source F (private extracted from user's Library PDFs)
  snapshots: CustomTestSnapshot[];
  attempts: PracticeAttemptRecord[];
  mistakes: MistakeNotebookItem[];
  bookmarks: QuestionBookmarkItem[];
  personalNotes: Record<string, string>; // questionId -> note
  reports: QuestionReportItem[];
  revisions: RevisionScheduleItem[];
  dailyChallenges: DailyChallengeRecord[];
  updatedAt: string;
}

export interface ChapterMasteryStat {
  chapterId: string;
  chapterName: string;
  subject: PracticeSubject;
  subSubject: SubjectKey;
  attempted: number;
  correct: number;
  incorrect: number;
  accuracy: number;
  status: 'Strong' | 'Average' | 'Weak' | 'Insufficient Data' | 'Not Yet Practised';
  avgTimeSec: number;
}
