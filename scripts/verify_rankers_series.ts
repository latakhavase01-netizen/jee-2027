import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {
  evaluateRankersAttempt,
  optionNumberToLabel,
  predictFreeJeeMainPercentile,
  predictFreePracticeSheetProjection,
  RANKERS_TEST_SERIES,
} from '../src/data/rankers';
import { RANKERS_TEST_1 } from '../src/data/rankers/rankersTest1';
import { RANKERS_TEST_2 } from '../src/data/rankers/rankersTest2';
import { RANKERS_TEST_3 } from '../src/data/rankers/rankersTest3';
import { RANKERS_TEST_4 } from '../src/data/rankers/rankersTest4';

const master5to10 = JSON.parse(
  fs.readFileSync('public/assets/aistudio/JEE_Rankers_Test_Series_5_to_10_Master_5a74c93f.json', 'utf8')
);
const orig1to4 = [RANKERS_TEST_1, RANKERS_TEST_2, RANKERS_TEST_3, RANKERS_TEST_4];

const EXPECTED_11_TO_14: Record<number, number[]> = {
  11: [
    2, 4, 3, 2, 1, 1, 1, 3, 4, 1, 4, 1, 3, 4, 3, 3, 4, 2, 2, 2,
    6, 3, 1, 40, 6,
    3, 4, 4, 4, 2, 4, 1, 1, 1, 4, 2, 4, 3, 2, 1, 2, 4, 3, 2, 1,
    320, 6, 10, 129, 312,
    4, 1, 1, 4, 2, 1, 2, 1, 4, 1, 1, 1, 4, 1, 1, 2, 3, 4, 3, 2,
    13, 5, 6, 6, 37,
  ],
  12: [
    2, 1, 1, 3, 3, 3, 1, 1, 3, 4, 2, 2, 4, 3, 3, 4, 1, 3, 1, 1,
    285, 4, 1, 9, 382,
    3, 3, 2, 3, 4, 3, 2, 4, 3, 1, 2, 2, 1, 1, 2, 3, 3, 3, 3, 3,
    14, 100, 2, 3, 25,
    4, 3, 2, 4, 3, 1, 1, 2, 1, 1, 4, 2, 4, 1, 3, 2, 1, 1, 3, 4,
    3, 2, 4, 5, 2,
  ],
  13: [
    2, 2, 2, 2, 3, 3, 1, 2, 2, 3, 1, 4, 2, 4, 2, 4, 3, 2, 4, 4,
    560, 12, 2, 4, 3,
    2, 2, 2, 1, 1, 3, 3, 3, 2, 2, 2, 2, 1, 2, 3, 3, 1, 1, 1, 1,
    325, 3, 245, 2, 36,
    1, 2, 1, 2, 4, 4, 2, 3, 1, 1, 3, 1, 2, 3, 4, 3, 4, 1, 3, 4,
    2, 5, 2, 1, 2,
  ],
  14: [
    2, 1, 4, 3, 4, 3, 1, 4, 3, 2, 3, 4, 2, 2, 1, 2, 3, 2, 1, 3,
    50, 3, 5, 3, 18,
    1, 3, 2, 2, 1, 2, 2, 4, 4, 4, 4, 4, 1, 1, 2, 1, 1, 2, 1, 3,
    89, 15, 3, 4, 1,
    1, 1, 4, 4, 2, 1, 2, 2, 1, 1, 1, 2, 4, 2, 1, 3, 4, 4, 4, 3,
    3, 260, 5, 3, 6,
  ],
};

assert.strictEqual(RANKERS_TEST_SERIES.length, 14, 'Expected all 14 JEE Rankers tests');

let totalQuestionsChecked = 0;
let totalMcqs = 0;
let totalIntegers = 0;
let totalFigures = 0;

for (let i = 0; i < 14; i++) {
  const test = RANKERS_TEST_SERIES[i];
  const paperNum = i + 1;
  const expectedCode = `JRTS-${String(paperNum).padStart(3, '0')}`;
  assert.strictEqual(test.paperNumber, paperNum, `Paper ${paperNum} number mismatch`);
  assert.strictEqual(test.testCode, expectedCode, `Paper ${paperNum} testCode must be ${expectedCode}`);
  assert.strictEqual(test.totalQuestions, 75, `Paper ${paperNum} must have 75 questions`);
  assert.strictEqual(test.durationMin, 180, `Paper ${paperNum} must be 180 minutes`);
  assert.strictEqual(test.maxMarks, 300, `Paper ${paperNum} must be 300 max marks`);
  assert.strictEqual(test.questions.length, 75, `Paper ${paperNum} questions length must be 75`);

  // Check PDF file exists on disk
  const pdfDiskPath = path.join('public', test.pdfUrl.replace(/^\//, ''));
  assert.ok(fs.existsSync(pdfDiskPath), `Missing PDF asset for Paper ${paperNum}: ${pdfDiskPath}`);

  if (paperNum <= 4) {
    assert.strictEqual(test.isFullSyllabus, false, `Paper ${paperNum} should be Part Syllabus`);
    assert.strictEqual(test.hasVerifiedChapters, true, `Paper ${paperNum} should have verified chapters`);
  } else {
    assert.strictEqual(test.isFullSyllabus, true, `Paper ${paperNum} should be Full Syllabus`);
    assert.strictEqual(test.hasVerifiedChapters, false, `Paper ${paperNum} must not invent chapter tags`);
  }

  for (let qIdx = 0; qIdx < 75; qIdx++) {
    const q = test.questions[qIdx];
    const qNo = qIdx + 1;
    assert.strictEqual(q.qNo, qNo, `Paper ${paperNum} Q${qNo} numbering mismatch`);
    assert.ok(q.questionText && q.questionText.trim().length > 0, `Paper ${paperNum} Q${qNo} missing typed text`);
    assert.ok(q.solution && q.solution.trim().length > 10, `Paper ${paperNum} Q${qNo} missing solution`);
    assert.ok(q.slices && q.slices.length >= 1, `Paper ${paperNum} Q${qNo} must have tight individual question slice(s)`);
    for (const sl of q.slices) {
      assert.ok(
        sl.pageNumber >= 1 &&
          sl.pageNumber < test.answerKeyPage &&
          sl.rect.w > 0 &&
          sl.rect.h > 0 &&
          sl.rect.x >= 0 &&
          sl.rect.y >= 0 &&
          sl.rect.x + sl.rect.w <= 1.01 &&
          sl.rect.y + sl.rect.h <= 1.01,
        `Invalid individual question slice on P${paperNum} Q${qNo}`
      );
    }

    const expectedSubject = qNo <= 25 ? 'Physics' : qNo <= 50 ? 'Chemistry' : 'Mathematics';
    assert.strictEqual(q.subject, expectedSubject, `Paper ${paperNum} Q${qNo} subject mismatch`);

    const isMcq = (qNo >= 1 && qNo <= 20) || (qNo >= 26 && qNo <= 45) || (qNo >= 51 && qNo <= 70);
    assert.strictEqual(
      q.type,
      isMcq ? 'single_correct_mcq' : 'integer_type',
      `Paper ${paperNum} Q${qNo} type mismatch`
    );

    if (isMcq) {
      totalMcqs++;
      assert.ok(q.options && q.options.length === 4, `Paper ${paperNum} Q${qNo} must have 4 options A/B/C/D`);
      assert.deepStrictEqual(
        q.options!.map((o) => o.label),
        ['A', 'B', 'C', 'D'],
        `Paper ${paperNum} Q${qNo} options must be labeled A, B, C, D`
      );
      for (const opt of q.options!) {
        assert.ok(
          (opt.text && opt.text.trim().length > 0) || Boolean(opt.figureSlice),
          `Paper ${paperNum} Q${qNo} option ${opt.label} has neither text nor tight crop`
        );
        if (opt.figureSlice) {
          assert.ok(opt.figureSlice.rect.w > 0 && opt.figureSlice.rect.h > 0, `Invalid option crop on P${paperNum} Q${qNo}`);
        }
      }
      assert.ok(
        q.correctOption === 1 || q.correctOption === 2 || q.correctOption === 3 || q.correctOption === 4,
        `Paper ${paperNum} Q${qNo} invalid correctOption`
      );
    } else {
      totalIntegers++;
      assert.strictEqual(typeof q.correctInteger, 'number', `Paper ${paperNum} Q${qNo} missing correctInteger`);
      assert.strictEqual(q.options, undefined, `Paper ${paperNum} Q${qNo} integer question must not have A/B/C/D options`);
    }

    if (q.figureSlice) {
      totalFigures++;
      const r = q.figureSlice.rect;
      assert.ok(r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0 && r.x + r.w <= 1.01 && r.y + r.h <= 1.01, `Invalid figureSlice on P${paperNum} Q${qNo}`);
    }

    // Verify 100% official answer match across ALL 14 papers!
    if (paperNum <= 4) {
      const origQ = orig1to4[paperNum - 1].questions[qIdx];
      if (isMcq) {
        assert.strictEqual(q.correctOption, origQ.correctOption, `Paper ${paperNum} Q${qNo} MCQ answer mismatch`);
      } else {
        assert.strictEqual(q.correctInteger, origQ.correctInteger, `Paper ${paperNum} Q${qNo} Integer answer mismatch`);
      }
    } else if (paperNum <= 10) {
      const ak = master5to10.tests[paperNum - 5].answer_key[qIdx];
      assert.strictEqual(ak.question_number, qNo);
      if (isMcq) {
        assert.strictEqual(q.correctOption, ak.correct_option, `Paper ${paperNum} Q${qNo} master JSON MCQ answer mismatch`);
      } else {
        assert.strictEqual(q.correctInteger, ak.correct_integer, `Paper ${paperNum} Q${qNo} master JSON Integer answer mismatch`);
      }
    } else {
      const expectedAns = EXPECTED_11_TO_14[paperNum][qIdx];
      if (isMcq) {
        assert.strictEqual(q.correctOption, expectedAns, `Paper ${paperNum} Q${qNo} verified PDF MCQ answer mismatch`);
      } else {
        assert.strictEqual(q.correctInteger, expectedAns, `Paper ${paperNum} Q${qNo} verified PDF Integer answer mismatch`);
      }
    }

    totalQuestionsChecked++;
  }

  // Test perfect score (300/300), all-wrong (-75/300), blank (0/300), percentage & per-question timing
  const perfectAns: Record<string, string | number> = {};
  const wrongAns: Record<string, string | number> = {};
  const sampleTimeSec: Record<number, number> = {};
  for (const q of test.questions) {
    sampleTimeSec[q.qNo] = 90;
    if (q.type === 'single_correct_mcq') {
      perfectAns[String(q.qNo)] = q.correctOption!;
      wrongAns[String(q.qNo)] = ((q.correctOption! % 4) + 1) as 1 | 2 | 3 | 4;
    } else {
      perfectAns[String(q.qNo)] = q.correctInteger!;
      wrongAns[String(q.qNo)] = q.correctInteger! + 999;
    }
  }
  const evPerfect = evaluateRankersAttempt(test, perfectAns, sampleTimeSec);
  assert.strictEqual(evPerfect.totalScore, 300, `Paper ${paperNum} perfect score must be 300`);
  assert.strictEqual(evPerfect.percentage, 100, `Paper ${paperNum} perfect percentage must be 100`);
  assert.strictEqual(evPerfect.correct, 75);
  assert.strictEqual(evPerfect.accuracy, 100);
  assert.strictEqual(evPerfect.subjects.Physics.timeSec, 25 * 90);

  const evWrong = evaluateRankersAttempt(test, wrongAns);
  assert.strictEqual(evWrong.totalScore, -75, `Paper ${paperNum} all-wrong score must be -75`);
  assert.strictEqual(evWrong.incorrect, 75);

  const evBlank = evaluateRankersAttempt(test, {});
  assert.strictEqual(evBlank.totalScore, 0, `Paper ${paperNum} blank score must be 0`);
  assert.strictEqual(evBlank.unattempted, 75);
}

// Verify optionNumberToLabel & Free Percentile / Practice Projection engines
assert.strictEqual(optionNumberToLabel(1), 'A');
assert.strictEqual(optionNumberToLabel(4), 'D');
const p210 = predictFreeJeeMainPercentile(210);
assert.ok(p210.approxPercentile > 99.4 && p210.estimatedAir < 10000);
const pracProj = predictFreePracticeSheetProjection(75, 100, 85);
assert.strictEqual(pracProj.projectedScoreOutOf300, 225);
assert.ok(pracProj.approxPercentile > 99.6);

console.log(
  `✅ ALL 14 JEE RANKERS PAPERS VERIFIED (JRTS-001..JRTS-014): ${totalQuestionsChecked} questions (${totalMcqs} MCQ + ${totalIntegers} Integer), ${totalFigures} separate tight figures, 1050/1050 official answers matched 100%, +4/-1/0 grading, timing & free percentile engines passed!`
);
