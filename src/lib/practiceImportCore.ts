import {
  DiagramBoundingBox,
  PracticeImportRecord,
  PracticeTestPaper,
  QuestionType,
  SubjectKey,
  SyllabusChapterDef,
  TestQuestion,
} from '../types';

export const EXPECTED_REPLICA_PDFS = 63;
export const EXPECTED_PYQ_PDFS = 81;
export const EXPECTED_TOTAL_PRACTICE_PDFS = EXPECTED_REPLICA_PDFS + EXPECTED_PYQ_PDFS; // 144

export const EXPECTED_SUBJECT_DISTRIBUTION: Record<
  'jee_replica' | 'pyq_sheet',
  Record<SubjectKey, number>
> = {
  jee_replica: { Physics: 24, Maths: 24, IOC: 2, OC: 5, PC: 8 },
  pyq_sheet: { Physics: 30, Maths: 29, IOC: 5, OC: 9, PC: 8 },
};

export interface RawExtractedAnswerEntry {
  qNo: number;
  answerRaw: string;
  inferredType?: string;
}

export interface RawExtractedQuestion {
  qNo: number;
  type: string;
  sourceLabel?: string;
  pageNumber: number;
  prompt: string;
  options: string[];
  hasDiagram: boolean;
  diagramBox?: DiagramBoundingBox;
  diagramDataUrl?: string;
  diagramCaption?: string;
  fallbackPageImageDataUrl?: string;
  marksPos?: number;
  marksNeg?: number;
  needsManualReview?: boolean;
  reviewReason?: string;
}

export interface ParsedAnswerToken {
  inferredType: QuestionType;
  correctOptionIndex?: number;
  correctOptionIndices?: number[];
  correctInteger?: string;
  normalizedRaw: string;
}

const VALID_TYPES: QuestionType[] = [
  'single_choice',
  'double_choice',
  'multiple_choice',
  'integer',
  'numerical',
  'matrix_match',
];

export function normalizeQuestionType(raw?: string): QuestionType {
  const cleaned = String(raw || '').trim().toLowerCase();
  if (VALID_TYPES.includes(cleaned as QuestionType)) {
    return cleaned as QuestionType;
  }
  if (cleaned.includes('double')) return 'double_choice';
  if (cleaned.includes('multi')) return 'multiple_choice';
  if (cleaned.includes('matrix') || cleaned.includes('match')) return 'matrix_match';
  if (cleaned.includes('num') || cleaned.includes('decimal')) return 'numerical';
  if (cleaned.includes('int')) return 'integer';
  return 'single_choice';
}

export function parseAnswerKeyToken(raw: string, hasOptions: boolean): ParsedAnswerToken {
  const trimmed = String(raw || '').trim();
  const cleaned = trimmed.replace(/[()[\]]/g, '').trim();

  // Matrix match pattern e.g. "A-p, B-q, C-r, D-s" or "A->p; B->q"
  if (/[A-Da-d]\s*[-:=>]+\s*[p-tP-T1-5]/.test(cleaned)) {
    return {
      inferredType: 'matrix_match',
      correctInteger: cleaned,
      normalizedRaw: cleaned,
    };
  }

  // Extract option letters A/B/C/D (e.g., "A", "A,C", "B, C, D", "AC", "A & B")
  const upper = cleaned.toUpperCase();
  const letterTokens = upper.match(/^[ABCD]([\s,&/;]+[ABCD])*$/);
  const compactLetters = /^[ABCD]{1,4}$/.test(upper);

  if (letterTokens || compactLetters) {
    const letters = Array.from(new Set(upper.replace(/[^ABCD]/g, '').split(''))).sort();
    const indices = letters.map((ch) => ch.charCodeAt(0) - 65).filter((n) => n >= 0 && n <= 3);
    if (indices.length === 1) {
      return {
        inferredType: 'single_choice',
        correctOptionIndex: indices[0],
        normalizedRaw: letters[0],
      };
    }
    if (indices.length === 2) {
      return {
        inferredType: 'double_choice',
        correctOptionIndices: indices,
        normalizedRaw: letters.join(','),
      };
    }
    if (indices.length >= 3) {
      return {
        inferredType: 'multiple_choice',
        correctOptionIndices: indices,
        normalizedRaw: letters.join(','),
      };
    }
  }

  // Numeric option indices (e.g., "1", "2", "1,3") ONLY when the question has MCQ options
  if (hasOptions) {
    const numChoices = upper.match(/^[1-4]([\s,&/;]+[1-4])*$/);
    if (numChoices) {
      const nums = Array.from(new Set(upper.replace(/[^1-4]/g, '').split('')))
        .map((d) => Number(d) - 1)
        .sort((a, b) => a - b);
      const letters = nums.map((i) => String.fromCharCode(65 + i));
      if (nums.length === 1) {
        return {
          inferredType: 'single_choice',
          correctOptionIndex: nums[0],
          normalizedRaw: letters[0],
        };
      }
      if (nums.length === 2) {
        return {
          inferredType: 'double_choice',
          correctOptionIndices: nums,
          normalizedRaw: letters.join(','),
        };
      }
      return {
        inferredType: 'multiple_choice',
        correctOptionIndices: nums,
        normalizedRaw: letters.join(','),
      };
    }
  }

  // Numerical range e.g. "1.5 to 1.6" or "2.1-2.3"
  if (/^-?\d+(\.\d+)?\s*(to|-|–)\s*-?\d+(\.\d+)?$/i.test(cleaned)) {
    return {
      inferredType: 'numerical',
      correctInteger: cleaned,
      normalizedRaw: cleaned,
    };
  }

  // Integer vs decimal numerical
  if (/^-?\d+$/.test(cleaned)) {
    return {
      inferredType: 'integer',
      correctInteger: cleaned,
      normalizedRaw: cleaned,
    };
  }
  if (/^-?\d+\.\d+$/.test(cleaned)) {
    return {
      inferredType: 'numerical',
      correctInteger: cleaned,
      normalizedRaw: cleaned,
    };
  }

  // Fallback: preserve exact answer string as numerical/text
  return {
    inferredType: hasOptions ? 'single_choice' : 'numerical',
    correctInteger: cleaned,
    normalizedRaw: cleaned,
  };
}

export function reconcileAndVerifyQuestions(params: {
  rawQuestions: RawExtractedQuestion[];
  answerKeyEntries: RawExtractedAnswerEntry[];
  subject: SubjectKey;
  defaultMarksPos?: number;
  defaultMarksNeg?: number;
}): {
  questions: TestQuestion[];
  answerKeyMap: Record<string, string>;
  warnings: string[];
  manualReviewCount: number;
  diagramCount: number;
  questionTypeCounts: Partial<Record<QuestionType, number>>;
  verified: boolean;
} {
  const defaultPos = params.defaultMarksPos ?? 4;
  const defaultNeg = params.defaultMarksNeg ?? 1;
  const warnings: string[] = [];

  const answerKeyMap: Record<string, string> = {};
  const answerTypeMap: Record<number, string> = {};
  for (const entry of params.answerKeyEntries) {
    if (!Number.isFinite(entry.qNo) || entry.qNo <= 0) continue;
    const key = String(Math.round(entry.qNo));
    answerKeyMap[key] = entry.answerRaw.trim();
    if (entry.inferredType) answerTypeMap[Math.round(entry.qNo)] = entry.inferredType;
  }

  // Deduplicate by qNo while keeping richer prompt/options/diagram if split across pages
  const byQNo = new Map<number, RawExtractedQuestion>();
  for (const rq of params.rawQuestions) {
    const qNo = Math.round(Number(rq.qNo));
    if (!Number.isFinite(qNo) || qNo <= 0) continue;
    const prev = byQNo.get(qNo);
    if (!prev) {
      byQNo.set(qNo, { ...rq, qNo });
    } else {
      const mergedPrompt =
        rq.prompt && !prev.prompt.includes(rq.prompt)
          ? `${prev.prompt}\n${rq.prompt}`.trim()
          : prev.prompt;
      const mergedOptions =
        (rq.options?.length || 0) > (prev.options?.length || 0) ? rq.options : prev.options;
      byQNo.set(qNo, {
        ...prev,
        prompt: mergedPrompt,
        options: mergedOptions,
        hasDiagram: prev.hasDiagram || rq.hasDiagram,
        diagramDataUrl: prev.diagramDataUrl || rq.diagramDataUrl,
        diagramBox: prev.diagramDataUrl ? prev.diagramBox : rq.diagramBox || prev.diagramBox,
        diagramCaption: prev.diagramCaption || rq.diagramCaption,
        needsManualReview: Boolean(prev.needsManualReview || rq.needsManualReview),
        reviewReason: [prev.reviewReason, rq.reviewReason].filter(Boolean).join('; ') || undefined,
      });
    }
  }

  const sortedRaw = Array.from(byQNo.values()).sort((a, b) => a.qNo - b.qNo);
  const questions: TestQuestion[] = [];
  const questionTypeCounts: Partial<Record<QuestionType, number>> = {};
  let manualReviewCount = 0;
  let diagramCount = 0;

  for (const rq of sortedRaw) {
    const cleanOptions = (rq.options || [])
      .map((o) => String(o || '').trim().replace(/^\(?[A-Da-d1-4][).:]\s*/, ''))
      .filter(Boolean);
    const hasOptions = cleanOptions.length >= 2;
    const rawAns = answerKeyMap[String(rq.qNo)];

    let finalType = normalizeQuestionType(rq.type);
    let correctOptionIndex: number | undefined;
    let correctOptionIndices: number[] | undefined;
    let correctInteger: string | undefined;
    let answerVerified = false;
    const reasons: string[] = [];

    if (rq.needsManualReview && rq.reviewReason) {
      reasons.push(rq.reviewReason);
    } else if (rq.needsManualReview) {
      reasons.push('Flagged during PDF page extraction for manual check');
    }

    if (rawAns) {
      const parsed = parseAnswerKeyToken(rawAns, hasOptions);
      if (parsed.inferredType === 'single_choice' && parsed.correctOptionIndex !== undefined) {
        correctOptionIndex = parsed.correctOptionIndex;
        finalType = 'single_choice';
        answerVerified = hasOptions && parsed.correctOptionIndex < cleanOptions.length;
        if (!answerVerified) {
          reasons.push(`Answer key "${rawAns}" expects options, but only ${cleanOptions.length} option(s) extracted`);
        }
      } else if (
        (parsed.inferredType === 'double_choice' || parsed.inferredType === 'multiple_choice') &&
        parsed.correctOptionIndices &&
        parsed.correctOptionIndices.length >= 2
      ) {
        correctOptionIndices = parsed.correctOptionIndices;
        finalType = parsed.inferredType;
        answerVerified =
          hasOptions && parsed.correctOptionIndices.every((idx) => idx < cleanOptions.length);
        if (!answerVerified) {
          reasons.push(`Multi-correct key "${rawAns}" could not be matched to all 4 options`);
        }
      } else if (
        parsed.inferredType === 'integer' ||
        parsed.inferredType === 'numerical' ||
        parsed.inferredType === 'matrix_match'
      ) {
        correctInteger = parsed.correctInteger;
        finalType = parsed.inferredType;
        answerVerified = Boolean(parsed.correctInteger && parsed.correctInteger.length > 0);
      } else {
        correctInteger = parsed.normalizedRaw;
        reasons.push(`Ambiguous answer key format "${rawAns}" — verify manually`);
      }
    } else {
      if (answerTypeMap[rq.qNo]) {
        finalType = normalizeQuestionType(answerTypeMap[rq.qNo]);
      }
      reasons.push(`Q${rq.qNo} has no matching entry in the extracted last-page answer key`);
    }

    if (
      (finalType === 'single_choice' || finalType === 'double_choice' || finalType === 'multiple_choice') &&
      cleanOptions.length < 4
    ) {
      reasons.push(`Expected 4 options for ${finalType.replace('_', ' ')}, extracted ${cleanOptions.length}`);
    }

    if (rq.hasDiagram) {
      diagramCount += 1;
      if (!rq.diagramDataUrl) {
        reasons.push('Diagram detected on PDF page — verify original figure in PDF viewer');
      }
    }

    const needsManualReview = reasons.length > 0;
    if (needsManualReview) manualReviewCount += 1;

    questionTypeCounts[finalType] = (questionTypeCounts[finalType] || 0) + 1;

    const marksPos = rq.marksPos && rq.marksPos > 0 ? rq.marksPos : defaultPos;
    const marksNeg =
      rq.marksNeg !== undefined && rq.marksNeg >= 0 && rq.marksPos && rq.marksPos > 0
        ? rq.marksNeg
        : finalType === 'integer' || finalType === 'numerical'
        ? 0
        : finalType === 'double_choice' || finalType === 'multiple_choice'
        ? 2
        : defaultNeg;

    questions.push({
      id: `q_${rq.qNo}_${Date.now().toString(36).slice(-4)}`,
      qNo: rq.qNo,
      type: finalType,
      subject: params.subject,
      sourceLabel: rq.sourceLabel || undefined,
      pageNumber: rq.pageNumber,
      prompt: rq.prompt.trim(),
      options: cleanOptions.length > 0 ? cleanOptions : undefined,
      correctOptionIndex,
      correctOptionIndices,
      correctInteger,
      answerRaw: rawAns,
      answerVerified,
      hasDiagram: Boolean(rq.hasDiagram),
      diagramBox: rq.diagramBox,
      diagramDataUrl: rq.diagramDataUrl,
      diagramCaption: rq.diagramCaption || undefined,
      fallbackPageImageDataUrl: needsManualReview ? rq.fallbackPageImageDataUrl : undefined,
      needsManualReview,
      reviewReason: reasons.length > 0 ? reasons.join(' · ') : undefined,
      marksPos,
      marksNeg,
      partialMarks: finalType === 'double_choice' || finalType === 'multiple_choice',
    });
  }

  // Check for missing question numbers relative to answer key or sequential 1..max
  const extractedQNos = new Set(questions.map((q) => q.qNo));
  const keyQNos = Object.keys(answerKeyMap).map(Number).filter((n) => n > 0).sort((a, b) => a - b);
  const missingFromQuestions = keyQNos.filter((n) => !extractedQNos.has(n));
  if (missingFromQuestions.length > 0) {
    warnings.push(
      `${missingFromQuestions.length} question(s) listed in the answer key were not found on question pages: Q${missingFromQuestions.slice(0, 12).join(', Q')}${missingFromQuestions.length > 12 ? '…' : ''}.`
    );
  }
  if (keyQNos.length === 0) {
    warnings.push('No printed answer key was found on the last page — every question is flagged for manual answer verification.');
  }
  if (questions.length === 0) {
    warnings.push('No questions were extracted from this PDF.');
  }

  const verified =
    questions.length > 0 &&
    keyQNos.length > 0 &&
    manualReviewCount === 0 &&
    missingFromQuestions.length === 0;

  return {
    questions,
    answerKeyMap,
    warnings,
    manualReviewCount,
    diagramCount,
    questionTypeCounts,
    verified,
  };
}

export interface QuestionGradeResult {
  qId: string;
  qNo: number;
  status: 'correct' | 'partial' | 'wrong' | 'unattempted';
  marksAwarded: number;
  maxMarks: number;
}

export function gradePracticeQuestion(
  q: TestQuestion,
  response: string | number | number[] | undefined
): QuestionGradeResult {
  const maxMarks = q.marksPos || 4;
  if (response === undefined || response === null || response === '') {
    return { qId: q.id, qNo: q.qNo, status: 'unattempted', marksAwarded: 0, maxMarks };
  }

  if (q.type === 'single_choice') {
    const selected = typeof response === 'number' ? response : Number(response);
    if (!Number.isFinite(selected)) {
      return { qId: q.id, qNo: q.qNo, status: 'unattempted', marksAwarded: 0, maxMarks };
    }
    if (q.correctOptionIndex !== undefined && selected === q.correctOptionIndex) {
      return { qId: q.id, qNo: q.qNo, status: 'correct', marksAwarded: maxMarks, maxMarks };
    }
    return { qId: q.id, qNo: q.qNo, status: 'wrong', marksAwarded: -(q.marksNeg ?? 1), maxMarks };
  }

  if (q.type === 'double_choice' || q.type === 'multiple_choice') {
    const selectedArr = Array.isArray(response)
      ? Array.from(new Set(response.map(Number).filter(Number.isFinite))).sort((a, b) => a - b)
      : [];
    if (selectedArr.length === 0) {
      return { qId: q.id, qNo: q.qNo, status: 'unattempted', marksAwarded: 0, maxMarks };
    }
    const correctArr = Array.from(new Set(q.correctOptionIndices || [])).sort((a, b) => a - b);
    const correctSet = new Set(correctArr);
    const hasWrong = selectedArr.some((idx) => !correctSet.has(idx));
    if (hasWrong) {
      return { qId: q.id, qNo: q.qNo, status: 'wrong', marksAwarded: -(q.marksNeg ?? 2), maxMarks };
    }
    if (selectedArr.length === correctArr.length && correctArr.length > 0) {
      return { qId: q.id, qNo: q.qNo, status: 'correct', marksAwarded: maxMarks, maxMarks };
    }
    if (q.partialMarks !== false && selectedArr.length > 0) {
      // Standard JEE Advanced partial marking: +1 per correct choice chosen (capped below maxMarks)
      return {
        qId: q.id,
        qNo: q.qNo,
        status: 'partial',
        marksAwarded: Math.min(maxMarks - 1, selectedArr.length),
        maxMarks,
      };
    }
    return { qId: q.id, qNo: q.qNo, status: 'wrong', marksAwarded: -(q.marksNeg ?? 2), maxMarks };
  }

  // Integer / Numerical / Matrix Match
  const ansStr = String(response).trim();
  if (!ansStr) {
    return { qId: q.id, qNo: q.qNo, status: 'unattempted', marksAwarded: 0, maxMarks };
  }
  const expected = String(q.correctInteger ?? q.answerRaw ?? '').trim();
  if (!expected) {
    return { qId: q.id, qNo: q.qNo, status: 'wrong', marksAwarded: 0, maxMarks };
  }

  if (q.type === 'integer') {
    const userNum = Number(ansStr);
    const expNum = Number(expected);
    if (Number.isFinite(userNum) && Number.isFinite(expNum) && Math.abs(userNum - expNum) < 1e-6) {
      return { qId: q.id, qNo: q.qNo, status: 'correct', marksAwarded: maxMarks, maxMarks };
    }
    return { qId: q.id, qNo: q.qNo, status: 'wrong', marksAwarded: -(q.marksNeg ?? 0), maxMarks };
  }

  if (q.type === 'numerical') {
    const userNum = Number(ansStr);
    const rangeMatch = /^(-?\d+(?:\.\d+)?)\s*(?:to|-|–)\s*(-?\d+(?:\.\d+)?)$/i.exec(expected);
    if (rangeMatch && Number.isFinite(userNum)) {
      const lo = Math.min(Number(rangeMatch[1]), Number(rangeMatch[2]));
      const hi = Math.max(Number(rangeMatch[1]), Number(rangeMatch[2]));
      if (userNum >= lo - 0.01 && userNum <= hi + 0.01) {
        return { qId: q.id, qNo: q.qNo, status: 'correct', marksAwarded: maxMarks, maxMarks };
      }
      return { qId: q.id, qNo: q.qNo, status: 'wrong', marksAwarded: -(q.marksNeg ?? 0), maxMarks };
    }
    const expNum = Number(expected);
    if (Number.isFinite(userNum) && Number.isFinite(expNum) && Math.abs(userNum - expNum) <= 0.02) {
      return { qId: q.id, qNo: q.qNo, status: 'correct', marksAwarded: maxMarks, maxMarks };
    }
    return { qId: q.id, qNo: q.qNo, status: 'wrong', marksAwarded: -(q.marksNeg ?? 0), maxMarks };
  }

  // Matrix Match tolerant comparison
  const norm = (s: string) => s.toLowerCase().replace(/[\s,;()]+/g, '').replace(/->|:/g, '-');
  if (norm(ansStr) === norm(expected)) {
    return { qId: q.id, qNo: q.qNo, status: 'correct', marksAwarded: maxMarks, maxMarks };
  }
  return { qId: q.id, qNo: q.qNo, status: 'wrong', marksAwarded: -(q.marksNeg ?? 0), maxMarks };
}

export function gradePracticeAttempt(
  questions: TestQuestion[],
  answers: Record<string, string | number | number[]>
): {
  score: number;
  maxMarks: number;
  correct: number;
  partial: number;
  wrong: number;
  unattempted: number;
  accuracy: number;
  perQuestion: QuestionGradeResult[];
} {
  let score = 0;
  let maxMarks = 0;
  let correct = 0;
  let partial = 0;
  let wrong = 0;
  let unattempted = 0;
  const perQuestion: QuestionGradeResult[] = [];

  for (const q of questions) {
    const res = gradePracticeQuestion(q, answers[q.id]);
    perQuestion.push(res);
    score += res.marksAwarded;
    maxMarks += res.maxMarks;
    if (res.status === 'correct') correct += 1;
    else if (res.status === 'partial') partial += 1;
    else if (res.status === 'wrong') wrong += 1;
    else unattempted += 1;
  }

  const attempted = correct + partial + wrong;
  const accuracy = attempted > 0 ? Math.round(((correct + partial * 0.5) / attempted) * 100) : 0;

  return {
    score,
    maxMarks: Math.max(1, maxMarks),
    correct,
    partial,
    wrong,
    unattempted,
    accuracy,
    perQuestion,
  };
}

export function detectDuplicatePdf(params: {
  fileName: string;
  fileSizeBytes: number;
  fileHash?: string;
  category: 'jee_replica' | 'pyq_sheet';
  existingPapers: PracticeTestPaper[];
  existingRecords: PracticeImportRecord[];
}): { isDuplicate: boolean; duplicateOfPaperId?: string; duplicateOfTitle?: string; reason?: string } {
  const normName = params.fileName.trim().toLowerCase();

  for (const p of params.existingPapers) {
    if (params.fileHash && p.fileHash && p.fileHash === params.fileHash) {
      return {
        isDuplicate: true,
        duplicateOfPaperId: p.id,
        duplicateOfTitle: p.title,
        reason: `Identical PDF content (SHA-256 match) already imported as "${p.title}"`,
      };
    }
    if (
      p.category === params.category &&
      p.fileName &&
      p.fileName.trim().toLowerCase() === normName &&
      p.fileSizeBytes === params.fileSizeBytes
    ) {
      return {
        isDuplicate: true,
        duplicateOfPaperId: p.id,
        duplicateOfTitle: p.title,
        reason: `File "${params.fileName}" (${(params.fileSizeBytes / 1024).toFixed(1)} KB) already exists as "${p.title}"`,
      };
    }
  }

  for (const r of params.existingRecords) {
    if (r.status === 'completed' || r.status === 'needs_review') {
      if (params.fileHash && r.fileHash && r.fileHash === params.fileHash) {
        return {
          isDuplicate: true,
          duplicateOfPaperId: r.paperId,
          duplicateOfTitle: r.fileName,
          reason: `Identical PDF content already processed in import register (${r.fileName})`,
        };
      }
    }
  }

  return { isDuplicate: false };
}

export function inferSubjectAndChapter(params: {
  fileName: string;
  detectedSubject?: string;
  detectedChapter?: string;
  fallbackSubject: SubjectKey;
  chapters: SyllabusChapterDef[];
}): { subject: SubjectKey; chapter?: SyllabusChapterDef; suggestedTitle: string } {
  const cleanFile = params.fileName.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
  const combined = `${cleanFile} ${params.detectedSubject || ''} ${params.detectedChapter || ''}`.toLowerCase();

  let subject: SubjectKey = params.fallbackSubject;
  const subHint = (params.detectedSubject || '').trim();
  if (subHint === 'Physics' || subHint === 'Maths' || subHint === 'IOC' || subHint === 'OC' || subHint === 'PC') {
    subject = subHint;
  } else if (/\b(inorganic|ioc|coordination|p-block|d-block|f-block|periodic|metallurgy|chemical bonding)\b/i.test(combined)) {
    subject = 'IOC';
  } else if (/\b(organic|oc|goc|isomerism|hydrocarbon|aldehyde|ketone|amine|biomolecule|aromatic|haloalkane|alcohol|phenol|ether)\b/i.test(combined)) {
    subject = 'OC';
  } else if (/\b(physical chem|pc|thermodynamics|electrochemistry|kinetics|equilibrium|mole concept|atomic structure|solutions|solid state|surface chemistry)\b/i.test(combined)) {
    subject = 'PC';
  } else if (/\b(math|calculus|algebra|trigonometry|matrices|determinant|vector|3d|probability|complex|conic|parabola|ellipse|hyperbola|sequence|binomial|limit|integral|differential)\b/i.test(combined)) {
    subject = 'Maths';
  } else if (/\b(phys|kinematics|nlm|laws of motion|rotational|electrostatics|magnetism|optics|gravitation|waves|shm|current electricity|capacitance|emi|ac|modern physics|semiconductor)\b/i.test(combined)) {
    subject = 'Physics';
  }

  // Fuzzy match best chapter from 86 syllabus chapters
  const candidateChapters = params.chapters.filter((c) => c.subject === subject);
  let bestChapter: SyllabusChapterDef | undefined;
  let bestScore = 0;

  for (const ch of candidateChapters) {
    const chTokens = ch.name
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    if (chTokens.length === 0) continue;
    let hits = 0;
    for (const tok of chTokens) {
      if (combined.includes(tok)) hits += 1;
    }
    const score = hits / chTokens.length;
    if (score >= 0.5 && score > bestScore) {
      bestScore = score;
      bestChapter = ch;
    }
  }

  const suggestedTitle =
    cleanFile.length >= 4
      ? cleanFile
      : bestChapter
      ? `${bestChapter.name} Practice Sheet`
      : `${subject} Practice Sheet`;

  return { subject, chapter: bestChapter, suggestedTitle };
}

export function inferCategoryFromPath(
  filePathOrName: string,
  fallback: 'jee_replica' | 'pyq_sheet'
): 'jee_replica' | 'pyq_sheet' {
  const lower = filePathOrName.toLowerCase().replace(/[_/\\.-]+/g, ' ');
  if (/\b(pyq|pyqs|previous\s*year|past\s*year|archive|jee\s*main\s*20\d\d|jee\s*adv\s*20\d\d)\b/i.test(lower)) {
    return 'pyq_sheet';
  }
  if (/\b(replica|practice\s*sheet|dpp|module|exercise)\b/i.test(lower)) {
    return 'jee_replica';
  }
  return fallback;
}

export function normalizePdfPairStem(pathOrName: string): string {
  const base = pathOrName.split(/[/\\]/).pop() || pathOrName;
  return base
    .replace(/\.pdf$/i, '')
    .replace(/[\s_-]*(without[\s_-]*last[\s_-]*page[s]?|last[\s_-]*page[s]?|answer[\s_-]*key|answers?|ans|key|sol(ution)?s?|questions?)[\s_-]*/gi, ' ')
    .replace(/[^a-z0-9]+/gi, '')
    .toLowerCase()
    .trim();
}

export interface PairedPdfJob<T extends { name: string; relativePath?: string; sourceHint?: 'question' | 'answer' | 'auto' }> {
  questionItem: T;
  companionAnswerItem?: T;
  inferredPath: string;
}

/**
 * Automatically pairs split question PDFs (e.g., from Practice_Without_Last_Pages.zip)
 * with companion last-page answer PDFs (e.g., from Answer_Practice_Last_Pages.zip),
 * while keeping normal single-file PDFs (with answer key on their own last page) untouched.
 */
export function pairSplitQuestionAndAnswerPdfs<
  T extends { name: string; relativePath?: string; sourceHint?: 'question' | 'answer' | 'auto' }
>(items: T[]): { jobs: PairedPdfJob<T>[]; unmatchedAnswerFiles: T[] } {
  const isAnswerCandidate = (it: T): boolean => {
    if (it.sourceHint === 'answer') return true;
    if (it.sourceHint === 'question') return false;
    const p = `${it.relativePath || ''} ${it.name}`.toLowerCase().replace(/[_/\\.-]+/g, ' ');
    return /\b(answer\s*practice\s*last\s*pages?|last\s*pages?|answer\s*key)\b/i.test(p) &&
      !/without\s*last\s*page/i.test(p);
  };

  const answerItems: T[] = [];
  const questionItems: T[] = [];

  for (const it of items) {
    if (isAnswerCandidate(it)) answerItems.push(it);
    else questionItems.push(it);
  }

  // If ONLY answer candidates were passed (unlikely), treat them as regular PDFs
  if (questionItems.length === 0 && answerItems.length > 0) {
    return {
      jobs: answerItems.map((it) => ({
        questionItem: it,
        inferredPath: it.relativePath || it.name,
      })),
      unmatchedAnswerFiles: [],
    };
  }

  const answerByStem = new Map<string, T>();
  for (const ans of answerItems) {
    const stem = normalizePdfPairStem(ans.relativePath || ans.name);
    if (stem && !answerByStem.has(stem)) {
      answerByStem.set(stem, ans);
    }
  }

  const usedAnswers = new Set<T>();
  const jobs: PairedPdfJob<T>[] = questionItems.map((q) => {
    const stem = normalizePdfPairStem(q.relativePath || q.name);
    const matched = stem ? answerByStem.get(stem) : undefined;
    if (matched) usedAnswers.add(matched);
    return {
      questionItem: q,
      companionAnswerItem: matched,
      inferredPath: q.relativePath || q.name,
    };
  });

  const unmatchedAnswerFiles = answerItems.filter((a) => !usedAnswers.has(a));
  return { jobs, unmatchedAnswerFiles };
}

export const QUESTION_TYPE_SHORT: Record<QuestionType, string> = {
  single_choice: 'SC',
  double_choice: 'DC',
  multiple_choice: 'MC',
  integer: 'INT',
  numerical: 'NUM',
  matrix_match: 'MM',
};

export function summarizeQuestionTypes(questions: TestQuestion[]): {
  counts: Partial<Record<QuestionType, number>>;
  summaryText: string;
} {
  const counts: Partial<Record<QuestionType, number>> = {};
  for (const q of questions) {
    counts[q.type] = (counts[q.type] || 0) + 1;
  }
  const order: QuestionType[] = [
    'single_choice',
    'double_choice',
    'multiple_choice',
    'integer',
    'numerical',
    'matrix_match',
  ];
  const parts = order
    .filter((t) => (counts[t] || 0) > 0)
    .map((t) => `${counts[t]} ${QUESTION_TYPE_SHORT[t]}`);
  return {
    counts,
    summaryText: parts.length > 0 ? parts.join(' · ') : '0 Qs',
  };
}

export function computeImportRegisterSummary(
  records: PracticeImportRecord[],
  papers: PracticeTestPaper[]
) {
  const uploaded = records.length;
  const processed = records.filter((r) => r.status === 'completed' || r.status === 'needs_review').length;
  const lastPagesAnalyzed = records.filter((r) => r.lastPageAnalyzed).length;
  const answerKeysVerified = records.filter((r) => r.answerKeyVerified).length;
  const questionsExtracted = papers.reduce((sum, p) => sum + (p.questions?.length || 0), 0);
  const testsCreated = papers.length;
  const testsVerified = papers.filter((p) => p.verified).length;
  const manualReviewQuestions = papers.reduce(
    (sum, p) => sum + (p.questions || []).filter((q) => q.needsManualReview).length,
    0
  );
  const failed = records.filter((r) => r.status === 'failed').length;
  const duplicates = records.filter((r) => r.status === 'duplicate').length;
  const replicaCreated = papers.filter((p) => p.category === 'jee_replica').length;
  const pyqCreated = papers.filter((p) => p.category === 'pyq_sheet').length;

  const subjects: SubjectKey[] = ['Physics', 'Maths', 'IOC', 'OC', 'PC'];
  const perSubjectReplica: Record<SubjectKey, { created: number; target: number }> = {
    Physics: { created: 0, target: EXPECTED_SUBJECT_DISTRIBUTION.jee_replica.Physics },
    Maths: { created: 0, target: EXPECTED_SUBJECT_DISTRIBUTION.jee_replica.Maths },
    IOC: { created: 0, target: EXPECTED_SUBJECT_DISTRIBUTION.jee_replica.IOC },
    OC: { created: 0, target: EXPECTED_SUBJECT_DISTRIBUTION.jee_replica.OC },
    PC: { created: 0, target: EXPECTED_SUBJECT_DISTRIBUTION.jee_replica.PC },
  };
  const perSubjectPyq: Record<SubjectKey, { created: number; target: number }> = {
    Physics: { created: 0, target: EXPECTED_SUBJECT_DISTRIBUTION.pyq_sheet.Physics },
    Maths: { created: 0, target: EXPECTED_SUBJECT_DISTRIBUTION.pyq_sheet.Maths },
    IOC: { created: 0, target: EXPECTED_SUBJECT_DISTRIBUTION.pyq_sheet.IOC },
    OC: { created: 0, target: EXPECTED_SUBJECT_DISTRIBUTION.pyq_sheet.OC },
    PC: { created: 0, target: EXPECTED_SUBJECT_DISTRIBUTION.pyq_sheet.PC },
  };

  for (const s of subjects) {
    perSubjectReplica[s].created = papers.filter((p) => p.category === 'jee_replica' && p.subject === s).length;
    perSubjectPyq[s].created = papers.filter((p) => p.category === 'pyq_sheet' && p.subject === s).length;
  }

  return {
    uploaded,
    processed,
    lastPagesAnalyzed,
    answerKeysVerified,
    questionsExtracted,
    testsCreated,
    testsVerified,
    manualReviewQuestions,
    failed,
    duplicates,
    replicaCreated,
    pyqCreated,
    replicaTarget: EXPECTED_REPLICA_PDFS,
    pyqTarget: EXPECTED_PYQ_PDFS,
    totalTarget: EXPECTED_TOTAL_PRACTICE_PDFS,
    perSubjectReplica,
    perSubjectPyq,
  };
}

const SUP_MAP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', 'n': 'ⁿ', 'i': 'ⁱ', 'x': 'ˣ',
};

const SUB_MAP: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎', 'a': 'ₐ', 'e': 'ₑ', 'i': 'ᵢ', 'n': 'ₙ', 'o': 'ₒ', 'x': 'ₓ',
};

function toSuperscript(s: string): string {
  return s.split('').map((c) => SUP_MAP[c] || c).join('');
}

function toSubscript(s: string): string {
  return s.split('').map((c) => SUB_MAP[c] || c).join('');
}

/**
 * Formats inline LaTeX ($...$) and common physics/chemistry/maths notation cleanly
 * into crisp Unicode math while preserving exact meaning verbatim.
 */
export function formatMathDisplay(raw: string): string {
  if (!raw) return '';
  let out = raw;
  // Unwrap $...$ and $$...$$ delimiters while transforming their math tokens
  out = out.replace(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g, (_m, block, inline) => {
    let expr = String(block ?? inline ?? '');
    expr = expr
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\mathrm\{([^}]*)\}/g, '$1')
      .replace(/\\mathbf\{([^}]*)\}/g, '$1')
      .replace(/\\vec\{([^}]*)\}/g, '$1⃗')
      .replace(/\\hat\{([^}]*)\}/g, '$1̂')
      .replace(/\\bar\{([^}]*)\}/g, '$1̄')
      .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
      .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
      .replace(/\\int/g, '∫')
      .replace(/\\oint/g, '∮')
      .replace(/\\sum/g, '∑')
      .replace(/\\prod/g, '∏')
      .replace(/\\infty/g, '∞')
      .replace(/\\partial/g, '∂')
      .replace(/\\nabla/g, '∇')
      .replace(/\\alpha/g, 'α')
      .replace(/\\beta/g, 'β')
      .replace(/\\gamma/g, 'γ')
      .replace(/\\Gamma/g, 'Γ')
      .replace(/\\delta/g, 'δ')
      .replace(/\\Delta/g, 'Δ')
      .replace(/\\varepsilon|\\epsilon/g, 'ε')
      .replace(/\\theta/g, 'θ')
      .replace(/\\Theta/g, 'Θ')
      .replace(/\\lambda/g, 'λ')
      .replace(/\\Lambda/g, 'Λ')
      .replace(/\\mu/g, 'μ')
      .replace(/\\nu/g, 'ν')
      .replace(/\\pi/g, 'π')
      .replace(/\\Pi/g, 'Π')
      .replace(/\\rho/g, 'ρ')
      .replace(/\\sigma/g, 'σ')
      .replace(/\\Sigma/g, 'Σ')
      .replace(/\\tau/g, 'τ')
      .replace(/\\phi|\\varphi/g, 'φ')
      .replace(/\\Phi/g, 'Φ')
      .replace(/\\psi/g, 'ψ')
      .replace(/\\omega/g, 'ω')
      .replace(/\\Omega/g, 'Ω')
      .replace(/\\eta/g, 'η')
      .replace(/\\times/g, '×')
      .replace(/\\cdot/g, '·')
      .replace(/\\pm/g, '±')
      .replace(/\\mp/g, '∓')
      .replace(/\\leq|\\le/g, '≤')
      .replace(/\\geq|\\ge/g, '≥')
      .replace(/\\neq|\\ne/g, '≠')
      .replace(/\\approx/g, '≈')
      .replace(/\\equiv/g, '≡')
      .replace(/\\propto/g, '∝')
      .replace(/\\rightarrow|\\to/g, '→')
      .replace(/\\leftarrow/g, '←')
      .replace(/\\rightleftharpoons|\\leftrightarrow/g, '⇌')
      .replace(/\\Rightarrow/g, '⇒')
      .replace(/\\deg|\\circ/g, '°')
      .replace(/\\,|\\;|\\:|\\!/g, ' ')
      .replace(/\\left|\\right/g, '')
      .replace(/\^\{([^{}]+)\}/g, (_s, g) => toSuperscript(g))
      .replace(/\^([0-9+\-n])/g, (_s, g) => toSuperscript(g))
      .replace(/_\{([^{}]+)\}/g, (_s, g) => toSubscript(g))
      .replace(/_([0-9a-z])/g, (_s, g) => toSubscript(g));
    return expr.replace(/\s+/g, ' ').trim();
  });
  return out;
}

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  single_choice: 'Single Correct',
  double_choice: 'Double Correct',
  multiple_choice: 'Multiple Correct',
  integer: 'Integer Type',
  numerical: 'Numerical Value',
  matrix_match: 'Matrix Match',
};
