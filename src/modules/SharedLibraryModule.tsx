import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Download,
  ExternalLink,
  FileArchive,
  FileAudio,
  FileCheck2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Folder,
  FolderOpen,
  Grid,
  Link as LinkIcon,
  List,
  Pin,
  Plus,
  RefreshCw,
  Search,
  StickyNote,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PdfBookReader } from '../components/PdfBookReader';
import { useApp } from '../context/AppContext';
import { RANKERS_TEST_SERIES } from '../data/rankers';
import { deleteBlob, getBlob, saveBlob } from '../lib/blobStore';
import { LibraryItem, SubjectKey } from '../types';

const RANKERS_QP_FOLDER = 'rankers_test_series/question_papers';
const RANKERS_SOL_FOLDER = 'rankers_test_series/solutions';

const MAX_UPLOAD_BYTES = 500 * 1024 * 1024; // 500 MB

type FileVisualKind = 'pdf' | 'zip' | 'sheet' | 'image' | 'video' | 'audio' | 'text' | 'doc';

function detectFileKind(fileName?: string, mimeType?: string): FileVisualKind {
  const name = (fileName || '').toLowerCase();
  const mime = (mimeType || '').toLowerCase();
  if (mime.includes('pdf') || name.endsWith('.pdf')) return 'pdf';
  if (
    mime.includes('zip') ||
    mime.includes('compressed') ||
    mime.includes('archive') ||
    /\.(zip|rar|7z|tar|gz|tgz)$/.test(name)
  ) {
    return 'zip';
  }
  if (
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime.includes('csv') ||
    /\.(xlsx|xls|csv|tsv|ods|numbers)$/.test(name)
  ) {
    return 'sheet';
  }
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp|heic)$/.test(name)) return 'image';
  if (mime.startsWith('video/') || /\.(mp4|webm|mov|m4v|mkv|avi)$/.test(name)) return 'video';
  if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/.test(name)) return 'audio';
  if (mime.startsWith('text/') || /\.(txt|md|json|log|xml|yaml|yml)$/.test(name)) return 'text';
  return 'doc';
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface ZipEntryMeta {
  name: string;
  compressedSize: number;
  uncompressedSize: number;
  isDir: boolean;
}

/** Pure-TypeScript ZIP Central Directory reader (zero external dependencies) */
async function inspectZipEntries(blob: Blob): Promise<ZipEntryMeta[]> {
  try {
    // Only inspect up to last 64KB + central directory; for reasonable files (< 60MB) slice tail first
    const tailLen = Math.min(blob.size, 65557);
    const tailBuf = await blob.slice(blob.size - tailLen, blob.size).arrayBuffer();
    const tailView = new DataView(tailBuf);
    let eocdOffset = -1;
    for (let i = tailView.byteLength - 22; i >= 0; i--) {
      if (tailView.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) return [];
    const totalEntries = tailView.getUint16(eocdOffset + 10, true);
    const cdSize = tailView.getUint32(eocdOffset + 12, true);
    const cdOffset = tailView.getUint32(eocdOffset + 16, true);
    if (cdOffset + cdSize > blob.size) return [];

    const cdBuf = await blob.slice(cdOffset, cdOffset + cdSize).arrayBuffer();
    const cdView = new DataView(cdBuf);
    const decoder = new TextDecoder('utf-8', { fatal: false });
    const entries: ZipEntryMeta[] = [];
    let pos = 0;
    for (let i = 0; i < Math.min(totalEntries, 500) && pos + 46 <= cdView.byteLength; i++) {
      if (cdView.getUint32(pos, true) !== 0x02014b50) break;
      const compressedSize = cdView.getUint32(pos + 20, true);
      const uncompressedSize = cdView.getUint32(pos + 24, true);
      const nameLen = cdView.getUint16(pos + 28, true);
      const extraLen = cdView.getUint16(pos + 30, true);
      const commentLen = cdView.getUint16(pos + 32, true);
      const nameBytes = new Uint8Array(cdBuf, pos + 46, nameLen);
      const name = decoder.decode(nameBytes);
      entries.push({
        name,
        compressedSize,
        uncompressedSize,
        isDir: name.endsWith('/'),
      });
      pos += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  } catch {
    return [];
  }
}

function parseDelimitedSheet(text: string, isTsv: boolean): string[][] {
  const sep = isTsv ? '\t' : ',';
  const rows: string[][] = [];
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0).slice(0, 250);
  for (const line of lines) {
    const cells: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === sep && !inQuotes) {
        cells.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    rows.push(cells);
  }
  return rows;
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const SharedLibraryModule: React.FC = () => {
  const {
    state,
    currentStudentId,
    currentStudent,
    addLibraryItem,
    updateLibraryItem,
    deleteLibraryItem,
    showToast,
  } = useApp();

  const myId = currentStudentId || 'riman';
  const myName = currentStudent?.profile.displayName || 'Riman';
  const buddyName = currentStudent?.profile.buddyNickname || 'Study Buddy';

  const [tab, setTab] = useState<'all' | 'note' | 'file' | 'link' | 'pinned'>('all');
  const [subjectFilter, setSubjectFilter] = useState<'All' | SubjectKey | 'General'>('All');
  const [showArchived, setShowArchived] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'both' | 'shared' | 'private'>('both');
  const [uploaderFilter, setUploaderFilter] = useState<'both' | 'riman' | 'annu'>('both');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');
  // Virtual Rankers Test Series folder inside General: null | 'root' | 'question_papers' | 'solutions'
  const [rankersFolderView, setRankersFolderView] = useState<null | 'root' | 'question_papers' | 'solutions'>(null);
  const [loadingAssetId, setLoadingAssetId] = useState<string | null>(null);

  // Modals
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [readerItem, setReaderItem] = useState<{
    item: LibraryItem;
    kind?: FileVisualKind;
    blob?: Blob;
    blobUrl?: string;
    sheetRows?: string[][];
    zipEntries?: ZipEntryMeta[];
    textPreview?: string;
  } | null>(null);

  const [noteForm, setNoteForm] = useState({
    title: '',
    subject: 'Physics' as SubjectKey | 'General',
    scope: 'shared' as 'shared' | 'private',
    content: '',
  });
  const [linkForm, setLinkForm] = useState({
    title: '',
    subject: 'Physics' as SubjectKey | 'General',
    scope: 'shared' as 'shared' | 'private',
    url: '',
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rankersQpInputRef = useRef<HTMLInputElement | null>(null);
  const rankersSolInputRef = useRef<HTMLInputElement | null>(null);

  const builtInRankersQuestionPapers = useMemo<LibraryItem[]>(() => {
    return RANKERS_TEST_SERIES.map((t) => {
      const code = t.testCode || `JRTS-${String(t.paperNumber).padStart(3, '0')}`;
      return {
        id: `builtin_rankers_qp_${t.paperNumber}`,
        studentId: 'riman',
        itemType: 'file',
        scope: 'shared',
        subject: 'General',
        folderPath: RANKERS_QP_FOLDER,
        title: `JEE Rankers Test Series ${t.paperNumber} (${code}) — Question Paper`,
        fileName: `JEE_Rankers_Paper_${String(t.paperNumber).padStart(2, '0')}_${code}.pdf`,
        mimeType: 'application/pdf',
        assetUrl: t.pdfUrl,
        pinned: false,
        archived: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      };
    });
  }, []);

  const visibleBase = useMemo(() => {
    return state.libraryItems.filter((it) => {
      if (it.scope === 'private' && it.studentId !== myId) return false;
      if (!showArchived && it.archived) return false;
      return true;
    });
  }, [state.libraryItems, myId, showArchived]);

  const tabCounts = useMemo(() => {
    return {
      all: visibleBase.length,
      note: visibleBase.filter((i) => i.itemType === 'note').length,
      file: visibleBase.filter((i) => i.itemType === 'file').length,
      link: visibleBase.filter((i) => i.itemType === 'link').length,
      pinned: visibleBase.filter((i) => i.pinned).length,
    };
  }, [visibleBase]);

  const rankersUploadedQps = useMemo(
    () => visibleBase.filter((it) => it.folderPath === RANKERS_QP_FOLDER),
    [visibleBase]
  );

  const rankersUploadedSolutions = useMemo(
    () => visibleBase.filter((it) => it.folderPath === RANKERS_SOL_FOLDER),
    [visibleBase]
  );

  const filteredItems = useMemo(() => {
    return visibleBase.filter((it) => {
      // Keep Rankers subfolder items neatly organized inside the Rankers Test Series folder
      if (it.folderPath === RANKERS_QP_FOLDER || it.folderPath === RANKERS_SOL_FOLDER) return false;
      if (tab === 'note' && it.itemType !== 'note') return false;
      if (tab === 'file' && it.itemType !== 'file') return false;
      if (tab === 'link' && it.itemType !== 'link') return false;
      if (tab === 'pinned' && !it.pinned) return false;
      if (subjectFilter !== 'All' && it.subject !== subjectFilter) return false;
      if (scopeFilter !== 'both' && it.scope !== scopeFilter) return false;
      if (uploaderFilter !== 'both' && it.studentId !== uploaderFilter) return false;
      if (
        searchQuery.trim() &&
        !it.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !(it.fileName || '').toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [visibleBase, tab, subjectFilter, scopeFilter, uploaderFilter, searchQuery]);

  const handleUploadFiles = async (
    e: React.ChangeEvent<HTMLInputElement>,
    folderPathOverride?: string
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    let uploaded = 0;
    for (const file of files) {
      if (file.size > MAX_UPLOAD_BYTES) {
        showToast(`${file.name} exceeds 500 MB limit.`, 'error');
        continue;
      }
      const blobId = `lib_blob_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      await saveBlob(blobId, file);
      addLibraryItem({
        itemType: 'file',
        scope: 'shared',
        subject: folderPathOverride ? 'General' : subjectFilter === 'All' ? 'General' : subjectFilter,
        folderPath: folderPathOverride,
        title: file.name.replace(/\.[^.]+$/, '') || file.name,
        fileName: file.name,
        fileSizeBytes: file.size,
        mimeType: file.type || 'application/octet-stream',
        fileBlobId: blobId,
        pinned: false,
        archived: false,
      });
      uploaded += 1;
    }
    if (uploaded > 0) {
      const targetLabel =
        folderPathOverride === RANKERS_SOL_FOLDER
          ? 'Rankers Test Series → Solutions'
          : folderPathOverride === RANKERS_QP_FOLDER
          ? 'Rankers Test Series → Question Papers'
          : 'Shared Library';
      showToast(`Uploaded ${uploaded} file${uploaded > 1 ? 's' : ''} to ${targetLabel}.`, 'success');
    }
    e.target.value = '';
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteForm.title.trim()) return;
    addLibraryItem({
      itemType: 'note',
      scope: noteForm.scope,
      subject: noteForm.subject,
      title: noteForm.title.trim(),
      content: noteForm.content,
      pinned: false,
      archived: false,
    });
    setNoteForm({ title: '', subject: 'Physics', scope: 'shared', content: '' });
    setShowNoteModal(false);
  };

  const handleSaveLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkForm.title.trim() || !isSafeHttpUrl(linkForm.url.trim())) {
      showToast('Please enter a valid https:// or http:// URL.', 'error');
      return;
    }
    addLibraryItem({
      itemType: 'link',
      scope: linkForm.scope,
      subject: linkForm.subject,
      title: linkForm.title.trim(),
      url: linkForm.url.trim(),
      pinned: false,
      archived: false,
    });
    setLinkForm({ title: '', subject: 'Physics', scope: 'shared', url: '' });
    setShowLinkModal(false);
  };

  const triggerDownload = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleOpenItem = async (item: LibraryItem) => {
    if (item.assetUrl) {
      try {
        setLoadingAssetId(item.id);
        const res = await fetch(item.assetUrl);
        if (!res.ok) throw new Error('Could not load bundled PDF file.');
        const blob = await res.blob();
        const kind = detectFileKind(item.fileName || item.title, item.mimeType || blob.type);
        setReaderItem({ item, kind, blob });
      } catch {
        showToast('Could not open PDF file.', 'error');
      } finally {
        setLoadingAssetId(null);
      }
      return;
    }
    if (item.itemType === 'file' && item.fileBlobId) {
      const blob = await getBlob(item.fileBlobId);
      if (!blob) {
        showToast('Local file blob not found on this device.', 'error');
        return;
      }
      const kind = detectFileKind(item.fileName || item.title, item.mimeType);
      if (kind === 'pdf') {
        setReaderItem({ item, kind, blob });
        return;
      }
      if (kind === 'zip' && (item.fileName || '').toLowerCase().endsWith('.zip')) {
        const zipEntries = await inspectZipEntries(blob);
        setReaderItem({ item, kind, blob, zipEntries });
        return;
      }
      if (kind === 'sheet' && /\.(csv|tsv)$/i.test(item.fileName || '')) {
        const raw = await blob.slice(0, 2 * 1024 * 1024).text();
        const sheetRows = parseDelimitedSheet(raw, /\.tsv$/i.test(item.fileName || ''));
        setReaderItem({ item, kind, blob, sheetRows });
        return;
      }
      if (kind === 'text') {
        const textPreview = await blob.slice(0, 1024 * 1024).text();
        setReaderItem({ item, kind, blob, textPreview });
        return;
      }
      const blobUrl = URL.createObjectURL(blob);
      setReaderItem({ item, kind, blob, blobUrl });
      return;
    }
    setReaderItem({ item });
  };

  const handleDownloadAsset = async (item: LibraryItem) => {
    if (item.assetUrl) {
      const a = document.createElement('a');
      a.href = item.assetUrl;
      a.download = item.fileName || `${item.title}.pdf`;
      a.click();
      return;
    }
    if (item.fileBlobId) {
      const blob = await getBlob(item.fileBlobId);
      if (blob) triggerDownload(blob, item.fileName || `${item.title}.pdf`);
    }
  };

  const handleDeleteItem = async (item: LibraryItem) => {
    if (item.assetUrl) return; // Built-in Rankers PDFs stay protected
    if (item.fileBlobId) await deleteBlob(item.fileBlobId).catch(() => {});
    deleteLibraryItem(item.id);
  };

  const renderFileIcon = (item: LibraryItem) => {
    if (item.itemType === 'note') return <StickyNote className="w-4 h-4" />;
    if (item.itemType === 'link') return <LinkIcon className="w-4 h-4" />;
    const kind = detectFileKind(item.fileName || item.title, item.mimeType);
    if (kind === 'zip') return <FileArchive className="w-4 h-4" />;
    if (kind === 'sheet') return <FileSpreadsheet className="w-4 h-4" />;
    if (kind === 'image') return <FileImage className="w-4 h-4" />;
    if (kind === 'video') return <FileVideo className="w-4 h-4" />;
    if (kind === 'audio') return <FileAudio className="w-4 h-4" />;
    return <FileText className="w-4 h-4" />;
  };

  const getFileBadge = (item: LibraryItem) => {
    if (item.itemType !== 'file') return item.itemType.toUpperCase();
    const ext = (item.fileName || '').split('.').pop()?.toUpperCase();
    const kind = detectFileKind(item.fileName || item.title, item.mimeType);
    if (ext && ext.length <= 5 && ext !== item.fileName?.toUpperCase()) return ext;
    return kind.toUpperCase();
  };

  return (
    <div className="space-y-4">
      {/* TOP UNIFIED WHITE CARD */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-slate-900 dark:text-white">
              Shared Library — {myName} &amp; {buddyName}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload any file up to 500 MB — PDFs (1000+ pages), ZIP archives, Excel/CSV sheets, images, videos, audio, docs &amp; notes
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => showToast('Library synced cleanly.', 'info')}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button
              onClick={() => setShowNoteModal(true)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Note
            </button>
            <button
              onClick={() => setShowLinkModal(true)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-50"
            >
              <LinkIcon className="w-3.5 h-3.5" />
              Add Link
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="*/*"
              multiple
              onChange={handleUploadFiles}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-1.5 rounded-full bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Any File — PDF, ZIP, Sheets (500 MB)
            </button>
          </div>
        </div>

        {/* Underline Tabs */}
        <div className="flex flex-wrap items-center gap-5 border-b border-slate-100 dark:border-slate-800 text-xs font-bold">
          {[
            { id: 'all', label: `All (${tabCounts.all})` },
            { id: 'note', label: `Notes (${tabCounts.note})` },
            { id: 'file', label: `Files (${tabCounts.file})` },
            { id: 'link', label: `Links (${tabCounts.link})` },
            { id: 'pinned', label: `Pinned (${tabCounts.pinned})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`pb-2.5 border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-[#3555e8] text-[#3555e8]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Subject Pills + Show Archived */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'Physics', 'Maths', 'IOC', 'OC', 'PC', 'General'] as const).map((s) => (
              <button
                key={s}
                onClick={() => {
                  setSubjectFilter(s);
                  if (s !== 'General' && s !== 'All') setRankersFolderView(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  subjectFilter === s
                    ? 'bg-[#3555e8] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="accent-[#3555e8]"
            />
            Show Archived
          </label>
        </div>

        {/* Search + Scope + Uploader + Grid/List */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search books, ZIPs, sheets, notes, links..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800"
            />
          </div>
          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value as typeof scopeFilter)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="both">Scope: Shared + Private</option>
            <option value="shared">Scope: Shared Only</option>
            <option value="private">Scope: Private Only</option>
          </select>
          <select
            value={uploaderFilter}
            onChange={(e) => setUploaderFilter(e.target.value as typeof uploaderFilter)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="both">Uploaded by: Both</option>
            <option value="riman">Uploaded by: Riman</option>
            <option value="annu">Uploaded by: Annu</option>
          </select>
          <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              onClick={() => setLayoutMode('grid')}
              className={`p-1.5 rounded-lg ${layoutMode === 'grid' ? 'bg-white dark:bg-slate-700 shadow-xs text-slate-900' : 'text-slate-500'}`}
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setLayoutMode('list')}
              className={`p-1.5 rounded-lg ${layoutMode === 'list' ? 'bg-white dark:bg-slate-700 shadow-xs text-slate-900' : 'text-slate-500'}`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* HIDDEN INPUTS FOR RANKERS QUESTION PAPERS & SOLUTIONS SUBFOLDERS */}
      <input
        ref={rankersQpInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={(e) => handleUploadFiles(e, RANKERS_QP_FOLDER)}
        className="hidden"
      />
      <input
        ref={rankersSolInputRef}
        type="file"
        accept="application/pdf,.pdf,*/*"
        multiple
        onChange={(e) => handleUploadFiles(e, RANKERS_SOL_FOLDER)}
        className="hidden"
      />

      {/* RANKERS TEST SERIES FOLDER INSIDE GENERAL (DIVIDED INTO QUESTION PAPERS & SOLUTIONS) */}
      {(subjectFilter === 'General' || subjectFilter === 'All') && (tab === 'all' || tab === 'file') && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
          {/* Folder Header / Breadcrumb */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {rankersFolderView !== null && (
                <button
                  type="button"
                  onClick={() =>
                    setRankersFolderView((prev) =>
                      prev === 'question_papers' || prev === 'solutions' ? 'root' : null
                    )
                  }
                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200"
                  title="Go back"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="w-10 h-10 rounded-xl bg-[#0f2342] text-emerald-300 flex items-center justify-center shrink-0">
                {rankersFolderView ? <FolderOpen className="w-5 h-5" /> : <Folder className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                  <span>General</span>
                  <ChevronRight className="w-3 h-3" />
                  <button
                    type="button"
                    onClick={() => setRankersFolderView('root')}
                    className="hover:text-[#3555e8] text-slate-600 dark:text-slate-300"
                  >
                    Rankers Test Series
                  </button>
                  {rankersFolderView === 'question_papers' && (
                    <>
                      <ChevronRight className="w-3 h-3" />
                      <span className="text-[#3555e8]">Question Papers</span>
                    </>
                  )}
                  {rankersFolderView === 'solutions' && (
                    <>
                      <ChevronRight className="w-3 h-3" />
                      <span className="text-emerald-600">Solutions</span>
                    </>
                  )}
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                  {rankersFolderView === 'question_papers'
                    ? 'Rankers Test Series — Question Papers'
                    : rankersFolderView === 'solutions'
                    ? 'Rankers Test Series — Solutions'
                    : 'Rankers Test Series (General Folder)'}
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {rankersFolderView === 'question_papers' && (
                <button
                  type="button"
                  onClick={() => rankersQpInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Question Paper PDF
                </button>
              )}
              {rankersFolderView === 'solutions' && (
                <button
                  type="button"
                  onClick={() => rankersSolInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Solution PDF(s)
                </button>
              )}
              {rankersFolderView === null ? (
                <button
                  type="button"
                  onClick={() => setRankersFolderView('root')}
                  className="px-3.5 py-2 rounded-xl bg-[#0f2342] hover:bg-[#1a3460] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  Open Folder
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setRankersFolderView(null)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50"
                >
                  Collapse
                </button>
              )}
            </div>
          </div>

          {/* 2 Subfolder Cards (Question Papers & Solutions) — Always visible when inside Root or General */}
          {(rankersFolderView === 'root' || (rankersFolderView === null && subjectFilter === 'General')) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Subfolder 1: Question Papers */}
              <div
                onClick={() => setRankersFolderView('question_papers')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setRankersFolderView('question_papers')}
                className="cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-[#0f2342] bg-slate-50/70 dark:bg-slate-800/40 p-4 transition-all flex items-start justify-between gap-3 group"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-[#0f2342] dark:text-blue-300 flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-[#3555e8]">
                      1. Question Papers
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {builtInRankersQuestionPapers.length + rankersUploadedQps.length} PDFs · Papers 01–14 pre-loaded +
                      manual upload supported
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#3555e8] mt-1 shrink-0" />
              </div>

              {/* Subfolder 2: Solutions */}
              <div
                onClick={() => setRankersFolderView('solutions')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setRankersFolderView('solutions')}
                className="cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 transition-all flex items-start justify-between gap-3 group"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <FileCheck2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-emerald-700">
                      2. Solutions
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {rankersUploadedSolutions.length} uploaded PDF{rankersUploadedSolutions.length === 1 ? '' : 's'} ·
                      Upload Rankers solution PDFs manually anytime
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 mt-1 shrink-0" />
              </div>
            </div>
          )}

          {/* Inside Subfolder 1: Question Papers (All 14 Official PDFs + Any User-Uploaded QPs) */}
          {rankersFolderView === 'question_papers' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {[...builtInRankersQuestionPapers, ...rankersUploadedQps]
                .filter(
                  (it) =>
                    !searchQuery.trim() ||
                    it.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    (it.fileName || '').toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map((item) => {
                  const isBuiltIn = Boolean(item.assetUrl);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-3.5 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-[#0f2342] dark:text-blue-300 flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                              {item.title}
                            </h4>
                            <div className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">
                              {isBuiltIn ? 'Official PDF · Built-in' : `Uploaded · ${formatBytes(item.fileSizeBytes)}`}
                            </div>
                          </div>
                        </div>
                        {!isBuiltIn && (
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 shrink-0"
                            title="Delete uploaded PDF"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-700/70 text-xs">
                        <button
                          type="button"
                          onClick={() => handleDownloadAsset(item)}
                          className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" /> Download
                        </button>
                        <button
                          type="button"
                          disabled={loadingAssetId === item.id}
                          onClick={() => handleOpenItem(item)}
                          className="text-[11px] font-bold text-[#3555e8] hover:underline"
                        >
                          {loadingAssetId === item.id ? 'Opening…' : 'Open PDF'}
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          {/* Inside Subfolder 2: Solutions (Manual Upload by User) */}
          {rankersFolderView === 'solutions' && (
            <div className="space-y-3">
              {rankersUploadedSolutions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/15 py-10 px-6 text-center space-y-2.5">
                  <FileCheck2 className="w-9 h-9 text-emerald-500 mx-auto" />
                  <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                    Rankers Solutions Folder Ready
                  </div>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Upload your JEE Rankers Test Series solution PDFs here (up to 500 MB each). Uploaded PDFs are saved
                    permanently in your Library and readable right inside the built-in PDF viewer.
                  </p>
                  <button
                    type="button"
                    onClick={() => rankersSolInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload Solution PDF(s)
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {rankersUploadedSolutions
                    .filter(
                      (it) =>
                        !searchQuery.trim() ||
                        it.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        (it.fileName || '').toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-emerald-200/80 dark:border-emerald-900 bg-emerald-50/30 dark:bg-emerald-950/20 p-3.5 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                              <FileCheck2 className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                                {item.title}
                              </h4>
                              <div className="text-[10px] font-mono text-slate-500 mt-0.5 truncate">
                                {item.studentId === 'riman' ? 'Riman' : 'Annu'} · {formatBytes(item.fileSizeBytes)}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 shrink-0"
                            title="Delete solution PDF"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-emerald-200/60 dark:border-emerald-900/60 text-xs">
                          <button
                            type="button"
                            onClick={() => handleDownloadAsset(item)}
                            className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" /> Download
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenItem(item)}
                            className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline"
                          >
                            Open PDF
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ITEMS AREA */}
      {filteredItems.length === 0 ? (
        subjectFilter === 'General' ? null : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 py-16 px-6 text-center">
            <Folder className="w-9 h-9 text-slate-300 mx-auto mb-2.5" />
            <div className="text-sm font-bold text-slate-700 dark:text-slate-200">No resources in this view yet</div>
            <p className="text-xs text-slate-400 mt-1">
              Upload PDFs, ZIP packages, Excel/CSV practice sheets, videos, images, or formula notes above.
            </p>
          </div>
        )
      ) : (
        <div className={layoutMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5' : 'space-y-2.5'}>
          {filteredItems.map((item) => {
            const kind = item.itemType === 'file' ? detectFileKind(item.fileName || item.title, item.mimeType) : null;
            const iconBg =
              kind === 'zip'
                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600'
                : kind === 'sheet'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600'
                : kind === 'video'
                ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-600'
                : kind === 'image'
                ? 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600'
                : 'bg-blue-50 dark:bg-blue-950/40 text-[#3555e8]';
            return (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
                      {renderFileIcon(item)}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{item.title}</h4>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {item.subject} · {item.scope} · {item.studentId === 'riman' ? 'Riman' : 'Annu'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => updateLibraryItem(item.id, { pinned: !item.pinned })}
                      className={`p-1.5 rounded-lg ${item.pinned ? 'text-amber-500 bg-amber-50' : 'text-slate-400 hover:bg-slate-100'}`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => updateLibraryItem(item.id, { archived: !item.archived })}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleDeleteItem(item)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="text-[11px] font-mono text-slate-400">
                    {getFileBadge(item)} {item.fileSizeBytes ? `· ${formatBytes(item.fileSizeBytes)}` : ''}
                  </span>
                  {item.itemType === 'link' && item.url && isSafeHttpUrl(item.url) ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#3555e8] inline-flex items-center gap-1 hover:underline"
                    >
                      Open Link <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <button
                      onClick={() => handleOpenItem(item)}
                      className="font-semibold text-[#3555e8] hover:underline"
                    >
                      {kind === 'zip'
                        ? 'Inspect ZIP'
                        : kind === 'sheet'
                        ? 'Open Sheet'
                        : kind === 'video' || kind === 'audio'
                        ? 'Play Media'
                        : 'Open Viewer'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ADD NOTE MODAL */}
      {showNoteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveNote}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add Study Note</h3>
              <button type="button" onClick={() => setShowNoteModal(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              value={noteForm.title}
              onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })}
              placeholder="Note title"
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={noteForm.subject}
                onChange={(e) => setNoteForm({ ...noteForm, subject: e.target.value as SubjectKey | 'General' })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {(['Physics', 'Maths', 'IOC', 'OC', 'PC', 'General'] as const).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select
                value={noteForm.scope}
                onChange={(e) => setNoteForm({ ...noteForm, scope: e.target.value as 'shared' | 'private' })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="shared">Shared with Buddy</option>
                <option value="private">Private Only</option>
              </select>
            </div>
            <textarea
              rows={5}
              value={noteForm.content}
              onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
              placeholder="Write formulas, derivations, or summary..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowNoteModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#3555e8] text-white font-semibold">
                Save Note
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD LINK MODAL */}
      {showLinkModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveLink}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add External Resource Link</h3>
              <button type="button" onClick={() => setShowLinkModal(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              value={linkForm.title}
              onChange={(e) => setLinkForm({ ...linkForm, title: e.target.value })}
              placeholder="Resource title"
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <input
              type="url"
              value={linkForm.url}
              onChange={(e) => setLinkForm({ ...linkForm, url: e.target.value })}
              placeholder="https://..."
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={linkForm.subject}
                onChange={(e) => setLinkForm({ ...linkForm, subject: e.target.value as SubjectKey | 'General' })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {(['Physics', 'Maths', 'IOC', 'OC', 'PC', 'General'] as const).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select
                value={linkForm.scope}
                onChange={(e) => setLinkForm({ ...linkForm, scope: e.target.value as 'shared' | 'private' })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="shared">Shared with Buddy</option>
                <option value="private">Private Only</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowLinkModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#3555e8] text-white font-semibold">
                Save Link
              </button>
            </div>
          </form>
        </div>
      )}

      {/* HIGH-SPEED 1000-PAGE PDF READER OR UNIVERSAL FILE VIEWER (ZIP, SHEETS, MEDIA, TEXT, DOCS) */}
      {readerItem && readerItem.blob && readerItem.kind === 'pdf' ? (
        <PdfBookReader
          title={readerItem.item.title}
          blob={readerItem.blob}
          initialPage={readerItem.item.lastOpenedPage || 1}
          bookmarks={readerItem.item.bookmarks || []}
          onPageChange={(page) => updateLibraryItem(readerItem.item.id, { lastOpenedPage: page })}
          onToggleBookmark={(page) => {
            const current = readerItem.item.bookmarks || [];
            const next = current.includes(page) ? current.filter((p) => p !== page) : [...current, page];
            updateLibraryItem(readerItem.item.id, { bookmarks: next });
            setReaderItem((prev) =>
              prev ? { ...prev, item: { ...prev.item, bookmarks: next } } : null
            );
          }}
          onDownload={() => {
            if (!readerItem.blob) return;
            triggerDownload(readerItem.blob, readerItem.item.fileName || `${readerItem.item.title}.pdf`);
          }}
          onClose={() => setReaderItem(null)}
        />
      ) : readerItem ? (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[88vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{readerItem.item.title}</h3>
                <p className="text-[11px] text-slate-500">
                  {readerItem.item.subject}
                  {readerItem.item.fileName ? ` · ${readerItem.item.fileName}` : ''}
                  {readerItem.item.fileSizeBytes ? ` · ${formatBytes(readerItem.item.fileSizeBytes)}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {readerItem.blob && (
                  <button
                    onClick={() =>
                      triggerDownload(readerItem.blob!, readerItem.item.fileName || readerItem.item.title)
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                )}
                <button
                  onClick={() => {
                    if (readerItem.blobUrl) URL.revokeObjectURL(readerItem.blobUrl);
                    setReaderItem(null);
                  }}
                  className="p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-5">
              {/* ZIP Archive Inspector */}
              {readerItem.kind === 'zip' ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                      <FileArchive className="w-4 h-4 text-amber-600" />
                      Archive Contents ({readerItem.zipEntries?.length || 0} entries)
                    </div>
                    <span className="text-[11px] text-slate-500">Click Download above to save &amp; extract full archive</span>
                  </div>
                  {readerItem.zipEntries && readerItem.zipEntries.length > 0 ? (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                            <th className="py-2 px-3 text-left font-semibold">File Path</th>
                            <th className="py-2 px-3 text-right font-semibold">Original Size</th>
                            <th className="py-2 px-3 text-right font-semibold">Compressed</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                          {readerItem.zipEntries.map((entry, idx) => (
                            <tr key={`${entry.name}-${idx}`}>
                              <td className="py-2 px-3 font-sans text-slate-800 dark:text-slate-200 break-all">
                                {entry.name}
                              </td>
                              <td className="py-2 px-3 text-right text-slate-500 whitespace-nowrap">
                                {entry.isDir ? 'Folder' : formatBytes(entry.uncompressedSize)}
                              </td>
                              <td className="py-2 px-3 text-right text-slate-500 whitespace-nowrap">
                                {entry.isDir ? '—' : formatBytes(entry.compressedSize)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="py-12 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-500 space-y-2">
                      <FileArchive className="w-9 h-9 text-amber-500 mx-auto" />
                      <div className="font-bold text-slate-700 dark:text-slate-200">
                        {readerItem.item.fileName}
                      </div>
                      <p className="text-[11px]">
                        Stored safely in Shared Library ({formatBytes(readerItem.item.fileSizeBytes)}). Use the Download button above to extract on your device.
                      </p>
                    </div>
                  )}
                </div>
              ) : readerItem.sheetRows ? (
                /* CSV / TSV Spreadsheet Table Viewer */
                <div className="space-y-2 text-xs">
                  <div className="text-[11px] text-slate-500">
                    Showing {readerItem.sheetRows.length} rows from {readerItem.item.fileName}
                  </div>
                  <div className="overflow-auto border border-slate-200 dark:border-slate-800 rounded-xl max-h-[65vh]">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-emerald-50/70 dark:bg-emerald-950/30 border-b border-slate-200 dark:border-slate-800">
                          {(readerItem.sheetRows[0] || []).map((cell, ci) => (
                            <th key={ci} className="py-2 px-3 text-left font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                              {cell || `Col ${ci + 1}`}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {readerItem.sheetRows.slice(1).map((row, ri) => (
                          <tr key={ri}>
                            {row.map((cell, ci) => (
                              <td key={ci} className="py-1.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : readerItem.kind === 'image' && readerItem.blobUrl ? (
                <div className="flex items-center justify-center">
                  <img
                    src={readerItem.blobUrl}
                    alt={readerItem.item.title}
                    className="max-h-[70vh] max-w-full rounded-xl object-contain"
                  />
                </div>
              ) : readerItem.kind === 'video' && readerItem.blobUrl ? (
                <div className="flex items-center justify-center">
                  <video
                    src={readerItem.blobUrl}
                    controls
                    playsInline
                    className="max-h-[70vh] max-w-full rounded-xl bg-black"
                  />
                </div>
              ) : readerItem.kind === 'audio' && readerItem.blobUrl ? (
                <div className="py-12 flex flex-col items-center justify-center gap-4">
                  <FileAudio className="w-12 h-12 text-[#3555e8]" />
                  <div className="text-sm font-bold text-slate-800 dark:text-slate-100">{readerItem.item.fileName}</div>
                  <audio src={readerItem.blobUrl} controls className="w-full max-w-md" />
                </div>
              ) : readerItem.textPreview !== undefined ? (
                <pre className="whitespace-pre-wrap text-xs font-mono text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 leading-relaxed">
                  {readerItem.textPreview}
                </pre>
              ) : readerItem.blob ? (
                /* Excel (.xlsx/.xls), Word, PPT, or other binary file card */
                <div className="py-14 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center mx-auto">
                    {renderFileIcon(readerItem.item)}
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {readerItem.item.fileName || readerItem.item.title}
                  </div>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    {formatBytes(readerItem.item.fileSizeBytes)} · Stored in your Shared Library. Click Download to open in Excel, Sheets, or your native viewer.
                  </p>
                  <button
                    onClick={() =>
                      triggerDownload(readerItem.blob!, readerItem.item.fileName || readerItem.item.title)
                    }
                    className="px-5 py-2.5 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    Download File
                  </button>
                </div>
              ) : (
                <div className="whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  {readerItem.item.content || 'Empty note.'}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
