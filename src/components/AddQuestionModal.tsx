import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Globe, Image as ImageIcon, Plus, X } from 'lucide-react';
import { computeQuestionHash, mapSubjectKeyToPracticeSubject } from '../lib/practiceQuestionBank';
import { StudentId, SyllabusChapterDef } from '../types';
import {
  PracticeSubject,
  QuestionDifficulty,
  UnifiedQuestion,
  UnifiedQuestionType,
} from '../types/practiceEngine';
import { MathText } from './MathText';

interface AddQuestionModalProps {
  mode: 'manual' | 'online_free';
  studentId: StudentId;
  studentChapters: SyllabusChapterDef[];
  existingHashes: Set<string>;
  onSave: (q: UnifiedQuestion) => void;
  onClose: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AddQuestionModal: React.FC<AddQuestionModalProps> = ({
  mode,
  studentId,
  studentChapters,
  existingHashes,
  onSave,
  onClose,
  onToast,
}) => {
  const [subject, setSubject] = useState<PracticeSubject>('Physics');
  const [chapterId, setChapterId] = useState<string>('');
  const [topic, setTopic] = useState('');
  const [examLevel, setExamLevel] = useState<'jee_main' | 'jee_advanced' | 'both'>('both');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>('Medium');
  const [qType, setQType] = useState<UnifiedQuestionType>('single_correct_mcq');

  const [questionText, setQuestionText] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctOpt, setCorrectOpt] = useState<1 | 2 | 3 | 4>(1);
  const [correctMulti, setCorrectMulti] = useState<number[]>([1]);
  const [correctInteger, setCorrectInteger] = useState('');
  const [solution, setSolution] = useState('');
  const [concept, setConcept] = useState('');
  const [diagramDataUrl, setDiagramDataUrl] = useState<string | undefined>(undefined);

  // Source attribution & legal permission (for Source D Online Free & Source E Manual)
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceDetails, setSourceDetails] = useState(
    mode === 'online_free' ? 'Open Educational Resource (NCERT / OpenStax / NTA)' : 'My Private Question Bank'
  );
  const [reusePermitted, setReusePermitted] = useState<boolean>(mode === 'manual');
  const [licenseNote, setLicenseNote] = useState('CC-BY / Public Educational Resource');

  const chaptersForSubject = useMemo(
    () => studentChapters.filter((c) => mapSubjectKeyToPracticeSubject(c.subject) === subject),
    [studentChapters, subject]
  );

  const selectedChapter = useMemo(
    () => chaptersForSubject.find((c) => c.id === chapterId) || chaptersForSubject[0],
    [chaptersForSubject, chapterId]
  );

  const liveHash = useMemo(() => computeQuestionHash(questionText), [questionText]);
  const isDuplicate = questionText.trim().length >= 12 && existingHashes.has(liveHash);

  const handleDiagramUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      onToast('Diagram image must be under 4 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setDiagramDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const isLinkOnly = mode === 'online_free' && !reusePermitted;
    if (isLinkOnly) {
      if (!sourceUrl.trim()) {
        onToast('Enter the original website URL for a link-only reference.', 'error');
        return;
      }
    } else {
      if (questionText.trim().length < 6) {
        onToast('Enter a valid question statement.', 'error');
        return;
      }
      if (isDuplicate) {
        onToast('Duplicate question detected — this question already exists in your bank.', 'error');
        return;
      }
      if (qType === 'integer_type' && !correctInteger.trim()) {
        onToast('Enter the correct numerical/integer answer.', 'error');
        return;
      }
      if (qType === 'multiple_correct_mcq' && correctMulti.length === 0) {
        onToast('Select at least one correct option for Multiple Correct MCQ.', 'error');
        return;
      }
    }

    const ch = selectedChapter;
    const q: UnifiedQuestion = {
      id: `${mode}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      dedupeHash: isLinkOnly ? computeQuestionHash(sourceUrl + sourceDetails) : liveHash,
      source: mode === 'online_free' ? 'online_free' : 'manual',
      sourceId: mode === 'online_free' ? 'online_free_bank' : `manual_${studentId}`,
      sourceLabel: sourceDetails.trim() || (mode === 'online_free' ? 'Verified Free Web Resource' : 'Manual Bank'),
      sourceUrl: sourceUrl.trim() || undefined,
      linkOnly: isLinkOnly,
      licenseNote: mode === 'online_free' ? licenseNote.trim() : undefined,
      examLevel,
      subject,
      subSubject: ch?.subject,
      chapterId: ch?.id,
      chapterName: ch?.name || `Full Syllabus (${subject})`,
      hasVerifiedChapter: Boolean(ch),
      topic: topic.trim() || undefined,
      difficulty,
      type: qType,
      questionText: isLinkOnly
        ? `${sourceDetails.trim() || 'External Practice Question'} — ${ch?.name || subject}${topic ? ` (${topic})` : ''}`
        : questionText.trim(),
      diagramDataUrl: isLinkOnly ? undefined : diagramDataUrl,
      options:
        !isLinkOnly && qType !== 'integer_type'
          ? [
              { label: 'A', optionNumber: 1, text: optA.trim() || 'Option A' },
              { label: 'B', optionNumber: 2, text: optB.trim() || 'Option B' },
              { label: 'C', optionNumber: 3, text: optC.trim() || 'Option C' },
              { label: 'D', optionNumber: 4, text: optD.trim() || 'Option D' },
            ]
          : undefined,
      correctOption: !isLinkOnly && qType === 'single_correct_mcq' ? correctOpt : undefined,
      correctOptions: !isLinkOnly && qType === 'multiple_correct_mcq' ? correctMulti : undefined,
      correctInteger: !isLinkOnly && qType === 'integer_type' ? correctInteger.trim() : undefined,
      answerVerified: !isLinkOnly,
      solution: isLinkOnly ? undefined : solution.trim() || undefined,
      concept: concept.trim() || undefined,
      isPrivate: mode === 'manual',
      createdBy: studentId,
      createdAt: new Date().toISOString(),
    };

    onSave(q);
    onToast(
      isLinkOnly
        ? 'Saved as a verified Link-Only external reference (respecting copyright).'
        : 'Question saved to your question bank!',
      'success'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/60 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-2">
              {mode === 'online_free' ? <Globe className="w-4 h-4 text-[#3555e8]" /> : <Plus className="w-4 h-4 text-[#3555e8]" />}
              {mode === 'online_free'
                ? 'Import from Free Online Educational Source'
                : 'Add Question to Private Question Bank'}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {mode === 'online_free'
                ? 'Store full text only where reuse is legally permitted; otherwise save as a Link-Only reference.'
                : 'Stored privately for your account. Supports KaTeX ($...$), diagrams, MCQ & Numerical.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Source D Copyright / Permission Gate */}
          {mode === 'online_free' && (
            <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 space-y-2">
              <div className="font-bold text-slate-900 dark:text-white">
                Content Reuse &amp; Attribution Check
              </div>
              <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
                  <input
                    type="radio"
                    checked={reusePermitted}
                    onChange={() => setReusePermitted(true)}
                  />
                  Open License / Reuse Legally Permitted (Store Question)
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
                  <input
                    type="radio"
                    checked={!reusePermitted}
                    onChange={() => setReusePermitted(false)}
                  />
                  Copying Not Permitted (Save Link-Only Reference)
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <input
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="Original Website URL (https://...)"
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  value={licenseNote}
                  onChange={(e) => setLicenseNote(e.target.value)}
                  placeholder="License / Attribution (e.g. CC-BY 4.0, NCERT)"
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>
          )}

          {/* Metadata Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Subject</label>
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
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Chapter (App Syllabus)</label>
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
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Topic (Optional)</label>
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                list="add-q-subtopics"
                placeholder="Select or type topic"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <datalist id="add-q-subtopics">
                {(selectedChapter?.defaultSubtopics || []).map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Exam Pattern</label>
              <select
                value={examLevel}
                onChange={(e) => setExamLevel(e.target.value as typeof examLevel)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="both">Both (Main &amp; Advanced)</option>
                <option value="jee_main">JEE Main</option>
                <option value="jee_advanced">JEE Advanced</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Question Type</label>
              <select
                value={qType}
                onChange={(e) => setQType(e.target.value as UnifiedQuestionType)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="single_correct_mcq">Single Correct MCQ</option>
                <option value="multiple_correct_mcq">Multiple Correct MCQ (Adv)</option>
                <option value="integer_type">Numerical / Integer Type</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
                <option value="Untagged">Untagged</option>
              </select>
            </div>
          </div>

          {/* Source Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Source Details</label>
              <input
                value={sourceDetails}
                onChange={(e) => setSourceDetails(e.target.value)}
                placeholder="e.g. Coaching Sheet / HC Verma / NCERT"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            {mode === 'manual' && (
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Original Source URL (Optional)
                </label>
                <input
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            )}
          </div>

          {/* Full Question Fields when not link-only */}
          {(mode === 'manual' || reusePermitted) && (
            <>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Question Statement (KaTeX supported via $...$)
                </label>
                <textarea
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  rows={3}
                  placeholder="Example: A block of mass $m = 2\\text{ kg}$ slides with acceleration $a = 5\\text{ m/s}^2$..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                {isDuplicate && (
                  <div className="mt-1.5 text-rose-600 font-semibold inline-flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Duplicate detected: an identical question is already in your question bank.
                  </div>
                )}
                {questionText.includes('$') && (
                  <div className="mt-1.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <div className="text-[10px] font-bold text-slate-400 mb-1">KaTeX Preview</div>
                    <MathText text={questionText} />
                  </div>
                )}
              </div>

              {/* Diagram Upload */}
              <div className="flex flex-wrap items-center gap-3">
                <label className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold cursor-pointer inline-flex items-center gap-1.5 hover:border-[#3555e8]">
                  <ImageIcon className="w-3.5 h-3.5 text-[#3555e8]" />
                  {diagramDataUrl ? 'Replace Diagram Image' : 'Attach Diagram / Graph'}
                  <input type="file" accept="image/*" onChange={handleDiagramUpload} className="hidden" />
                </label>
                {diagramDataUrl && (
                  <button
                    type="button"
                    onClick={() => setDiagramDataUrl(undefined)}
                    className="text-rose-600 font-semibold"
                  >
                    Remove Image
                  </button>
                )}
              </div>
              {diagramDataUrl && (
                <img
                  src={diagramDataUrl}
                  alt="Attached diagram preview"
                  className="max-h-36 rounded-lg border border-slate-200 object-contain"
                />
              )}

              {/* Options or Numerical Answer */}
              {qType === 'integer_type' ? (
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Correct Numerical / Integer Answer
                  </label>
                  <input
                    value={correctInteger}
                    onChange={(e) => setCorrectInteger(e.target.value)}
                    placeholder="e.g. 42 or 2.5"
                    className="w-full sm:w-56 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono font-bold"
                  />
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[
                      { label: 'A', num: 1 as const, val: optA, set: setOptA },
                      { label: 'B', num: 2 as const, val: optB, set: setOptB },
                      { label: 'C', num: 3 as const, val: optC, set: setOptC },
                      { label: 'D', num: 4 as const, val: optD, set: setOptD },
                    ].map((o) => {
                      const isCorrect =
                        qType === 'multiple_correct_mcq'
                          ? correctMulti.includes(o.num)
                          : correctOpt === o.num;
                      return (
                        <div key={o.label} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (qType === 'multiple_correct_mcq') {
                                setCorrectMulti((prev) =>
                                  prev.includes(o.num) ? prev.filter((x) => x !== o.num) : [...prev, o.num]
                                );
                              } else {
                                setCorrectOpt(o.num);
                              }
                            }}
                            title="Mark as correct option"
                            className={`w-8 h-8 rounded-lg font-mono font-extrabold border shrink-0 flex items-center justify-center ${
                              isCorrect
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white dark:bg-slate-800 text-slate-600 border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {o.label}
                          </button>
                          <input
                            value={o.val}
                            onChange={(e) => o.set(e.target.value)}
                            placeholder={`Option ${o.label} (KaTeX supported)`}
                            className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                    Click option letter(s) A/B/C/D to mark the official correct answer.
                  </div>
                </div>
              )}

              {/* Solution & Concept */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Step-by-Step Solution (Optional)
                  </label>
                  <textarea
                    value={solution}
                    onChange={(e) => setSolution(e.target.value)}
                    rows={2}
                    placeholder="Explanation or key derivation..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Relevant Concept / Formula Tag
                  </label>
                  <textarea
                    value={concept}
                    onChange={(e) => setConcept(e.target.value)}
                    rows={2}
                    placeholder="e.g. Work-Energy Theorem, Gauss Law..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>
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
            type="submit"
            disabled={isDuplicate}
            className="px-4 py-2 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Save to Bank
          </button>
        </div>
      </form>
    </div>
  );
};
