import React, { useMemo, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileSearch,
  Loader2,
  Lock,
  X,
} from 'lucide-react';
import { getBlob } from '../lib/blobStore';
import {
  extractAnswerKeyLocally,
  extractPageQuestionsLocally,
  PositionedTextItem,
} from '../lib/localPdfParser';
import { computeQuestionHash, mapSubjectKeyToPracticeSubject } from '../lib/practiceQuestionBank';
import { parseAnswerKeyToken } from '../lib/practiceImportCore';
import { LibraryItem, StudentId, SyllabusChapterDef } from '../types';
import { PracticeSubject, UnifiedQuestion } from '../types/practiceEngine';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

interface LibraryBookExtractorModalProps {
  studentId: StudentId;
  libraryItems: LibraryItem[];
  studentChapters: SyllabusChapterDef[];
  onSaveExtracted: (questions: UnifiedQuestion[]) => void;
  onClose: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

async function getPositionedItemsFromPage(page: pdfjsLib.PDFPageProxy): Promise<{
  items: PositionedTextItem[];
  width: number;
  height: number;
}> {
  const viewport = page.getViewport({ scale: 1 });
  const textContent = await page.getTextContent();
  const items: PositionedTextItem[] = [];
  for (const raw of textContent.items) {
    if (!('str' in raw) || !raw.str) continue;
    const tx = raw.transform;
    const x = tx[4];
    const y = viewport.height - tx[5];
    const height = Math.abs(tx[3]) || Math.abs(raw.height) || 10;
    items.push({
      str: raw.str,
      x,
      y,
      width: raw.width || raw.str.length * (height * 0.5),
      height,
    });
  }
  return { items, width: viewport.width, height: viewport.height };
}

async function cropDiagramFromPdfPage(
  page: pdfjsLib.PDFPageProxy,
  box: { xMin: number; yMin: number; xMax: number; yMax: number }
): Promise<string | undefined> {
  try {
    const viewport = page.getViewport({ scale: 1.6 });
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = Math.round(viewport.width);
    fullCanvas.height = Math.round(viewport.height);
    const fullCtx = fullCanvas.getContext('2d');
    if (!fullCtx) return undefined;
    fullCtx.fillStyle = '#ffffff';
    fullCtx.fillRect(0, 0, fullCanvas.width, fullCanvas.height);
    await page.render({ canvasContext: fullCtx, viewport, canvas: fullCanvas }).promise;

    const sx = Math.max(0, Math.floor((box.xMin / 1000) * fullCanvas.width));
    const sy = Math.max(0, Math.floor((box.yMin / 1000) * fullCanvas.height));
    const sw = Math.min(fullCanvas.width - sx, Math.ceil(((box.xMax - box.xMin) / 1000) * fullCanvas.width));
    const sh = Math.min(fullCanvas.height - sy, Math.ceil(((box.yMax - box.yMin) / 1000) * fullCanvas.height));
    if (sw < 16 || sh < 16) return undefined;

    const crop = document.createElement('canvas');
    crop.width = sw;
    crop.height = sh;
    const cropCtx = crop.getContext('2d');
    if (!cropCtx) return undefined;
    cropCtx.fillStyle = '#ffffff';
    cropCtx.fillRect(0, 0, sw, sh);
    cropCtx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
    return crop.toDataURL('image/jpeg', 0.82);
  } catch {
    return undefined;
  }
}

export const LibraryBookExtractorModal: React.FC<LibraryBookExtractorModalProps> = ({
  studentId,
  libraryItems,
  studentChapters,
  onSaveExtracted,
  onClose,
  onToast,
}) => {
  const pdfBooks = useMemo(
    () =>
      libraryItems.filter(
        (it) =>
          !it.archived &&
          it.itemType === 'file' &&
          (Boolean(it.fileBlobId) || Boolean(it.assetUrl)) &&
          ((it.fileName || '').toLowerCase().endsWith('.pdf') ||
            (it.mimeType || '').toLowerCase().includes('pdf'))
      ),
    [libraryItems]
  );

  const [selectedBookId, setSelectedBookId] = useState<string>(pdfBooks[0]?.id || '');
  const [subject, setSubject] = useState<PracticeSubject>('Physics');
  const [chapterId, setChapterId] = useState<string>('');
  const [startPage, setStartPage] = useState<number>(1);
  const [endPage, setEndPage] = useState<number>(5);
  const [answerKeyPage, setAnswerKeyPage] = useState<string>('');
  const [extracting, setExtracting] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [extracted, setExtracted] = useState<UnifiedQuestion[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);

  const chaptersForSubject = useMemo(
    () => studentChapters.filter((c) => mapSubjectKeyToPracticeSubject(c.subject) === subject),
    [studentChapters, subject]
  );
  const selectedChapter =
    chaptersForSubject.find((c) => c.id === chapterId) || chaptersForSubject[0];
  const selectedBook = pdfBooks.find((b) => b.id === selectedBookId);

  const handleExtract = async () => {
    if (!selectedBook) {
      onToast('Select a PDF book from your Library first.', 'error');
      return;
    }

    setExtracting(true);
    setProgressMsg('Loading PDF from local Library storage...');
    setExtracted([]);
    setWarnings([]);

    try {
      let pdfBytes: ArrayBuffer;
      if (selectedBook.fileBlobId) {
        const blob = await getBlob(selectedBook.fileBlobId);
        if (!blob) {
          throw new Error('This PDF file is not cached locally on this device. Re-open or re-upload it in Shared Library.');
        }
        pdfBytes = await blob.arrayBuffer();
      } else if (selectedBook.assetUrl) {
        const resp = await fetch(selectedBook.assetUrl);
        if (!resp.ok) throw new Error('Could not load bundled Library PDF.');
        pdfBytes = await resp.arrayBuffer();
      } else {
        throw new Error('No PDF binary available for this Library item.');
      }

      const doc = await pdfjsLib.getDocument({ data: pdfBytes }).promise;
      const clampedStart = Math.max(1, Math.min(doc.numPages, startPage));
      const clampedEnd = Math.max(clampedStart, Math.min(doc.numPages, endPage));

      const localWarnings: string[] = [];
      const answerKeyMap: Record<string, string> = {};

      // Inspect Answer Key page first (explicit page or last page of range)
      const akPageNum = answerKeyPage.trim() ? Number(answerKeyPage.trim()) : clampedEnd;
      if (Number.isFinite(akPageNum) && akPageNum >= 1 && akPageNum <= doc.numPages) {
        setProgressMsg(`Reading Answer Key from page ${akPageNum}...`);
        const akPage = await doc.getPage(akPageNum);
        const akData = await getPositionedItemsFromPage(akPage);
        const akResult = extractAnswerKeyLocally(akData.items, akData.width, akData.height);
        if (akResult.hasAnswerKey) {
          for (const entry of akResult.entries) {
            answerKeyMap[String(entry.qNo)] = entry.answerRaw;
          }
        } else if (answerKeyPage.trim()) {
          localWarnings.push(`Page ${akPageNum} had no selectable answer key table. Extracted questions will be marked for manual answer review.`);
        }
      }

      const results: UnifiedQuestion[] = [];
      for (let p = clampedStart; p <= clampedEnd; p++) {
        if (answerKeyPage.trim() && p === Number(answerKeyPage.trim())) continue;
        setProgressMsg(`Extracting questions from page ${p} of ${clampedEnd}...`);
        const page = await doc.getPage(p);
        const pageData = await getPositionedItemsFromPage(page);
        const parsed = extractPageQuestionsLocally({
          rawItems: pageData.items,
          pageWidth: pageData.width,
          pageHeight: pageData.height,
          pageNumber: p,
          answerKeyHint: answerKeyMap,
        });

        if (!parsed.hasTextLayer) {
          localWarnings.push(`Page ${p}: Scanned image page without selectable text layer. Use Manual Question Entry for scanned pages.`);
          continue;
        }

        for (const q of parsed.questions) {
          const rawAns = answerKeyMap[String(q.qNo)];
          const hasOpts = q.options.length >= 2;
          const parsedAns = rawAns ? parseAnswerKeyToken(rawAns, hasOpts) : null;
          const isInt = !hasOpts || parsedAns?.inferredType === 'integer' || parsedAns?.inferredType === 'numerical';
          const isMulti = parsedAns?.inferredType === 'multiple_choice' || parsedAns?.inferredType === 'double_choice';

          let diagramDataUrl: string | undefined;
          if (q.hasDiagram && q.diagramBox) {
            diagramDataUrl = await cropDiagramFromPdfPage(page, q.diagramBox);
          }

          const verified = Boolean(rawAns && parsedAns && (
            parsedAns.correctOptionIndex !== undefined ||
            (parsedAns.correctOptionIndices && parsedAns.correctOptionIndices.length > 0) ||
            parsedAns.correctInteger
          ));

          results.push({
            id: `lib_${selectedBook.id}_p${p}_q${q.qNo}_${Date.now().toString(36)}`,
            dedupeHash: computeQuestionHash(q.prompt),
            source: 'library_book',
            sourceId: selectedBook.id,
            sourceLabel: `Library · ${selectedBook.title} · p.${p} Q${q.qNo}`,
            libraryBookId: selectedBook.id,
            libraryBookTitle: selectedBook.title,
            pageNumber: p,
            examLevel: 'both',
            subject,
            subSubject: selectedChapter?.subject,
            chapterId: selectedChapter?.id,
            chapterName: selectedChapter?.name || `Full Syllabus (${subject})`,
            hasVerifiedChapter: Boolean(selectedChapter),
            difficulty: 'Untagged',
            type: isInt ? 'integer_type' : isMulti ? 'multiple_correct_mcq' : 'single_correct_mcq',
            questionText: q.prompt,
            diagramDataUrl,
            options: !isInt
              ? q.options.slice(0, 4).map((txt, idx) => ({
                  label: (['A', 'B', 'C', 'D'][idx] || 'A') as 'A' | 'B' | 'C' | 'D',
                  optionNumber: (idx + 1) as 1 | 2 | 3 | 4,
                  text: txt,
                }))
              : undefined,
            correctOption:
              !isInt && !isMulti && parsedAns?.correctOptionIndex !== undefined
                ? ((parsedAns.correctOptionIndex + 1) as 1 | 2 | 3 | 4)
                : undefined,
            correctOptions:
              isMulti && parsedAns?.correctOptionIndices
                ? parsedAns.correctOptionIndices.map((i) => i + 1)
                : undefined,
            correctInteger: isInt ? parsedAns?.correctInteger : undefined,
            answerVerified: verified,
            needsReview: !verified,
            isPrivate: true,
            createdBy: studentId,
            createdAt: new Date().toISOString(),
          });
        }
      }

      setExtracted(results);
      setWarnings(localWarnings);
      setProgressMsg(
        results.length > 0
          ? `Extracted ${results.length} questions (${results.filter((x) => x.answerVerified).length} verified, ${results.filter((x) => !x.answerVerified).length} marked for answer review).`
          : 'No structured questions detected in this page range.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF extraction failed.';
      setWarnings([msg]);
      setProgressMsg('');
      onToast(msg, 'error');
    } finally {
      setExtracting(false);
    }
  };

  const updateExtractedAnswer = (idx: number, val: string) => {
    setExtracted((prev) =>
      prev.map((q, i) => {
        if (i !== idx) return q;
        const clean = val.trim().toUpperCase();
        if (q.type === 'integer_type') {
          return {
            ...q,
            correctInteger: clean,
            answerVerified: clean.length > 0,
            needsReview: clean.length === 0,
          };
        }
        const map: Record<string, 1 | 2 | 3 | 4> = { A: 1, B: 2, C: 3, D: 4, '1': 1, '2': 2, '3': 3, '4': 4 };
        const num = map[clean];
        return {
          ...q,
          correctOption: num,
          answerVerified: Boolean(num),
          needsReview: !num,
        };
      })
    );
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/60 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#3555e8]" />
              Extract Chapter Questions from My Library Books (Free Local PDF Engine)
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5 inline-flex items-center gap-1">
              <Lock className="w-3 h-3" /> Private to your account only · Never invents answers · Zero paid APIs
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {pdfBooks.length === 0 ? (
            <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 space-y-2">
              <div className="font-bold text-slate-700 dark:text-slate-200">No PDF Books in Shared Library Yet</div>
              <p className="text-slate-500 max-w-md mx-auto">
                Upload PDF books or chapter sheets in the Shared Library section first, then return here to extract chapter questions privately.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    1. Select Book / PDF from Library ({pdfBooks.length} available)
                  </label>
                  <select
                    value={selectedBookId}
                    onChange={(e) => setSelectedBookId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {pdfBooks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title} ({b.subject})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">2. Subject</label>
                  <select
                    value={subject}
                    onChange={(e) => {
                      setSubject(e.target.value as PracticeSubject);
                      setChapterId('');
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="Physics">Physics</option>
                    <option value="Chemistry">Chemistry</option>
                    <option value="Mathematics">Mathematics</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">3. Chapter</label>
                  <select
                    value={selectedChapter?.id || ''}
                    onChange={(e) => setChapterId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {chaptersForSubject.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Start Page</label>
                  <input
                    type="number"
                    min={1}
                    value={startPage}
                    onChange={(e) => setStartPage(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">End Page</label>
                  <input
                    type="number"
                    min={1}
                    value={endPage}
                    onChange={(e) => setEndPage(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Answer Key Page (Opt)</label>
                  <input
                    type="number"
                    min={1}
                    value={answerKeyPage}
                    onChange={(e) => setAnswerKeyPage(e.target.value)}
                    placeholder="Auto / Last"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleExtract}
                disabled={extracting}
                className="px-4 py-2.5 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] disabled:opacity-50 text-white font-extrabold inline-flex items-center gap-2"
              >
                {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSearch className="w-4 h-4" />}
                {extracting ? 'Extracting locally...' : 'Extract Chapter Questions Locally'}
              </button>

              {progressMsg && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
                  {progressMsg}
                </div>
              )}

              {warnings.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 space-y-1 text-amber-800 dark:text-amber-300">
                  {warnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {extracted.length > 0 && (
                <div className="space-y-2.5">
                  <div className="font-bold text-slate-900 dark:text-white">
                    Review Extracted Questions ({extracted.length}) — Verify Any Missing Answers Before Saving
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {extracted.map((q, idx) => (
                      <div
                        key={q.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-semibold text-slate-900 dark:text-white line-clamp-2">
                            {idx + 1}. {q.questionText}
                          </div>
                          <span
                            className={`text-[10px] font-bold shrink-0 ${
                              q.answerVerified ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {q.answerVerified ? 'Verified' : 'Needs Answer Review'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="text-slate-500">
                            {q.type === 'integer_type' ? 'Numerical' : 'MCQ'} · p.{q.pageNumber}
                          </span>
                          <input
                            defaultValue={
                              q.type === 'integer_type'
                                ? String(q.correctInteger ?? '')
                                : q.correctOption
                                ? ['A', 'B', 'C', 'D'][q.correctOption - 1]
                                : ''
                            }
                            onChange={(e) => updateExtractedAnswer(idx, e.target.value)}
                            placeholder={q.type === 'integer_type' ? 'Set numeric ans' : 'Set A/B/C/D'}
                            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 w-32 font-mono font-bold"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={extracted.length === 0}
            onClick={() => {
              onSaveExtracted(extracted);
              onToast(`Saved ${extracted.length} private Library questions into Source F.`, 'success');
              onClose();
            }}
            className="px-4 py-2 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Save {extracted.length} Questions Privately
          </button>
        </div>
      </div>
    </div>
  );
};
