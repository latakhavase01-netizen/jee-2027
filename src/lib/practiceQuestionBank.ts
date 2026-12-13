import { RANKERS_TEST_SERIES, RankersSubject } from '../data/rankers';
import { getStudyDayIST } from './istTime';
import { FullAppState, StudentId, SubjectKey, SyllabusChapterDef, TestQuestion } from '../types';
import {
  ChapterMasteryStat,
  CustomTestConfig,
  CustomTestMarkingScheme,
  CustomTestSnapshot,
  PracticeAttemptRecord,
  PracticeSubject,
  QuestionDifficulty,
  SpacedRevisionRating,
  StudentPracticeStore,
  UnifiedAnswerValue,
  UnifiedOption,
  UnifiedQuestion,
  UnifiedQuestionSource,
  UnifiedQuestionType,
} from '../types/practiceEngine';

export const PRACTICE_SUBJECTS: PracticeSubject[] = ['Physics', 'Chemistry', 'Mathematics'];

export function mapSubjectKeyToPracticeSubject(sub: SubjectKey): PracticeSubject {
  if (sub === 'Physics') return 'Physics';
  if (sub === 'Maths') return 'Mathematics';
  return 'Chemistry';
}

export function mapRankersSubjectToSubSubject(sub: RankersSubject): SubjectKey {
  if (sub === 'Physics') return 'Physics';
  if (sub === 'Mathematics') return 'Maths';
  return 'PC';
}

/** Deterministic lightweight string hash for duplicate detection */
export function computeQuestionHash(text: string): string {
  const normalized = (text || '')
    .toLowerCase()
    .replace(/\$+/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .slice(0, 260);
  let h = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `qh_${(h >>> 0).toString(36)}_${normalized.length}`;
}

/**
 * Verified alias map linking Rankers Papers 1–4 Page-1 chapter titles to SYLLABUS_86 chapter IDs.
 * Never fabricates chapter tags for Full Syllabus papers (Papers 5–14).
 */
const VERIFIED_CHAPTER_ALIASES: Array<{ match: RegExp; chapterId: string; subSubject: SubjectKey }> = [
  // Physics
  { match: /units?\s*(and|&)\s*(measurements?|dimensions?)/i, chapterId: 'phy_03', subSubject: 'Physics' },
  { match: /error\s+in\s+measurement/i, chapterId: 'phy_02', subSubject: 'Physics' },
  { match: /motion\s+in\s+a?\s*straight\s+line|1d\s*kinematics/i, chapterId: 'phy_04', subSubject: 'Physics' },
  { match: /motion\s+in\s+a?\s*plane|projectile/i, chapterId: 'phy_05', subSubject: 'Physics' },
  { match: /relative\s+motion/i, chapterId: 'phy_06', subSubject: 'Physics' },
  { match: /laws?\s+of\s+motion|friction/i, chapterId: 'phy_07', subSubject: 'Physics' },
  { match: /work,?\s*energy\s*(and|&)?\s*power/i, chapterId: 'phy_08', subSubject: 'Physics' },
  { match: /circular\s+motion/i, chapterId: 'phy_09', subSubject: 'Physics' },
  { match: /cent(re|er)\s+of\s+mass|collision/i, chapterId: 'phy_10', subSubject: 'Physics' },
  { match: /system\s+of\s+particles|rotational\s+motion/i, chapterId: 'phy_11', subSubject: 'Physics' },
  { match: /oscillation|shm|simple\s+harmonic/i, chapterId: 'phy_12', subSubject: 'Physics' },
  { match: /ray\s+optics|optical\s+instruments/i, chapterId: 'phy_13', subSubject: 'Physics' },
  { match: /dual\s+nature|photoelectric/i, chapterId: 'phy_14', subSubject: 'Physics' },
  { match: /\batoms?\b|bohr/i, chapterId: 'phy_15', subSubject: 'Physics' },
  { match: /\bnuclei\b|radioactiv/i, chapterId: 'phy_16', subSubject: 'Physics' },
  { match: /thermal\s+properties|calorimetry|heat\s+transfer/i, chapterId: 'phy_17', subSubject: 'Physics' },
  { match: /kinetic\s+theory|\bktg\b/i, chapterId: 'phy_18', subSubject: 'Physics' },
  { match: /^thermodynamics$/i, chapterId: 'phy_19', subSubject: 'Physics' },
  { match: /mechanical\s+properties\s+of\s+solids|elasticity/i, chapterId: 'phy_20', subSubject: 'Physics' },
  { match: /mechanical\s+properties\s+of\s+(fluid|liquid)|fluid\s+mechanics/i, chapterId: 'phy_21', subSubject: 'Physics' },
  { match: /electric\s+charges|electrostatics|gauss/i, chapterId: 'phy_22', subSubject: 'Physics' },
  { match: /gravitation/i, chapterId: 'phy_23', subSubject: 'Physics' },
  { match: /current\s+electricity/i, chapterId: 'phy_24', subSubject: 'Physics' },
  { match: /electrostatic\s+potential|capacitance|capacitor/i, chapterId: 'phy_25', subSubject: 'Physics' },
  { match: /moving\s+charge|magnetism\s+and\s+current|magnetic\s+effect/i, chapterId: 'phy_26', subSubject: 'Physics' },
  { match: /magnetism\s+and\s+matter/i, chapterId: 'phy_27', subSubject: 'Physics' },
  { match: /electromagnetic\s+induction|\bemi\b/i, chapterId: 'phy_28', subSubject: 'Physics' },
  { match: /alternating\s+current|\bac\s+circuit/i, chapterId: 'phy_29', subSubject: 'Physics' },
  { match: /waves|wave\s+optics|electromagnetic\s+waves/i, chapterId: 'phy_30', subSubject: 'Physics' },
  { match: /semiconductor|electronic\s+devices/i, chapterId: 'phy_31', subSubject: 'Physics' },

  // Physical Chemistry
  { match: /some\s+basic\s+concepts|mole\s+concept/i, chapterId: 'pc_01', subSubject: 'PC' },
  { match: /atomic\s+structure|structure\s+of\s+atom/i, chapterId: 'pc_02', subSubject: 'PC' },
  { match: /chemical\s+thermodynamics|thermodynamics/i, chapterId: 'pc_03', subSubject: 'PC' },
  { match: /\bsolutions?\b|colligative/i, chapterId: 'pc_04', subSubject: 'PC' },
  { match: /chemical\s+equilibrium|\bequilibrium\b/i, chapterId: 'pc_05', subSubject: 'PC' },
  { match: /ionic\s+equilibrium/i, chapterId: 'pc_06', subSubject: 'PC' },
  { match: /redox/i, chapterId: 'pc_07', subSubject: 'PC' },
  { match: /electrochemistry/i, chapterId: 'pc_08', subSubject: 'PC' },
  { match: /chemical\s+kinetics/i, chapterId: 'pc_09', subSubject: 'PC' },

  // Inorganic Chemistry
  { match: /classification\s+of\s+elements|periodic/i, chapterId: 'ioc_01', subSubject: 'IOC' },
  { match: /chemical\s+bonding/i, chapterId: 'ioc_02', subSubject: 'IOC' },
  { match: /p[\s-]*block/i, chapterId: 'ioc_03', subSubject: 'IOC' },
  { match: /d[\s-]*(and|&)\s*f[\s-]*block/i, chapterId: 'ioc_04', subSubject: 'IOC' },
  { match: /coordination\s+compound/i, chapterId: 'ioc_05', subSubject: 'IOC' },
  { match: /salt\s+analysis|qualitative/i, chapterId: 'ioc_06', subSubject: 'IOC' },
  { match: /s[\s-]*block/i, chapterId: 'ioc_07', subSubject: 'IOC' },

  // Organic Chemistry
  { match: /nomenclature|iupac/i, chapterId: 'oc_01', subSubject: 'OC' },
  { match: /\bgoc\b|general\s+organic|organic\s+chemistry.*basic\s+principles/i, chapterId: 'oc_02', subSubject: 'OC' },
  { match: /isomerism/i, chapterId: 'oc_03', subSubject: 'OC' },
  { match: /hydrocarbon/i, chapterId: 'oc_04', subSubject: 'OC' },
  { match: /haloalkane|haloarene|alkyl\s+halide/i, chapterId: 'oc_05', subSubject: 'OC' },
  { match: /alcohol.*phenol|ether/i, chapterId: 'oc_06', subSubject: 'OC' },
  { match: /aldehyde|ketone|carboxylic/i, chapterId: 'oc_07', subSubject: 'OC' },
  { match: /amine|nitrogen\s+containing/i, chapterId: 'oc_08', subSubject: 'OC' },
  { match: /biomolecule/i, chapterId: 'oc_09', subSubject: 'OC' },

  // Mathematics
  { match: /basic\s+math|logarithm|linear\s+inequalit/i, chapterId: 'math_01', subSubject: 'Maths' },
  { match: /quadratic/i, chapterId: 'math_02', subSubject: 'Maths' },
  { match: /sequences?\s*(and|&)\s*series/i, chapterId: 'math_03', subSubject: 'Maths' },
  { match: /trigonometric\s+function/i, chapterId: 'math_04', subSubject: 'Maths' },
  { match: /trigonometric\s+equation/i, chapterId: 'math_05', subSubject: 'Maths' },
  { match: /permutation.*combination/i, chapterId: 'math_06', subSubject: 'Maths' },
  { match: /binomial/i, chapterId: 'math_07', subSubject: 'Maths' },
  { match: /straight\s+line/i, chapterId: 'math_08', subSubject: 'Maths' },
  { match: /\bcircle/i, chapterId: 'math_09', subSubject: 'Maths' },
  { match: /parabola/i, chapterId: 'math_10', subSubject: 'Maths' },
  { match: /ellipse/i, chapterId: 'math_11', subSubject: 'Maths' },
  { match: /hyperbola/i, chapterId: 'math_12', subSubject: 'Maths' },
  { match: /matrices|matrix/i, chapterId: 'math_13', subSubject: 'Maths' },
  { match: /determinant/i, chapterId: 'math_14', subSubject: 'Maths' },
  { match: /^sets$/i, chapterId: 'math_15', subSubject: 'Maths' },
  { match: /relations?\s*(and|&)?\s*functions?/i, chapterId: 'math_16', subSubject: 'Maths' },
  { match: /inverse\s+trigonometric/i, chapterId: 'math_17', subSubject: 'Maths' },
  { match: /complex\s+number/i, chapterId: 'math_18', subSubject: 'Maths' },
  { match: /vector/i, chapterId: 'math_19', subSubject: 'Maths' },
  { match: /3d\s*geometry|three\s+dimensional/i, chapterId: 'math_20', subSubject: 'Maths' },
  { match: /probability/i, chapterId: 'math_21', subSubject: 'Maths' },
  { match: /statistics/i, chapterId: 'math_22', subSubject: 'Maths' },
  { match: /limit|continuity|differentiability/i, chapterId: 'math_23', subSubject: 'Maths' },
  { match: /application\s+of\s+derivatives|\baod\b/i, chapterId: 'math_24', subSubject: 'Maths' },
  { match: /indefinite\s+integral/i, chapterId: 'math_25', subSubject: 'Maths' },
  { match: /definite\s+integral/i, chapterId: 'math_26', subSubject: 'Maths' },
  { match: /area\s+under/i, chapterId: 'math_27', subSubject: 'Maths' },
  { match: /differential\s+equation/i, chapterId: 'math_28', subSubject: 'Maths' },
  { match: /method\s+of\s+differentiation|differentiation/i, chapterId: 'math_29', subSubject: 'Maths' },
  { match: /solution\s+of\s+triangle/i, chapterId: 'math_30', subSubject: 'Maths' },
];

export function matchChapterToSyllabus(
  rawChapter: string,
  subject: PracticeSubject,
  chapters: SyllabusChapterDef[]
): { chapterId?: string; subSubject: SubjectKey; chapterName: string } {
  const clean = (rawChapter || '').trim();
  const allowedSubs: SubjectKey[] =
    subject === 'Physics' ? ['Physics'] : subject === 'Mathematics' ? ['Maths'] : ['PC', 'IOC', 'OC'];

  // Exact name match first
  const exact = chapters.find(
    (c) => allowedSubs.includes(c.subject) && c.name.toLowerCase() === clean.toLowerCase()
  );
  if (exact) {
    return { chapterId: exact.id, subSubject: exact.subject, chapterName: exact.name };
  }

  // Verified alias lookup restricted to same subject
  for (const rule of VERIFIED_CHAPTER_ALIASES) {
    if (!allowedSubs.includes(rule.subSubject)) continue;
    if (rule.match.test(clean)) {
      const ch = chapters.find((c) => c.id === rule.chapterId);
      if (ch) return { chapterId: ch.id, subSubject: ch.subject, chapterName: ch.name };
    }
  }

  // Fallback substring match inside same subject
  const partial = chapters.find(
    (c) =>
      allowedSubs.includes(c.subject) &&
      (clean.toLowerCase().includes(c.name.toLowerCase()) ||
        c.name.toLowerCase().includes(clean.toLowerCase()))
  );
  if (partial) {
    return { chapterId: partial.id, subSubject: partial.subject, chapterName: partial.name };
  }

  return {
    chapterId: undefined,
    subSubject: allowedSubs[0],
    chapterName: clean || `Full Syllabus (${subject})`,
  };
}

function convertTestQuestionToUnified(params: {
  q: TestQuestion;
  source: UnifiedQuestionSource;
  sourceId: string;
  sourceLabel: string;
  examLevel: 'jee_main' | 'jee_advanced' | 'both';
  chapterId?: string;
  chapterName?: string;
  year?: number;
  session?: string;
  examDate?: string;
  shift?: string;
  language?: string;
  paperType?: string;
  chapters: SyllabusChapterDef[];
}): UnifiedQuestion {
  const { q } = params;
  const practiceSubject = mapSubjectKeyToPracticeSubject(q.subject);
  const resolvedChapter = params.chapterId
    ? params.chapters.find((c) => c.id === params.chapterId)
    : params.chapterName
    ? params.chapters.find(
        (c) => c.name.toLowerCase() === params.chapterName!.toLowerCase()
      )
    : undefined;

  const isMulti = q.type === 'multiple_choice' || q.type === 'double_choice';
  const isInt = q.type === 'integer' || q.type === 'numerical' || q.type === 'matrix_match';
  const uType: UnifiedQuestionType = isInt
    ? 'integer_type'
    : isMulti
    ? 'multiple_correct_mcq'
    : 'single_correct_mcq';

  const opts: UnifiedOption[] | undefined =
    !isInt && q.options && q.options.length > 0
      ? q.options.slice(0, 4).map((txt, idx) => ({
          label: (['A', 'B', 'C', 'D'][idx] || 'A') as 'A' | 'B' | 'C' | 'D',
          optionNumber: (idx + 1) as 1 | 2 | 3 | 4,
          text: txt,
        }))
      : undefined;

  return {
    id: `${params.source}::${params.sourceId}::q${q.qNo}`,
    dedupeHash: computeQuestionHash(q.prompt || `${params.sourceId}_q${q.qNo}`),
    source: params.source,
    sourceId: params.sourceId,
    sourceLabel: params.sourceLabel,
    examLevel: params.examLevel,
    year: params.year,
    session: params.session,
    examDate: params.examDate,
    shift: params.shift,
    language: params.language || 'English',
    paperType: params.paperType,
    pageNumber: q.pageNumber,
    subject: practiceSubject,
    subSubject: resolvedChapter?.subject || q.subject,
    chapterId: resolvedChapter?.id || params.chapterId,
    chapterName: resolvedChapter?.name || params.chapterName || `Full Syllabus (${practiceSubject})`,
    hasVerifiedChapter: Boolean(resolvedChapter || params.chapterName),
    difficulty: 'Untagged',
    type: uType,
    questionText: q.prompt,
    diagramDataUrl: q.diagramDataUrl,
    options: opts,
    correctOption:
      typeof q.correctOptionIndex === 'number'
        ? ((q.correctOptionIndex + 1) as 1 | 2 | 3 | 4)
        : undefined,
    correctOptions:
      q.correctOptionIndices && q.correctOptionIndices.length > 0
        ? q.correctOptionIndices.map((i) => i + 1)
        : undefined,
    correctInteger: q.correctInteger ?? (isInt ? q.answerRaw : undefined),
    answerVerified: Boolean(q.answerVerified),
    needsReview: Boolean(q.needsManualReview),
    solution: q.solution,
  };
}

/**
 * Builds the complete Unified Question Bank across all 6 sources without any paid API.
 * Strictly preserves original question wording, options, diagrams, answer keys, and source metadata.
 */
export function buildUnifiedQuestionBank(
  state: FullAppState,
  practiceStore: StudentPracticeStore,
  studentChapters: SyllabusChapterDef[],
  studentId: StudentId
): UnifiedQuestion[] {
  const pool: UnifiedQuestion[] = [];

  // SOURCE B: Existing JEE Rankers Test Series 1–14 (1,050 verified questions)
  for (const test of RANKERS_TEST_SERIES) {
    const testCode = test.testCode || `JRTS-${String(test.paperNumber).padStart(3, '0')}`;
    for (const q of test.questions) {
      const mapped = test.hasVerifiedChapters
        ? matchChapterToSyllabus(q.chapter, q.subject, studentChapters)
        : {
            chapterId: undefined,
            subSubject: mapRankersSubjectToSubSubject(q.subject),
            chapterName: q.chapter || `Full Syllabus (${q.subject})`,
          };

      pool.push({
        id: `rankers::${test.id}::q${q.qNo}`,
        dedupeHash: computeQuestionHash(q.questionText || `${test.id}_q${q.qNo}`),
        source: 'rankers_series',
        sourceId: test.id,
        sourceLabel: `${testCode} · Rankers Paper ${String(test.paperNumber).padStart(2, '0')} · Q${q.qNo}`,
        examLevel: 'jee_main',
        rankersPaperNumber: test.paperNumber,
        subject: q.subject,
        subSubject: mapped.subSubject,
        chapterId: mapped.chapterId,
        chapterName: mapped.chapterName,
        hasVerifiedChapter: Boolean(test.hasVerifiedChapters && mapped.chapterId),
        difficulty: 'Untagged',
        type: q.type === 'integer_type' ? 'integer_type' : 'single_correct_mcq',
        questionText: q.questionText || `Refer to the printed expression / diagram below for Question ${q.qNo}.`,
        pdfUrl: test.pdfUrl,
        figureSlice: q.figureSlice,
        slices: q.slices,
        options: q.options?.map((o) => ({
          label: o.label,
          optionNumber: o.optionNumber,
          text: o.text,
          figureSlice: o.figureSlice,
        })),
        correctOption: q.correctOption,
        correctInteger: q.correctInteger,
        answerVerified: q.correctOption !== undefined || q.correctInteger !== undefined,
        solution: q.solution,
        concept: test.hasVerifiedChapters ? mapped.chapterName : undefined,
      });
    }
  }

  // SOURCE A: Replica & PYQ Practice Sheets stored in app
  for (const paper of state.practicePapers || []) {
    for (const q of paper.questions || []) {
      const yearMatch = q.sourceLabel?.match(/\b(19\d{2}|20\d{2})\b/) || paper.title.match(/\b(19\d{2}|20\d{2})\b/);
      const sessionMatch = (q.sourceLabel || paper.title).match(/\b(Jan(?:uary)?|Apr(?:il)?|Feb(?:ruary)?|Mar(?:ch)?|Jun(?:e)?|Jul(?:y)?|Sep(?:tember)?)\b/i);
      const shiftMatch = (q.sourceLabel || paper.title).match(/Shift\s*[12]/i);
      pool.push(
        convertTestQuestionToUnified({
          q,
          source: 'replica_pyq',
          sourceId: paper.id,
          sourceLabel: `${paper.category === 'pyq_sheet' ? 'PYQ Sheet' : 'JEE Replica'} · ${paper.title} · Q${q.qNo}`,
          examLevel: 'both',
          chapterId: paper.chapterId,
          chapterName: paper.chapterName,
          year: yearMatch ? Number(yearMatch[1]) : undefined,
          session: sessionMatch ? sessionMatch[1] : undefined,
          shift: shiftMatch ? shiftMatch[0] : undefined,
          chapters: studentChapters,
        })
      );
    }
  }

  // SOURCE C: Year-wise JEE Main / Advanced Papers stored in app
  for (const mp of state.mockPapers || []) {
    const sessionMatch = mp.shift?.match(/\b(Jan(?:uary)?|Apr(?:il)?|Feb(?:ruary)?|Mar(?:ch)?|Jun(?:e)?|Jul(?:y)?|Sep(?:tember)?)\b/i);
    for (const q of mp.questions || []) {
      pool.push(
        convertTestQuestionToUnified({
          q,
          source: 'yearwise_paper',
          sourceId: mp.id,
          sourceLabel: `${mp.exam === 'jee_main' ? 'JEE Main' : 'JEE Advanced'} ${mp.year} (${mp.shift}) · Q${q.qNo}`,
          examLevel: mp.exam,
          year: mp.year,
          session: sessionMatch ? sessionMatch[1] : undefined,
          shift: mp.shift,
          language: 'English',
          paperType: mp.exam === 'jee_main' ? 'Paper 1 (B.E./B.Tech)' : 'JEE Advanced',
          chapters: studentChapters,
        })
      );
    }
  }

  // Also include custom Mock Series questions into Source B (rankers_series / test series pool)
  for (const ms of state.mockSeries || []) {
    for (const q of ms.questions || []) {
      pool.push(
        convertTestQuestionToUnified({
          q,
          source: 'rankers_series',
          sourceId: ms.id,
          sourceLabel: `${ms.seriesName} — ${ms.title} · Q${q.qNo}`,
          examLevel: ms.exam,
          chapters: studentChapters,
        })
      );
    }
  }

  // SOURCE D: Online Free Educational Sources
  for (const q of practiceStore.onlineFreeQuestions || []) {
    if (!q.linkOnly) {
      pool.push(q);
    }
  }

  // SOURCE E: Private Manually Added Questions (scoped to current student)
  for (const q of practiceStore.manualQuestions || []) {
    if (!q.createdBy || q.createdBy === studentId) {
      pool.push(q);
    }
  }

  // SOURCE F: Private Library-Extracted Questions (scoped to current student)
  for (const q of practiceStore.libraryExtractedQuestions || []) {
    if (!q.createdBy || q.createdBy === studentId) {
      pool.push(q);
    }
  }

  return pool;
}

/** Deterministic filter matching Custom Test Builder criteria */
export function filterQuestionsForCustomTest(
  allQuestions: UnifiedQuestion[],
  config: CustomTestConfig
): UnifiedQuestion[] {
  const subjectSet = new Set(config.subjects);
  const chapterSet = new Set(config.chapterIds);
  const sourceSet = new Set(config.sources);
  const typeSet = new Set(config.questionTypes);
  const rankersPaperSet =
    config.rankersPaperNumbers && config.rankersPaperNumbers.length > 0
      ? new Set(config.rankersPaperNumbers)
      : null;
  const yearSet =
    config.pyqYears && config.pyqYears.length > 0 ? new Set(config.pyqYears) : null;
  const bookSet =
    config.libraryBookIds && config.libraryBookIds.length > 0
      ? new Set(config.libraryBookIds)
      : null;

  const seenHashes = new Set<string>();
  const matched: UnifiedQuestion[] = [];

  for (const q of allQuestions) {
    if (q.linkOnly) continue;
    if (!subjectSet.has(q.subject)) continue;
    if (!sourceSet.has(q.source)) continue;
    if (!typeSet.has(q.type)) continue;

    // Exclude unverified Library questions from timed scored tests unless verified
    if (config.mode === 'timed_cbt' && q.needsReview && !q.answerVerified) continue;

    // Exam pattern filter: JEE Main excludes multiple_correct_mcq unless explicitly enabled
    if (config.examPattern === 'jee_main' && q.type === 'multiple_correct_mcq') continue;

    // Chapter filter
    if (chapterSet.size > 0) {
      const directMatch = Boolean(q.chapterId && chapterSet.has(q.chapterId));
      const allowedFullSyllabus = config.includeFullSyllabusPool && !q.hasVerifiedChapter;
      if (!directMatch && !allowedFullSyllabus) continue;
    }

    // Source-specific filters
    if (q.source === 'rankers_series' && rankersPaperSet && q.rankersPaperNumber) {
      if (!rankersPaperSet.has(q.rankersPaperNumber)) continue;
    }
    if ((q.source === 'replica_pyq' || q.source === 'yearwise_paper') && yearSet) {
      if (!q.year || !yearSet.has(q.year)) continue;
    }
    if (config.pyqSession && (q.source === 'replica_pyq' || q.source === 'yearwise_paper')) {
      if (!(q.session || '').toLowerCase().includes(config.pyqSession.toLowerCase())) continue;
    }
    if (config.pyqShift && (q.source === 'replica_pyq' || q.source === 'yearwise_paper')) {
      if (!(q.shift || '').toLowerCase().includes(config.pyqShift.toLowerCase())) continue;
    }
    if (q.source === 'library_book' && bookSet && q.libraryBookId) {
      if (!bookSet.has(q.libraryBookId)) continue;
    }

    // Difficulty filter — NEVER fabricates difficulty tags for untagged questions
    if (config.difficulty !== 'Mixed') {
      if (q.difficulty !== config.difficulty) continue;
    }

    // Strict duplicate prevention
    if (seenHashes.has(q.dedupeHash)) continue;
    seenHashes.add(q.dedupeHash);

    matched.push(q);
  }

  return matched;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates a balanced, duplicate-free permanent CustomTestSnapshot.
 * Never silently duplicates questions to reach target count.
 */
export function generateCustomTestSnapshot(
  allQuestions: UnifiedQuestion[],
  config: CustomTestConfig,
  kind: CustomTestSnapshot['kind'] = 'custom_test'
): { snapshot: CustomTestSnapshot | null; availableCount: number; error?: string } {
  const candidates = filterQuestionsForCustomTest(allQuestions, config);
  const availableCount = candidates.length;

  if (availableCount === 0) {
    return {
      snapshot: null,
      availableCount: 0,
      error:
        'No questions match the current filters. Try enabling Full Syllabus Rankers pool, broadening chapters/sources, or choosing Mixed difficulty.',
    };
  }

  if (availableCount < config.questionCount) {
    return {
      snapshot: null,
      availableCount,
      error: `Only ${availableCount} unique questions are available for these filters (requested ${config.questionCount}). Please select ${availableCount} or fewer questions, or add more sources/chapters.`,
    };
  }

  const target = config.questionCount;
  let selected: UnifiedQuestion[] = [];

  // Apply Mixed difficulty distribution when tagged questions exist
  if (config.difficulty === 'Mixed') {
    const byDiff: Record<QuestionDifficulty, UnifiedQuestion[]> = {
      Easy: shuffleArray(candidates.filter((q) => q.difficulty === 'Easy')),
      Medium: shuffleArray(candidates.filter((q) => q.difficulty === 'Medium')),
      Hard: shuffleArray(candidates.filter((q) => q.difficulty === 'Hard')),
      Untagged: shuffleArray(candidates.filter((q) => q.difficulty === 'Untagged')),
    };

    const totalRatio = Math.max(
      1,
      config.mixedDistribution.easyPct +
        config.mixedDistribution.mediumPct +
        config.mixedDistribution.hardPct
    );
    const wantEasy = Math.round((target * config.mixedDistribution.easyPct) / totalRatio);
    const wantMed = Math.round((target * config.mixedDistribution.mediumPct) / totalRatio);
    const wantHard = Math.max(0, target - wantEasy - wantMed);

    const pickStratified = (bucket: UnifiedQuestion[], count: number): UnifiedQuestion[] =>
      stratifiedSampleBySubjectAndChapter(bucket, config.subjects, count);

    const pickedEasy = pickStratified(byDiff.Easy, Math.min(wantEasy, byDiff.Easy.length));
    const pickedMed = pickStratified(byDiff.Medium, Math.min(wantMed, byDiff.Medium.length));
    const pickedHard = pickStratified(byDiff.Hard, Math.min(wantHard, byDiff.Hard.length));
    const pickedIds = new Set([...pickedEasy, ...pickedMed, ...pickedHard].map((q) => q.id));

    selected = [...pickedEasy, ...pickedMed, ...pickedHard];
    if (selected.length < target) {
      const remainingPool = candidates.filter((q) => !pickedIds.has(q.id));
      const extras = stratifiedSampleBySubjectAndChapter(
        remainingPool,
        config.subjects,
        target - selected.length
      );
      selected.push(...extras);
    }
  } else {
    selected = stratifiedSampleBySubjectAndChapter(candidates, config.subjects, target);
  }

  // Order cleanly by Subject (Physics -> Chemistry -> Mathematics), then MCQ before Integer
  const subjectOrder: Record<PracticeSubject, number> = {
    Physics: 0,
    Chemistry: 1,
    Mathematics: 2,
  };
  selected.sort((a, b) => {
    if (a.subject !== b.subject) return subjectOrder[a.subject] - subjectOrder[b.subject];
    if (a.type !== b.type) {
      const order: Record<UnifiedQuestionType, number> = {
        single_correct_mcq: 0,
        multiple_correct_mcq: 1,
        integer_type: 2,
      };
      return order[a.type] - order[b.type];
    }
    return 0;
  });

  const chaptersUsed = Array.from(new Set(selected.map((q) => q.chapterName)));
  const sourcesUsed = Array.from(new Set(selected.map((q) => q.source)));
  const subjectsUsed = Array.from(new Set(selected.map((q) => q.subject)));

  const snapshot: CustomTestSnapshot = {
    id: `snap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    title:
      config.title.trim() ||
      `${config.examPattern === 'jee_advanced' ? 'JEE Advanced' : 'JEE Main'} Custom ${
        config.mode === 'timed_cbt' ? 'Test' : 'Practice'
      } (${selected.length} Qs)`,
    kind,
    examPattern: config.examPattern,
    mode: config.mode,
    durationMin: config.durationMin,
    markingScheme: config.markingScheme,
    subjects: subjectsUsed,
    chapters: chaptersUsed,
    sources: sourcesUsed,
    config,
    questions: selected,
    createdAt: new Date().toISOString(),
  };

  return { snapshot, availableCount };
}

/** Round-robin stratified sampler balancing subjects and chapters with zero duplicates */
function stratifiedSampleBySubjectAndChapter(
  pool: UnifiedQuestion[],
  subjects: PracticeSubject[],
  count: number
): UnifiedQuestion[] {
  if (count <= 0 || pool.length === 0) return [];
  if (pool.length <= count) return shuffleArray(pool);

  const bySubject = new Map<PracticeSubject, Map<string, UnifiedQuestion[]>>();
  for (const s of subjects) {
    bySubject.set(s, new Map());
  }

  for (const q of shuffleArray(pool)) {
    let chMap = bySubject.get(q.subject);
    if (!chMap) {
      chMap = new Map();
      bySubject.set(q.subject, chMap);
    }
    const chKey = q.chapterId || q.chapterName;
    const arr = chMap.get(chKey) || [];
    arr.push(q);
    chMap.set(chKey, arr);
  }

  const picked: UnifiedQuestion[] = [];
  const activeSubjects = Array.from(bySubject.keys());
  let progress = true;

  while (picked.length < count && progress) {
    progress = false;
    for (const sub of activeSubjects) {
      if (picked.length >= count) break;
      const chMap = bySubject.get(sub)!;
      const chapterKeys = Array.from(chMap.keys()).filter((k) => (chMap.get(k)?.length || 0) > 0);
      if (chapterKeys.length === 0) continue;
      // Pick from the chapter with the most remaining questions first for balance
      chapterKeys.sort((a, b) => (chMap.get(b)?.length || 0) - (chMap.get(a)?.length || 0));
      const chosenChapter = chapterKeys[0];
      const nextQ = chMap.get(chosenChapter)!.pop();
      if (nextQ) {
        picked.push(nextQ);
        progress = true;
      }
    }
  }

  return picked;
}

/** Evaluates a single UnifiedQuestion answer under JEE Main, JEE Advanced, or custom marking */
export function evaluateSingleUnifiedQuestion(
  q: UnifiedQuestion,
  userAnswer: UnifiedAnswerValue,
  marking: CustomTestMarkingScheme
): { status: 'correct' | 'incorrect' | 'unattempted'; marks: number; correctDisplay: string } {
  const optLabels: Record<number, string> = { 1: 'A', 2: 'B', 3: 'C', 4: 'D' };

  if (q.type === 'single_correct_mcq') {
    const correctDisplay = q.correctOption ? `Option ${optLabels[q.correctOption]}` : 'Unverified';
    if (userAnswer === null || userAnswer === undefined || userAnswer === '') {
      return { status: 'unattempted', marks: marking.unattempted, correctDisplay };
    }
    const num =
      typeof userAnswer === 'number'
        ? userAnswer
        : ({ A: 1, B: 2, C: 3, D: 4, '1': 1, '2': 2, '3': 3, '4': 4 } as Record<string, number>)[
            String(userAnswer).trim().toUpperCase()
          ];
    if (q.correctOption !== undefined && num === q.correctOption) {
      return { status: 'correct', marks: marking.correct, correctDisplay };
    }
    return { status: 'incorrect', marks: marking.incorrect, correctDisplay };
  }

  if (q.type === 'multiple_correct_mcq') {
    const expected = [...(q.correctOptions || (q.correctOption ? [q.correctOption] : []))].sort(
      (a, b) => a - b
    );
    const correctDisplay =
      expected.length > 0 ? expected.map((n) => optLabels[n] || n).join(', ') : 'Unverified';
    const picked = Array.isArray(userAnswer)
      ? [...userAnswer].map(Number).filter((n) => n >= 1 && n <= 4).sort((a, b) => a - b)
      : [];
    if (picked.length === 0) {
      return { status: 'unattempted', marks: marking.unattempted, correctDisplay };
    }
    const exactMatch =
      picked.length === expected.length && picked.every((v, idx) => v === expected[idx]);
    if (exactMatch) {
      return { status: 'correct', marks: marking.correct, correctDisplay };
    }
    // Optional JEE Advanced partial marking (+1 per correct option if NO wrong option chosen)
    if (marking.partialMulti && picked.every((v) => expected.includes(v))) {
      return { status: 'correct', marks: picked.length, correctDisplay };
    }
    return { status: 'incorrect', marks: marking.incorrect, correctDisplay };
  }

  // Numerical / Integer
  const correctDisplay =
    q.correctInteger !== undefined && q.correctInteger !== '' ? String(q.correctInteger) : 'Unverified';
  if (userAnswer === null || userAnswer === undefined || String(userAnswer).trim() === '') {
    return { status: 'unattempted', marks: marking.unattempted, correctDisplay };
  }
  const userNum = Number(String(userAnswer).trim());
  const expectedStr = String(q.correctInteger ?? '').trim();
  const rangeMatch = expectedStr.match(/^(-?\d+(?:\.\d+)?)\s*(?:to|-|–)\s*(-?\d+(?:\.\d+)?)$/i);
  if (rangeMatch && Number.isFinite(userNum)) {
    const lo = Number(rangeMatch[1]);
    const hi = Number(rangeMatch[2]);
    if (userNum >= Math.min(lo, hi) - 1e-6 && userNum <= Math.max(lo, hi) + 1e-6) {
      return { status: 'correct', marks: marking.correct, correctDisplay };
    }
    return { status: 'incorrect', marks: marking.incorrect, correctDisplay };
  }
  const expectedNum = Number(expectedStr);
  if (Number.isFinite(userNum) && Number.isFinite(expectedNum) && Math.abs(userNum - expectedNum) < 0.011) {
    return { status: 'correct', marks: marking.correct, correctDisplay };
  }
  return { status: 'incorrect', marks: marking.incorrect, correctDisplay };
}

export function evaluateUnifiedSnapshot(
  snapshot: CustomTestSnapshot,
  answers: Record<string, UnifiedAnswerValue>
) {
  let score = 0;
  let correct = 0;
  let incorrect = 0;
  let unattempted = 0;
  const maxMarks = snapshot.questions.length * snapshot.markingScheme.correct;

  const perQuestion = snapshot.questions.map((q) => {
    const userAnswer = answers[q.id] ?? null;
    const res = evaluateSingleUnifiedQuestion(q, userAnswer, snapshot.markingScheme);
    score += res.marks;
    if (res.status === 'correct') correct += 1;
    else if (res.status === 'incorrect') incorrect += 1;
    else unattempted += 1;
    return { question: q, userAnswer, ...res };
  });

  const attempted = correct + incorrect;
  const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

  return {
    score,
    maxMarks,
    correct,
    incorrect,
    unattempted,
    accuracy,
    perQuestion,
  };
}

/** Local deterministic Spaced Repetition interval calculator (1, 3, 7, 14, 30 days) */
export function computeNextRevisionInterval(
  rating: SpacedRevisionRating,
  prevIntervalDays: number | undefined,
  wasCorrect: boolean
): 1 | 3 | 7 | 14 | 30 {
  const ladder: Array<1 | 3 | 7 | 14 | 30> = [1, 3, 7, 14, 30];
  const curIdx = prevIntervalDays ? Math.max(0, ladder.indexOf(prevIntervalDays as 1 | 3 | 7 | 14 | 30)) : 0;

  if (!wasCorrect || rating === 'Need to Revise') return 1;
  if (rating === 'Difficult') return curIdx >= 1 ? 3 : 1;
  if (rating === 'Understood') return ladder[Math.min(ladder.length - 1, curIdx + 1)];
  // Easy jumps 2 steps up the spaced repetition ladder
  return ladder[Math.min(ladder.length - 1, curIdx + 2)];
}

export function addDaysToIST(baseDayIST: string, days: number): string {
  const [y, m, d] = baseDayIST.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Genuine Weak Chapter Detection computed strictly from attempted questions.
 * Chapters with fewer than MIN_ATTEMPTS_FOR_VERDICT (3) are NOT falsely labeled Weak.
 */
export const MIN_ATTEMPTS_FOR_WEAK_VERDICT = 3;

export function computeChapterMasteryStats(
  attempts: PracticeAttemptRecord[],
  studentChapters: SyllabusChapterDef[]
): ChapterMasteryStat[] {
  const agg = new Map<
    string,
    { attempted: number; correct: number; incorrect: number; totalTimeSec: number }
  >();

  for (const att of attempts) {
    if (att.status !== 'completed') continue;
    for (const q of att.snapshot.questions) {
      if (!q.chapterId) continue;
      const ans = att.answers[q.id] ?? null;
      if (ans === null || ans === undefined || ans === '' || (Array.isArray(ans) && ans.length === 0)) {
        continue;
      }
      const ev = evaluateSingleUnifiedQuestion(q, ans, att.snapshot.markingScheme);
      if (ev.status === 'unattempted') continue;

      const cur = agg.get(q.chapterId) || { attempted: 0, correct: 0, incorrect: 0, totalTimeSec: 0 };
      cur.attempted += 1;
      if (ev.status === 'correct') cur.correct += 1;
      else cur.incorrect += 1;
      cur.totalTimeSec += Number(att.questionTimeSec?.[q.id] || 0);
      agg.set(q.chapterId, cur);
    }
  }

  return studentChapters.map((ch) => {
    const rec = agg.get(ch.id);
    const subject = mapSubjectKeyToPracticeSubject(ch.subject);
    if (!rec || rec.attempted === 0) {
      return {
        chapterId: ch.id,
        chapterName: ch.name,
        subject,
        subSubject: ch.subject,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        accuracy: 0,
        status: 'Not Yet Practised',
        avgTimeSec: 0,
      };
    }

    const accuracy = Math.round((rec.correct / rec.attempted) * 100);
    let status: ChapterMasteryStat['status'] = 'Insufficient Data';
    if (rec.attempted >= MIN_ATTEMPTS_FOR_WEAK_VERDICT) {
      if (accuracy >= 75) status = 'Strong';
      else if (accuracy >= 50) status = 'Average';
      else status = 'Weak';
    }

    return {
      chapterId: ch.id,
      chapterName: ch.name,
      subject,
      subSubject: ch.subject,
      attempted: rec.attempted,
      correct: rec.correct,
      incorrect: rec.incorrect,
      accuracy,
      status,
      avgTimeSec: Math.round(rec.totalTimeSec / rec.attempted),
    };
  });
}

/** Builds today's 15-question Daily JEE Challenge (5 Physics + 5 Chemistry + 5 Mathematics), avoiding recent repeats */
export function buildDailyChallengeSnapshot(
  allQuestions: UnifiedQuestion[],
  recentQuestionIds: Set<string>,
  studyDayIST = getStudyDayIST()
): CustomTestSnapshot | null {
  const usable = allQuestions.filter((q) => !q.linkOnly && q.answerVerified);
  if (usable.length === 0) return null;

  const fresh = usable.filter((q) => !recentQuestionIds.has(q.id));
  const pool = fresh.length >= 15 ? fresh : usable;

  const picked: UnifiedQuestion[] = [];
  const usedHashes = new Set<string>();

  for (const sub of PRACTICE_SUBJECTS) {
    const subQs = shuffleArray(pool.filter((q) => q.subject === sub));
    let count = 0;
    for (const q of subQs) {
      if (count >= 5) break;
      if (usedHashes.has(q.dedupeHash)) continue;
      usedHashes.add(q.dedupeHash);
      picked.push(q);
      count++;
    }
  }

  // Fill remainder if any subject had < 5
  if (picked.length < Math.min(15, pool.length)) {
    for (const q of shuffleArray(pool)) {
      if (picked.length >= 15) break;
      if (usedHashes.has(q.dedupeHash)) continue;
      usedHashes.add(q.dedupeHash);
      picked.push(q);
    }
  }

  if (picked.length === 0) return null;

  return {
    id: `daily_${studyDayIST}_${Date.now().toString(36)}`,
    title: `Daily JEE Challenge — ${studyDayIST}`,
    kind: 'daily_challenge',
    examPattern: 'jee_main',
    mode: 'timed_cbt',
    durationMin: 35,
    markingScheme: { preset: 'jee_main', correct: 4, incorrect: -1, unattempted: 0 },
    subjects: Array.from(new Set(picked.map((q) => q.subject))),
    chapters: Array.from(new Set(picked.map((q) => q.chapterName))),
    sources: Array.from(new Set(picked.map((q) => q.source))),
    questions: picked,
    createdAt: new Date().toISOString(),
  };
}
