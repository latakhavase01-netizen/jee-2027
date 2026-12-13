import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  FileText,
  Image as ImageIcon,
  ListChecks,
  Play,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { saveBlob } from '../lib/blobStore';
import { getStudyDayIST } from '../lib/istTime';
import { parseAnswerKeyToken } from '../lib/practiceImportCore';
import {
  QuestionType,
  SubjectKey,
  SyllabusChapterDef,
  TestQuestion,
} from '../types';

const SUBJECTS: Array<{ key: SubjectKey; label: string }> = [
  { key: 'Physics', label: 'Physics' },
  { key: 'Maths', label: 'Mathematics' },
  { key: 'IOC', label: 'Inorganic Chemistry' },
  { key: 'OC', label: 'Organic Chemistry' },
  { key: 'PC', label: 'Physical Chemistry' },
];

const QUESTION_TYPES: Array<{ value: QuestionType; label: string; short: string }> = [
  { value: 'single_choice', label: 'Single Choice (MCQ)', short: 'SCQ' },
  { value: 'double_choice', label: 'Double Choice (2 Correct)', short: 'DCQ' },
  { value: 'multiple_choice', label: 'Multiple Choice (1+ Correct)', short: 'MCQ' },
  { value: 'integer', label: 'Integer Type', short: 'INT' },
  { value: 'numerical', label: 'Numerical / Decimal', short: 'NUM' },
  { value: 'matrix_match', label: 'Matrix / List Match', short: 'MAT' },
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export interface ManualTestSavePayload {
  editingId?: string;
  title: string;
  category: 'jee_replica' | 'pyq_sheet';
  subject: SubjectKey;
  chapterId?: string;
  chapterName?: string;
  mockTarget: 'yearwise' | 'series';
  exam: 'jee_main' | 'jee_advanced';
  year: number;
  shift: string;
  seriesName: string;
  scheduledDate: string;
  notes?: string;
  durationMin: number;
  markingPos: number;
  markingNeg: number;
  maxMarks: number;
  questions: TestQuestion[];
  pdfFileId?: string;
  pdfFileName?: string;
  launchImmediately: boolean;
}

export interface ManualTestInitialData {
  id: string;
  title: string;
  category?: 'jee_replica' | 'pyq_sheet';
  subject?: SubjectKey;
  chapterId?: string;
  mockTarget?: 'yearwise' | 'series';
  exam?: 'jee_main' | 'jee_advanced';
  year?: number;
  shift?: string;
  seriesName?: string;
  scheduledDate?: string;
  notes?: string;
  durationMin: number;
  markingPos?: number;
  markingNeg?: number;
  maxMarks?: number;
  questions: TestQuestion[];
  pdfFileId?: string;
  pdfFileName?: string;
}

interface ManualTestBuilderModalProps {
  mode: 'practice' | 'full_mock';
  defaultCategory?: 'jee_replica' | 'pyq_sheet';
  defaultSubject?: SubjectKey;
  defaultMockTarget?: 'yearwise' | 'series';
  defaultExam?: 'jee_main' | 'jee_advanced';
  chapters: SyllabusChapterDef[];
  initialData?: ManualTestInitialData | null;
  onSave: (payload: ManualTestSavePayload) => void;
  onClose: () => void;
}

function createBlankQuestion(
  qNo: number,
  subject: SubjectKey,
  marksPos: number,
  marksNeg: number,
  type: QuestionType = 'single_choice'
): TestQuestion {
  const isMcq = type === 'single_choice' || type === 'double_choice' || type === 'multiple_choice';
  return {
    id: `mq_${Date.now().toString(36)}_${qNo}_${Math.random().toString(36).slice(2, 6)}`,
    qNo,
    subject,
    type,
    prompt: '',
    options: isMcq ? ['', '', '', ''] : [],
    correctOptionIndex: type === 'single_choice' ? 0 : undefined,
    correctOptionIndices: type === 'double_choice' || type === 'multiple_choice' ? [] : undefined,
    correctInteger: isMcq ? undefined : '',
    answerRaw: type === 'single_choice' ? 'A' : '',
    answerVerified: type === 'single_choice',
    marksPos,
    marksNeg,
    sourceLabel: '',
    solution: '',
  };
}

function isMcqType(t: QuestionType): boolean {
  return t === 'single_choice' || t === 'double_choice' || t === 'multiple_choice';
}

function isQuestionAnswerReady(q: TestQuestion): boolean {
  if (q.type === 'single_choice') {
    return typeof q.correctOptionIndex === 'number' && q.correctOptionIndex >= 0 && q.correctOptionIndex <= 3;
  }
  if (q.type === 'double_choice' || q.type === 'multiple_choice') {
    return Array.isArray(q.correctOptionIndices) && q.correctOptionIndices.length > 0;
  }
  return Boolean((q.correctInteger || '').trim());
}

export const ManualTestBuilderModal: React.FC<ManualTestBuilderModalProps> = ({
  mode,
  defaultCategory = 'jee_replica',
  defaultSubject = 'Physics',
  defaultMockTarget = 'yearwise',
  defaultExam = 'jee_main',
  chapters,
  initialData = null,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState(initialData?.title || '');
  const [category, setCategory] = useState<'jee_replica' | 'pyq_sheet'>(
    initialData?.category || defaultCategory
  );
  const [subject, setSubject] = useState<SubjectKey>(initialData?.subject || defaultSubject);
  const [chapterId, setChapterId] = useState<string>(initialData?.chapterId || '');
  const [mockTarget, setMockTarget] = useState<'yearwise' | 'series'>(
    initialData?.mockTarget || defaultMockTarget
  );
  const [exam, setExam] = useState<'jee_main' | 'jee_advanced'>(initialData?.exam || defaultExam);
  const [year, setYear] = useState<number>(initialData?.year || 2026);
  const [shift, setShift] = useState<string>(initialData?.shift || 'Jan Shift 1');
  const [seriesName, setSeriesName] = useState<string>(initialData?.seriesName || 'Coaching Mock Series');
  const [scheduledDate, setScheduledDate] = useState<string>(
    initialData?.scheduledDate || getStudyDayIST()
  );
  const [notes, setNotes] = useState<string>(initialData?.notes || '');
  const [durationMin, setDurationMin] = useState<number>(
    initialData?.durationMin || (mode === 'full_mock' ? 180 : 60)
  );
  const [markingPos, setMarkingPos] = useState<number>(initialData?.markingPos ?? 4);
  const [markingNeg, setMarkingNeg] = useState<number>(initialData?.markingNeg ?? 1);
  const [manualMaxMarks, setManualMaxMarks] = useState<number>(
    initialData?.maxMarks || (mode === 'full_mock' ? 300 : 100)
  );

  // Optional PDF attachment for viewing alongside CBT or standalone reading
  const [existingPdfId, setExistingPdfId] = useState<string | undefined>(initialData?.pdfFileId);
  const [existingPdfName, setExistingPdfName] = useState<string | undefined>(initialData?.pdfFileName);
  const [newPdfFile, setNewPdfFile] = useState<File | null>(null);

  // Manual Questions state
  const [questions, setQuestions] = useState<TestQuestion[]>(() => {
    if (initialData && initialData.questions.length > 0) {
      return initialData.questions.map((q, idx) => ({ ...q, qNo: idx + 1 }));
    }
    return [createBlankQuestion(1, initialData?.subject || defaultSubject, 4, 1, 'single_choice')];
  });
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  // Editor vs Bulk Answer-Key / OMR Quick Builder tab
  const [builderTab, setBuilderTab] = useState<'editor' | 'bulk_key'>('editor');
  const [bulkKeyText, setBulkKeyText] = useState('');
  const [bulkAutoPcmSplit, setBulkAutoPcmSplit] = useState(mode === 'full_mock');
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const subjectChapters = useMemo(
    () => chapters.filter((c) => c.subject === subject),
    [chapters, subject]
  );

  const activeQ = questions[selectedIdx] || questions[0] || null;

  const computedMaxMarks = useMemo(() => {
    if (questions.length === 0) return manualMaxMarks;
    return questions.reduce((sum, q) => sum + Math.max(1, Number(q.marksPos) || markingPos), 0);
  }, [questions, manualMaxMarks, markingPos]);

  const answeredCount = useMemo(
    () => questions.filter((q) => isQuestionAnswerReady(q)).length,
    [questions]
  );

  const updateQuestionAt = (idx: number, patch: Partial<TestQuestion>) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== idx) return q;
        const merged: TestQuestion = { ...q, ...patch };
        merged.answerVerified = isQuestionAnswerReady(merged);
        return merged;
      })
    );
  };

  const handleChangeQuestionType = (idx: number, nextType: QuestionType) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== idx) return q;
        const nextIsMcq = isMcqType(nextType);
        const options = nextIsMcq
          ? q.options && q.options.length === 4
            ? q.options
            : ['', '', '', '']
          : [];
        const updated: TestQuestion = {
          ...q,
          type: nextType,
          options,
          correctOptionIndex: nextType === 'single_choice' ? (q.correctOptionIndex ?? 0) : undefined,
          correctOptionIndices:
            nextType === 'double_choice' || nextType === 'multiple_choice'
              ? q.correctOptionIndices && q.correctOptionIndices.length > 0
                ? q.correctOptionIndices
                : [0]
              : undefined,
          correctInteger: nextIsMcq ? undefined : q.correctInteger || '',
          answerRaw:
            nextType === 'single_choice'
              ? OPTION_LETTERS[q.correctOptionIndex ?? 0] || 'A'
              : nextType === 'double_choice' || nextType === 'multiple_choice'
              ? (q.correctOptionIndices && q.correctOptionIndices.length > 0
                  ? q.correctOptionIndices
                  : [0]
                )
                  .map((n) => OPTION_LETTERS[n])
                  .join(',')
              : q.correctInteger || '',
        };
        updated.answerVerified = isQuestionAnswerReady(updated);
        return updated;
      })
    );
  };

  const handleToggleMultiOption = (idx: number, optIdx: number) => {
    const q = questions[idx];
    if (!q) return;
    if (q.type === 'single_choice') {
      updateQuestionAt(idx, {
        correctOptionIndex: optIdx,
        answerRaw: OPTION_LETTERS[optIdx],
      });
      return;
    }
    const existing = new Set(q.correctOptionIndices || []);
    if (existing.has(optIdx)) {
      existing.delete(optIdx);
    } else {
      existing.add(optIdx);
    }
    const sorted = Array.from(existing).sort((a, b) => a - b);
    updateQuestionAt(idx, {
      correctOptionIndices: sorted,
      answerRaw: sorted.map((n) => OPTION_LETTERS[n]).join(','),
    });
  };

  const handleAddQuestion = (count = 1) => {
    const baseLen = questions.length;
    const defaultQSub = activeQ?.subject || subject;
    const defaultQType = activeQ?.type || 'single_choice';
    const added: TestQuestion[] = [];
    for (let k = 0; k < count; k++) {
      added.push(
        createBlankQuestion(baseLen + k + 1, defaultQSub, markingPos, markingNeg, defaultQType)
      );
    }
    setQuestions((prev) => [...prev, ...added]);
    setSelectedIdx(baseLen);
  };

  const handleDuplicateQuestion = (idx: number) => {
    const src = questions[idx];
    if (!src) return;
    const clone: TestQuestion = {
      ...src,
      id: `mq_${Date.now().toString(36)}_dup_${Math.random().toString(36).slice(2, 6)}`,
      options: [...(src.options || [])],
      correctOptionIndices: src.correctOptionIndices ? [...src.correctOptionIndices] : undefined,
    };
    const next = [...questions];
    next.splice(idx + 1, 0, clone);
    const renumbered = next.map((q, i) => ({ ...q, qNo: i + 1 }));
    setQuestions(renumbered);
    setSelectedIdx(idx + 1);
  };

  const handleDeleteQuestion = (idx: number) => {
    if (questions.length <= 1) {
      setQuestions([createBlankQuestion(1, subject, markingPos, markingNeg, 'single_choice')]);
      setSelectedIdx(0);
      return;
    }
    const next = questions.filter((_, i) => i !== idx).map((q, i) => ({ ...q, qNo: i + 1 }));
    setQuestions(next);
    setSelectedIdx(Math.max(0, Math.min(idx, next.length - 1)));
  };

  const handleUploadDiagram = (idx: number, file: File | null) => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('Diagram image must be under 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateQuestionAt(idx, {
          diagramDataUrl: reader.result,
          diagramCaption: file.name.replace(/\.[^.]+$/, ''),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateFromBulkKey = () => {
    setBulkFeedback(null);
    const raw = bulkKeyText.trim();
    if (!raw) {
      setBulkFeedback('Paste answer key entries first, e.g. "1. A  2. C  3. B  4. 42  5. A,C".');
      return;
    }

    // Parse pairs like "1. A", "2) B,C", "3: 42", "4 - 1.25", or space/newline separated tokens
    const pairRegex = /(\d{1,3})\s*[.):\-–]\s*([A-Za-z0-9.,\-\s]+?)(?=(?:\s+\d{1,3}\s*[.):\-–])|[\n;]|$)/g;
    const parsedEntries: Array<{ qNo: number; token: string }> = [];
    let match: RegExpExecArray | null;
    while ((match = pairRegex.exec(raw)) !== null) {
      const qNo = Number(match[1]);
      const token = match[2].trim().replace(/,$/, '');
      if (qNo > 0 && qNo <= 200 && token) {
        parsedEntries.push({ qNo, token });
      }
    }

    // Fallback: if user pasted pure list without question numbers (e.g. "A B C D 42 A,C")
    if (parsedEntries.length === 0) {
      const tokens = raw
        .split(/[\n;\t]+/)
        .flatMap((line) => (line.includes(',') && !/^[A-D](\s*,\s*[A-D])+$/i.test(line.trim()) ? line.split(',') : [line]))
        .map((t) => t.trim())
        .filter(Boolean);
      tokens.forEach((tok, idx) => {
        parsedEntries.push({ qNo: idx + 1, token: tok });
      });
    }

    if (parsedEntries.length === 0) {
      setBulkFeedback('Could not detect any answers. Format example: 1. A  2. B  3. 42  4. A,C');
      return;
    }

    const totalCount = parsedEntries.length;
    const generated: TestQuestion[] = parsedEntries.map((entry, idx) => {
      const qNo = idx + 1;
      const parsed = parseAnswerKeyToken(entry.token, false);
      let qSub: SubjectKey = subject;
      if (mode === 'full_mock' && bulkAutoPcmSplit) {
        const third = Math.ceil(totalCount / 3);
        if (idx < third) qSub = 'Physics';
        else if (idx < third * 2) qSub = 'PC';
        else qSub = 'Maths';
      }
      const isMcq = isMcqType(parsed.inferredType);
      return {
        id: `mq_bulk_${Date.now().toString(36)}_${qNo}_${Math.random().toString(36).slice(2, 5)}`,
        qNo,
        subject: qSub,
        type: parsed.inferredType,
        prompt: `Question ${qNo} (Refer to attached PDF / question sheet)`,
        options: isMcq ? ['Option A', 'Option B', 'Option C', 'Option D'] : [],
        correctOptionIndex: parsed.correctOptionIndex,
        correctOptionIndices: parsed.correctOptionIndices,
        correctInteger: parsed.correctInteger,
        answerRaw: entry.token,
        answerVerified: true,
        marksPos: markingPos,
        marksNeg: parsed.inferredType === 'integer' || parsed.inferredType === 'numerical' ? 0 : markingNeg,
        sourceLabel: '',
        solution: '',
      };
    });

    setQuestions(generated);
    setSelectedIdx(0);
    setBuilderTab('editor');
    setBulkFeedback(`Generated ${generated.length} CBT questions with verified answer keys.`);
  };

  const handleSaveInternal = async (launchImmediately: boolean) => {
    setErrorMsg(null);
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Please enter a test title before saving.');
      return;
    }

    // Filter out totally empty blank starter question ONLY if user attached a PDF in full_mock mode and wants PDF-only
    const nonEmptyQuestions = questions.filter((q) => {
      const hasPrompt = q.prompt.trim().length > 0;
      const hasOptText = (q.options || []).some((o) => o.trim().length > 0);
      const hasDiagram = Boolean(q.diagramDataUrl);
      const hasNumAns = !isMcqType(q.type) && Boolean((q.correctInteger || '').trim());
      return hasPrompt || hasOptText || hasDiagram || hasNumAns;
    });

    if (launchImmediately && nonEmptyQuestions.length === 0) {
      setErrorMsg('Add at least 1 question (or generate an OMR answer key sheet) to start the JEE CBT simulator.');
      return;
    }
    if (mode === 'practice' && nonEmptyQuestions.length === 0 && !newPdfFile && !existingPdfId) {
      setErrorMsg('Add at least 1 question (or attach a PDF / generate an answer key sheet) before saving.');
      return;
    }

    setSaving(true);
    try {
      let pdfFileId = existingPdfId;
      let pdfFileName = existingPdfName;
      if (newPdfFile) {
        pdfFileId = `manual_pdf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        await saveBlob(pdfFileId, newPdfFile);
        pdfFileName = newPdfFile.name;
      }

      const finalQuestions: TestQuestion[] = nonEmptyQuestions.map((q, idx) => {
        const isMcq = isMcqType(q.type);
        const prompt = q.prompt.trim() || `Question ${idx + 1}`;
        const options = isMcq
          ? OPTION_LETTERS.map((ltr, i) => (q.options?.[i] || '').trim() || `Option ${ltr}`)
          : [];
        return {
          ...q,
          qNo: idx + 1,
          prompt,
          options,
          subject: mode === 'practice' ? subject : q.subject || subject,
          marksPos: Number(q.marksPos) || markingPos,
          marksNeg: Number.isFinite(Number(q.marksNeg)) ? Number(q.marksNeg) : markingNeg,
          answerVerified: isQuestionAnswerReady(q),
        };
      });

      const finalMaxMarks =
        finalQuestions.length > 0
          ? finalQuestions.reduce((s, q) => s + Math.max(1, q.marksPos || markingPos), 0)
          : Math.max(1, manualMaxMarks);

      const chObj = subjectChapters.find((c) => c.id === chapterId);

      onSave({
        editingId: initialData?.id,
        title: cleanTitle,
        category,
        subject,
        chapterId: chObj?.id,
        chapterName: chObj?.name,
        mockTarget,
        exam,
        year,
        shift: shift.trim() || 'Shift 1',
        seriesName: seriesName.trim() || 'Coaching Mock Series',
        scheduledDate,
        notes: notes.trim() || undefined,
        durationMin: Math.max(5, durationMin || 60),
        markingPos,
        markingNeg,
        maxMarks: finalMaxMarks,
        questions: finalQuestions,
        pdfFileId,
        pdfFileName,
        launchImmediately,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-5xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[94vh] flex flex-col overflow-hidden text-xs">
        {/* HEADER */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/40 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#3555e8] text-white flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-[15px] font-extrabold text-slate-900 dark:text-white truncate">
                {initialData
                  ? `Edit Manual ${mode === 'full_mock' ? 'JEE Mock Test' : 'Practice Test'}`
                  : mode === 'full_mock'
                  ? 'Add JEE Mock Test Manually'
                  : 'Add Practice Test Manually'}
              </h3>
              <p className="text-[11px] text-slate-500">
                100% manual &amp; offline · Supports SCQ, DCQ, MCQ, Integer, Numerical, Matrix Match, Diagrams &amp; Answer-Key OMR Mode
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* SECTION 1: TEST METADATA */}
          <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-6">
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Test Title *
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    mode === 'full_mock'
                      ? 'e.g., JEE Main 2025 Jan 24 Shift 1 / Allen Score FT-04'
                      : 'e.g., Rotational Motion JEE Replica #1'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-slate-900 dark:text-white"
                />
              </div>

              {mode === 'practice' ? (
                <>
                  <div className="sm:col-span-3">
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Section
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as 'jee_replica' | 'pyq_sheet')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="jee_replica">JEE Replica</option>
                      <option value="pyq_sheet">PYQ Practice Sheet</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Subject
                    </label>
                    <select
                      value={subject}
                      onChange={(e) => {
                        const nextSub = e.target.value as SubjectKey;
                        setSubject(nextSub);
                        setChapterId('');
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {SUBJECTS.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div className="sm:col-span-3">
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Save Under
                    </label>
                    <select
                      value={mockTarget}
                      onChange={(e) => setMockTarget(e.target.value as 'yearwise' | 'series')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="yearwise">Year-Wise Paper</option>
                      <option value="series">Mock Test Series</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Exam Track
                    </label>
                    <select
                      value={exam}
                      onChange={(e) => setExam(e.target.value as 'jee_main' | 'jee_advanced')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="jee_main">JEE Main</option>
                      <option value="jee_advanced">JEE Advanced</option>
                    </select>
                  </div>
                </>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
              {mode === 'practice' ? (
                <div className="col-span-2 sm:col-span-4">
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Linked Chapter (86 Syllabus)
                  </label>
                  <select
                    value={chapterId}
                    onChange={(e) => setChapterId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="">General / Multi-Chapter</option>
                    {subjectChapters.map((c) => (
                      <option key={c.id} value={c.id}>
                        #{c.order} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : mockTarget === 'yearwise' ? (
                <>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Year
                    </label>
                    <input
                      type="number"
                      min={1979}
                      max={2027}
                      value={year}
                      onChange={(e) => setYear(Number(e.target.value) || 2026)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Shift / Paper
                    </label>
                    <input
                      value={shift}
                      onChange={(e) => setShift(e.target.value)}
                      placeholder="Jan Shift 1"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Series Name
                    </label>
                    <input
                      value={seriesName}
                      onChange={(e) => setSeriesName(e.target.value)}
                      placeholder="Allen / FIITJEE / QFT"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Test Date
                    </label>
                    <input
                      type="date"
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                </>
              )}

              <div className="col-span-1 sm:col-span-2">
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Duration (min)
                </label>
                <input
                  type="number"
                  min={5}
                  value={durationMin}
                  onChange={(e) => setDurationMin(Math.max(5, Number(e.target.value) || 60))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <div className="col-span-1 sm:col-span-2">
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Default + / -
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    value={markingPos}
                    onChange={(e) => setMarkingPos(Math.max(1, Number(e.target.value) || 4))}
                    className="w-1/2 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-center"
                    title="Positive marks"
                  />
                  <input
                    type="number"
                    min={0}
                    value={markingNeg}
                    onChange={(e) => setMarkingNeg(Math.max(0, Number(e.target.value) || 0))}
                    className="w-1/2 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-center"
                    title="Negative marks"
                  />
                </div>
              </div>
              <div className="col-span-2 sm:col-span-4">
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Optional Reference PDF (opens inside CBT &amp; 1000-pg Reader)
                </label>
                <div className="flex items-center gap-1.5">
                  <label className="flex-1 px-3 py-2 rounded-xl border border-dashed border-blue-300 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20 text-[#3555e8] font-semibold cursor-pointer truncate flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {newPdfFile
                        ? newPdfFile.name
                        : existingPdfName
                        ? existingPdfName
                        : 'Attach Question PDF (optional)'}
                    </span>
                    <input
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={(e) => setNewPdfFile(e.target.files?.[0] || null)}
                    />
                  </label>
                  {(newPdfFile || existingPdfId) && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewPdfFile(null);
                        setExistingPdfId(undefined);
                        setExistingPdfName(undefined);
                      }}
                      title="Remove PDF"
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {mode === 'full_mock' && mockTarget === 'series' && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-9">
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Syllabus scope or series notes (optional)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div className="sm:col-span-3 flex items-center gap-2">
                  <label className="text-slate-500 font-semibold whitespace-nowrap">Max Marks:</label>
                  <input
                    type="number"
                    min={1}
                    value={questions.length > 0 ? computedMaxMarks : manualMaxMarks}
                    disabled={questions.length > 0}
                    onChange={(e) => setManualMaxMarks(Math.max(1, Number(e.target.value) || 300))}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono disabled:opacity-60"
                  />
                </div>
              </div>
            )}
          </div>

          {/* SECTION 2: MANUAL MODE SWITCHER */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setBuilderTab('editor')}
                className={`px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 transition-all ${
                  builderTab === 'editor'
                    ? 'bg-[#3555e8] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Question-by-Question Editor ({questions.length})
              </button>
              <button
                type="button"
                onClick={() => setBuilderTab('bulk_key')}
                className={`px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 transition-all ${
                  builderTab === 'bulk_key'
                    ? 'bg-[#3555e8] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                Quick Answer-Key / OMR Sheet
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-mono font-bold">
                {answeredCount}/{questions.length} answers set
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#3555e8] font-mono font-bold">
                Total: {computedMaxMarks} marks
              </span>
            </div>
          </div>

          {builderTab === 'bulk_key' ? (
            /* QUICK BULK ANSWER-KEY / OMR GENERATOR */
            <div className="p-4 rounded-2xl border border-blue-200/80 dark:border-blue-900 bg-blue-50/30 dark:bg-blue-950/20 space-y-3">
              <div>
                <h4 className="text-[13px] font-bold text-slate-900 dark:text-white">
                  Quick Answer-Key / OMR CBT Generator (Zero Typing)
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Attach your PDF above, paste the answer key below, and generate numbered CBT questions instantly. You can open the PDF inside the CBT runner and mark answers with full JEE negative-marking &amp; analytics!
                </p>
              </div>
              <textarea
                rows={5}
                value={bulkKeyText}
                onChange={(e) => setBulkKeyText(e.target.value)}
                placeholder={'Example:\n1. A  2. C  3. B  4. D  5. A,C\n6. 42  7. 2.50  8. A,B,D  9. B  10. 0'}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                {mode === 'full_mock' ? (
                  <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bulkAutoPcmSplit}
                      onChange={(e) => setBulkAutoPcmSplit(e.target.checked)}
                      className="rounded border-slate-300 text-[#3555e8]"
                    />
                    Auto-tag equal thirds as Physics / Chemistry (PC) / Mathematics
                  </label>
                ) : (
                  <span className="text-[11px] text-slate-500">
                    Supports SCQ (A), DCQ (A,C), MCQ (A,B,D), Integer (42), Decimal (2.5), Matrix (A-p, B-q)
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleGenerateFromBulkKey}
                  className="px-4 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white font-bold inline-flex items-center gap-1.5"
                >
                  <ListChecks className="w-4 h-4" />
                  Generate CBT Questions from Answer Key
                </button>
              </div>
              {bulkFeedback && (
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 text-slate-700 dark:text-slate-200 font-semibold">
                  {bulkFeedback}
                </div>
              )}
            </div>
          ) : (
            /* QUESTION-BY-QUESTION MANUAL EDITOR */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left Question List Palette */}
              <div className="lg:col-span-4 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 space-y-2.5 bg-slate-50/40 dark:bg-slate-800/20 flex flex-col max-h-[430px]">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Questions ({questions.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleAddQuestion(1)}
                      className="px-2.5 py-1 rounded-lg bg-[#3555e8] hover:bg-[#2a47d6] text-white font-bold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add Q
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddQuestion(5)}
                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-50"
                      title="Add 5 blank questions"
                    >
                      +5
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                  {questions.map((q, idx) => {
                    const ready = isQuestionAnswerReady(q);
                    const typeShort = QUESTION_TYPES.find((t) => t.value === q.type)?.short || 'SCQ';
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setSelectedIdx(idx)}
                        className={`w-full text-left px-3 py-2 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                          selectedIdx === idx
                            ? 'bg-blue-50 dark:bg-blue-950/50 border-[#3555e8] text-slate-900 dark:text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-extrabold text-[#3555e8]">Q{idx + 1}</span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[9.5px] font-mono font-bold text-slate-600 dark:text-slate-300">
                              {typeShort}
                            </span>
                            {mode === 'full_mock' && (
                              <span className="text-[10px] text-slate-400 font-semibold">{q.subject}</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {q.prompt.trim() || 'Click to enter question...'}
                          </div>
                        </div>
                        {ready ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" title="Set answer key" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Active Question Editor */}
              {activeQ && (
                <div className="lg:col-span-8 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3 bg-white dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-[#3555e8] text-white font-mono font-extrabold">
                        Question {selectedIdx + 1}
                      </span>
                      <select
                        value={activeQ.type}
                        onChange={(e) =>
                          handleChangeQuestionType(selectedIdx, e.target.value as QuestionType)
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                      >
                        {QUESTION_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                      {mode === 'full_mock' && (
                        <select
                          value={activeQ.subject}
                          onChange={(e) =>
                            updateQuestionAt(selectedIdx, { subject: e.target.value as SubjectKey })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                        >
                          {SUBJECTS.map((s) => (
                            <option key={s.key} value={s.key}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDuplicateQuestion(selectedIdx)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold inline-flex items-center gap-1 hover:bg-slate-50"
                      >
                        <Copy className="w-3 h-3" /> Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(selectedIdx)}
                        className="px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 font-semibold inline-flex items-center gap-1 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </div>
                  </div>

                  {/* Question Statement */}
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Question Statement (supports inline $LaTeX$ formulas, e.g. $F = ma$)
                    </label>
                    <textarea
                      rows={3}
                      value={activeQ.prompt}
                      onChange={(e) => updateQuestionAt(selectedIdx, { prompt: e.target.value })}
                      placeholder="Type or paste the exact question text here..."
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white"
                    />
                  </div>

                  {/* Optional Diagram Image */}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer inline-flex items-center gap-1.5 hover:border-[#3555e8]">
                      <ImageIcon className="w-3.5 h-3.5 text-[#3555e8]" />
                      {activeQ.diagramDataUrl ? 'Replace Diagram Image' : 'Attach Diagram / Figure Image'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUploadDiagram(selectedIdx, e.target.files?.[0] || null)}
                      />
                    </label>
                    {activeQ.diagramDataUrl && (
                      <div className="flex items-center gap-2">
                        <img
                          src={activeQ.diagramDataUrl}
                          alt="Question diagram"
                          className="h-12 rounded-lg border border-slate-200 object-contain bg-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateQuestionAt(selectedIdx, { diagramDataUrl: undefined, diagramCaption: undefined })
                          }
                          className="text-rose-600 font-semibold hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Options or Numerical Answer Key */}
                  {isMcqType(activeQ.type) ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="font-semibold text-slate-600 dark:text-slate-300">
                          Options (click letter button to mark correct answer{activeQ.type !== 'single_choice' ? 's' : ''})
                        </label>
                        <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          Correct:{' '}
                          {activeQ.type === 'single_choice'
                            ? OPTION_LETTERS[activeQ.correctOptionIndex ?? 0] || 'None'
                            : (activeQ.correctOptionIndices || []).map((i) => OPTION_LETTERS[i]).join(', ') || 'Select'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {OPTION_LETTERS.map((ltr, optIdx) => {
                          const isSelected =
                            activeQ.type === 'single_choice'
                              ? activeQ.correctOptionIndex === optIdx
                              : (activeQ.correctOptionIndices || []).includes(optIdx);
                          return (
                            <div
                              key={ltr}
                              className={`flex items-center gap-2 p-1.5 rounded-xl border ${
                                isSelected
                                  ? 'border-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleToggleMultiOption(selectedIdx, optIdx)}
                                className={`w-7 h-7 rounded-lg font-mono font-extrabold flex items-center justify-center shrink-0 transition-all ${
                                  isSelected
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                }`}
                                title={`Mark option ${ltr} as correct`}
                              >
                                {isSelected ? <Check className="w-3.5 h-3.5" /> : ltr}
                              </button>
                              <input
                                value={activeQ.options?.[optIdx] || ''}
                                onChange={(e) => {
                                  const nextOpts = [...(activeQ.options || ['', '', '', ''])];
                                  while (nextOpts.length < 4) nextOpts.push('');
                                  nextOpts[optIdx] = e.target.value;
                                  updateQuestionAt(selectedIdx, { options: nextOpts });
                                }}
                                placeholder={`Option ${ltr} text`}
                                className="flex-1 bg-transparent px-1 py-1 outline-none text-slate-900 dark:text-white"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Official Correct Answer *
                      </label>
                      <input
                        value={activeQ.correctInteger || ''}
                        onChange={(e) =>
                          updateQuestionAt(selectedIdx, {
                            correctInteger: e.target.value,
                            answerRaw: e.target.value,
                          })
                        }
                        placeholder={
                          activeQ.type === 'integer'
                            ? 'e.g., 42'
                            : activeQ.type === 'numerical'
                            ? 'e.g., 2.50 or 1.20 to 1.25'
                            : 'e.g., A-p, B-q, C-r, D-s'
                        }
                        className="w-full px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/20 font-mono font-bold text-slate-900 dark:text-white"
                      />
                    </div>
                  )}

                  {/* Per-question Marks, Source Tag & Solution */}
                  <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 pt-1">
                    <div className="col-span-1 sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">+Marks</label>
                      <input
                        type="number"
                        min={1}
                        value={activeQ.marksPos ?? markingPos}
                        onChange={(e) =>
                          updateQuestionAt(selectedIdx, { marksPos: Math.max(1, Number(e.target.value) || 4) })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">-Marks</label>
                      <input
                        type="number"
                        min={0}
                        value={activeQ.marksNeg ?? markingNeg}
                        onChange={(e) =>
                          updateQuestionAt(selectedIdx, { marksNeg: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Source Tag</label>
                      <input
                        value={activeQ.sourceLabel || ''}
                        onChange={(e) => updateQuestionAt(selectedIdx, { sourceLabel: e.target.value })}
                        placeholder="e.g., JEE Main 2024"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-5">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Solution / Explanation (optional)
                      </label>
                      <input
                        value={activeQ.solution || ''}
                        onChange={(e) => updateQuestionAt(selectedIdx, { solution: e.target.value })}
                        placeholder="Short hint or formula shown during review"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold">
              {errorMsg}
            </div>
          )}
        </div>

        {/* FOOTER ACTIONS */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold"
          >
            Cancel
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveInternal(false)}
              className="px-4 py-2 rounded-xl border border-[#3555e8] bg-white dark:bg-slate-900 text-[#3555e8] hover:bg-blue-50 font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {initialData ? 'Save Changes' : 'Save Test'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveInternal(true)}
              className="px-4 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              Save &amp; Start JEE CBT
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
