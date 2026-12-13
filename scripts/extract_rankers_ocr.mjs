import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { createWorker } from 'tesseract.js';

const PAPERS = [
  { num: 1, file: '1000033680_7909e313.pdf', lastQPage: 9 },
  { num: 2, file: '1000033691_4fc477e5.pdf', lastQPage: 9 },
  { num: 3, file: '1000033702_d92b76a9.pdf', lastQPage: 8 },
  { num: 4, file: '1000033712_462bc164.pdf', lastQPage: 9 },
  { num: 5, file: '1000033723_148697c8.pdf', lastQPage: 9 },
  { num: 6, file: '1000033733_fc298116.pdf', lastQPage: 9 },
  { num: 7, file: '1000033744_56861548.pdf', lastQPage: 8 },
  { num: 8, file: '1000033753_089d5bff.pdf', lastQPage: 8 },
  { num: 9, file: '1000033762_c0baf010.pdf', lastQPage: 9 },
  { num: 10, file: '1000033772_8fc672bc.pdf', lastQPage: 9 },
  { num: 11, file: '1000033788_1da6cb7d.pdf', lastQPage: 8 },
  { num: 12, file: '1000033797_8bd3bde8.pdf', lastQPage: 9 },
  { num: 13, file: '1000033807_bf0104d4.pdf', lastQPage: 8 },
  { num: 14, file: '1000033816_c67b9383.pdf', lastQPage: 10 },
];

const PAGES_DIR = '/tmp/rankers_pages';
const CACHE_DIR = '/tmp/rankers_ocr_cache';
fs.mkdirSync(PAGES_DIR, { recursive: true });
fs.mkdirSync(CACHE_DIR, { recursive: true });

function ensurePagesRasterized(paper) {
  let missing = false;
  for (let p = 1; p <= paper.lastQPage; p++) {
    if (!fs.existsSync(path.join(PAGES_DIR, `p${paper.num}_page_${p}.png`))) {
      missing = true;
      break;
    }
  }
  if (!missing) return;
  const pdfPath = path.resolve('public/assets/aistudio', paper.file);
  console.log(`Paper ${paper.num}: rasterizing pages 1-${paper.lastQPage} at 220 DPI...`);
  execFileSync('gs', [
    '-dSAFER',
    '-dBATCH',
    '-dNOPAUSE',
    '-sDEVICE=pnggray',
    '-r220',
    `-dFirstPage=1`,
    `-dLastPage=${paper.lastQPage}`,
    `-sOutputFile=${path.join(PAGES_DIR, `p${paper.num}_page_%d.png`)}`,
    pdfPath,
  ], { stdio: 'inherit' });
}

/** Find the exact vertical gutter between left & right columns on a page */
async function detectColumnSplit(imgPath, isPage1) {
  const { data, info } = await sharp(imgPath).grayscale().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const yStart = Math.round(height * (isPage1 ? 0.45 : 0.08));
  const yEnd = Math.round(height * 0.91);

  // Compute smoothed ink count for each x in [0.46, 0.56]
  const xMin = Math.round(width * 0.46);
  const xMax = Math.round(width * 0.56);
  let bestX = Math.round(width * 0.505);
  let bestScore = Infinity;

  for (let x = xMin; x <= xMax; x++) {
    let ink = 0;
    for (let dx = -3; dx <= 3; dx++) {
      const cx = x + dx;
      for (let y = yStart; y < yEnd; y += 2) {
        if (data[y * width + cx] < 190) ink++;
      }
    }
    // Slight preference for staying close to 0.505 when tied (pure white gutter)
    const centerPenalty = Math.abs(x / width - 0.505) * 40;
    const score = ink + centerPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestX = x;
    }
  }

  return { width, height, splitX: bestX, splitRatio: bestX / width };
}

async function processColumn(worker, imgPath, pageNum, colIdx, rectPx, pageW, pageH) {
  const buf = await sharp(imgPath)
    .extract(rectPx)
    .grayscale()
    .normalize()
    .toBuffer();

  const { data } = await worker.recognize(buf, {}, { blocks: true });
  const lines = [];
  for (const block of data.blocks || []) {
    for (const para of block.paragraphs || []) {
      for (const line of para.lines || []) {
        const text = (line.text || '').replace(/\s+/g, ' ').trim();
        if (!text) continue;
        const words = (line.words || [])
          .map((w) => ({
            text: (w.text || '').trim(),
            conf: Math.round(w.confidence || 0),
            x0: (rectPx.left + w.bbox.x0) / pageW,
            y0: (rectPx.top + w.bbox.y0) / pageH,
            x1: (rectPx.left + w.bbox.x1) / pageW,
            y1: (rectPx.top + w.bbox.y1) / pageH,
          }))
          .filter((w) => w.text.length > 0);
        lines.push({
          text,
          conf: Math.round(line.confidence || 0),
          x0: (rectPx.left + line.bbox.x0) / pageW,
          y0: (rectPx.top + line.bbox.y0) / pageH,
          x1: (rectPx.left + line.bbox.x1) / pageW,
          y1: (rectPx.top + line.bbox.y1) / pageH,
          words,
        });
      }
    }
  }

  return {
    pageNumber: pageNum,
    col: colIdx, // 0 = left, 1 = right
    colRect: {
      x: rectPx.left / pageW,
      y: rectPx.top / pageH,
      w: rectPx.width / pageW,
      h: rectPx.height / pageH,
    },
    lines,
  };
}

async function main() {
  const argRange = process.argv[2] || '1-14';
  const [startNum, endNum] = argRange.split('-').map(Number);
  const selected = PAPERS.filter((p) => p.num >= startNum && p.num <= (endNum || startNum));

  const workers = [await createWorker('eng'), await createWorker('eng')];
  const tStart = Date.now();

  try {
    for (const paper of selected) {
      ensurePagesRasterized(paper);
      const outPath = path.join(CACHE_DIR, `p${paper.num}.json`);
      if (fs.existsSync(outPath) && !process.argv.includes('--force')) {
        console.log(`Paper ${paper.num}: already cached, skipping.`);
        continue;
      }

      const pt0 = Date.now();
      const tasks = [];
      const pageMeta = {};

      for (let p = 1; p <= paper.lastQPage; p++) {
        const imgPath = `/tmp/rankers_pages/p${paper.num}_page_${p}.png`;
        const meta = await detectColumnSplit(imgPath, p === 1);
        pageMeta[p] = meta;

        const topPx = Math.round(meta.height * (p === 1 ? 0.36 : 0.045));
        const bottomPx = Math.round(meta.height * 0.935);
        const hPx = bottomPx - topPx;

        const leftStart = Math.round(meta.width * 0.015);
        const leftEnd = Math.min(meta.width - 10, meta.splitX + Math.round(meta.width * 0.004));
        const rightStart = Math.max(10, meta.splitX - Math.round(meta.width * 0.004));
        const rightEnd = Math.round(meta.width * 0.985);

        tasks.push({
          imgPath,
          pageNum: p,
          colIdx: 0,
          rectPx: { left: leftStart, top: topPx, width: leftEnd - leftStart, height: hPx },
          pageW: meta.width,
          pageH: meta.height,
        });
        tasks.push({
          imgPath,
          pageNum: p,
          colIdx: 1,
          rectPx: { left: rightStart, top: topPx, width: rightEnd - rightStart, height: hPx },
          pageW: meta.width,
          pageH: meta.height,
        });
      }

      // Run 2 workers in parallel across the paper's columns
      const results = new Array(tasks.length);
      let cursor = 0;
      await Promise.all(
        workers.map(async (worker) => {
          while (true) {
            const idx = cursor++;
            if (idx >= tasks.length) break;
            const t = tasks[idx];
            results[idx] = await processColumn(
              worker,
              t.imgPath,
              t.pageNum,
              t.colIdx,
              t.rectPx,
              t.pageW,
              t.pageH
            );
          }
        })
      );

      fs.writeFileSync(
        outPath,
        JSON.stringify({ paperNumber: paper.num, file: paper.file, lastQPage: paper.lastQPage, pageMeta, columns: results })
      );
      console.log(
        `Paper ${paper.num}: OCR complete (${results.length} cols) in ${((Date.now() - pt0) / 1000).toFixed(1)}s [total ${((Date.now() - tStart) / 1000).toFixed(1)}s]`
      );
    }
  } finally {
    await Promise.all(workers.map((w) => w.terminate()));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
