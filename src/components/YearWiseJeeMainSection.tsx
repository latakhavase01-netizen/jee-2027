import React, { useMemo, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  FileSearch,
  Loader2,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { saveBlob } from '../lib/blobStore';
import {
  extractAnswerKeyLocally,
  extractPageQuestionsLocally,
  PositionedTextItem,
} from '../lib/localPdfParser';
import { parseAnswerKeyToken } from '../lib/practiceImportCore';
import { MockPaperDef, SubjectKey, TestAttempt, TestQuestion } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

interface YearWiseJeeMainSectionProps {
  papers: MockPaperDef[];
  myMocks: TestAttempt[];
  onAddMockPaper: (
    payload: Omit<MockPaperDef, 'id' | 'createdBy' | 'createdAt'>
  ) => MockPaperDef | null;
  onDeleteMockPaper: (id: string) => void;
  onEditMockPaper: (paper: MockPaperDef) => void;
  onOpenManualBuilder: (exam: 'jee_main' | 'jee_advanced') => void;
  onOpenAttachPdfOnly: (exam: 'jee_main' | 'jee_advanced') => void;
  onStartCbtPaper: (paper: MockPaperDef) => void;
  onOpenStoredPdf: (blobId: string | undefined, title: string, subtitle?: string) => void;
  onViewAnalysis: (attempt: TestAttempt) => void;
  onLogPaperScore: (paper: MockPaperDef) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const YEAR_FILTERS = ['All', '2026', '2025', '2024', '2023', '2022', '2021', '2020', 'Older years'] as const;
type YearFilter = (typeof YEAR_FILTERS)[number];

async function extractItemsFromPdfPage(page: pdfjsLib.PDFPageProxy): Promise<{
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

function inferSubjectByQuestionIndex(qNo: number, totalExpected = 75): SubjectKey {
  if (totalExpected >= 70) {
    if (qNo <= 25) return 'Physics';
    if (qNo <= 50) return 'PC';
    return 'Maths';
  }
  const third = Math.ceil(totalExpected / 3);
  if (qNo <= third) return 'Physics';
  if (qNo <= third * 2) return 'PC';
  return 'Maths';
}

export const YearWiseJeeMainSection: React.FC<YearWiseJeeMainSectionProps> = ({
  papers,
  myMocks,
  onAddMockPaper,
  onDeleteMockPaper,
  onEditMockPaper,
  onOpenManualBuilder,
  onOpenAttachPdfOnly,
  onStartCbtPaper,
  onOpenStoredPdf,
  onViewAnalysis,
  onLogPaperScore,
  onToast,
}) => {
  const [examTrack, setExamTrack] = useState<'jee_main' | 'jee_advanced'>('jee_main');
  const [yearFilter, setYearFilter] = useState<YearFilter>('All');
  const [sessionFilter, setSessionFilter] = useState<'All' | 'January' | 'April'>('All');
  const [shiftFilter, setShiftFilter] = useState<'All' | 'Shift 1' | 'Shift 2'>('All');
  const [advPaperFilter, setAdvPaperFilter] = useState<'All' | 'Paper 1' | 'Paper 2'>('All');
  const [search, setSearch] = useState('');

  // Zero-API Official PDF-to-CBT Importer Modal
  const [showLocalImporter, setShowLocalImporter] = useState(false);
  const [impFile, setImpFile] = useState<File | null>(null);
  const [impExam, setImpExam] = useState<'jee_main' | 'jee_advanced'>('jee_main');
  const [impYear, setImpYear] = useState<number>(2025);
  const [impSession, setImpSession] = useState<'January' | 'April'>('January');
  const [impExamDate, setImpExamDate] = useState<string>('');
  const [impShift, setImpShift] = useState<'Shift 1' | 'Shift 2'>('Shift 1');
  const [impLanguage, setImpLanguage] = useState<'English' | 'Hindi'>('English');
  const [impPaperType, setImpPaperType] = useState<string>('Paper 1 (B.E./B.Tech)');
  const [impSourceLabel, setImpSourceLabel] = useState<string>('Official JEE Paper PDF');
  const [impKeyPage, setImpKeyPage] = useState<string>('');
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState('');

  const mainPapers = useMemo(() => papers.filter((p) => p.exam === 'jee_main'), [papers]);
  const advPapers = useMemo(() => papers.filter((p) => p.exam === 'jee_advanced'), [papers]);
  const trackPapers = examTrack === 'jee_main' ? mainPapers : advPapers;

  const openLocalImporterForTrack = () => {
    setImpExam(examTrack);
    setImpPaperType(examTrack === 'jee_advanced' ? 'Paper 1' : 'Paper 1 (B.E./B.Tech)');
    setShowLocalImporter(true);
  };

  const filteredPapers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trackPapers
      .filter((p) => {
        if (yearFilter !== 'All') {
          if (yearFilter === 'Older years') {
            if (p.year >= 2020) return false;
          } else if (p.year !== Number(yearFilter)) {
            return false;
          }
        }
        const metaText = `${p.title} ${p.shift} ${p.sourceName}`.toLowerCase();
        if (examTrack === 'jee_main') {
          if (sessionFilter !== 'All') {
            const short = sessionFilter === 'January' ? 'jan' : 'apr';
            if (!metaText.includes(short)) return false;
          }
          if (shiftFilter !== 'All') {
            if (!metaText.includes(shiftFilter.toLowerCase())) return false;
          }
        } else {
          if (advPaperFilter !== 'All') {
            if (!metaText.includes(advPaperFilter.toLowerCase())) return false;
          }
        }
        if (q && !metaText.includes(q) && !String(p.year).includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.year - a.year);
  }, [trackPapers, examTrack, yearFilter, sessionFilter, shiftFilter, advPaperFilter, search]);

  const handleLocalPdfConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!impFile) {
      onToast('Please choose an official JEE Main PDF file to convert locally.', 'error');
      return;
    }

    setImporting(true);
    setImportProgress('Reading PDF text layer locally (100% free, zero API)...');

    try {
      const pdfFileId = `yw_pdf_${Date.now().toString(36)}`;
      await saveBlob(pdfFileId, impFile);

      const bytes = await impFile.arrayBuffer();
      const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
      const totalPages = doc.numPages;

      // 1. Read Answer Key page (last page by default, or user-specified page)
      const keyPageNum = impKeyPage.trim()
        ? Math.max(1, Math.min(totalPages, Number(impKeyPage) || totalPages))
        : totalPages;
      setImportProgress(`Scanning answer key on page ${keyPageNum} of ${totalPages}...`);

      const keyPage = await doc.getPage(keyPageNum);
      const keyData = await extractItemsFromPdfPage(keyPage);
      const keyExtracted = extractAnswerKeyLocally(keyData.items, keyData.width, keyData.height);
      const answerMap = new Map<number, string>();
      if (keyExtracted.hasAnswerKey) {
        keyExtracted.entries.forEach((entry) => {
          answerMap.set(entry.qNo, entry.answerRaw);
        });
      }

      // 2. Scan question pages locally
      const extractedQs: TestQuestion[] = [];
      const seenQNos = new Set<number>();
      const sourceTag = `${impExam === 'jee_main' ? 'JEE Main' : 'JEE Advanced'} ${impYear} · ${impSession}${
        impExamDate ? ` (${impExamDate})` : ''
      } · ${impShift} · ${impLanguage} · ${impPaperType}`;

      const lastQPage = keyExtracted.hasAnswerKey && keyPageNum === totalPages ? totalPages - 1 : totalPages;

      for (let p = 1; p <= Math.min(lastQPage, 60); p++) {
        setImportProgress(`Parsing questions on page ${p} / ${Math.min(lastQPage, 60)}...`);
        const page = await doc.getPage(p);
        const pageData = await extractItemsFromPdfPage(page);
        const res = extractPageQuestionsLocally({
          rawItems: pageData.items,
          pageWidth: pageData.width,
          pageHeight: pageData.height,
          pageNumber: p,
        });

        for (const raw of res.questions) {
          const qNo = raw.qNo || extractedQs.length + 1;
          if (seenQNos.has(qNo)) continue;
          seenQNos.add(qNo);

          const hasOptions = Boolean(raw.options && raw.options.length >= 2);
          const rawAns = answerMap.get(qNo) || '';
          const parsedAns = rawAns ? parseAnswerKeyToken(rawAns, hasOptions) : null;
          const isNumerical =
            raw.type === 'integer' ||
            raw.type === 'numerical' ||
            !hasOptions;

          extractedQs.push({
            id: `ywq_${pdfFileId}_${qNo}`,
            qNo,
            subject: inferSubjectByQuestionIndex(qNo, 75),
            type: isNumerical ? 'numerical' : 'single_choice',
            prompt: raw.prompt,
            options: isNumerical ? undefined : raw.options?.slice(0, 4),
            correctOptionIndex:
              !isNumerical && parsedAns && typeof parsedAns.correctOptionIndex === 'number'
                ? parsedAns.correctOptionIndex
                : undefined,
            correctInteger:
              isNumerical && parsedAns && parsedAns.correctInteger !== undefined
                ? String(parsedAns.correctInteger)
                : isNumerical && rawAns
                ? rawAns
                : undefined,
            answerRaw: rawAns || undefined,
            answerVerified: Boolean(rawAns),
            needsManualReview: !rawAns,
            marksPos: 4,
            marksNeg: 1,
            pageNumber: p,
            sourceLabel: sourceTag,
          });
        }
      }

      extractedQs.sort((a, b) => a.qNo - b.qNo);

      const shiftDescriptor = `${impSession}${impExamDate ? ` ${impExamDate}` : ''} · ${impShift} · ${impLanguage}`;
      const paperTitle = `${impExam === 'jee_main' ? 'JEE Main' : 'JEE Advanced'} ${impYear} — ${impSession}${
        impExamDate ? ` (${impExamDate})` : ''
      } ${impShift}`;

      onAddMockPaper({
        exam: impExam,
        year: impYear,
        shift: shiftDescriptor,
        title: paperTitle,
        sourceName: `${impSourceLabel} (${impFile.name})`,
        durationMin: 180,
        maxMarks: impExam === 'jee_main' ? 300 : 180,
        questions: extractedQs,
        pdfFileId,
      });

      setShowLocalImporter(false);
      setImpFile(null);
      if (extractedQs.length > 0) {
        onToast(
          `Imported "${paperTitle}" locally with ${extractedQs.length} extracted questions (${answerMap.size} answer keys matched).`,
          'success'
        );
      } else {
        onToast(
          `Attached "${paperTitle}" PDF. This PDF appears scanned (image-only); click Edit to enter questions or OMR answer key manually.`,
          'info'
        );
      }
    } catch {
      onToast('Could not parse PDF locally. Try attaching it via Manual CBT Builder instead.', 'error');
    } finally {
      setImporting(false);
      setImportProgress('');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + 2-Part Exam Track Split (JEE Main vs JEE Advanced) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1">
          <button
            type="button"
            onClick={() => {
              setExamTrack('jee_main');
              setYearFilter('All');
            }}
            className={`py-2.5 px-4 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 transition-all ${
              examTrack === 'jee_main'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            JEE Main ({mainPapers.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setExamTrack('jee_advanced');
              setYearFilter('All');
            }}
            className={`py-2.5 px-4 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 transition-all ${
              examTrack === 'jee_advanced'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            JEE Advanced ({advPapers.length})
          </button>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Year-wise {examTrack === 'jee_main' ? 'JEE Main' : 'JEE Advanced'} Papers ({trackPapers.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
              {examTrack === 'jee_main'
                ? 'Organised by Year, Session (Jan/Apr), Exam Date, Shift & Language. Import official PDFs locally or add verified CBT papers manually.'
                : 'Organised by Year and Paper (Paper 1 / Paper 2). Import official JEE Advanced PDFs locally or add verified CBT papers manually.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openLocalImporterForTrack}
              className="px-3.5 py-2 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <FileSearch className="w-3.5 h-3.5" />
              Import {examTrack === 'jee_main' ? 'JEE Main' : 'JEE Adv'} PDF (Local)
            </button>
            <button
              type="button"
              onClick={() => onOpenManualBuilder(examTrack)}
              className="px-3 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Add CBT Paper Manually
            </button>
            <button
              type="button"
              onClick={() => onOpenAttachPdfOnly(examTrack)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              Attach PDF Only
            </button>
          </div>
        </div>

        {/* Year Filters: 2026..2020 + Older years */}
        <div className="flex flex-wrap items-center gap-1.5">
          {YEAR_FILTERS.map((yr) => {
            const count =
              yr === 'All'
                ? trackPapers.length
                : yr === 'Older years'
                ? trackPapers.filter((p) => p.year < 2020).length
                : trackPapers.filter((p) => p.year === Number(yr)).length;
            return (
              <button
                key={yr}
                type="button"
                onClick={() => setYearFilter(yr)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  yearFilter === yr
                    ? 'bg-[#3555e8] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {yr}
                {count > 0 && yr !== 'All' ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>

        {/* Track-Specific Filters + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {examTrack === 'jee_main' ? (
              <>
                <select
                  value={sessionFilter}
                  onChange={(e) => setSessionFilter(e.target.value as typeof sessionFilter)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                >
                  <option value="All">All Sessions</option>
                  <option value="January">January Session</option>
                  <option value="April">April Session</option>
                </select>
                <select
                  value={shiftFilter}
                  onChange={(e) => setShiftFilter(e.target.value as typeof shiftFilter)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                >
                  <option value="All">All Shifts</option>
                  <option value="Shift 1">Shift 1</option>
                  <option value="Shift 2">Shift 2</option>
                </select>
              </>
            ) : (
              <select
                value={advPaperFilter}
                onChange={(e) => setAdvPaperFilter(e.target.value as typeof advPaperFilter)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                <option value="All">All Papers (Paper 1 &amp; 2)</option>
                <option value="Paper 1">Paper 1</option>
                <option value="Paper 2">Paper 2</option>
              </select>
            )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={examTrack === 'jee_main' ? 'Search year, shift, date...' : 'Search year, paper 1/2...'}
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs w-56"
            />
          </div>
        </div>
      </div>

      {/* Papers Grid or Empty State */}
      {filteredPapers.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <Calendar className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
            No {yearFilter === 'All' ? '' : `${yearFilter} `}
            {examTrack === 'jee_main' ? 'JEE Main' : 'JEE Advanced'} Papers Imported Yet
          </div>
          <p className="text-xs text-slate-500 max-w-lg mx-auto">
            Import any {examTrack === 'jee_main' ? 'JEE Main' : 'JEE Advanced'} question paper PDF locally or enter it manually — complete with timed CBT mode, answer key grading, and automatic Mock Mistake Notebook syncing.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={openLocalImporterForTrack}
              className="px-4 py-2 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <FileSearch className="w-3.5 h-3.5" />
              Import {examTrack === 'jee_main' ? 'JEE Main' : 'JEE Adv'} PDF Locally
            </button>
            <button
              type="button"
              onClick={() => onOpenManualBuilder(examTrack)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Enter Paper Manually
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredPapers.map((p) => {
            const latestAttempt = myMocks.find((a) => a.paperId === p.id || a.title === p.title);
            const verifiedCount = p.questions.filter((q) => q.answerVerified).length;
            return (
              <div
                key={p.id}
                className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between gap-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-extrabold text-[#3555e8]">{p.year}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-bold text-slate-900 dark:text-white truncate">{p.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>{p.exam === 'jee_main' ? 'JEE Main' : 'JEE Advanced'}</span>
                      <span>· {p.shift}</span>
                      <span>· {p.questions.length} Qs</span>
                      <span>· {p.durationMin}m · {p.maxMarks} marks</span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2">
                      <span className="truncate max-w-xs">{p.sourceName}</span>
                      {p.questions.length > 0 && (
                        <span
                          className={`inline-flex items-center gap-0.5 font-semibold ${
                            verifiedCount === p.questions.length ? 'text-emerald-600' : 'text-amber-600'
                          }`}
                        >
                          {verifiedCount === p.questions.length ? (
                            <ShieldCheck className="w-3 h-3" />
                          ) : (
                            <AlertTriangle className="w-3 h-3" />
                          )}
                          {verifiedCount}/{p.questions.length} keys
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditMockPaper(p)}
                      title="Edit paper & answer keys"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-[#3555e8]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMockPaper(p.id)}
                      title="Delete paper"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {p.questions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onStartCbtPaper(p)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0f2342] hover:bg-[#1a3460] text-white font-bold inline-flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Start Mock Test
                    </button>
                  )}
                  {p.pdfFileId && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenStoredPdf(
                          p.pdfFileId,
                          p.title,
                          `${p.exam === 'jee_main' ? 'JEE Main' : 'JEE Advanced'} · ${p.year}`
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#3555e8] font-semibold inline-flex items-center gap-1"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Open PDF
                    </button>
                  )}
                  {latestAttempt && (
                    <button
                      type="button"
                      onClick={() => onViewAnalysis(latestAttempt)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold inline-flex items-center gap-1"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      Score: {latestAttempt.score}/{latestAttempt.maxMarks}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onLogPaperScore(p)}
                    className="ml-auto px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold hover:bg-slate-50"
                  >
                    Log Score
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* LOCAL ZERO-API OFFICIAL PDF-TO-CBT IMPORTER MODAL */}
      {showLocalImporter && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleLocalPdfConvert}
            className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Import Official Year-wise JEE Paper PDF (100% Local)
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Parses questions, options, and answer key locally in your browser using PDF.js — zero API calls, zero cost.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !importing && setShowLocalImporter(false)}
                className="p-1 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Exam</label>
                <select
                  value={impExam}
                  onChange={(e) => setImpExam(e.target.value as 'jee_main' | 'jee_advanced')}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="jee_main">JEE Main</option>
                  <option value="jee_advanced">JEE Advanced</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Year</label>
                <input
                  type="number"
                  min={2002}
                  max={2027}
                  value={impYear}
                  onChange={(e) => setImpYear(Number(e.target.value) || 2025)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Session</label>
                <select
                  value={impSession}
                  onChange={(e) => setImpSession(e.target.value as 'January' | 'April')}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="January">January</option>
                  <option value="April">April</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Exam Date</label>
                <input
                  type="date"
                  value={impExamDate}
                  onChange={(e) => setImpExamDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Shift</label>
                <select
                  value={impShift}
                  onChange={(e) => setImpShift(e.target.value as 'Shift 1' | 'Shift 2')}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="Shift 1">Shift 1 (Morning)</option>
                  <option value="Shift 2">Shift 2 (Evening)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Language</label>
                <select
                  value={impLanguage}
                  onChange={(e) => setImpLanguage(e.target.value as 'English' | 'Hindi')}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Paper Type &amp; Source
                </label>
                <input
                  value={impPaperType}
                  onChange={(e) => setImpPaperType(e.target.value)}
                  placeholder="Paper 1 (B.E./B.Tech)"
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Key Page (blank = last)
                </label>
                <input
                  type="number"
                  min={1}
                  value={impKeyPage}
                  onChange={(e) => setImpKeyPage(e.target.value)}
                  placeholder="Auto (last)"
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Source Attribution</label>
              <input
                value={impSourceLabel}
                onChange={(e) => setImpSourceLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>

            <label className="block w-full p-4 text-center rounded-xl border border-dashed border-blue-300 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20 text-[#3555e8] font-semibold cursor-pointer">
              {impFile
                ? `${impFile.name} (${(impFile.size / (1024 * 1024)).toFixed(2)} MB)`
                : 'Choose Official JEE Main / Advanced PDF'}
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setImpFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>

            {importing && (
              <div className="flex items-center gap-2 text-xs text-[#3555e8] font-semibold">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{importProgress}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={importing}
                onClick={() => setShowLocalImporter(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={importing || !impFile}
                className="px-4 py-2 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] disabled:opacity-50 text-white font-bold"
              >
                {importing ? 'Converting...' : 'Convert & Save Paper'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
