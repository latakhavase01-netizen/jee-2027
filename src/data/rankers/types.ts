export type RankersSubject = 'Physics' | 'Chemistry' | 'Mathematics';
export type RankersQuestionType = 'single_correct_mcq' | 'integer_type';
export type RankersOptionLabel = 'A' | 'B' | 'C' | 'D';

/** Normalized 0..1 coordinates on the original PDF page */
export interface PdfCropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PdfQuestionSlice {
  pageNumber: number; // 1-indexed page in original PDF
  rect: PdfCropRect;
}

export interface RankersOption {
  label: RankersOptionLabel;
  optionNumber: 1 | 2 | 3 | 4;
  /** Typed text / KaTeX expression for this option */
  text: string;
  /** Optional tight crop for purely visual options (graphs, chemical structures, or complex stacked equations) */
  figureSlice?: PdfQuestionSlice;
}

export interface RankersQuestion {
  qNo: number; // 1..75
  subject: RankersSubject;
  type: RankersQuestionType;
  chapter: string; // Verified Page-1 chapter for Papers 1-4; "Full Syllabus (Subject)" for Papers 5-10
  /** Clean typed question statement formatted for KaTeX */
  questionText?: string;
  /** Separate tight figure/diagram/graph/structure crop ONLY when required */
  figureSlice?: PdfQuestionSlice;
  /** Four separate clickable options A, B, C, D for Single-Correct MCQ questions */
  options?: RankersOption[];
  /** Reference slices from original PDF (used only if user toggles optional original-scan reference in review) */
  slices: PdfQuestionSlice[];
  /** Verified official answer from the PDF answer key page */
  correctOption?: 1 | 2 | 3 | 4;
  correctInteger?: number;
  /** Verified step-by-step / official solution matching the answer key */
  solution: string;
}

export interface RankersTestDef {
  id: string; // e.g. 'jee_rankers_2026_p1' .. 'jee_rankers_2026_p14'
  testCode?: string; // e.g. 'JRTS-001' .. 'JRTS-014'
  paperNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;
  name: string; // e.g. 'JEE Rankers Test Series 11 – Paper 11'
  shortName: string; // e.g. 'Paper 11'
  badge: string; // 'Part Syllabus Test' | 'Full Syllabus Test'
  isFullSyllabus?: boolean;
  hasVerifiedChapters?: boolean;
  syllabusNote?: string;
  seriesLabel: string; // 'JEE Rankers Test Series 2026'
  pdfUrl: string; // '/assets/aistudio/...'
  totalPages: number;
  answerKeyPage: number;
  totalQuestions: 75;
  durationMin: 180;
  maxMarks: 300;
  markingScheme: {
    correct: 4;
    incorrect: -1;
    unattempted: 0;
  };
  syllabus: {
    Physics: string[];
    Chemistry: string[];
    Mathematics: string[];
  };
  questions: RankersQuestion[];
}

export interface RankersQuestionResult {
  qNo: number;
  subject: RankersSubject;
  type: RankersQuestionType;
  chapter: string;
  userAnswer: string | number | null;
  correctAnswer: string;
  status: 'correct' | 'incorrect' | 'unattempted';
  marks: number; // +4, -1, 0
  timeSec?: number;
}

export interface RankersSubjectSummary {
  subject: RankersSubject;
  score: number;
  maxMarks: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  accuracy: number;
  timeSec: number;
  mcqCorrect: number;
  mcqIncorrect: number;
  mcqUnattempted: number;
  intCorrect: number;
  intIncorrect: number;
  intUnattempted: number;
}

export interface RankersChapterSummary {
  chapter: string;
  subject: RankersSubject;
  total: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  score: number;
  maxMarks: number;
  accuracy: number;
  tag: 'Strength' | 'Average' | 'Weakness' | 'Unattempted';
}

export interface RankersFreePercentileReport {
  approxPercentile: number;
  percentileRange: string;
  estimatedAir: number;
  estimatedAirBand: string;
  categoryBand: string;
  verdict: string;
  paperDifficultyNote: string;
  summary: string;
  actionItems: string[];
  strengths: string[];
  weaknesses: string[];
}

export interface RankersEvaluation {
  testId: string;
  totalScore: number;
  maxMarks: number;
  percentage: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  accuracy: number;
  mcq: {
    total: number;
    correct: number;
    incorrect: number;
    unattempted: number;
    score: number;
    maxMarks: number;
    accuracy: number;
  };
  integer: {
    total: number;
    correct: number;
    incorrect: number;
    unattempted: number;
    score: number;
    maxMarks: number;
    accuracy: number;
  };
  subjects: Record<RankersSubject, RankersSubjectSummary>;
  chapters: RankersChapterSummary[];
  questionResults: RankersQuestionResult[];
  percentileReport: RankersFreePercentileReport;
}
