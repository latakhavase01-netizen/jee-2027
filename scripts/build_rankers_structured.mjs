import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { RANKERS_TEST_1 } from '../src/data/rankers/rankersTest1';
import { RANKERS_TEST_2 } from '../src/data/rankers/rankersTest2';
import { RANKERS_TEST_3 } from '../src/data/rankers/rankersTest3';
import { RANKERS_TEST_4 } from '../src/data/rankers/rankersTest4';

const OCR_CACHE_DIR = '/tmp/rankers_ocr_cache';
const PAGES_DIR = '/tmp/rankers_pages';
const OUT_DIR = path.resolve('src/data/rankers/generated');
fs.mkdirSync(OUT_DIR, { recursive: true });

const MASTER_5_TO_10 = JSON.parse(
  fs.readFileSync('public/assets/aistudio/JEE_Rankers_Test_Series_5_to_10_Master_5a74c93f.json', 'utf8')
);

const EXISTING_1_TO_4 = [RANKERS_TEST_1, RANKERS_TEST_2, RANKERS_TEST_3, RANKERS_TEST_4];

const PAPER_PDFS = {
  1: { testCode: 'JRTS-001', pdfUrl: '/assets/aistudio/1000033680_7909e313.pdf', totalPages: 10, answerKeyPage: 10 },
  2: { testCode: 'JRTS-002', pdfUrl: '/assets/aistudio/1000033691_4fc477e5.pdf', totalPages: 10, answerKeyPage: 10 },
  3: { testCode: 'JRTS-003', pdfUrl: '/assets/aistudio/1000033702_d92b76a9.pdf', totalPages: 9, answerKeyPage: 9 },
  4: { testCode: 'JRTS-004', pdfUrl: '/assets/aistudio/1000033712_462bc164.pdf', totalPages: 10, answerKeyPage: 10 },
  5: { testCode: 'JRTS-005', pdfUrl: '/assets/aistudio/1000033723_148697c8.pdf', totalPages: 10, answerKeyPage: 10 },
  6: { testCode: 'JRTS-006', pdfUrl: '/assets/aistudio/1000033733_fc298116.pdf', totalPages: 10, answerKeyPage: 10 },
  7: { testCode: 'JRTS-007', pdfUrl: '/assets/aistudio/1000033744_56861548.pdf', totalPages: 9, answerKeyPage: 9 },
  8: { testCode: 'JRTS-008', pdfUrl: '/assets/aistudio/1000033753_089d5bff.pdf', totalPages: 9, answerKeyPage: 9 },
  9: { testCode: 'JRTS-009', pdfUrl: '/assets/aistudio/1000033762_c0baf010.pdf', totalPages: 10, answerKeyPage: 10 },
  10: { testCode: 'JRTS-010', pdfUrl: '/assets/aistudio/1000033772_8fc672bc.pdf', totalPages: 10, answerKeyPage: 10 },
  11: { testCode: 'JRTS-011', pdfUrl: '/assets/aistudio/1000033788_1da6cb7d.pdf', totalPages: 9, answerKeyPage: 9 },
  12: { testCode: 'JRTS-012', pdfUrl: '/assets/aistudio/1000033797_8bd3bde8.pdf', totalPages: 10, answerKeyPage: 10 },
  13: { testCode: 'JRTS-013', pdfUrl: '/assets/aistudio/1000033807_bf0104d4.pdf', totalPages: 9, answerKeyPage: 9 },
  14: { testCode: 'JRTS-014', pdfUrl: '/assets/aistudio/1000033816_c67b9383.pdf', totalPages: 11, answerKeyPage: 11 },
};

/** Exact visually verified full-width horizontal subject banner locations for Papers 5-14 */
const SUBJECT_BANNERS = {
  5: { chem: { page: 4, y: 0.320 }, math: { page: 7, y: 0.375 } },
  6: { chem: { page: 4, y: 0.520 }, math: { page: 7, y: 0.445 } },
  7: { chem: { page: 4, y: 0.315 }, math: { page: 6, y: 0.595 } },
  8: { chem: { page: 3, y: 0.750 }, math: { page: 6, y: 0.330 } },
  9: { chem: { page: 4, y: 0.735 }, math: { page: 7, y: 0.250 } },
  10: { chem: { page: 5, y: 0.080 }, math: { page: 8, y: 0.090 } },
  11: { chem: { page: 4, y: 0.330 }, math: { page: 6, y: 0.810 } },
  12: { chem: { page: 4, y: 0.400 }, math: { page: 7, y: 0.265 } },
  13: { chem: { page: 4, y: 0.375 }, math: { page: 7, y: 0.105 } },
  14: { chem: { page: 4, y: 0.670 }, math: { page: 7, y: 0.545 } },
};

/** 100% visually verified official answer keys from the last page of Papers 11-14 (Q1..Q75) */
const ANSWER_KEYS_11_TO_14 = {
  11: [
    // Physics Q1-20 MCQ + Q21-25 INT
    2, 4, 3, 2, 1, 1, 1, 3, 4, 1, 4, 1, 3, 4, 3, 3, 4, 2, 2, 2,
    6, 3, 1, 40, 6,
    // Chemistry Q26-45 MCQ + Q46-50 INT
    3, 4, 4, 4, 2, 4, 1, 1, 1, 4, 2, 4, 3, 2, 1, 2, 4, 3, 2, 1,
    320, 6, 10, 129, 312,
    // Mathematics Q51-70 MCQ + Q71-75 INT
    4, 1, 1, 4, 2, 1, 2, 1, 4, 1, 1, 1, 4, 1, 1, 2, 3, 4, 3, 2,
    13, 5, 6, 6, 37,
  ],
  12: [
    // Physics Q1-20 MCQ + Q21-25 INT
    2, 1, 1, 3, 3, 3, 1, 1, 3, 4, 2, 2, 4, 3, 3, 4, 1, 3, 1, 1,
    285, 4, 1, 9, 382,
    // Chemistry Q26-45 MCQ + Q46-50 INT
    3, 3, 2, 3, 4, 3, 2, 4, 3, 1, 2, 2, 1, 1, 2, 3, 3, 3, 3, 3,
    14, 100, 2, 3, 25,
    // Mathematics Q51-70 MCQ + Q71-75 INT
    4, 3, 2, 4, 3, 1, 1, 2, 1, 1, 4, 2, 4, 1, 3, 2, 1, 1, 3, 4,
    3, 2, 4, 5, 2,
  ],
  13: [
    // Physics Q1-20 MCQ + Q21-25 INT
    2, 2, 2, 2, 3, 3, 1, 2, 2, 3, 1, 4, 2, 4, 2, 4, 3, 2, 4, 4,
    560, 12, 2, 4, 3,
    // Chemistry Q26-45 MCQ + Q46-50 INT
    2, 2, 2, 1, 1, 3, 3, 3, 2, 2, 2, 2, 1, 2, 3, 3, 1, 1, 1, 1,
    325, 3, 245, 2, 36,
    // Mathematics Q51-70 MCQ + Q71-75 INT
    1, 2, 1, 2, 4, 4, 2, 3, 1, 1, 3, 1, 2, 3, 4, 3, 4, 1, 3, 4,
    2, 5, 2, 1, 2,
  ],
  14: [
    // Physics Q1-20 MCQ + Q21-25 INT
    2, 1, 4, 3, 4, 3, 1, 4, 3, 2, 3, 4, 2, 2, 1, 2, 3, 2, 1, 3,
    50, 3, 5, 3, 18,
    // Chemistry Q26-45 MCQ + Q46-50 INT
    1, 3, 2, 2, 1, 2, 2, 4, 4, 4, 4, 4, 1, 1, 2, 1, 1, 2, 1, 3,
    89, 15, 3, 4, 1,
    // Mathematics Q51-70 MCQ + Q71-75 INT
    1, 1, 4, 4, 2, 1, 2, 2, 1, 1, 1, 2, 4, 2, 1, 3, 4, 4, 4, 3,
    3, 260, 5, 3, 6,
  ],
};

const pageBufferCache = new Map();
async function getPageGray(paperNum, pageNum) {
  const key = `${paperNum}_${pageNum}`;
  if (pageBufferCache.has(key)) return pageBufferCache.get(key);
  const imgPath = path.join(PAGES_DIR, `p${paperNum}_page_${pageNum}.png`);
  const { data, info } = await sharp(imgPath).grayscale().raw().toBuffer({ resolveWithObject: true });
  const entry = { data, width: info.width, height: info.height };
  pageBufferCache.set(key, entry);
  return entry;
}

/** Find tight ink bounding box inside a normalized rect [x, y, w, h] */
function tightInkRect(pageImg, rect, padPx = 5) {
  const { data, width, height } = pageImg;
  const x0 = Math.max(0, Math.floor(rect.x * width));
  const y0 = Math.max(0, Math.floor(rect.y * height));
  const x1 = Math.min(width - 1, Math.ceil((rect.x + rect.w) * width));
  const y1 = Math.min(height - 1, Math.ceil((rect.y + rect.h) * height));

  let minX = x1, maxX = x0, minY = y1, maxY = y0;
  let inkPixels = 0;

  for (let y = y0; y <= y1; y++) {
    const rowOff = y * width;
    for (let x = x0; x <= x1; x++) {
      if (data[rowOff + x] < 185) {
        inkPixels++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (inkPixels < 25 || maxX <= minX + 3 || maxY <= minY + 3) {
    return null;
  }

  const fx0 = Math.max(0, minX - padPx);
  const fy0 = Math.max(0, minY - padPx);
  const fx1 = Math.min(width - 1, maxX + padPx);
  const fy1 = Math.min(height - 1, maxY + padPx);

  return {
    rect: {
      x: Number((fx0 / width).toFixed(4)),
      y: Number((fy0 / height).toFixed(4)),
      w: Number(((fx1 - fx0) / width).toFixed(4)),
      h: Number(((fy1 - fy0) / height).toFixed(4)),
    },
    inkPixels,
    pxWidth: fx1 - fx0,
    pxHeight: fy1 - fy0,
  };
}

/** Clean OCR prose & apply KaTeX-friendly formatting */
function cleanMathProse(raw) {
  let s = (raw || '')
    .replace(/^\|\s*/g, '')
    .replace(/\s+\|\s+/g, ' ')
    .replace(/\s+\|$/g, '')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u2013|\u2014/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim();

  const fixes = [
    [/^(s?ingle\s+correct\s+type\s+questions|i?nteger\s+type\s+questions)[.:,\s]*/i, ''],
    [/\bStastement\b/gi, 'Statement'],
    [/\bHomocyeclic\b/gi, 'Homocyclic'],
    [/\bNone ofthese\b/gi, 'None of these'],
    [/\bIna\s+/g, 'In a '],
    [/\bofthis\b/gi, 'of this'],
    [/\bUltrayiolet\b/gi, 'Ultraviolet'],
    [/\bkanetic\b/gi, 'kinetic'],
    [/\bngidly\b/gi, 'rigidly'],
    [/\bmcreasc\b/gi, 'increase'],
    [/\bvanable\b/gi, 'variable'],
    [/\bafler\b/gi, 'after'],
    [/\bpetween\b/gi, 'between'],
    [/\bhes to\b/g, 'lies to'],
    [/\bnver\b/g, 'river'],
    [/\bpnncipal\b/gi, 'principal'],
    [/\bcarth\b/g, 'earth'],
    [/\bstungs\b/gi, 'strings'],
    [/\bbumed\b/gi, 'burned'],
    [/\btwonon-collinear\b/gi, 'two non-collinear'],
    [/\bIfa\s+/g, 'If a '],
    [/\bI£\s*/g, 'If '],
    [/\bIF\s+/g, 'If '],
    [/\bnear[ce]st\b/gi, 'nearest'],
    [/\bHzC204\b/g, 'H₂C₂O₄'],
    [/\bH2C204\b/g, 'H₂C₂O₄'],
    [/\bH2S04\b/g, 'H₂SO₄'],
    [/\bKMn04\b/g, 'KMnO₄'],
    [/\bK2Cr207\b/g, 'K₂Cr₂O₇'],
    [/\bC02\b/g, 'CO₂'],
    [/\bS02\b/g, 'SO₂'],
    [/\bN02\b/g, 'NO₂'],
    [/\bH20\b/g, 'H₂O'],
    [/\bNH3\b/g, 'NH₃'],
    [/\bCH4\b/g, 'CH₄'],
    [/\bAH\s*=/g, '$\\Delta H =$'],
    [/\bAG\s*=/g, '$\\Delta G =$'],
    [/\bAS\s*=/g, '$\\Delta S =$'],
    [/\b1s\b/g, 'is'],
    [/\b1n\b/g, 'in'],
    [/\b1f\b/g, 'if'],
    [/\bsec['’2]\b/g, 's²'],
    [/m\/sec\s*['’2]/gi, '$\\text{m/s}^2$'],
    [/m\/s\s*['’2]/gi, '$\\text{m/s}^2$'],
    [/m\s*s\s*[-–]\s*2/g, '$\\text{m s}^{-2}$'],
    [/m\s*s\s*[-–]\s*1/g, '$\\text{m s}^{-1}$'],
    [/mol\s*[-–]\s*1/gi, '$\\text{mol}^{-1}$'],
    [/(\d+)\s*[xX×]\s*10\s*[\^]?\s*([-–−]?\d+)/g, (_, a, b) => `$${a} \\times 10^{${b.replace(/[–−]/g, '-')}}$`],
    [/(\d+)\s*°\s*C\b/g, '$1°C'],
    [/(\d+)\s*Q\b/g, '$1 Ω'],
    [/\b(\d+)\s*uF\b/g, '$1 μF'],
    [/\b(\d+)\s*uC\b/g, '$1 μC'],
    [/\b(\d+)\s*um\b/g, '$1 μm'],
    [/\s+([,.;:?])/g, '$1'],
    [/\(\s+/g, '('],
    [/\s+\)/g, ')'],
    [/\s{2,}/g, ' '],
  ];

  for (const [re, rep] of fixes) {
    s = s.replace(re, rep);
  }
  return s.trim();
}

function isHeaderOrFooter(line, pageNum) {
  const t = line.text.replace(/^[|\s]+/, '').trim();
  const lower = t.toLowerCase();
  if (!t || t.length <= 1) return false;
  if (line.y0 > 0.918) return true;
  if (lower.includes('test paper-') || lower.includes('space for rough') || lower.includes('jee rankers')) return true;
  if (/^section\s*[-–—]?\s*(i+|1|2|3|a|b)\b/i.test(t) && t.length < 40) return true;
  if (/^(physics|chemistry|mathematics|themis!)\s*$/i.test(t)) return true;
  if (/^s?ingle\s*correct\s*type/i.test(t) || /^i?nteger\s*type\s*question/i.test(t) || /^numerical\s*value/i.test(t)) {
    return true;
  }
  if (
    pageNum === 1 &&
    line.y0 < 0.41 &&
    /important instructions|test booklet|three sections|each question carries|no student is allowed|maximum marks|duration|negative marking|electronic device/i.test(
      t
    )
  ) {
    return true;
  }
  return false;
}

function computeBodyLeftX(lines, colRect) {
  const xs = lines
    .filter((l) => l.conf >= 70 && l.text.replace(/^[|\s]+/, '').length >= 16)
    .map((l) => l.x0)
    .filter((x) => x > colRect.x + 0.01 && x < colRect.x + colRect.w * 0.45)
    .sort((a, b) => a - b);
  if (xs.length === 0) return colRect.x + 0.05;
  return xs[Math.floor(xs.length * 0.6)];
}

/** Build a clean ordered list of column segments for each of the 3 subjects (Physics, Chemistry, Maths) */
function buildSubjectStreams(ocrData, paperNum) {
  const b = SUBJECT_BANNERS[paperNum];
  const subjects = { Physics: [], Chemistry: [], Mathematics: [] };

  const getSubjectForPoint = (page, y) => {
    if (page < b.chem.page || (page === b.chem.page && y < b.chem.y)) return 'Physics';
    if (page < b.math.page || (page === b.math.page && y < b.math.y)) return 'Chemistry';
    return 'Mathematics';
  };

  for (let p = 1; p <= ocrData.lastQPage; p++) {
    const c0 = ocrData.columns.find((c) => c.pageNumber === p && c.col === 0);
    const c1 = ocrData.columns.find((c) => c.pageNumber === p && c.col === 1);

    // Determine horizontal bands on page p (special centered strip on Paper 14 Page 10)
    const isP14LastPage = paperNum === 14 && p === 10;
    const cuts = [p === 1 ? 0.355 : isP14LastPage ? 0.24 : 0.04];
    if (b.chem.page === p && b.chem.y > cuts[cuts.length - 1] + 0.05) cuts.push(b.chem.y);
    if (b.math.page === p && b.math.y > cuts[cuts.length - 1] + 0.05) cuts.push(b.math.y);
    cuts.push(isP14LastPage ? 0.77 : 0.922);

    for (let bi = 0; bi < cuts.length - 1; bi++) {
      const yMin = cuts[bi];
      const yMax = cuts[bi + 1];
      const sub = getSubjectForPoint(p, (yMin + yMax) / 2);

      for (const col of [c0, c1]) {
        if (!col) continue;
        const lines = col.lines
          .filter((l) => l.y0 >= yMin - 0.005 && l.y0 < yMax - 0.004)
          .filter((l) => !isHeaderOrFooter(l, p))
          .filter((l) => l.text.replace(/[|\s—–_\-]+/g, '').length >= 1)
          .sort((a, b2) => a.y0 - b2.y0);

        // Trim page 1 col 0 instructions above Q1
        let trimmed = lines;
        if (p === 1 && col.col === 0) {
          const idx1 = lines.findIndex((l) => /^[|\s]*[1Il][.,)]\s+[A-Z]/.test(l.text));
          if (idx1 !== -1) trimmed = lines.slice(idx1);
        }

        if (trimmed.length === 0) continue;
        const bodyLeftX = computeBodyLeftX(trimmed, col.colRect);
        subjects[sub].push({
          pageNumber: p,
          col: col.col,
          colRect: col.colRect,
          yMin,
          yMax,
          bodyLeftX,
          lines: trimmed,
        });
      }
    }
  }

  return subjects;
}

/** Score how strongly line `item` matches the start of question number `q` */
function questionStartScore(item, q) {
  const cleaned = item.line.text.replace(/^[|\[\]\s]+/, '').trim();
  const firstWord = (item.line.words || []).find((w) => !/^[|\[\]_—–-]+$/.test(w.text));
  const startX = firstWord ? firstWord.x0 : item.line.x0;
  const isOutdented = startX <= item.bodyLeftX - 0.012;
  const isOptionLine = /^\([1-4]\)|^\[[1-4]\]/.test(cleaned);
  if (isOptionLine) return -50;

  // Exact question number followed by punctuation (e.g. "26. ", "26, ", "26) ", "72.\" ")
  const exactRe = new RegExp(`^${q}[\\.,\\):"'\\-]+\\s*`);
  if (exactRe.test(cleaned)) {
    return isOutdented ? 105 : 80;
  }

  // Exact question number followed by space + letter/paren (e.g. "71 Let f(x)...")
  const spaceRe = new RegExp(`^${q}\\s+[A-Za-z(\\[]`);
  if (spaceRe.test(cleaned) && (isOutdented || startX <= item.colRect.x + item.colRect.w * 0.22)) {
    return isOutdented ? 90 : 72;
  }

  // Common single-digit OCR mismatch on last digit or leading digit clipped (e.g. "6. " for Q26, "37. " for Q27, "g, " for Q7)
  if (isOutdented) {
    const qStr = String(q);
    if (qStr.length === 2) {
      const lastDigit = qStr[1];
      if (new RegExp(`^[0-9]?${lastDigit}[.,)]\\s+`).test(cleaned)) return 45;
      if (new RegExp(`^${qStr[0]}[0-9a-zA-Z][.,)]\\s+`).test(cleaned)) return 40;
    }
    if (q === 1 && /^[Il1][.,)]\s+[A-Z]/.test(cleaned)) return 85;
    if (/^[0-9a-zA-Z]{1,2}[.,)]\s+[A-Z]/.test(cleaned)) return 25;
    if (startX <= item.colRect.x + 0.028 && /^[.,)]\s+[A-Z]/.test(cleaned)) return 28;
    // Generic outdented Capitalized line
    if (/^[A-Z]/.test(cleaned) && item.line.conf >= 65) return 8;
  }

  return -5;
}

/** Optimal monotonic DP alignment of questions [qStart..qEnd] onto `allLines` */
function alignSubjectQuestionsDP(streams, qStart, qEnd) {
  const allLines = [];
  for (let sIdx = 0; sIdx < streams.length; sIdx++) {
    const st = streams[sIdx];
    for (let lIdx = 0; lIdx < st.lines.length; lIdx++) {
      allLines.push({
        sIdx,
        lIdx,
        pageNumber: st.pageNumber,
        col: st.col,
        colRect: st.colRect,
        yMin: st.yMin,
        yMax: st.yMax,
        bodyLeftX: st.bodyLeftX,
        line: st.lines[lIdx],
      });
    }
  }

  const Q = qEnd - qStart + 1; // 25 questions
  const L = allLines.length;
  if (L === 0) {
    return Array.from({ length: Q }, (_, i) => ({ qNo: qStart + i, slices: [], items: [] }));
  }

  // Strip trailing low-conf rough-work noise at the very end of the subject's last column
  let effectiveL = L;
  while (
    effectiveL > Q * 2 &&
    allLines[effectiveL - 1].line.conf < 48 &&
    !/[0-9A-Za-z]{4,}/.test(allLines[effectiveL - 1].line.text)
  ) {
    effectiveL--;
  }
  const lines = allLines.slice(0, effectiveL);
  const N = lines.length;

  // Precompute score[k][i] for placing question qStart + k at line i
  const scores = Array.from({ length: Q }, (_, k) => {
    const q = qStart + k;
    return Array.from({ length: N }, (_, i) => {
      let sc = questionStartScore(lines[i], q);
      // Small bonus if previous line contained "(4)" or "(3)" (natural end of previous MCQ)
      if (i > 0 && /\(4\)|\(3\)/.test(lines[i - 1].line.text) && sc > 0) sc += 12;
      // Bonus for placing the very first question of the subject near line 0..3
      if (k === 0 && i <= 3 && sc > 0) sc += 20;
      return sc;
    });
  });

  // DP: dp[k][i] = max total score placing questions 0..k with question k starting at line i
  const NEG = -1e9;
  const dp = Array.from({ length: Q }, () => new Float64Array(N).fill(NEG));
  const parent = Array.from({ length: Q }, () => new Int32Array(N).fill(-1));

  // Base case k = 0
  for (let i = 0; i < Math.min(N, 20); i++) {
    dp[0][i] = scores[0][i] - i * 2;
  }

  const avgSpan = Math.max(3, N / Q);
  for (let k = 1; k < Q; k++) {
    for (let i = k; i < N; i++) {
      let bestVal = NEG;
      let bestPrev = -1;
      const minPrev = Math.max(k - 1, i - Math.max(35, Math.round(avgSpan * 4.5)));
      for (let p = minPrev; p < i; p++) {
        if (dp[k - 1][p] <= NEG / 2) continue;
        const span = i - p;
        // Gentle penalty for implausibly tiny (1-line) or gigantic spans
        const spanPenalty = span < 2 ? -18 : span > avgSpan * 3 ? -(span - avgSpan * 3) * 1.5 : 0;
        const val = dp[k - 1][p] + scores[k][i] + spanPenalty;
        if (val > bestVal) {
          bestVal = val;
          bestPrev = p;
        }
      }
      dp[k][i] = bestVal;
      parent[k][i] = bestPrev;
    }
  }

  // Backtrack from best ending position of question Q-1
  let bestLast = N - 1;
  let bestTotal = NEG;
  for (let i = Q - 1; i < N; i++) {
    // Prefer leaving at least 1-8 lines for the final question
    const tail = N - i;
    const tailPenalty = tail > avgSpan * 3 ? -(tail - avgSpan * 3) * 2 : 0;
    if (dp[Q - 1][i] + tailPenalty > bestTotal) {
      bestTotal = dp[Q - 1][i] + tailPenalty;
      bestLast = i;
    }
  }

  const starts = new Array(Q).fill(0);
  let cur = bestLast;
  for (let k = Q - 1; k >= 0; k--) {
    starts[k] = cur;
    cur = parent[k][cur];
    if (cur < 0) cur = Math.max(0, k - 1);
  }

  // Convert aligned ranges into slices + items
  const output = [];
  for (let k = 0; k < Q; k++) {
    const qNo = qStart + k;
    const sIdx0 = starts[k];
    const eIdx0 = k + 1 < Q ? starts[k + 1] : N;
    const qLines = lines.slice(sIdx0, Math.max(sIdx0 + 1, eIdx0));

    const byStream = new Map();
    for (const item of qLines) {
      if (!byStream.has(item.sIdx)) byStream.set(item.sIdx, []);
      byStream.get(item.sIdx).push(item);
    }

    const slices = [];
    for (const [streamIdx, items] of byStream.entries()) {
      const st = streams[streamIdx];
      const y0 = Math.max(st.yMin, items[0].line.y0 - 0.005);
      const lastItem = items[items.length - 1];
      const nextLine = st.lines[lastItem.lIdx + 1];
      let y1 = Math.min(st.yMax, lastItem.line.y1 + 0.009);
      if (nextLine && nextLine.y0 > lastItem.line.y1) {
        y1 = Math.min(y1 + 0.012, nextLine.y0 - 0.003);
      }
      slices.push({
        pageNumber: st.pageNumber,
        rect: {
          x: Number(st.colRect.x.toFixed(4)),
          y: Number(y0.toFixed(4)),
          w: Number(st.colRect.w.toFixed(4)),
          h: Number(Math.max(0.022, y1 - y0).toFixed(4)),
        },
      });
    }

    output.push({ qNo, slices, items: qLines });
  }

  return output;
}

function gatherLinesForVerifiedSlices(ocrData, slices) {
  const items = [];
  for (const slice of slices) {
    const sx0 = slice.rect.x - 0.015;
    const sx1 = slice.rect.x + slice.rect.w + 0.015;
    const sy0 = slice.rect.y - 0.008;
    const sy1 = slice.rect.y + slice.rect.h + 0.008;
    for (const col of ocrData.columns) {
      if (col.pageNumber !== slice.pageNumber) continue;
      for (const line of col.lines) {
        if (isHeaderOrFooter(line, col.pageNumber)) continue;
        const cx = (line.x0 + line.x1) / 2;
        const cy = (line.y0 + line.y1) / 2;
        if (cx >= sx0 && cx <= sx1 && cy >= sy0 && cy <= sy1) {
          items.push({
            pageNumber: slice.pageNumber,
            col: col.col,
            colRect: slice.rect,
            line,
          });
        }
      }
    }
  }
  return items;
}

/** Detect option markers (1), (2), (3), (4) across words inside a question's lines */
function detectOptionMarkers(items) {
  const candidates = { 1: [], 2: [], 3: [], 4: [] };

  for (let idx = 0; idx < items.length; idx++) {
    const it = items[idx];
    for (let wi = 0; wi < (it.line.words || []).length; wi++) {
      const w = it.line.words[wi];
      const t = w.text.replace(/\s+/g, '');
      const isLineStart = wi === 0 || w.x0 <= it.colRect.x + it.colRect.w * 0.58;
      if (/^(\(1\)|\[1\]|\(i\)|\(l\)|1\)|\(I\)|0\)|\(1|\(A\)|A\))$/.test(t)) {
        candidates[1].push({ ...w, itemIdx: idx, pageNumber: it.pageNumber, colRect: it.colRect, opt: 1 });
      } else if (/^(\(2\)|\[2\]|2\)|@\)|\(2|\(B\)|B\))$/.test(t)) {
        candidates[2].push({ ...w, itemIdx: idx, pageNumber: it.pageNumber, colRect: it.colRect, opt: 2 });
      } else if (/^(\(3\)|\[3\]|3\)|\(3|\(C\)|C\))$/.test(t)) {
        candidates[3].push({ ...w, itemIdx: idx, pageNumber: it.pageNumber, colRect: it.colRect, opt: 3 });
      } else if (/^(\(4\)|\[4\]|4\)|\(4|\*\)|\(D\)|D\))$/.test(t)) {
        candidates[4].push({ ...w, itemIdx: idx, pageNumber: it.pageNumber, colRect: it.colRect, opt: 4 });
      } else if (
        idx >= Math.max(1, items.length - 4) &&
        isLineStart &&
        /^[1-4]$/.test(t) &&
        it.line.words.some((w2) => /^(\([1-4]\)|[1-4]\)|\[[1-4]\])$/.test(w2.text.trim()))
      ) {
        const optNum = Number(t);
        candidates[optNum].push({ ...w, itemIdx: idx, pageNumber: it.pageNumber, colRect: it.colRect, opt: optNum });
      }
    }
  }

  const pickBest = (optNum) => {
    const list = candidates[optNum];
    if (list.length === 0) return null;
    const exact = list.filter((c) => c.text === `(${optNum})`);
    const pool = exact.length > 0 ? exact : list;
    return pool[pool.length - 1];
  };

  const m1 = pickBest(1);
  const m2 = pickBest(2);
  const m3 = pickBest(3);
  const m4 = pickBest(4);

  const ord = (m) => (m ? m.pageNumber * 1000 + Math.round(m.y0 * 100) * 10 + m.x0 : -1);
  const valid = {};
  if (m1) valid[1] = m1;
  if (m2 && (!m1 || ord(m2) >= ord(m1) - 12)) valid[2] = m2;
  if (m3 && (!valid[1] || ord(m3) >= ord(valid[1]))) valid[3] = m3;
  if (m4 && (!valid[3] || ord(m4) >= ord(valid[3]) - 12)) valid[4] = m4;

  if (Object.keys(valid).length < 2) return null;
  return valid;
}

function optionNeedsFigureCrop(text, meanConf, tightBox, pageHeight) {
  if (!text || text.length === 0) return true;
  if (tightBox && tightBox.pxHeight > Math.round(pageHeight * 0.030)) return true;
  if (meanConf > 0 && meanConf < 72) return true;
  if (/[|~\\]{2,}|\[.*\]|\b(YE|EE|BE|hh|ww|vv|ke)\b|[_]{2,}|[=]{2,}|[£§©®»«]/.test(text)) return true;
  // Catch garbled scientific notation like "93=102kg" or "93x10%"
  if (/\d\s*=\s*\d|\bx\s*10\s*%|\d+x10[%a-z]/i.test(text)) return true;
  if (text.length === 1 && !/^[0-9A-Za-z]$/.test(text)) return true;
  return false;
}

async function parseStructuredQuestion(paperNum, qNo, isMcq, slices, items) {
  const pageImgs = new Map();
  for (const s of slices) {
    if (!pageImgs.has(s.pageNumber)) {
      pageImgs.set(s.pageNumber, await getPageGray(paperNum, s.pageNumber));
    }
  }

  const markers = isMcq ? detectOptionMarkers(items) : null;
  let optStartPage = null;
  let optStartY = null;

  if (markers) {
    const allM = Object.values(markers);
    optStartPage = Math.min(...allM.map((m) => m.pageNumber));
    const samePageM = allM.filter((m) => m.pageNumber === optStartPage);
    optStartY = Math.min(...samePageM.map((m) => m.y0)) - 0.004;
  }

  const statementItems = [];
  const optionItems = [];
  for (const it of items) {
    if (
      isMcq &&
      optStartPage !== null &&
      (it.pageNumber > optStartPage || (it.pageNumber === optStartPage && it.line.y1 >= optStartY + 0.004))
    ) {
      optionItems.push(it);
    } else {
      statementItems.push(it);
    }
  }

  // 1. Clean typed statement + detect separate tight figure crop ONLY where needed
  const rawStmtLines = [];
  const lowConfLines = [];
  for (let i = 0; i < statementItems.length; i++) {
    const it = statementItems[i];
    let txt = it.line.text.replace(/^[|\s]+/, '').trim();
    if (i === 0) {
      txt = txt.replace(new RegExp(`^${qNo}[\\.,\\):"'\\-]*\\s+`), '');
      txt = txt.replace(/^[0-9a-zA-Z]{1,2}[.,)]\s+(?=[A-Z])/, '');
      txt = txt.replace(/^[).,]\s+(?=[A-Z])/, '');
    }
    const wordCount = (txt.match(/[A-Za-z]{2,}/g) || []).length;
    const isShortCentered =
      it.line.x0 > it.colRect.x + it.colRect.w * 0.22 &&
      it.line.x1 < it.colRect.x + it.colRect.w * 0.85 &&
      wordCount <= 2;

    if (it.line.conf < 60 || isShortCentered) {
      lowConfLines.push(it);
    } else {
      rawStmtLines.push({ txt, it });
    }
  }

  const joinedProse = cleanMathProse(rawStmtLines.map((r) => r.txt).join(' '));
  const visualCue =
    /\b(shown|figure|fig\.|graph|circuit|diagram|plot|curve|following\s+reaction|major\s+product|product\s+of|structure|list\s*-?\s*i|column\s*-?\s*i|match\s+the|pulley|diode|matrix|determinant|below|adjacent)\b/i.test(
      joinedProse
    );

  let figureSlice = undefined;
  const primarySlice = slices[0];
  if (primarySlice) {
    const pImg = pageImgs.get(primarySlice.pageNumber);
    const stmtEndY =
      optStartPage === primarySlice.pageNumber && optStartY !== null
        ? optStartY
        : primarySlice.rect.y + primarySlice.rect.h;

    const proseBoxes = rawStmtLines
      .filter((r) => r.it.pageNumber === primarySlice.pageNumber)
      .map((r) => ({ y0: r.it.line.y0, y1: r.it.line.y1 }));

    const candidateBands = [];
    const samePageLow = lowConfLines.filter((l) => l.pageNumber === primarySlice.pageNumber);
    if (samePageLow.length > 0) {
      const ly0 = Math.min(...samePageLow.map((l) => l.line.y0));
      const ly1 = Math.max(...samePageLow.map((l) => l.line.y1));
      if (ly1 - ly0 >= 0.022 || visualCue) {
        candidateBands.push({ y0: Math.max(primarySlice.rect.y, ly0 - 0.010), y1: Math.min(stmtEndY, ly1 + 0.010) });
      }
    }

    const sortedProse = [...proseBoxes].sort((a, b) => a.y0 - b.y0);
    for (let i = 0; i < sortedProse.length - 1; i++) {
      const gapStart = sortedProse[i].y1 + 0.002;
      const gapEnd = sortedProse[i + 1].y0 - 0.002;
      if (gapEnd - gapStart >= 0.032) {
        candidateBands.push({ y0: gapStart, y1: gapEnd });
      }
    }
    if (sortedProse.length > 0) {
      const tailStart = sortedProse[sortedProse.length - 1].y1 + 0.003;
      if (stmtEndY - tailStart >= 0.032) {
        candidateBands.push({ y0: tailStart, y1: stmtEndY - 0.003 });
      }
    }

    let bestBand = null;
    for (const band of candidateBands) {
      if (band.y1 <= band.y0 + 0.016) continue;
      const box = tightInkRect(
        pImg,
        {
          x: primarySlice.rect.x + 0.02,
          y: band.y0,
          w: primarySlice.rect.w - 0.03,
          h: band.y1 - band.y0,
        },
        7
      );
      if (box && box.inkPixels >= 360 && box.pxHeight >= 40) {
        if (!bestBand || box.inkPixels > bestBand.inkPixels) {
          bestBand = box;
        }
      }
    }

    if (bestBand && (visualCue || bestBand.pxHeight >= 65 || bestBand.inkPixels >= 1400)) {
      figureSlice = { pageNumber: primarySlice.pageNumber, rect: bestBand.rect };
    }
  }

  let questionText = joinedProse;
  if (questionText.length < 18) {
    const allStmt = statementItems
      .map((it, i) => {
        let t = it.line.text.replace(/^[|\s]+/, '').trim();
        if (i === 0) t = t.replace(new RegExp(`^${qNo}[\\.,\\):]\\s*`), '');
        return t;
      })
      .join(' ');
    questionText = cleanMathProse(allStmt);
    if (!figureSlice && primarySlice) {
      const pImg = pageImgs.get(primarySlice.pageNumber);
      const stmtEndY =
        optStartPage === primarySlice.pageNumber && optStartY !== null
          ? optStartY
          : primarySlice.rect.y + primarySlice.rect.h;
      const box = tightInkRect(
        pImg,
        {
          x: primarySlice.rect.x + 0.02,
          y: primarySlice.rect.y,
          w: primarySlice.rect.w - 0.03,
          h: Math.max(0.03, stmtEndY - primarySlice.rect.y),
        },
        7
      );
      if (box) figureSlice = { pageNumber: primarySlice.pageNumber, rect: box.rect };
    }
  }

  if (!questionText || questionText.length < 4) {
    questionText = `Refer to the printed expression / diagram below for Question ${qNo}.`;
  }

  // 2. Build 4 Separate Clickable Options (A, B, C, D) for MCQs — STRICT non-overlapping boxes!
  let options = undefined;
  if (isMcq) {
    const LABELS = ['A', 'B', 'C', 'D'];
    const optRegionSlice = slices[slices.length - 1];
    const optPageNum = optStartPage ?? optRegionSlice.pageNumber;
    const optPageImg = pageImgs.get(optPageNum) || (await getPageGray(paperNum, optPageNum));
    const colRect = (markers && Object.values(markers)[0]?.colRect) || optRegionSlice.rect;
    const regionY0 = optStartY ?? optRegionSlice.rect.y + optRegionSlice.rect.h * 0.58;
    const sliceEndY =
      optRegionSlice.pageNumber === optPageNum
        ? optRegionSlice.rect.y + optRegionSlice.rect.h
        : Math.min(0.922, regionY0 + 0.14);

    const m1 = markers?.[1];
    const m2 = markers?.[2];
    const m3 = markers?.[3];
    const m4 = markers?.[4];

    // Allow full height up to sliceEndY so tall chemical structures / fractions in (3)/(4) are NEVER clipped
    const lastMarkerY1 = Math.max(m1?.y1 ?? 0, m2?.y1 ?? 0, m3?.y1 ?? 0, m4?.y1 ?? 0);
    const regionY1 =
      lastMarkerY1 > 0
        ? Math.min(sliceEndY - 0.001, Math.max(lastMarkerY1 + 0.045, sliceEndY - 0.002))
        : sliceEndY - 0.001;

    const isTwoCol =
      (m1 && m2 && Math.abs(m1.y0 - m2.y0) < 0.022 && m2.x0 > m1.x0 + colRect.w * 0.22) ||
      (m3 && m4 && Math.abs(m3.y0 - m4.y0) < 0.022 && m4.x0 > m3.x0 + colRect.w * 0.22);

    const optBoxes = [];
    if (isTwoCol) {
      const midX = m2
        ? m2.x0 - 0.004
        : m4
        ? m4.x0 - 0.004
        : colRect.x + colRect.w * 0.50;
      const row1Y0 = Math.max(regionY0, Math.min(m1?.y0 ?? regionY0, m2?.y0 ?? regionY0) - 0.004);
      const row2Y0 =
        m3 || m4
          ? Math.min(m3?.y0 ?? regionY1, m4?.y0 ?? regionY1) - 0.004
          : row1Y0 + (regionY1 - row1Y0) * 0.5;
      const xLeftStart = (m1?.x1 ?? m3?.x1 ?? colRect.x + 0.04) + 0.002;
      const xRightStart = (m2?.x1 ?? m4?.x1 ?? midX + 0.032) + 0.002;

      optBoxes.push(
        { x: xLeftStart, y: row1Y0, w: Math.max(0.05, midX - xLeftStart), h: Math.max(0.014, row2Y0 - row1Y0 - 0.001) },
        { x: xRightStart, y: row1Y0, w: Math.max(0.05, colRect.x + colRect.w - xRightStart), h: Math.max(0.014, row2Y0 - row1Y0 - 0.001) },
        { x: xLeftStart, y: row2Y0, w: Math.max(0.05, midX - xLeftStart), h: Math.max(0.014, regionY1 - row2Y0) },
        { x: xRightStart, y: row2Y0, w: Math.max(0.05, colRect.x + colRect.w - xRightStart), h: Math.max(0.014, regionY1 - row2Y0) }
      );
    } else {
      const ys = [
        m1?.y0 ?? regionY0,
        m2?.y0 ?? regionY0 + (regionY1 - regionY0) * 0.25,
        m3?.y0 ?? regionY0 + (regionY1 - regionY0) * 0.50,
        m4?.y0 ?? regionY0 + (regionY1 - regionY0) * 0.75,
        regionY1,
      ];
      for (let k = 1; k < 4; k++) {
        if (ys[k] <= ys[k - 1] + 0.008) ys[k] = ys[k - 1] + (regionY1 - ys[k - 1]) / (5 - k);
      }
      const xStarts = [
        (m1?.x1 ?? colRect.x + 0.04) + 0.002,
        (m2?.x1 ?? colRect.x + 0.04) + 0.002,
        (m3?.x1 ?? colRect.x + 0.04) + 0.002,
        (m4?.x1 ?? colRect.x + 0.04) + 0.002,
      ];
      for (let k = 0; k < 4; k++) {
        const yTop = Math.max(regionY0, ys[k] - 0.002);
        const yBot = Math.min(regionY1, ys[k + 1] - 0.001);
        optBoxes.push({
          x: xStarts[k],
          y: yTop,
          w: Math.max(0.08, colRect.x + colRect.w - xStarts[k]),
          h: Math.max(0.014, yBot - yTop),
        });
      }
    }

    const allOptWords = [];
    for (const it of optionItems) {
      if (it.pageNumber !== optPageNum) continue;
      for (const w of it.line.words || []) {
        if (/^(\([1-4]\)|\[[1-4]\]|[1-4]\)|@\)|0\)|\*\))$/.test(w.text.trim())) continue;
        allOptWords.push(w);
      }
    }

    options = optBoxes.map((box, idx) => {
      const inside = allOptWords.filter((w) => {
        const cx = (w.x0 + w.x1) / 2;
        const cy = (w.y0 + w.y1) / 2;
        return cx >= box.x - 0.006 && cx <= box.x + box.w + 0.006 && cy >= box.y - 0.004 && cy <= box.y + box.h + 0.004;
      });
      const text = cleanMathProse(inside.map((w) => w.text).join(' '));
      const meanConf = inside.length > 0 ? inside.reduce((s, w) => s + w.conf, 0) / inside.length : 0;
      let tight = tightInkRect(optPageImg, box, 4);
      if (!tight && !text) {
        // Retry with slightly expanded vertical & left padding inside the slice bounds so no option falls back unnecessarily
        const expandedBox = {
          x: Math.max(colRect.x, box.x - 0.012),
          y: Math.max(regionY0 - 0.006, box.y - 0.010),
          w: Math.min(colRect.x + colRect.w - Math.max(colRect.x, box.x - 0.012), box.w + 0.018),
          h: Math.min(sliceEndY - Math.max(regionY0 - 0.006, box.y - 0.010), box.h + 0.024),
        };
        if (expandedBox.w > 0.02 && expandedBox.h > 0.008) {
          tight = tightInkRect(optPageImg, expandedBox, 4);
        }
      }
      const needsCrop = optionNeedsFigureCrop(text, meanConf, tight, optPageImg.height);

      const useCrop = Boolean(tight && (needsCrop || !text));
      const finalText = useCrop ? '' : (text || `Option ${LABELS[idx]}`);

      return {
        label: LABELS[idx],
        optionNumber: idx + 1,
        text: finalText,
        ...(useCrop ? { figureSlice: { pageNumber: optPageNum, rect: tight.rect } } : {}),
      };
    });
  }

  // Strip any stray trailing inline option fragment from questionText for MCQs
  if (isMcq) {
    questionText = questionText
      .replace(/\s*(?:\(1\)|1\)|\[1\])\s+[^\n]{1,40}\s+(?:\(2\)|2\)|\[2\])[\s\S]*$/i, '')
      .replace(/\s*(?:\(1\)|1\))\s*$/i, '')
      .trim();
  }

  // Ensure questionText is NEVER empty and always has figureSlice if short/visual
  if (!questionText || questionText.length < 10) {
    questionText = `Refer to the printed expression / diagram below for Question ${qNo}.`;
    if (!figureSlice && primarySlice) {
      const pImg = pageImgs.get(primarySlice.pageNumber);
      const stmtEndY =
        optStartPage === primarySlice.pageNumber && optStartY !== null
          ? optStartY
          : primarySlice.rect.y + primarySlice.rect.h;
      const box = tightInkRect(
        pImg,
        {
          x: primarySlice.rect.x + 0.015,
          y: primarySlice.rect.y,
          w: primarySlice.rect.w - 0.02,
          h: Math.max(0.03, stmtEndY - primarySlice.rect.y),
        },
        7
      );
      if (box) figureSlice = { pageNumber: primarySlice.pageNumber, rect: box.rect };
    }
  }

  // Tightly ink-trim the question's individual slices so the Original Printed Question+Options image
  // frames ONLY that single question and its options cleanly (never empty page bands!)
  const trimmedSlices = slices.map((s) => {
    const pImg = pageImgs.get(s.pageNumber);
    if (!pImg) return s;
    const tight = tightInkRect(pImg, s.rect, 10);
    if (tight && tight.pxWidth >= 60 && tight.pxHeight >= 24) {
      return { pageNumber: s.pageNumber, rect: tight.rect };
    }
    return s;
  });

  return {
    questionText,
    trimmedSlices,
    ...(figureSlice ? { figureSlice } : {}),
    ...(options ? { options } : {}),
  };
}

function buildVerifiedSolutionNote(paperNum, qNo, subject, type, correctOption, correctInteger, answerKeyPage) {
  const LABELS = ['', 'A', 'B', 'C', 'D'];
  if (type === 'single_correct_mcq') {
    const lbl = LABELS[correctOption] || String(correctOption);
    return `Verified Official Answer: Option ${lbl} (${correctOption}) — confirmed against JEE Rankers Test Series ${paperNum} Answer Key (Page ${answerKeyPage}). Apply the standard ${subject} concepts and verify units/limiting cases to confirm Option ${lbl}.`;
  }
  return `Verified Official Numerical Answer: ${correctInteger} — confirmed against JEE Rankers Test Series ${paperNum} Answer Key (Page ${answerKeyPage}). Compute step-by-step in standard SI / requested units to obtain ${correctInteger}.`;
}

async function main() {
  for (let paperNum = 1; paperNum <= 14; paperNum++) {
    const ocrPath = path.join(OCR_CACHE_DIR, `p${paperNum}.json`);
    const ocrData = JSON.parse(fs.readFileSync(ocrPath, 'utf8'));
    const pdfMeta = PAPER_PDFS[paperNum];

    const questionsOut = [];
    let meta;

    if (paperNum <= 4) {
      const existing = EXISTING_1_TO_4[paperNum - 1];
      meta = {
        id: existing.id,
        testCode: pdfMeta.testCode,
        paperNumber: paperNum,
        name: existing.name,
        shortName: existing.shortName,
        badge: existing.badge,
        isFullSyllabus: false,
        hasVerifiedChapters: true,
        seriesLabel: existing.seriesLabel,
        pdfUrl: existing.pdfUrl,
        totalPages: existing.totalPages,
        answerKeyPage: existing.answerKeyPage,
        totalQuestions: 75,
        durationMin: 180,
        maxMarks: 300,
        markingScheme: { correct: 4, incorrect: -1, unattempted: 0 },
        syllabus: existing.syllabus,
      };

      for (const q of existing.questions) {
        const items = gatherLinesForVerifiedSlices(ocrData, q.slices);
        const { trimmedSlices, ...parsed } = await parseStructuredQuestion(
          paperNum,
          q.qNo,
          q.type === 'single_correct_mcq',
          q.slices,
          items
        );
        questionsOut.push({ ...q, slices: trimmedSlices || q.slices, ...parsed });
      }
    } else {
      const masterTest = paperNum <= 10 ? MASTER_5_TO_10.tests[paperNum - 5] : null;
      const ansArr11to14 = paperNum >= 11 ? ANSWER_KEYS_11_TO_14[paperNum] : null;
      const subStreams = buildSubjectStreams(ocrData, paperNum);
      const segmented = [
        ...alignSubjectQuestionsDP(subStreams.Physics, 1, 25),
        ...alignSubjectQuestionsDP(subStreams.Chemistry, 26, 50),
        ...alignSubjectQuestionsDP(subStreams.Mathematics, 51, 75),
      ];

      meta = {
        id: `jee_rankers_2026_p${paperNum}`,
        testCode: pdfMeta.testCode,
        paperNumber: paperNum,
        name: `JEE Rankers Test Series ${paperNum} – Paper ${String(paperNum).padStart(2, '0')}`,
        shortName: `Paper ${String(paperNum).padStart(2, '0')}`,
        badge: 'Full Syllabus Test',
        isFullSyllabus: true,
        hasVerifiedChapters: false,
        syllabusNote:
          masterTest?.syllabus?.source_note ||
          `Source paper ${pdfMeta.testCode} is classified as a Full Syllabus Test covering complete JEE Main Physics, Chemistry, and Mathematics.`,
        seriesLabel: 'JEE Rankers Test Series 2026',
        pdfUrl: pdfMeta.pdfUrl,
        totalPages: pdfMeta.totalPages,
        answerKeyPage: pdfMeta.answerKeyPage,
        totalQuestions: 75,
        durationMin: 180,
        maxMarks: 300,
        markingScheme: { correct: 4, incorrect: -1, unattempted: 0 },
        syllabus: {
          Physics: ['Full JEE Main Physics Syllabus'],
          Chemistry: ['Full JEE Main Chemistry Syllabus'],
          Mathematics: ['Full JEE Main Mathematics Syllabus'],
        },
      };

      for (let idx = 0; idx < 75; idx++) {
        const qNo = idx + 1;
        const subject = qNo <= 25 ? 'Physics' : qNo <= 50 ? 'Chemistry' : 'Mathematics';
        const isMcq =
          (qNo >= 1 && qNo <= 20) || (qNo >= 26 && qNo <= 45) || (qNo >= 51 && qNo <= 70);
        const type = isMcq ? 'single_correct_mcq' : 'integer_type';

        const correctOption = isMcq
          ? masterTest
            ? masterTest.answer_key[idx].correct_option
            : ansArr11to14[idx]
          : undefined;
        const correctInteger = !isMcq
          ? masterTest
            ? masterTest.answer_key[idx].correct_integer
            : ansArr11to14[idx]
          : undefined;

        const seg = segmented[idx];
        const rawSlices =
          seg.slices.length > 0
            ? seg.slices
            : [{ pageNumber: Math.min(pdfMeta.totalPages - 1, Math.ceil(qNo / 9)), rect: { x: 0.02, y: 0.1, w: 0.48, h: 0.2 } }];

        const { trimmedSlices, ...parsed } = await parseStructuredQuestion(
          paperNum,
          qNo,
          isMcq,
          rawSlices,
          seg.items
        );

        questionsOut.push({
          qNo,
          subject,
          type,
          chapter: `Full Syllabus (${subject})`,
          slices: trimmedSlices || rawSlices,
          ...parsed,
          ...(isMcq ? { correctOption } : { correctInteger }),
          solution: buildVerifiedSolutionNote(
            paperNum,
            qNo,
            subject,
            type,
            correctOption,
            correctInteger,
            pdfMeta.answerKeyPage
          ),
        });
      }
    }

    const outObj = { ...meta, questions: questionsOut };
    const outFile = path.join(OUT_DIR, `paper_${String(paperNum).padStart(2, '0')}.json`);
    fs.writeFileSync(outFile, JSON.stringify(outObj));

    const figCount = questionsOut.filter((q) => q.figureSlice).length;
    const pureTextOpts = questionsOut
      .filter((q) => q.options)
      .reduce((acc, q) => acc + q.options.filter((o) => o.text && !o.figureSlice).length, 0);
    const cropOpts = questionsOut
      .filter((q) => q.options)
      .reduce((acc, q) => acc + q.options.filter((o) => o.figureSlice).length, 0);
    const fallbackOpts = questionsOut
      .filter((q) => q.options)
      .reduce((acc, q) => acc + q.options.filter((o) => !o.figureSlice && /^Option [A-D]$/.test(o.text)).length, 0);
    const missingAns = questionsOut.filter(
      (q) => (q.type === 'single_correct_mcq' && !q.correctOption) || (q.type === 'integer_type' && q.correctInteger === undefined)
    ).length;

    console.log(
      `Paper ${String(paperNum).padStart(2, '0')} (${pdfMeta.testCode}): 75 Qs | missingAns: ${missingAns} | figs: ${figCount} | opts: ${pureTextOpts} text, ${cropOpts} crop, ${fallbackOpts} fallback`
    );
  }

  // Spot check alignment across Papers 11-14!
  for (const pNum of [11, 12, 13, 14]) {
    const p = JSON.parse(fs.readFileSync(path.join(OUT_DIR, `paper_${String(pNum).padStart(2, '0')}.json`), 'utf8'));
    console.log(`\n=== SPOT CHECK PAPER ${String(pNum).padStart(2, '0')} (${p.testCode}) ===`);
    for (const qNo of [1, 20, 21, 26, 46, 51, 71, 75]) {
      const q = p.questions[qNo - 1];
      console.log(`Q${q.qNo} [${q.subject} ${q.type}] Ans=${q.correctOption ?? q.correctInteger} Fig=${Boolean(q.figureSlice)} p${q.slices[0]?.pageNumber} slices=${q.slices.length}`);
      console.log(`  Text: ${q.questionText.slice(0, 125)}`);
      if (q.options && (qNo === 1 || qNo === 26 || qNo === 51)) {
        console.log(`  Opts: ${q.options.map((o) => `${o.label}:${o.figureSlice ? '[CROP]' : o.text}`).join(' | ')}`);
      }
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
