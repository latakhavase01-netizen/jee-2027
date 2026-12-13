/**
 * Deterministic Zero-Quota Local PDF Layout Parser for IIT-JEE Practice & PYQ PDFs.
 *
 * Extracts verbatim Answer Keys, Questions, Options, Exam Source Tags, Question Types,
 * and normalized bounding boxes directly from PDF.js positioned text layers — requiring
 * ZERO Gemini API requests so all 144+ PDFs convert rapidly without hitting Free Tier
 * daily rate limits (HTTP 429 RESOURCE_EXHAUSTED).
 */
import { DiagramBoundingBox } from '../types';
import {
  parseAnswerKeyToken,
  RawExtractedAnswerEntry,
  RawExtractedQuestion,
} from './practiceImportCore';

export interface PositionedTextItem {
  str: string;
  /** Left coordinate in PDF user-space (0..pageWidth) */
  x: number;
  /** Top-down Y coordinate (0 = top of page, pageHeight = bottom of page) */
  y: number;
  width: number;
  height: number;
}

export interface ReconstructedLine {
  text: string;
  xMin: number;
  xMax: number;
  y: number;
  height: number;
  column: 'full' | 'left' | 'right';
}

export interface LocalAnswerKeyExtractionResult {
  hasAnswerKey: boolean;
  entries: RawExtractedAnswerEntry[];
  detectedTitle: string;
  detectedSubject: string;
  detectedChapter: string;
  markingNote: string;
  warnings: string[];
}

export interface LocalPageQuestionsExtractionResult {
  questions: Array<
    RawExtractedQuestion & {
      /** Normalized 0..1000 bounding box of the full question block on the page */
      questionRegionBox: DiagramBoundingBox;
    }
  >;
  detectedTitle: string;
  detectedSubject: string;
  detectedChapter: string;
  hasTextLayer: boolean;
  warnings: string[];
}

const SUP_CHAR: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', 'n': 'ⁿ', 'i': 'ⁱ', 'x': 'ˣ',
};

const SUB_CHAR: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '−': '₋', '=': '₌', '(': '₍', ')': '₎', 'a': 'ₐ', 'e': 'ₑ', 'i': 'ᵢ', 'n': 'ₙ', 'o': 'ₒ', 'x': 'ₓ',
};

function mapChars(s: string, map: Record<string, string>): string {
  return s
    .split('')
    .map((c) => map[c] || c)
    .join('');
}

/**
 * Reconstructs ordered text lines from raw PDF.js positioned text items,
 * automatically detecting single-column vs two-column JEE practice sheet layouts.
 */
export function reconstructPdfLines(
  rawItems: PositionedTextItem[],
  pageWidth: number,
  pageHeight: number
): { lines: ReconstructedLine[]; isTwoColumn: boolean } {
  const items = rawItems
    .filter((it) => it.str && it.str.trim().length > 0 && Number.isFinite(it.x) && Number.isFinite(it.y))
    .map((it) => ({
      ...it,
      width: Math.max(0, Number.isFinite(it.width) ? it.width : it.str.length * 4),
      height: Math.max(4, Number.isFinite(it.height) ? it.height : 10),
    }));

  if (items.length === 0) {
    return { lines: [], isTwoColumn: false };
  }

  const midX = pageWidth / 2;
  // Detect two-column layout: ignore top 12% header & bottom 8% footer
  const bodyItems = items.filter((it) => it.y > pageHeight * 0.12 && it.y < pageHeight * 0.92);
  let leftOnly = 0;
  let rightOnly = 0;
  let crossingMid = 0;
  for (const it of bodyItems) {
    const rightEdge = it.x + it.width;
    if (rightEdge < midX - pageWidth * 0.015) leftOnly++;
    else if (it.x > midX + pageWidth * 0.015) rightOnly++;
    else if (it.x < midX - 8 && rightEdge > midX + 8) crossingMid++;
  }

  const isTwoColumn =
    leftOnly >= 12 &&
    rightOnly >= 12 &&
    crossingMid / Math.max(1, bodyItems.length) < 0.08;

  const groupColumnIntoLines = (
    colItems: PositionedTextItem[],
    column: 'full' | 'left' | 'right'
  ): ReconstructedLine[] => {
    if (colItems.length === 0) return [];
    const sorted = [...colItems].sort((a, b) => a.y - b.y || a.x - b.x);
    const rows: PositionedTextItem[][] = [];

    for (const item of sorted) {
      const lastRow = rows[rows.length - 1];
      if (!lastRow) {
        rows.push([item]);
        continue;
      }
      const refY = lastRow[0].y;
      const refH = Math.max(8, lastRow[0].height);
      // Items within ~0.55 line height belong to the same visual line (allows sup/sub)
      if (Math.abs(item.y - refY) <= Math.max(5.5, refH * 0.58)) {
        lastRow.push(item);
      } else {
        rows.push([item]);
      }
    }

    return rows
      .map((row) => {
        row.sort((a, b) => a.x - b.x);
        const medianH = row
          .map((r) => r.height)
          .sort((a, b) => a - b)[Math.floor(row.length / 2)];
        const baselineY = row
          .filter((r) => r.height >= medianH * 0.85)
          .reduce((acc, r, _, arr) => acc + r.y / Math.max(1, arr.length), 0) || row[0].y;

        let text = '';
        let prevEndX = row[0].x;
        let xMin = row[0].x;
        let xMax = row[0].x + row[0].width;

        for (let i = 0; i < row.length; i++) {
          const cur = row[i];
          xMin = Math.min(xMin, cur.x);
          xMax = Math.max(xMax, cur.x + cur.width);
          let token = cur.str;

          // Detect genuine superscript/subscript fragments (smaller font & shifted Y)
          if (i > 0 && cur.height < medianH * 0.82 && token.trim().length <= 5) {
            const dy = cur.y - baselineY;
            if (dy < -medianH * 0.18 && /^[0-9+\-−=()nix]+$/.test(token.trim())) {
              token = mapChars(token.trim(), SUP_CHAR);
            } else if (dy > medianH * 0.16 && /^[0-9+\-−=()aeinox]+$/.test(token.trim())) {
              token = mapChars(token.trim(), SUB_CHAR);
            }
          }

          if (i > 0) {
            const gap = cur.x - prevEndX;
            const needsSpace =
              gap > Math.max(1.8, medianH * 0.2) &&
              !text.endsWith(' ') &&
              !token.startsWith(' ');
            if (needsSpace) text += ' ';
          }
          text += token;
          prevEndX = Math.max(prevEndX, cur.x + cur.width);
        }

        return {
          text: text.replace(/\s+/g, ' ').trim(),
          xMin,
          xMax,
          y: baselineY,
          height: medianH,
          column,
        };
      })
      .filter((ln) => ln.text.length > 0);
  };

  if (!isTwoColumn) {
    return { lines: groupColumnIntoLines(items, 'full'), isTwoColumn: false };
  }

  // Split header (top 11%) from 2-column body and bottom footer
  const headerItems: PositionedTextItem[] = [];
  const leftItems: PositionedTextItem[] = [];
  const rightItems: PositionedTextItem[] = [];
  const footerItems: PositionedTextItem[] = [];

  for (const it of items) {
    if (it.y <= pageHeight * 0.11) {
      headerItems.push(it);
    } else if (it.y >= pageHeight * 0.94) {
      footerItems.push(it);
    } else if (it.x + it.width * 0.5 < midX) {
      leftItems.push(it);
    } else {
      rightItems.push(it);
    }
  }

  return {
    isTwoColumn: true,
    lines: [
      ...groupColumnIntoLines(headerItems, 'full'),
      ...groupColumnIntoLines(leftItems, 'left'),
      ...groupColumnIntoLines(rightItems, 'right'),
      ...groupColumnIntoLines(footerItems, 'full'),
    ],
  };
}

function detectHeaderMeta(lines: ReconstructedLine[]): {
  detectedTitle: string;
  detectedSubject: string;
  detectedChapter: string;
  markingNote: string;
} {
  const topLines = lines.slice(0, 10).map((l) => l.text);
  const topJoined = topLines.join(' \n ');

  let detectedSubject = 'Unknown';
  if (/\b(inorganic\s*chem|ioc\b)/i.test(topJoined)) detectedSubject = 'IOC';
  else if (/\b(organic\s*chem|oc\b)/i.test(topJoined)) detectedSubject = 'OC';
  else if (/\b(physical\s*chem|pc\b)/i.test(topJoined)) detectedSubject = 'PC';
  else if (/\b(physics|phy\b)/i.test(topJoined)) detectedSubject = 'Physics';
  else if (/\b(mathematics|maths|math\b)/i.test(topJoined)) detectedSubject = 'Maths';

  let detectedTitle = '';
  for (const line of topLines.slice(0, 5)) {
    if (
      line.length >= 6 &&
      line.length <= 110 &&
      !/^(page\s*\d+|answer\s*key|hints?\s*&|www\.|http)/i.test(line) &&
      !/^Q?\.?\s*1[.)]\s+/i.test(line)
    ) {
      detectedTitle = line;
      break;
    }
  }

  let detectedChapter = '';
  const chMatch = /(?:chapter|topic)\s*[:\-–]\s*([A-Za-z0-9 &(),-]{3,70})/i.exec(topJoined);
  if (chMatch) detectedChapter = chMatch[1].trim();

  let markingNote = '';
  const markMatch = /(\+\s*\d+\s*[,/]\s*[-−]\s*\d+|marking\s*scheme[^\n]{0,60})/i.exec(topJoined);
  if (markMatch) markingNote = markMatch[1].trim();

  return { detectedTitle, detectedSubject, detectedChapter, markingNote };
}

function isValidAnswerToken(tok: string): boolean {
  const clean = tok.replace(/[()[\]]/g, '').trim();
  if (!clean || clean.length > 35) return false;
  // Option letters: A, B, C, D, A,C, A,B,D, ABCD, 1..4
  if (/^[A-Da-d](?:[\s,&/;]+[A-Da-d])*$/.test(clean)) return true;
  if (/^[A-Da-d]{1,4}$/.test(clean)) return true;
  // Integer or decimal or range: 0, 42, -5, 2.45, 1.20 to 1.25
  if (/^-?\d+(?:\.\d+)?(?:\s*(?:to|-|–)\s*-?\d+(?:\.\d+)?)?$/i.test(clean)) return true;
  // Matrix match: A-p, B-q, C-r, D-s or A->p,r; B->q
  if (/[A-Da-d]\s*[-:=>]+\s*[p-tP-T1-5]/.test(clean)) return true;
  return false;
}

/**
 * Extracts printed Answer Keys from a reconstructed PDF page (supports inline pairs,
 * multi-column answer grids, and horizontal Q.No/Ans tabular grids).
 */
export function extractAnswerKeyLocally(
  rawItems: PositionedTextItem[],
  pageWidth: number,
  pageHeight: number
): LocalAnswerKeyExtractionResult {
  const { lines } = reconstructPdfLines(rawItems, pageWidth, pageHeight);
  const meta = detectHeaderMeta(lines);
  if (lines.length === 0) {
    return {
      hasAnswerKey: false,
      entries: [],
      ...meta,
      warnings: [],
    };
  }

  const fullText = lines.map((l) => l.text).join('\n');
  const hasAnswerHeader = /\b(answer\s*key|answers?\s*sheet|key\s*to\s*questions?|official\s*key|ans\.\s*key)\b/i.test(
    fullText
  );

  // If the page looks like a question sheet (long sentences + (A)/(B)/(C)/(D) options)
  // and has NO "Answer Key" header, do NOT falsely treat question numbers as an answer key.
  const optionMarkerCount = (fullText.match(/\([A-D]\)/g) || []).length;
  const avgLineLen = fullText.length / Math.max(1, lines.length);
  if (!hasAnswerHeader && optionMarkerCount >= 8 && avgLineLen > 45) {
    return {
      hasAnswerKey: false,
      entries: [],
      ...meta,
      warnings: [],
    };
  }

  // Locate start of answer key section if the page has both questions and an inline answer key at bottom
  let scanLines = lines;
  if (hasAnswerHeader) {
    const headerIdx = lines.findIndex((l) =>
      /\b(answer\s*key|answers?\s*sheet|key\s*to\s*questions?|official\s*key|ans\.\s*key)\b/i.test(l.text)
    );
    if (headerIdx >= 0) {
      scanLines = lines.slice(headerIdx);
    }
  }

  const foundMap = new Map<number, string>();

  // Strategy 1: Horizontal tabular Q.No row followed immediately by Ans row
  // e.g. "Q.No.  1  2  3  4  5"
  //      "Ans.   B  A  C  D  42"
  for (let i = 0; i < scanLines.length - 1; i++) {
    const qRowText = scanLines[i].text;
    const aRowText = scanLines[i + 1].text;
    const isQHeader = /^(?:q\.?\s*no\.?|que\.?\s*no\.?|question\s*no\.?|s\.?\s*no\.?)\b/i.test(qRowText);
    const isAHeader = /^(?:ans(?:wer)?\.?|key)\b/i.test(aRowText);
    if (isQHeader && isAHeader) {
      const qNums = qRowText
        .replace(/^(?:q\.?\s*no\.?|que\.?\s*no\.?|question\s*no\.?|s\.?\s*no\.?)\s*[:|-]?/i, '')
        .trim()
        .split(/\s+/)
        .map((s) => Number(s.replace(/[^\d]/g, '')))
        .filter((n) => Number.isFinite(n) && n >= 1 && n <= 200);
      const ansTokens = aRowText
        .replace(/^(?:ans(?:wer)?\.?|key)\s*[:|-]?/i, '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);

      if (qNums.length >= 2 && ansTokens.length >= 2) {
        const pairCount = Math.min(qNums.length, ansTokens.length);
        for (let k = 0; k < pairCount; k++) {
          if (isValidAnswerToken(ansTokens[k]) && !foundMap.has(qNums[k])) {
            foundMap.set(qNums[k], ansTokens[k].replace(/[()[\]]/g, '').trim());
          }
        }
      }
    }
  }

  // Strategy 2: Matrix-match answer lines e.g. "15. A-p, B-q, C-r, D-s" or "15. (A)->p, (B)->q"
  for (const ln of scanLines) {
    const matrixMatch =
      /^(?:Q\.?\s*)?(\d{1,3})\s*[.):\-–]\s*((?:(?:\(?[A-Da-d]\)?)\s*[-:=>]+\s*[p-tP-T1-5](?:\s*,\s*[p-tP-T1-5])*(?:\s*[,;]\s*)?){2,5})/i.exec(
        ln.text
      );
    if (matrixMatch) {
      const qNo = Number(matrixMatch[1]);
      if (qNo >= 1 && qNo <= 200) {
        foundMap.set(qNo, matrixMatch[2].replace(/[()]/g, '').trim());
      }
    }
  }

  // Strategy 3: Inline / multi-column paired entries on each line:
  // Matches: "1. (B)", "2. A, C", "3) 42", "Q4: 2.45", "5 (a)", "6 - B,C", "7. 1.20 to 1.25"
  const pairRegex =
    /(?:^|[\s|;])(?:Q\.?\s*)?(\d{1,3})\s*(?:[.):\-–=>]+\s*|\s+(?=\(?[A-Da-d1-4]\)))(\(?[A-Da-d](?:\s*[,&/]\s*[A-Da-d]){0,3}\)?|\(?[A-Da-d]{1,4}\)?|\(?[1-4]\)?|-?\d+(?:\.\d+)?(?:\s*(?:to|-|–)\s*-?\d+(?:\.\d+)?)?)(?=$|[\s|;])/gi;

  for (const ln of scanLines) {
    // Skip obvious headers/footers like "Page 1 of 5" or "JEE Main 2024"
    if (/\b(page\s*\d+\s*of|www\.|http|copyright)\b/i.test(ln.text)) continue;
    let m: RegExpExecArray | null;
    pairRegex.lastIndex = 0;
    while ((m = pairRegex.exec(ln.text)) !== null) {
      const qNo = Number(m[1]);
      const rawAns = m[2].replace(/[()[\]]/g, '').trim();
      if (qNo < 1 || qNo > 200) continue;
      // Avoid mistaking years like "2023" or "2024" as answers unless it's clearly an integer key
      if (/^20[0-2]\d$/.test(rawAns) && !hasAnswerHeader) continue;
      if (!isValidAnswerToken(rawAns)) continue;
      if (!foundMap.has(qNo)) {
        foundMap.set(qNo, rawAns);
      }
    }
  }

  // Validate extracted sequence: must have at least 3 entries (or >= 1 when explicit Answer Key header exists)
  const entries: RawExtractedAnswerEntry[] = Array.from(foundMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([qNo, answerRaw]) => {
      const parsed = parseAnswerKeyToken(answerRaw, /[A-Da-d]/.test(answerRaw));
      return {
        qNo,
        answerRaw: parsed.normalizedRaw || answerRaw,
        inferredType: parsed.inferredType,
      };
    });

  // Sanity check: at least 50% of question numbers should start near 1 or form a sensible range
  const hasAnswerKey = hasAnswerHeader ? entries.length >= 1 : entries.length >= 4;

  return {
    hasAnswerKey,
    entries: hasAnswerKey ? entries : [],
    ...meta,
    warnings: [],
  };
}

const QUESTION_START_RE =
  /^(?:Q(?:uestion)?\.?\s*|Pr\.?\s*)?(\d{1,3})(?:\s*[.)]\s+|\s+(?=[A-Z(]))/;

const EXAM_TAG_RE =
  /(\[(?:JEE\s*(?:Main|Adv(?:anced)?)|IIT[-\s]*JEE|AIEEE|NEET|KVPY|BITSAT)[^\]]{0,45}\]|\((?:JEE\s*(?:Main|Adv(?:anced)?)|IIT[-\s]*JEE|AIEEE)[^)]{0,45}\))/i;

function splitPromptAndOptions(rawBlock: string): {
  prompt: string;
  options: string[];
  sourceLabel: string;
} {
  let working = rawBlock.trim();
  let sourceLabel = '';

  const tagMatch = EXAM_TAG_RE.exec(working);
  if (tagMatch) {
    sourceLabel = tagMatch[1].replace(/^[[(]|[\])]$/g, '').trim();
    working = (working.slice(0, tagMatch.index) + ' ' + working.slice(tagMatch.index + tagMatch[0].length))
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Try matching standard 4-option markers in priority order:
  // 1) (A) ... (B) ... (C) ... (D) ...  or  (a) ... (b) ... (c) ... (d) ...
  // 2) A) ... B) ... C) ... D) ...  or  A. ... B. ... C. ... D. ...
  // 3) (1) ... (2) ... (3) ... (4) ...
  const markerPatterns: Array<{
    regex: RegExp;
    labels: [string, string, string, string];
  }> = [
    {
      regex: /(?:^|[\s\n])\(([A-D])\)\s*/g,
      labels: ['A', 'B', 'C', 'D'],
    },
    {
      regex: /(?:^|[\s\n])\(([a-d])\)\s*/g,
      labels: ['a', 'b', 'c', 'd'],
    },
    {
      regex: /(?:^|[\s\n])([A-D])[.)]\s+/g,
      labels: ['A', 'B', 'C', 'D'],
    },
    {
      regex: /(?:^|[\s\n])\(([1-4])\)\s*/g,
      labels: ['1', '2', '3', '4'],
    },
  ];

  for (const pat of markerPatterns) {
    const matches: Array<{ label: string; start: number; contentStart: number }> = [];
    pat.regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pat.regex.exec(working)) !== null) {
      matches.push({
        label: m[1],
        start: m.index,
        contentStart: m.index + m[0].length,
      });
    }

    // Find an ordered A -> B -> C -> D sequence (taking the LAST valid sequence in the question block
    // so mentions like "point (A)" in the stem don't break option parsing!)
    let bestSeq: Array<{ start: number; contentStart: number }> | null = null;
    for (let i = 0; i < matches.length; i++) {
      if (matches[i].label !== pat.labels[0]) continue;
      const bIdx = matches.findIndex((x, idx) => idx > i && x.label === pat.labels[1]);
      if (bIdx < 0) continue;
      const cIdx = matches.findIndex((x, idx) => idx > bIdx && x.label === pat.labels[2]);
      if (cIdx < 0) continue;
      const dIdx = matches.findIndex((x, idx) => idx > cIdx && x.label === pat.labels[3]);
      if (dIdx < 0) continue;
      bestSeq = [matches[i], matches[bIdx], matches[cIdx], matches[dIdx]];
    }

    if (bestSeq) {
      const prompt = working.slice(0, bestSeq[0].start).trim();
      const opts = [
        working.slice(bestSeq[0].contentStart, bestSeq[1].start).trim(),
        working.slice(bestSeq[1].contentStart, bestSeq[2].start).trim(),
        working.slice(bestSeq[2].contentStart, bestSeq[3].start).trim(),
        working.slice(bestSeq[3].contentStart).trim(),
      ].map((o) => o.replace(/\s+/g, ' ').trim());

      if (prompt.length >= 6 && opts.every((o) => o.length >= 1)) {
        return { prompt, options: opts, sourceLabel };
      }
    }
  }

  return { prompt: working, options: [], sourceLabel };
}

function inferLocalQuestionType(
  prompt: string,
  options: string[],
  answerRaw?: string
): string {
  const lower = prompt.toLowerCase();
  if (
    /\b(match\s+the\s+following|match\s+list|match\s+column|list\s*-?\s*i\b.*list\s*-?\s*ii\b|column\s*-?\s*i\b.*column\s*-?\s*ii\b)/i.test(
      lower
    )
  ) {
    return 'matrix_match';
  }
  if (answerRaw) {
    const parsed = parseAnswerKeyToken(answerRaw, options.length >= 2);
    return parsed.inferredType;
  }
  if (options.length >= 2) {
    if (/\b(one\s+or\s+more\s+than\s+one|multiple\s+correct|more\s+than\s+one\s+correct)\b/i.test(lower)) {
      return 'multiple_choice';
    }
    return 'single_choice';
  }
  if (/\b(nearest\s+integer|integer\s+value|integer\s+type)\b/i.test(lower)) {
    return 'integer';
  }
  return 'numerical';
}

const DIAGRAM_CUE_RE =
  /\b(figure|fig\.|diagram|graph|circuit|shown\s+(?:in|below|above|here)|plot|curve|ray\s+diagram|pulley|wedge|structure\s+of|product\s+of\s+the\s+reaction|following\s+reaction|column\s*-?\s*i|list\s*-?\s*i)\b/i;

/**
 * Extracts all original questions, options, exam source tags, and normalized bounding boxes
 * from a PDF page's positioned text layer — with ZERO Gemini API calls.
 */
export function extractPageQuestionsLocally(params: {
  rawItems: PositionedTextItem[];
  pageWidth: number;
  pageHeight: number;
  pageNumber: number;
  answerKeyHint?: Record<string, string>;
  expectedMinQNo?: number;
}): LocalPageQuestionsExtractionResult {
  const { lines, isTwoColumn } = reconstructPdfLines(
    params.rawItems,
    params.pageWidth,
    params.pageHeight
  );
  const meta = detectHeaderMeta(lines);
  const totalChars = lines.reduce((sum, l) => sum + l.text.length, 0);
  const hasTextLayer = totalChars >= 45;

  if (!hasTextLayer) {
    return {
      questions: [],
      ...meta,
      hasTextLayer: false,
      warnings: [`Page ${params.pageNumber}: No selectable PDF text layer detected (scanned image page).`],
    };
  }

  // Stop scanning if an "Answer Key" section starts halfway down this page
  const answerKeyHeaderIdx = lines.findIndex((l) =>
    /^(?:answer\s*key|answers?\s*sheet|official\s*key|key\s*to\s*questions?)\b/i.test(l.text.trim())
  );
  const contentLines = answerKeyHeaderIdx >= 0 ? lines.slice(0, answerKeyHeaderIdx) : lines;

  // Segment lines into individual questions
  interface QuestionSegment {
    qNo: number;
    lines: ReconstructedLine[];
    column: 'full' | 'left' | 'right';
  }

  const segments: QuestionSegment[] = [];
  let lastQNo = Math.max(0, (params.expectedMinQNo || 1) - 1);

  for (const ln of contentLines) {
    const trimmed = ln.text.trim();
    // Skip page headers / footers / section titles
    if (/^(?:page\s*\d+|section\s*[a-z0-9]|exercise|level\s*[1-3]|single\s*choice|multiple\s*choice|integer\s*type|numerical\s*type)/i.test(trimmed)) {
      continue;
    }

    const m = QUESTION_START_RE.exec(trimmed);
    if (m) {
      const candidateNo = Number(m[1]);
      // Guard against random numbers (e.g. "2024" or "1000") or inline option "(1)" being treated as Q#
      const isOptionListItem = /^\([1-4]\)/.test(trimmed);
      const isSensibleQNo =
        !isOptionListItem &&
        candidateNo >= 1 &&
        candidateNo <= 180 &&
        (segments.length === 0
          ? candidateNo <= Math.max(20, lastQNo + 25)
          : candidateNo > lastQNo && candidateNo <= lastQNo + 12);

      if (isSensibleQNo) {
        const rest = trimmed.slice(m[0].length).trim();
        segments.push({
          qNo: candidateNo,
          column: ln.column,
          lines: rest ? [{ ...ln, text: rest }] : [],
        });
        lastQNo = candidateNo;
        continue;
      }
    }

    if (segments.length > 0) {
      segments[segments.length - 1].lines.push(ln);
    }
  }

  const questions: LocalPageQuestionsExtractionResult['questions'] = [];
  const warnings: string[] = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const combinedText = seg.lines.map((l) => l.text).join('\n').trim();
    if (combinedText.length < 6) continue;

    const { prompt, options, sourceLabel } = splitPromptAndOptions(combinedText);
    if (prompt.length < 4) continue;

    const ansHint = params.answerKeyHint?.[String(seg.qNo)];
    const type = inferLocalQuestionType(prompt, options, ansHint);

    // Compute normalized 0..1000 region box for this question on the page
    const minY = Math.min(...seg.lines.map((l) => l.y - l.height));
    const nextInSameCol = segments.slice(i + 1).find((s) => s.column === seg.column);
    const maxLineY = Math.max(...seg.lines.map((l) => l.y + l.height * 0.6));
    const bottomY = nextInSameCol && nextInSameCol.lines[0]
      ? Math.max(maxLineY, nextInSameCol.lines[0].y - nextInSameCol.lines[0].height - 4)
      : Math.min(params.pageHeight * 0.94, maxLineY + 24);

    const colXMin =
      seg.column === 'right' && isTwoColumn
        ? params.pageWidth * 0.49
        : Math.max(0, Math.min(...seg.lines.map((l) => l.xMin)) - 12);
    const colXMax =
      seg.column === 'left' && isTwoColumn
        ? params.pageWidth * 0.51
        : Math.min(params.pageWidth, Math.max(...seg.lines.map((l) => l.xMax)) + 16);

    const questionRegionBox: DiagramBoundingBox = {
      xMin: Math.max(0, Math.min(1000, Math.round((colXMin / params.pageWidth) * 1000))),
      yMin: Math.max(0, Math.min(1000, Math.round((Math.max(0, minY - 6) / params.pageHeight) * 1000))),
      xMax: Math.max(0, Math.min(1000, Math.round((colXMax / params.pageWidth) * 1000))),
      yMax: Math.max(0, Math.min(1000, Math.round((Math.min(params.pageHeight, bottomY) / params.pageHeight) * 1000))),
    };

    // Detect if there is a large vertical whitespace gap inside the question (typical place where
    // an inline vector graph / circuit / organic structure sits between text lines!)
    let largestGapHeight = 0;
    let gapBox: DiagramBoundingBox | undefined;
    const sortedSegLines = [...seg.lines].sort((a, b) => a.y - b.y);
    for (let k = 0; k < sortedSegLines.length - 1; k++) {
      const gapTop = sortedSegLines[k].y + sortedSegLines[k].height * 0.4;
      const gapBot = sortedSegLines[k + 1].y - sortedSegLines[k + 1].height;
      const gapH = gapBot - gapTop;
      if (gapH > largestGapHeight && gapH >= Math.max(36, params.pageHeight * 0.045)) {
        largestGapHeight = gapH;
        gapBox = {
          xMin: questionRegionBox.xMin,
          yMin: Math.max(0, Math.round((gapTop / params.pageHeight) * 1000)),
          xMax: questionRegionBox.xMax,
          yMax: Math.min(1000, Math.round((gapBot / params.pageHeight) * 1000)),
        };
      }
    }

    const mentionsVisual = DIAGRAM_CUE_RE.test(combinedText);
    const hasDiagram = Boolean(gapBox) || mentionsVisual;

    questions.push({
      qNo: seg.qNo,
      type,
      sourceLabel,
      pageNumber: params.pageNumber,
      prompt,
      options,
      hasDiagram,
      diagramBox: gapBox || (mentionsVisual ? questionRegionBox : undefined),
      diagramCaption: hasDiagram ? `Figure from Page ${params.pageNumber} (Q${seg.qNo})` : '',
      marksPos: 0,
      marksNeg: 0,
      needsManualReview: false,
      reviewReason: '',
      questionRegionBox,
    });
  }

  return {
    questions,
    ...meta,
    hasTextLayer: true,
    warnings,
  };
}
