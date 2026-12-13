import { StudySession } from '../types';

export const MAX_PIN_ATTEMPTS = 5;
export const PIN_LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes
export const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024; // 50 MB (supports 10MB+ videos, PDFs, ZIPs, sheets)

export function validateFourDigitPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export function getRemainingLockoutSec(lockoutUntilMs?: number, nowMs = Date.now()): number {
  if (!lockoutUntilMs || lockoutUntilMs <= nowMs) return 0;
  return Math.ceil((lockoutUntilMs - nowMs) / 1000);
}

export function computeNextPinFailure(
  currentFailures: number,
  nowMs = Date.now()
): { failedPinAttempts: number; pinLockoutUntilMs?: number; lockedNow: boolean } {
  const next = (currentFailures || 0) + 1;
  if (next >= MAX_PIN_ATTEMPTS) {
    return {
      failedPinAttempts: next,
      pinLockoutUntilMs: nowMs + PIN_LOCKOUT_MS,
      lockedNow: true,
    };
  }
  return {
    failedPinAttempts: next,
    pinLockoutUntilMs: undefined,
    lockedNow: false,
  };
}

export function isCurrentlyMuted(muted: boolean, mutedUntilIso?: string | null, nowMs = Date.now()): boolean {
  if (!muted) return false;
  if (!mutedUntilIso) return true;
  const until = new Date(mutedUntilIso).getTime();
  if (Number.isNaN(until)) return muted;
  return until > nowMs;
}

export function formatMuteRemaining(muted: boolean, mutedUntilIso?: string | null, nowMs = Date.now()): string {
  if (!isCurrentlyMuted(muted, mutedUntilIso, nowMs)) return 'Active';
  if (!mutedUntilIso) return 'Muted until turned on';
  const remMin = Math.max(1, Math.ceil((new Date(mutedUntilIso).getTime() - nowMs) / 60000));
  if (remMin < 60) return `Muted (${remMin}m left)`;
  const hrs = Math.ceil(remMin / 60);
  return `Muted (${hrs}h left)`;
}

export const MUTE_DURATIONS: Array<{ id: string; label: string; ms: number | null }> = [
  { id: '1h', label: 'Mute for 1 Hour', ms: 60 * 60 * 1000 },
  { id: '8h', label: 'Mute for 8 Hours', ms: 8 * 60 * 60 * 1000 },
  { id: '24h', label: 'Mute for 24 Hours', ms: 24 * 60 * 60 * 1000 },
  { id: 'forever', label: 'Mute Until Unmuted', ms: null },
];

export interface ChatWallpaperOption {
  id: string;
  label: string;
  subtitle: string;
  className: string;
  patternStyle?: string;
}

export const BUILTIN_WALLPAPERS: ChatWallpaperOption[] = [
  {
    id: 'sage_canvas',
    label: 'Classic Sage',
    subtitle: 'Original Together tone',
    className: 'bg-[#ecefe1] dark:bg-slate-900',
  },
  {
    id: 'soft_slate',
    label: 'Studio Blue-Slate',
    subtitle: 'Clean daylight focus',
    className: 'bg-[#eef2f9] dark:bg-slate-900',
  },
  {
    id: 'warm_paper',
    label: 'Warm Parchment',
    subtitle: 'Eye-comfort paper',
    className: 'bg-[#f6f1e4] dark:bg-slate-900',
  },
  {
    id: 'sky_mist',
    label: 'IIT Sky Mist',
    subtitle: 'Soft royal tint',
    className: 'bg-gradient-to-br from-[#eff5ff] via-[#f7faff] to-[#e9efff] dark:from-slate-900 dark:to-slate-950',
  },
  {
    id: 'mint_calm',
    label: 'Mint Focus',
    subtitle: 'Low-fatigue green',
    className: 'bg-gradient-to-br from-[#edf7f2] to-[#f4faf6] dark:from-slate-900 dark:to-emerald-950/30',
  },
  {
    id: 'midnight_ink',
    label: 'Midnight Study',
    subtitle: 'Deep contrast night',
    className: 'bg-gradient-to-b from-[#0f172a] to-[#1e293b]',
  },
];

export function pickRandomGalleryWallpaper(excludeId?: string): ChatWallpaperOption {
  const pool = BUILTIN_WALLPAPERS.filter((w) => w.id !== excludeId);
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] || BUILTIN_WALLPAPERS[0];
}

export type AttachmentKind = 'image' | 'video' | 'audio' | 'pdf' | 'archive' | 'sheet' | 'document';

export function classifyAttachment(mime?: string, fileName?: string): AttachmentKind {
  const m = (mime || '').toLowerCase();
  const n = (fileName || '').toLowerCase();
  if (m.startsWith('image/')) return 'image';
  if (m.startsWith('audio/')) return 'audio';
  if (m.startsWith('video/')) return 'video';
  if (m === 'application/pdf') return 'pdf';
  if (/\.(png|jpe?g|gif|webp|bmp|svg|heic)$/.test(n)) return 'image';
  if (/\.(mp3|wav|ogg|m4a|aac|opus|flac)$/.test(n)) return 'audio';
  if (/\.(mp4|mov|webm|m4v|mkv|avi)$/.test(n)) return 'video';
  if (n.endsWith('.pdf')) return 'pdf';
  if (m.includes('zip') || m.includes('compressed') || /\.(zip|rar|7z|tar|gz)$/.test(n)) return 'archive';
  if (m.includes('spreadsheet') || m.includes('excel') || m.includes('csv') || /\.(xlsx|xls|csv|tsv|ods)$/.test(n)) return 'sheet';
  return 'document';
}

export async function compressProfileImage(file: File, maxDim = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const size = Math.min(img.width, img.height);
        const sx = Math.floor((img.width - size) / 2);
        const sy = Math.floor((img.height - size) / 2);
        const canvas = document.createElement('canvas');
        canvas.width = maxDim;
        canvas.height = maxDim;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, sx, sy, size, size, 0, 0, maxDim, maxDim);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(url);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Invalid image file'));
    };
    img.src = url;
  });
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function beautifyMathExpression(expr: string): string {
  const replacements: Array<[RegExp, string]> = [
    [/\\alpha\b/g, 'α'],
    [/\\beta\b/g, 'β'],
    [/\\gamma\b/g, 'γ'],
    [/\\delta\b/g, 'δ'],
    [/\\Delta\b/g, 'Δ'],
    [/\\theta\b/g, 'θ'],
    [/\\lambda\b/g, 'λ'],
    [/\\mu\b/g, 'μ'],
    [/\\pi\b/g, 'π'],
    [/\\sigma\b/g, 'σ'],
    [/\\Sigma\b/g, 'Σ'],
    [/\\omega\b/g, 'ω'],
    [/\\Omega\b/g, 'Ω'],
    [/\\phi\b/g, 'φ'],
    [/\\psi\b/g, 'ψ'],
    [/\\int\b/g, '∫'],
    [/\\sum\b/g, '∑'],
    [/\\sqrt\b/g, '√'],
    [/\\infty\b/g, '∞'],
    [/\\pm\b/g, '±'],
    [/\\times\b/g, '×'],
    [/\\cdot\b/g, '·'],
    [/\\neq\b|!=/g, '≠'],
    [/\\leq\b|<=/g, '≤'],
    [/\\geq\b|>=/g, '≥'],
    [/\\to\b|->/g, '→'],
    [/\^2\b/g, '²'],
    [/\^3\b/g, '³'],
    [/\^n\b/g, 'ⁿ'],
    [/\^0\b/g, '⁰'],
    [/\^1\b/g, '¹'],
  ];
  let out = expr.trim();
  for (const [re, sym] of replacements) {
    out = out.replace(re, sym);
  }
  return out;
}

export type RichMessageSegment =
  | { kind: 'text'; value: string }
  | { kind: 'link'; href: string; label: string }
  | { kind: 'math'; raw: string; rendered: string };

export function parseRichMessageSegments(input: string): RichMessageSegment[] {
  if (!input) return [];
  // Combined tokenizer for safe http(s) URLs and $...$ math expressions
  const tokenRegex = /(https?:\/\/[^\s<>()]+)|(\$([^$\n]{1,200})\$)/g;
  const segments: RichMessageSegment[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(input)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ kind: 'text', value: input.slice(lastIdx, match.index) });
    }
    if (match[1]) {
      const rawUrl = match[1].replace(/[.,;:!?]+$/, '');
      const trailing = match[1].slice(rawUrl.length);
      try {
        const u = new URL(rawUrl);
        if (u.protocol === 'http:' || u.protocol === 'https:') {
          segments.push({ kind: 'link', href: u.toString(), label: rawUrl });
        } else {
          segments.push({ kind: 'text', value: rawUrl });
        }
      } catch {
        segments.push({ kind: 'text', value: rawUrl });
      }
      if (trailing) segments.push({ kind: 'text', value: trailing });
    } else if (match[3]) {
      segments.push({
        kind: 'math',
        raw: match[3],
        rendered: beautifyMathExpression(match[3]),
      });
    }
    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < input.length) {
    segments.push({ kind: 'text', value: input.slice(lastIdx) });
  }
  return segments;
}

export async function isBiometricSupported(): Promise<boolean> {
  try {
    if (typeof window === 'undefined' || !window.PublicKeyCredential) return false;
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function registerDeviceBiometric(studentId: string, displayName: string): Promise<string | null> {
  try {
    if (!(await isBiometricSupported())) return null;
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = new TextEncoder().encode(`jee2027_${studentId}`);
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'JEE STUDY 2027 Together' },
        user: { id: userId, name: `${studentId}@jeestudy2027`, displayName },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        timeout: 45000,
      },
    })) as PublicKeyCredential | null;
    if (!cred) return null;
    return btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
  } catch {
    return null;
  }
}

export async function verifyDeviceBiometric(credIdBase64: string): Promise<boolean> {
  try {
    if (!(await isBiometricSupported())) return false;
    const rawStr = atob(credIdBase64);
    const rawId = Uint8Array.from(rawStr, (c) => c.charCodeAt(0));
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [{ id: rawId, type: 'public-key' }],
        userVerification: 'required',
        timeout: 45000,
      },
    });
    return Boolean(assertion);
  } catch {
    return false;
  }
}

export function computeSharedStudyStreak(sessions: StudySession[], todayIST: string): number {
  const rimanDays = new Set(sessions.filter((s) => s.studentId === 'riman' && s.durationSec > 0).map((s) => s.studyDayIST));
  const annuDays = new Set(sessions.filter((s) => s.studentId === 'annu' && s.durationSec > 0).map((s) => s.studyDayIST));
  const sharedDays = new Set([...rimanDays].filter((d) => annuDays.has(d)));

  let streak = 0;
  const [y, m, d] = todayIST.split('-').map(Number);
  const cursor = new Date(Date.UTC(y, m - 1, d));
  for (let i = 0; i < 365; i++) {
    const iso = cursor.toISOString().slice(0, 10);
    if (sharedDays.has(iso)) {
      streak++;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else if (i === 0) {
      // Allow checking yesterday if today is still in progress
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export interface StudyMilestone {
  id: string;
  label: string;
  targetHours: number;
  currentHours: number;
  achieved: boolean;
}

export function computeSharedMilestones(combinedTotalSec: number, combinedWeekSec: number): StudyMilestone[] {
  const totalH = combinedTotalSec / 3600;
  const weekH = combinedWeekSec / 3600;
  return [
    { id: 'm_10h_week', label: '10h Combined Weekly Sprint', targetHours: 10, currentHours: weekH, achieved: weekH >= 10 },
    { id: 'm_40h_week', label: '40h Combined IIT Focus Week', targetHours: 40, currentHours: weekH, achieved: weekH >= 40 },
    { id: 'm_84h_week', label: '84h Shared Weekly Goal (6h/day each)', targetHours: 84, currentHours: weekH, achieved: weekH >= 84 },
    { id: 'm_100h_all', label: '100h Combined Study Milestone', targetHours: 100, currentHours: totalH, achieved: totalH >= 100 },
    { id: 'm_500h_all', label: '500h JEE 2027 Deep Work Club', targetHours: 500, currentHours: totalH, achieved: totalH >= 500 },
  ];
}
