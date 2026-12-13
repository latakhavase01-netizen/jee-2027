import assert from 'node:assert/strict';
import { SYLLABUS_86 } from '../src/data/syllabus86';
import {
  buildDailyChallengeSnapshot,
  buildUnifiedQuestionBank,
  computeChapterMasteryStats,
  computeNextRevisionInterval,
  evaluateSingleUnifiedQuestion,
  generateCustomTestSnapshot,
  MIN_ATTEMPTS_FOR_WEAK_VERDICT,
} from '../src/lib/practiceQuestionBank';
import { createEmptyPracticeStore } from '../src/lib/practiceStore';
import { FullAppState } from '../src/types';
import { CustomTestConfig, PracticeAttemptRecord } from '../src/types/practiceEngine';

const state = {
  practicePapers: [],
  mockPapers: [],
  mockSeries: [],
} as unknown as FullAppState;
const pStore = createEmptyPracticeStore('riman');

// 1. Unified Question Bank Integrity (1,050 Rankers Qs, Papers 1-4 chapter-tagged, 5-14 untagged full syllabus)
const bank = buildUnifiedQuestionBank(state, pStore, SYLLABUS_86, 'riman');
assert.equal(bank.length, 1050, `Expected 1050 Rankers questions in default bank, got ${bank.length}`);

const p1To4 = bank.filter((q) => (q.rankersPaperNumber || 0) <= 4);
const p5To14 = bank.filter((q) => (q.rankersPaperNumber || 0) >= 5);
assert.equal(p1To4.length, 300, 'Expected 300 questions in Rankers Papers 1-4');
assert.equal(p5To14.length, 750, 'Expected 750 questions in Rankers Papers 5-14');
assert.ok(
  p1To4.filter((q) => q.hasVerifiedChapter).length >= 250,
  'Expected Papers 1-4 questions to map cleanly to SYLLABUS_86 chapter IDs'
);
assert.equal(
  p5To14.filter((q) => q.hasVerifiedChapter).length,
  0,
  'Full Syllabus Papers 5-14 must NEVER have fabricated chapter tags'
);

// 2. Custom Test Generation (JEE Main & JEE Advanced, zero duplicates, strict count guard)
const mainConfig: CustomTestConfig = {
  title: 'Custom PCM Test',
  examPattern: 'jee_main',
  subjects: ['Physics', 'Chemistry', 'Mathematics'],
  chapterIds: [],
  includeFullSyllabusPool: true,
  sources: ['rankers_series'],
  questionCount: 45,
  difficulty: 'Mixed',
  mixedDistribution: { easyPct: 30, mediumPct: 40, hardPct: 30 },
  questionTypes: ['single_correct_mcq', 'integer_type'],
  mode: 'timed_cbt',
  durationMin: 90,
  markingScheme: { preset: 'jee_main', correct: 4, incorrect: -1, unattempted: 0 },
};

const generated = generateCustomTestSnapshot(bank, mainConfig, 'custom_test');
assert.ok(generated.snapshot, 'Expected custom test snapshot to generate');
assert.equal(generated.snapshot.questions.length, 45);
const uniqueHashes = new Set(generated.snapshot.questions.map((q) => q.dedupeHash));
assert.equal(uniqueHashes.size, 45, 'Custom test must contain zero duplicate questions');

// Over-request guard: never silently duplicate
const overReq = generateCustomTestSnapshot(bank, { ...mainConfig, questionCount: 5000 }, 'custom_test');
assert.equal(overReq.snapshot, null, 'Must refuse over-requested count instead of duplicating');
assert.ok(overReq.error && overReq.availableCount < 5000);

// 3. JEE Advanced Multi-Correct Partial Marking Verification
const advQ = {
  ...bank[0],
  type: 'multiple_correct_mcq' as const,
  correctOptions: [1, 3],
};
const advFull = evaluateSingleUnifiedQuestion(advQ, [1, 3], {
  preset: 'jee_advanced',
  correct: 4,
  incorrect: -2,
  unattempted: 0,
  partialMulti: true,
});
assert.equal(advFull.status, 'correct');
assert.equal(advFull.marks, 4);

const advPartial = evaluateSingleUnifiedQuestion(advQ, [1], {
  preset: 'jee_advanced',
  correct: 4,
  incorrect: -2,
  unattempted: 0,
  partialMulti: true,
});
assert.equal(advPartial.marks, 1, 'Expected +1 partial credit for 1 of 2 correct options with no wrong choice');

const advWrong = evaluateSingleUnifiedQuestion(advQ, [1, 2], {
  preset: 'jee_advanced',
  correct: 4,
  incorrect: -2,
  unattempted: 0,
  partialMulti: true,
});
assert.equal(advWrong.status, 'incorrect');
assert.equal(advWrong.marks, -2);

// 4. Spaced Repetition Ladder (1 -> 3 -> 7 -> 14 -> 30)
assert.equal(computeNextRevisionInterval('Need to Revise', 14, true), 1);
assert.equal(computeNextRevisionInterval('Understood', 1, true), 3);
assert.equal(computeNextRevisionInterval('Understood', 3, true), 7);
assert.equal(computeNextRevisionInterval('Understood', 7, true), 14);
assert.equal(computeNextRevisionInterval('Understood', 14, true), 30);
assert.equal(computeNextRevisionInterval('Easy', 1, true), 7);
assert.equal(computeNextRevisionInterval('Easy', 30, false), 1);

// 5. Weak Chapter Detection Minimum Threshold (>= 3 attempts)
const taggedPhyQs = p1To4.filter((q) => q.chapterId === 'phy_03' || q.hasVerifiedChapter).slice(0, 3);
const targetChId = taggedPhyQs[0].chapterId!;
const sameChQs = p1To4.filter((q) => q.chapterId === targetChId).slice(0, 3);
assert.ok(sameChQs.length >= 2, 'Expected at least 2 questions in a verified chapter');

const twoAttemptSnap = {
  ...generated.snapshot,
  questions: sameChQs.slice(0, 2),
};
const twoAttemptRecord: PracticeAttemptRecord = {
  id: 'pat_test_1',
  studentId: 'riman',
  snapshotId: twoAttemptSnap.id,
  title: 'Baseline Test',
  kind: 'subject_practice',
  examPattern: 'jee_main',
  mode: 'instant_practice',
  subjects: ['Physics'],
  chapters: [sameChQs[0].chapterName],
  sources: ['rankers_series'],
  totalQuestions: 2,
  score: -2,
  maxMarks: 8,
  correct: 0,
  incorrect: 2,
  unattempted: 0,
  accuracy: 0,
  timeSpentSec: 120,
  status: 'completed',
  answers: Object.fromEntries(
    sameChQs.slice(0, 2).map((q) => [q.id, q.type === 'integer_type' ? '999999' : ((q.correctOption || 1) % 4) + 1])
  ),
  markedForReview: [],
  visited: [],
  currentIndex: 0,
  remainingSec: 0,
  questionTimeSec: {},
  startedAt: new Date().toISOString(),
  completedAt: new Date().toISOString(),
  studyDayIST: '2026-12-13',
  snapshot: twoAttemptSnap,
};
const statsTwo = computeChapterMasteryStats([twoAttemptRecord], SYLLABUS_86);
const chStatTwo = statsTwo.find((s) => s.chapterId === targetChId)!;
assert.equal(
  chStatTwo.status,
  'Insufficient Data',
  `Chapter with <${MIN_ATTEMPTS_FOR_WEAK_VERDICT} attempts must not be falsely flagged Weak`
);

// 6. Daily JEE Challenge (15 mixed PCM avoiding recent repeats)
const recentIds = new Set(bank.slice(0, 100).map((q) => q.id));
const daily = buildDailyChallengeSnapshot(bank, recentIds, '2026-12-13');
assert.ok(daily, 'Expected Daily Challenge snapshot');
assert.equal(daily.questions.length, 15, 'Daily Challenge must have 15 questions');
assert.equal(daily.questions.filter((q) => q.subject === 'Physics').length, 5);
assert.equal(daily.questions.filter((q) => q.subject === 'Chemistry').length, 5);
assert.equal(daily.questions.filter((q) => q.subject === 'Mathematics').length, 5);
assert.equal(
  daily.questions.filter((q) => recentIds.has(q.id)).length,
  0,
  'Daily Challenge must avoid recently solved questions when fresh pool exists'
);

console.log('✅ All Practice Engine, Custom Test, Spaced Repetition, Weak Chapter & Daily Challenge checks passed!');
