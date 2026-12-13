import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  BookOpen,
  Bookmark,
  Camera,
  Check,
  CheckCheck,
  Clock,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileArchive,
  FileAudio,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Fingerprint,
  Flame,
  Image as ImageIcon,
  Lock,
  Mic,
  MoreVertical,
  Paperclip,
  Pin,
  RefreshCw,
  Reply,
  Search,
  Send,
  Shield,
  Shuffle,
  Smile,
  Square,
  Target,
  Trash2,
  Unlock,
  Upload,
  User as UserIcon,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { PdfBookReader } from '../components/PdfBookReader';
import { useApp } from '../context/AppContext';
import { getBlob, saveBlob } from '../lib/blobStore';
import { hashSecretPBKDF2, verifySecretPBKDF2 } from '../lib/crypto';
import { formatDurationHM, getStudyDayIST, getWeekKeyIST } from '../lib/istTime';
import {
  BUILTIN_WALLPAPERS,
  classifyAttachment,
  compressProfileImage,
  computeNextPinFailure,
  computeSharedMilestones,
  computeSharedStudyStreak,
  formatFileSize,
  formatMuteRemaining,
  getRemainingLockoutSec,
  isBiometricSupported,
  isCurrentlyMuted,
  MAX_ATTACHMENT_BYTES,
  MAX_PIN_ATTEMPTS,
  MUTE_DURATIONS,
  parseRichMessageSegments,
  pickRandomGalleryWallpaper,
  registerDeviceBiometric,
  validateFourDigitPin,
  verifyDeviceBiometric,
} from '../lib/togetherUtils';
import { ChatMessage } from '../types';

const QUICK_EMOJIS = ['🔥', '💪', '📚', '✅', '🎯', '🚀', '👏', '✨', '🧠', '💯', '⚡', '🏆'];

export const TogetherModule: React.FC = () => {
  const {
    state,
    currentStudentId,
    buddyStudentId,
    currentStudent,
    buddyStudent,
    syncStatus,
    sendChatMessage,
    retryQueuedMessage,
    markBuddyMessagesRead,
    editChatMessage,
    togglePinChatMessage,
    deleteChatMessageForEveryone,
    updateTogetherConfig,
    logTogetherAudit,
    updateProfile,
    updateWorkspace,
    verifyCurrentAccountPassword,
    showToast,
  } = useApp();

  const myId = currentStudentId || 'riman';
  const buddyId = buddyStudentId || 'annu';
  const myName = currentStudent?.profile.displayName || (myId === 'riman' ? 'Riman' : 'Annu');
  const buddyName = currentStudent?.profile.buddyNickname || buddyStudent?.profile.displayName || 'Study Buddy';
  const cfg = currentStudent?.togetherConfig;
  const buddyCfg = buddyStudent?.togetherConfig;

  // Lock & PIN state
  const [unlocked, setUnlocked] = useState<boolean>(() => !cfg?.pinEnabled);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [recoverWithPasswordMode, setRecoverWithPasswordMode] = useState(false);
  const [accountPwInput, setAccountPwInput] = useState('');
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());

  // Composer & Message interactions
  const [msgText, setMsgText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [selectedMsg, setSelectedMsg] = useState<ChatMessage | null>(null);
  const [confirmDeleteAllMsg, setConfirmDeleteAllMsg] = useState<ChatMessage | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);

  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [pinnedCycleIdx, setPinnedCycleIdx] = useState(0);
  const [uploadProgress, setUploadProgress] = useState<{ name: string; pct: number } | null>(null);

  // Voice message recorder state
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSec, setVoiceSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceCancelledRef = useRef<boolean>(false);
  const voiceDurationRef = useRef<number>(0);

  // Modals / Drawers
  const [showBuddyProfileModal, setShowBuddyProfileModal] = useState(false);
  const [showBuddyPfpLightbox, setShowBuddyPfpLightbox] = useState(false);
  const [showPartnershipDrawer, setShowPartnershipDrawer] = useState(false);
  const [showPinSettingsModal, setShowPinSettingsModal] = useState(false);
  const [showBuddyNameModal, setShowBuddyNameModal] = useState(false);
  const [showWallpaperModal, setShowWallpaperModal] = useState(false);
  const [showMuteModal, setShowMuteModal] = useState(false);

  // Form drafts
  const [buddyNameDraft, setBuddyNameDraft] = useState(buddyName);
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinSettingsPassword, setPinSettingsPassword] = useState('');
  const [showPinChangeForm, setShowPinChangeForm] = useState(false);
  const [wallpaperPreviewId, setWallpaperPreviewId] = useState<string | null>(null);
  const [editingProfileFields, setEditingProfileFields] = useState(false);
  const [profileDraft, setProfileDraft] = useState({
    buddyNickname: buddyName,
    studyLanguage: currentStudent?.profile.studyLanguage || 'English',
    targetCampus: state.workspace.targetCampus || 'IIT Bombay',
    targetExam: currentStudent?.profile.targetExam || 'JEE Main & Advanced 2027',
    dailyStudyGoalMin: currentStudent?.profile.dailyStudyGoalMin || 360,
  });
  const [sharedDailyGoalDraft, setSharedDailyGoalDraft] = useState(
    Math.round((state.workspace.sharedDailyGoalMin || 720) / 60)
  );
  const [sharedWeeklyGoalDraft, setSharedWeeklyGoalDraft] = useState(
    Math.round((state.workspace.sharedWeeklyGoalMin || 5040) / 60)
  );

  // Attachment previews (image, video, audio) & PDF reader
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [lightboxImage, setLightboxImage] = useState<{ url: string; name: string } | null>(null);
  const [readerPdf, setReaderPdf] = useState<{ title: string; subtitle?: string; blob: Blob } | null>(null);

  const anyFileInputRef = useRef<HTMLInputElement | null>(null);
  const pfpInputRef = useRef<HTMLInputElement | null>(null);
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    isBiometricSupported().then(setBiometricAvailable);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!cfg?.pinEnabled) setUnlocked(true);
  }, [cfg?.pinEnabled]);

  // Auto-mark buddy messages as read when chat is unlocked
  useEffect(() => {
    if (!unlocked) return;
    const hasUnread = state.messages.some((m) => m.studentId === buddyId && !m.readByBuddyAt && !m.deletedForAll);
    if (hasUnread) {
      markBuddyMessagesRead();
    }
  }, [unlocked, state.messages, buddyId, markBuddyMessagesRead]);

  // Voice recording elapsed timer
  useEffect(() => {
    if (!isRecordingVoice) return;
    const id = window.setInterval(() => {
      setVoiceSec((s) => {
        voiceDurationRef.current = s + 1;
        return s + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecordingVoice]);

  // Load local blob URLs for image, video & audio attachments stored in IndexedDB
  useEffect(() => {
    let active = true;
    const mediaMsgs = state.messages.filter((m) => {
      if (!m.attachmentBlobId || mediaUrls[m.attachmentBlobId]) return false;
      const k = classifyAttachment(m.attachmentType, m.attachmentName);
      return k === 'image' || k === 'video' || k === 'audio';
    });
    if (mediaMsgs.length === 0) return;

    (async () => {
      const created: Record<string, string> = {};
      for (const m of mediaMsgs) {
        if (!m.attachmentBlobId) continue;
        const blob = await getBlob(m.attachmentBlobId);
        if (blob && active) {
          created[m.attachmentBlobId] = URL.createObjectURL(blob);
        }
      }
      if (active && Object.keys(created).length > 0) {
        setMediaUrls((prev) => ({ ...prev, ...created }));
      }
    })();

    return () => {
      active = false;
    };
  }, [state.messages]);

  // Direct keyboard entry for 4-digit PIN gate (auto-unlocks on 4th digit)
  const verifyPinRef = useRef<(candidate: string) => void>(() => {});
  useEffect(() => {
    if (!cfg?.pinEnabled || unlocked || recoverWithPasswordMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        setPinError(null);
        setPinInput((prev) => {
          if (prev.length >= 4) return prev;
          const next = prev + e.key;
          if (next.length === 4) {
            window.setTimeout(() => verifyPinRef.current(next), 30);
          }
          return next;
        });
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setPinError(null);
        setPinInput((prev) => prev.slice(0, -1));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setPinInput('');
        setPinError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cfg?.pinEnabled, unlocked, recoverWithPasswordMode]);

  // Visible messages with deletedForMe, clearHistory, savedOnly, and search filters
  const visibleMessages = useMemo(() => {
    const deletedSet = new Set(cfg?.deletedForMeIds || []);
    const savedSet = new Set(cfg?.savedMessageIds || []);
    const clearedBefore = cfg?.clearedBeforeIso ? new Date(cfg.clearedBeforeIso).getTime() : 0;
    const q = searchQuery.trim().toLowerCase();

    return state.messages.filter((m) => {
      if (deletedSet.has(m.id)) return false;
      if (clearedBefore && new Date(m.createdAt).getTime() <= clearedBefore) return false;
      if (showSavedOnly && !savedSet.has(m.id)) return false;
      if (q) {
        const hay = `${m.text} ${m.attachmentName || ''} ${m.replyPreview || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.messages, cfg, showSavedOnly, searchQuery]);

  const pinnedMessages = useMemo(
    () => visibleMessages.filter((m) => m.pinned && !m.deletedForAll),
    [visibleMessages]
  );
  const activePinnedMsg = pinnedMessages.length > 0 ? pinnedMessages[pinnedCycleIdx % pinnedMessages.length] : null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleMessages.length, unlocked]);

  // Real Timer study metrics for Study Buddy Profile & Partnership Panel
  const todayIST = getStudyDayIST(new Date(nowMs));
  const weekKeyIST = getWeekKeyIST(new Date(nowMs));

  const studyStats = useMemo(() => {
    const mySess = state.sessions.filter((s) => s.studentId === myId);
    const buddySess = state.sessions.filter((s) => s.studentId === buddyId);

    const myTodaySec = mySess.filter((s) => s.studyDayIST === todayIST).reduce((a, b) => a + b.durationSec, 0);
    const myWeekSec = mySess.filter((s) => s.weekKeyIST === weekKeyIST).reduce((a, b) => a + b.durationSec, 0);
    const myTotalSec = mySess.reduce((a, b) => a + b.durationSec, 0);

    const buddyTodaySec = buddySess.filter((s) => s.studyDayIST === todayIST).reduce((a, b) => a + b.durationSec, 0);
    const buddyWeekSec = buddySess.filter((s) => s.weekKeyIST === weekKeyIST).reduce((a, b) => a + b.durationSec, 0);
    const buddyTotalSec = buddySess.reduce((a, b) => a + b.durationSec, 0);

    const sharedStreak = computeSharedStudyStreak(state.sessions, todayIST);
    const milestones = computeSharedMilestones(myTotalSec + buddyTotalSec, myWeekSec + buddyWeekSec);
    const buddyRecent = [...buddySess].sort((a, b) => b.endedAt.localeCompare(a.endedAt)).slice(0, 5);

    return {
      myTodaySec,
      myWeekSec,
      myTotalSec,
      buddyTodaySec,
      buddyWeekSec,
      buddyTotalSec,
      combinedTodaySec: myTodaySec + buddyTodaySec,
      combinedWeekSec: myWeekSec + buddyWeekSec,
      combinedTotalSec: myTotalSec + buddyTotalSec,
      sharedStreak,
      milestones,
      buddyRecent,
    };
  }, [state.sessions, myId, buddyId, todayIST, weekKeyIST]);

  if (!cfg) return null;

  // Buddy privacy rules (what buddy allows us to see)
  const buddyPrivacy = buddyCfg?.shareActivityWithBuddy || {
    showOnline: true,
    showCurrentTimer: true,
    showTodayHours: true,
    showGoalProgress: true,
    showStreak: true,
  };
  const myPrivacy = cfg.shareActivityWithBuddy || {
    showOnline: true,
    showCurrentTimer: true,
    showTodayHours: true,
    showGoalProgress: true,
    showStreak: true,
  };

  // Online detection from buddy devices (active within last 5 min) or running timer
  const buddyOnline = useMemo(() => {
    if (buddyStudent?.activeTimer?.running) return true;
    const buddyDevs = state.devices.filter((d) => d.studentId === buddyId);
    return buddyDevs.some((d) => nowMs - new Date(d.lastActiveAt).getTime() < 5 * 60 * 1000);
  }, [state.devices, buddyId, buddyStudent?.activeTimer?.running, nowMs]);

  const mutedNow = isCurrentlyMuted(cfg.muted, cfg.mutedUntilIso, nowMs);
  const lockoutSec = getRemainingLockoutSec(cfg.pinLockoutUntilMs, nowMs);

  const effectiveWallpaperId = wallpaperPreviewId || cfg.wallpaperId;
  const wallpaperObj = BUILTIN_WALLPAPERS.find((w) => w.id === effectiveWallpaperId) || BUILTIN_WALLPAPERS[0];
  const customWallpaperUrl = !wallpaperPreviewId ? cfg.customWallpaperDataUrl : undefined;

  // PIN gate handlers (supports keyboard & keypad + auto-unlock on 4th digit)
  const verifyAndUnlockPin = async (candidatePin: string) => {
    if (lockoutSec > 0) {
      setPinError(`Too many wrong attempts. Try again in ${Math.ceil(lockoutSec / 60)}m ${lockoutSec % 60}s or recover with password.`);
      return;
    }
    if (!validateFourDigitPin(candidatePin)) {
      setPinError('Enter all 4 digits.');
      return;
    }
    if (!cfg.pinHash || !cfg.pinSalt) {
      setUnlocked(true);
      setPinInput('');
      return;
    }
    const ok = await verifySecretPBKDF2(candidatePin, cfg.pinHash, cfg.pinSalt);
    if (ok) {
      setUnlocked(true);
      setPinInput('');
      setPinError(null);
      updateTogetherConfig({ failedPinAttempts: 0, pinLockoutUntilMs: undefined });
      logTogetherAudit('pin_unlocked', 'Unlocked Together private chat with personal 4-digit PIN.');
    } else {
      const next = computeNextPinFailure(cfg.failedPinAttempts || 0, Date.now());
      updateTogetherConfig({
        failedPinAttempts: next.failedPinAttempts,
        pinLockoutUntilMs: next.pinLockoutUntilMs,
      });
      setPinInput('');
      if (next.lockedNow) {
        logTogetherAudit('pin_lockout', `Temporary 5-minute lockout triggered after ${MAX_PIN_ATTEMPTS} failed PIN attempts.`);
        setPinError(`Incorrect PIN (${MAX_PIN_ATTEMPTS}/${MAX_PIN_ATTEMPTS}). Locked for 5 minutes. You can recover with your account password.`);
      } else {
        logTogetherAudit('pin_failed', `Incorrect PIN attempt ${next.failedPinAttempts}/${MAX_PIN_ATTEMPTS}.`);
        setPinError(`Incorrect 4-digit PIN (${MAX_PIN_ATTEMPTS - next.failedPinAttempts} attempts remaining).`);
      }
    }
  };
  verifyPinRef.current = (candidate: string) => {
    void verifyAndUnlockPin(candidate);
  };

  const handlePinDigit = (digit: string) => {
    if (lockoutSec > 0) return;
    setPinError(null);
    if (pinInput.length < 4) {
      const next = pinInput + digit;
      setPinInput(next);
      if (next.length === 4) {
        window.setTimeout(() => void verifyAndUnlockPin(next), 30);
      }
    }
  };

  const handleUnlockWithPin = async () => {
    await verifyAndUnlockPin(pinInput);
  };

  const handleBiometricUnlock = async () => {
    if (!cfg.biometricEnabled || !cfg.biometricCredId) return;
    const ok = await verifyDeviceBiometric(cfg.biometricCredId);
    if (ok) {
      setUnlocked(true);
      setPinInput('');
      setPinError(null);
      updateTogetherConfig({ failedPinAttempts: 0, pinLockoutUntilMs: undefined });
      logTogetherAudit('biometric_unlocked', 'Unlocked Together chat with device biometric authenticator.');
    } else {
      setPinError('Biometric verification cancelled or failed. Enter your 4-digit PIN.');
    }
  };

  const handleRecoverPinWithAccountPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await verifyCurrentAccountPassword(accountPwInput);
    if (!ok) {
      setPinError('Incorrect account password.');
      return;
    }
    updateTogetherConfig({
      pinEnabled: false,
      pinHash: undefined,
      pinSalt: undefined,
      failedPinAttempts: 0,
      pinLockoutUntilMs: undefined,
    });
    logTogetherAudit('pin_recovered', 'Recovered & cleared Chat PIN using account password.');
    setUnlocked(true);
    setRecoverWithPasswordMode(false);
    setAccountPwInput('');
    setPinError(null);
    showToast('Chat PIN recovered using your account password.', 'success');
  };

  const handleSavePinSetting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateFourDigitPin(newPin)) {
      showToast('PIN must be exactly 4 digits.', 'error');
      return;
    }
    if (newPin !== confirmNewPin) {
      showToast('Both 4-digit PIN fields must match.', 'error');
      return;
    }
    if (cfg.pinHash && pinSettingsPassword.trim()) {
      const ok = await verifyCurrentAccountPassword(pinSettingsPassword);
      if (!ok) {
        showToast('Account password verification failed.', 'error');
        return;
      }
    }
    const hashed = await hashSecretPBKDF2(newPin);
    updateTogetherConfig({
      pinEnabled: true,
      pinHash: hashed.hash,
      pinSalt: hashed.salt,
      failedPinAttempts: 0,
      pinLockoutUntilMs: undefined,
    });
    logTogetherAudit('pin_updated', 'Personal 4-digit PBKDF2-hashed Chat PIN saved.');
    setNewPin('');
    setConfirmNewPin('');
    setPinSettingsPassword('');
    setShowPinChangeForm(false);
    showToast('Personal 4-digit Chat PIN saved securely.', 'success');
  };

  const handleToggleBiometric = async () => {
    if (cfg.biometricEnabled) {
      updateTogetherConfig({ biometricEnabled: false, biometricCredId: undefined });
      showToast('Device biometric unlock disabled.', 'info');
      return;
    }
    if (!biometricAvailable) {
      showToast('Biometric quick unlock is not supported by this browser/device.', 'error');
      return;
    }
    const credId = await registerDeviceBiometric(myId, myName);
    if (!credId) {
      showToast('Biometric enrollment was cancelled or unavailable.', 'error');
      return;
    }
    updateTogetherConfig({ biometricEnabled: true, biometricCredId: credId });
    logTogetherAudit('biometric_enabled', 'Registered WebAuthn platform authenticator for Together unlock.');
    showToast('Device biometric quick unlock enabled.', 'success');
  };

  // Chat send, direct universal file attach (up to 50 MB incl. 10MB+ videos), voice messages & PFP upload
  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgText.trim()) return;
    if (editingMsg) {
      editChatMessage(editingMsg.id, msgText);
      setEditingMsg(null);
      setMsgText('');
      return;
    }
    sendChatMessage({
      text: msgText,
      replyToId: replyTo?.id,
      replyPreview: replyTo ? replyTo.text.slice(0, 90) : undefined,
    });
    setMsgText('');
    setReplyTo(null);
    setShowEmojiPicker(false);
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_ATTACHMENT_BYTES) {
      showToast('File exceeds 50 MB limit.', 'error');
      return;
    }

    setUploadProgress({ name: file.name, pct: 25 });
    const blobId = `chat_att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      setUploadProgress({ name: file.name, pct: 65 });
      await saveBlob(blobId, file);
      setUploadProgress({ name: file.name, pct: 95 });

      const kind = classifyAttachment(file.type, file.name);
      if (kind === 'image' || kind === 'video' || kind === 'audio') {
        const url = URL.createObjectURL(file);
        setMediaUrls((prev) => ({ ...prev, [blobId]: url }));
      }
      const defaultCaption =
        kind === 'pdf'
          ? `Shared PDF: ${file.name}`
          : kind === 'image'
          ? `Shared image: ${file.name}`
          : kind === 'video'
          ? `Shared video (${formatFileSize(file.size)}): ${file.name}`
          : kind === 'audio'
          ? `Shared audio: ${file.name}`
          : kind === 'archive'
          ? `Shared archive: ${file.name}`
          : kind === 'sheet'
          ? `Shared sheet: ${file.name}`
          : `Shared file: ${file.name}`;

      sendChatMessage({
        text: msgText.trim() || defaultCaption,
        replyToId: replyTo?.id,
        replyPreview: replyTo ? replyTo.text.slice(0, 90) : undefined,
        attachmentName: file.name,
        attachmentType: file.type || (kind === 'pdf' ? 'application/pdf' : 'application/octet-stream'),
        attachmentSizeBytes: file.size,
        attachmentBlobId: blobId,
      });
      setMsgText('');
      setReplyTo(null);
      setUploadProgress({ name: file.name, pct: 100 });
      window.setTimeout(() => setUploadProgress(null), 500);
    } catch {
      setUploadProgress(null);
      showToast('Could not save attachment to local vault.', 'error');
    }
  };

  const startVoiceRecording = async () => {
    if (isRecordingVoice) return;
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast('Microphone recording is not supported in this browser.', 'error');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime =
        typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/ogg')
          ? 'audio/ogg'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      voiceChunksRef.current = [];
      voiceCancelledRef.current = false;
      voiceDurationRef.current = 0;
      setVoiceSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) voiceChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setIsRecordingVoice(false);
        if (voiceCancelledRef.current || voiceChunksRef.current.length === 0) {
          setVoiceSec(0);
          return;
        }
        const mime = recorder.mimeType || 'audio/webm';
        const ext = mime.includes('ogg') ? 'ogg' : mime.includes('mp4') ? 'm4a' : 'webm';
        const blob = new Blob(voiceChunksRef.current, { type: mime });
        const dur = Math.max(1, voiceDurationRef.current);
        const mm = String(Math.floor(dur / 60)).padStart(2, '0');
        const ss = String(dur % 60).padStart(2, '0');
        const fileName = `Voice_Message_${mm}-${ss}.${ext}`;
        const blobId = `chat_voice_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        await saveBlob(blobId, blob);
        const url = URL.createObjectURL(blob);
        setMediaUrls((prev) => ({ ...prev, [blobId]: url }));
        sendChatMessage({
          text: `Voice Message (${mm}:${ss})`,
          replyToId: replyTo?.id,
          replyPreview: replyTo ? replyTo.text.slice(0, 90) : undefined,
          attachmentName: fileName,
          attachmentType: mime,
          attachmentSizeBytes: blob.size,
          attachmentBlobId: blobId,
        });
        setReplyTo(null);
        setVoiceSec(0);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingVoice(true);
    } catch {
      showToast('Microphone permission denied or unavailable.', 'error');
    }
  };

  const stopVoiceRecording = (cancel: boolean) => {
    voiceCancelledRef.current = cancel;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      setIsRecordingVoice(false);
      setVoiceSec(0);
    }
  };

  const handleUploadMyPfp = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file for your profile photo.', 'error');
      return;
    }
    try {
      const dataUrl = await compressProfileImage(file, 256);
      updateProfile({ avatarDataUrl: dataUrl });
      showToast('Your profile photo (PFP) has been updated and synced!', 'success');
    } catch {
      showToast('Could not process profile photo.', 'error');
    }
  };

  const handleOpenOrDownloadAttachment = async (m: ChatMessage, forceDownload = false) => {
    if (!m.attachmentBlobId) {
      showToast('Attachment binary is stored locally on the sender’s device vault.', 'info');
      return;
    }
    const blob = await getBlob(m.attachmentBlobId);
    if (!blob) {
      showToast('Attachment file is not in this device’s local IndexedDB vault.', 'error');
      return;
    }
    const kind = classifyAttachment(m.attachmentType, m.attachmentName);
    if (!forceDownload && kind === 'pdf') {
      setReaderPdf({
        title: m.attachmentName || 'Shared PDF',
        subtitle: `Shared in Together · ${formatFileSize(m.attachmentSizeBytes)}`,
        blob,
      });
      return;
    }
    if (!forceDownload && kind === 'image') {
      const url = mediaUrls[m.attachmentBlobId] || URL.createObjectURL(blob);
      setLightboxImage({ url, name: m.attachmentName || 'Shared Image' });
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = m.attachmentName || 'attachment';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleUploadCustomWallpaper = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file for wallpaper.', 'error');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      showToast('Wallpaper image must be under 3 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateTogetherConfig({ customWallpaperDataUrl: reader.result, randomGalleryEnabled: false });
        setWallpaperPreviewId(null);
        showToast('Custom chat wallpaper applied.', 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const formatMsgTime = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

  const formatDayDivider = (iso: string) => {
    const day = getStudyDayIST(new Date(iso));
    if (day === todayIST) return 'Today';
    return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const wallpaperInlineStyle: React.CSSProperties | undefined = customWallpaperUrl
    ? {
        backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.12), rgba(15, 23, 42, 0.12)), url(${customWallpaperUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    : undefined;

  // =========================================================================
  // SECTION B: LOCKED PIN GATE VIEW
  // =========================================================================
  if (cfg.pinEnabled && !unlocked) {
    return (
      <div
        style={wallpaperInlineStyle}
        className={`h-[calc(100vh-7.5rem)] min-h-[540px] rounded-2xl border border-slate-200/80 dark:border-slate-800 ${wallpaperObj.className} flex items-center justify-center p-4`}
      >
        <div className="w-full max-w-[370px] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xl p-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-[#3555e8] flex items-center justify-center mx-auto mb-3">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Together is Locked</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Personal 4-digit PIN lock for {myName}&apos;s private chat view
          </p>

          {!recoverWithPasswordMode ? (
            <>
              {/* 4 PIN Indicators */}
              <div className="flex items-center justify-center gap-3.5 mb-3">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={`w-3.5 h-3.5 rounded-full transition-all ${
                      pinInput.length > i ? 'bg-[#3555e8] scale-110' : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                ))}
              </div>

              <div className="py-2 px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono tracking-[0.35em] text-slate-500 mb-3">
                {pinInput ? '●'.repeat(pinInput.length) : 'Type 4-digit PIN (auto-opens)'}
              </div>

              {lockoutSec > 0 && (
                <div className="mb-3 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-[11px] font-semibold">
                  Locked after {MAX_PIN_ATTEMPTS} failed tries · Retry in {Math.floor(lockoutSec / 60)}m {lockoutSec % 60}s
                </div>
              )}

              {pinError && <p className="text-xs text-rose-600 font-semibold mb-3">{pinError}</p>}

              {/* Touch-friendly 3x4 Numeric Keypad */}
              <div className="grid grid-cols-3 gap-2 mb-4">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', 'Del'].map((key) => (
                  <button
                    key={key}
                    type="button"
                    disabled={lockoutSec > 0}
                    onClick={() => {
                      if (key === 'Clear') setPinInput('');
                      else if (key === 'Del') setPinInput((p) => p.slice(0, -1));
                      else handlePinDigit(key);
                    }}
                    className="h-12 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 disabled:opacity-40 border border-slate-200/80 dark:border-slate-700 text-sm font-bold text-slate-800 dark:text-slate-100 transition-all"
                  >
                    {key}
                  </button>
                ))}
              </div>

              <div className="space-y-2 mb-3">
                <button
                  type="button"
                  disabled={lockoutSec > 0}
                  onClick={handleUnlockWithPin}
                  className="w-full py-2.5 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] disabled:opacity-50 text-white text-xs font-semibold"
                >
                  Unlock Chat
                </button>

                {cfg.biometricEnabled && biometricAvailable && (
                  <button
                    type="button"
                    onClick={handleBiometricUnlock}
                    className="w-full py-2.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30 text-[#3555e8] dark:text-blue-400 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Fingerprint className="w-4 h-4" />
                    Quick Unlock with Device Biometrics
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setRecoverWithPasswordMode(true);
                  setPinError(null);
                }}
                className="text-xs font-semibold text-[#3555e8] hover:underline"
              >
                Forgot PIN? Recover with account password
              </button>
            </>
          ) : (
            <form onSubmit={handleRecoverPinWithAccountPassword} className="space-y-3 text-left">
              <p className="text-[11px] text-slate-500">
                Verify your {myName} account password to unlock Together and reset your personal PIN.
              </p>
              <input
                type="password"
                value={accountPwInput}
                onChange={(e) => setAccountPwInput(e.target.value)}
                placeholder="Enter your account password"
                required
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
              {pinError && <p className="text-xs text-rose-600 font-semibold">{pinError}</p>}
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#3555e8] text-white text-xs font-semibold">
                Verify &amp; Unlock
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecoverWithPasswordMode(false);
                  setPinError(null);
                }}
                className="w-full py-2 text-xs font-semibold text-slate-500"
              >
                Back to PIN Keypad
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // SECTIONS A, C–J: UNLOCKED PRIVATE CHAT WORKSPACE
  // =========================================================================
  const sharedDailyGoalMin = state.workspace.sharedDailyGoalMin || 720;
  const sharedWeeklyGoalMin = state.workspace.sharedWeeklyGoalMin || 5040;
  const sharedDailyPct = Math.min(100, Math.round((studyStats.combinedTodaySec / (sharedDailyGoalMin * 60)) * 100));
  const sharedWeeklyPct = Math.min(100, Math.round((studyStats.combinedWeekSec / (sharedWeeklyGoalMin * 60)) * 100));
  const buddyDailyGoalMin = buddyStudent?.profile.dailyStudyGoalMin || 360;
  const buddyDailyPct = Math.min(100, Math.round((studyStats.buddyTodaySec / (buddyDailyGoalMin * 60)) * 100));

  return (
    <div
      style={wallpaperInlineStyle}
      className={`h-[calc(100vh-7.5rem)] min-h-[540px] rounded-2xl border border-slate-200/80 dark:border-slate-800 ${wallpaperObj.className} flex flex-col overflow-hidden shadow-xs relative`}
    >
      {/* TOP PRIVATE CHAT HEADER */}
      <div className="px-3 sm:px-4 py-2.5 sm:py-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {/* Clickable Study Buddy Avatar -> Shows Buddy PFP & Opens Profile */}
          <button
            type="button"
            onClick={() => {
              setProfileDraft({
                buddyNickname: buddyName,
                studyLanguage: currentStudent?.profile.studyLanguage || 'English',
                targetCampus: state.workspace.targetCampus || 'IIT Bombay',
                targetExam: currentStudent?.profile.targetExam || 'JEE Main & Advanced 2027',
                dailyStudyGoalMin: currentStudent?.profile.dailyStudyGoalMin || 360,
              });
              setEditingProfileFields(false);
              setShowBuddyProfileModal(true);
            }}
            className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-emerald-600 text-white font-bold text-sm flex items-center justify-center shrink-0 hover:ring-2 hover:ring-[#3555e8]/40 transition-all overflow-visible"
            title="Tap to view Study Buddy profile & photo"
          >
            {buddyStudent?.profile.avatarDataUrl ? (
              <img
                src={buddyStudent.profile.avatarDataUrl}
                alt={buddyName}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              buddyName.charAt(0).toUpperCase()
            )}
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-slate-900 ${
                buddyOnline ? 'bg-emerald-500' : 'bg-slate-400'
              }`}
            />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowBuddyProfileModal(true)}
                className="text-sm font-bold text-slate-900 dark:text-white truncate hover:text-[#3555e8]"
              >
                {buddyName}
              </button>
              <button
                type="button"
                onClick={() => {
                  setBuddyNameDraft(buddyName);
                  setShowBuddyNameModal(true);
                }}
                className="text-slate-400 hover:text-[#3555e8] shrink-0"
                title="Edit Study Buddy Name"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              {mutedNow && (
                <span title={formatMuteRemaining(cfg.muted, cfg.mutedUntilIso, nowMs)} className="inline-flex shrink-0">
                  <BellOff className="w-3.5 h-3.5 text-amber-500" />
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500 truncate flex items-center gap-1.5">
              {buddyPrivacy.showCurrentTimer && buddyStudent?.activeTimer?.running ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  Studying {buddyStudent.activeTimer.subject} ({buddyStudent.activeTimer.activity})
                </span>
              ) : (
                <span>{buddyPrivacy.showOnline && buddyOnline ? 'Online' : 'Offline'}</span>
              )}
              {!syncStatus.isOnline && (
                <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                  · <WifiOff className="w-3 h-3" /> Offline queue
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Header Action Icons */}
        <div className="flex items-center gap-0.5 sm:gap-1 relative shrink-0">
          <button
            type="button"
            onClick={() => setShowPartnershipDrawer((v) => !v)}
            className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
              showPartnershipDrawer
                ? 'bg-[#3555e8] text-white'
                : 'bg-blue-50 dark:bg-blue-950/40 text-[#3555e8] dark:text-blue-400 hover:bg-blue-100'
            }`}
            title="Study Partnership Goals & Streak"
          >
            <Users className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Partnership</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSearchBar((v) => !v)}
            className={`p-2 rounded-lg ${showSearchBar ? 'bg-blue-50 text-[#3555e8]' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            title="Search Messages"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowSavedOnly((v) => !v)}
            className={`p-2 rounded-lg ${showSavedOnly ? 'bg-blue-50 text-[#3555e8]' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            title="Saved Messages"
          >
            <Bookmark className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (cfg.pinEnabled) {
                setUnlocked(false);
                logTogetherAudit('chat_locked_manual', 'Locked Together chat from header.');
              } else {
                setShowPinSettingsModal(true);
              }
            }}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            title={cfg.pinEnabled ? 'Lock Together Now' : 'Personal Chat Lock & PIN'}
          >
            {cfg.pinEnabled ? <Lock className="w-4 h-4 text-[#3555e8]" /> : <Unlock className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setShowMenu((v) => !v)}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Chat Options"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {/* SECTION F: EXACT 6-ITEM CHAT OPTIONS MENU */}
          {showMenu && (
            <div className="absolute right-0 top-11 w-60 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xl py-1.5 z-40 text-xs">
              {[
                { label: 'Search Messages', icon: Search, action: () => setShowSearchBar(true) },
                {
                  label: 'Edit Study Buddy Name',
                  icon: Edit3,
                  action: () => {
                    setBuddyNameDraft(buddyName);
                    setShowBuddyNameModal(true);
                  },
                },
                { label: 'Personal Chat Lock & PIN', icon: Shield, action: () => setShowPinSettingsModal(true) },
                { label: 'Wallpaper & Random Gallery', icon: ImageIcon, action: () => setShowWallpaperModal(true) },
                {
                  label: mutedNow ? 'Notification Mute Settings (Muted)' : 'Mute Notifications',
                  icon: mutedNow ? BellOff : Bell,
                  action: () => setShowMuteModal(true),
                },
                {
                  label: 'Clear History',
                  icon: Trash2,
                  danger: true,
                  action: () => setConfirmClearHistory(true),
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      item.action();
                    }}
                    className={`w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium flex items-center gap-2.5 ${
                      item.danger ? 'text-rose-600' : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* SEARCH BAR */}
      {showSearchBar && (
        <div className="px-4 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search messages, formulas, links, or filenames..."
            autoFocus
            className="flex-1 bg-transparent focus:outline-none text-slate-900 dark:text-white"
          />
          {searchQuery && (
            <span className="text-[11px] font-mono text-slate-400">{visibleMessages.length} found</span>
          )}
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setShowSearchBar(false);
            }}
            className="p-1 text-slate-400 hover:text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SAVED MESSAGES FILTER BAR */}
      {showSavedOnly && (
        <div className="px-4 py-1.5 bg-blue-50/90 dark:bg-blue-950/50 border-b border-blue-200/70 dark:border-blue-900 flex items-center justify-between text-xs">
          <span className="font-semibold text-[#3555e8] inline-flex items-center gap-1.5">
            <Bookmark className="w-3.5 h-3.5" /> Showing Saved Messages ({visibleMessages.length})
          </span>
          <button type="button" onClick={() => setShowSavedOnly(false)} className="text-[11px] font-bold text-[#3555e8] hover:underline">
            Show All Chat
          </button>
        </div>
      )}

      {/* PINNED MESSAGES BANNER */}
      {activePinnedMsg && (
        <div className="px-4 py-2 bg-white/90 dark:bg-slate-800/95 border-b border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => setPinnedCycleIdx((i) => i + 1)}
            className="flex items-center gap-2 min-w-0 text-left flex-1"
            title="Click to cycle pinned messages"
          >
            <Pin className="w-3.5 h-3.5 text-[#3555e8] shrink-0" />
            <span className="text-[10px] font-bold text-[#3555e8] shrink-0">
              PINNED {pinnedMessages.length > 1 ? `(${(pinnedCycleIdx % pinnedMessages.length) + 1}/${pinnedMessages.length})` : ''}
            </span>
            <span className="truncate text-slate-700 dark:text-slate-200 font-medium">{activePinnedMsg.text}</span>
          </button>
          <button
            type="button"
            onClick={() => togglePinChatMessage(activePinnedMsg.id)}
            className="text-[11px] font-semibold text-slate-400 hover:text-slate-600 shrink-0"
          >
            Unpin
          </button>
        </div>
      )}

      {/* MAIN BODY: CHAT FEED + OPTIONAL STUDY PARTNERSHIP SIDE PANEL */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* CHAT MESSAGES FEED */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-2.5">
          {visibleMessages.length === 0 ? (
            <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center gap-2">
              <div className="px-4 py-3 rounded-2xl bg-white/90 dark:bg-slate-800/90 text-xs text-slate-600 dark:text-slate-300 shadow-xs max-w-sm">
                {showSavedOnly
                  ? 'No saved messages yet. Tap any message to bookmark formulas, doubts, or notes.'
                  : searchQuery
                  ? `No messages matched "${searchQuery}".`
                  : `Private study chat between ${myName} & ${buddyName}. Share doubts, PDFs, images, links, or $math$ equations.`}
              </div>
            </div>
          ) : (
            visibleMessages.map((m, idx) => {
              const isMine = m.studentId === myId;
              const prev = idx > 0 ? visibleMessages[idx - 1] : null;
              const showDayPill = !prev || getStudyDayIST(new Date(prev.createdAt)) !== getStudyDayIST(new Date(m.createdAt));
              const isSaved = (cfg.savedMessageIds || []).includes(m.id);
              const attKind = m.attachmentName ? classifyAttachment(m.attachmentType, m.attachmentName) : null;
              const mediaUrl = m.attachmentBlobId ? mediaUrls[m.attachmentBlobId] : undefined;
              const richSegments = !m.deletedForAll ? parseRichMessageSegments(m.text) : [];

              return (
                <React.Fragment key={m.id}>
                  {showDayPill && (
                    <div className="flex justify-center my-2">
                      <span className="px-3 py-1 rounded-full bg-white/90 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 shadow-2xs">
                        {formatDayDivider(m.createdAt)}
                      </span>
                    </div>
                  )}

                  <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      onClick={() => !m.deletedForAll && setSelectedMsg(m)}
                      className={`cursor-pointer max-w-[85%] sm:max-w-[68%] rounded-2xl px-3.5 py-2 shadow-2xs text-[13px] transition-shadow hover:shadow-sm ${
                        isMine
                          ? 'bg-[#dcf8c6] dark:bg-emerald-900/80 text-slate-900 dark:text-white rounded-br-sm'
                          : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-bl-sm'
                      }`}
                    >
                      {/* Reply Preview */}
                      {m.replyPreview && !m.deletedForAll && (
                        <div className="mb-1.5 pl-2 py-0.5 rounded-r bg-black/5 dark:bg-white/5 border-l-2 border-[#3555e8] text-[11px] text-slate-600 dark:text-slate-300 truncate">
                          {m.replyPreview}
                        </div>
                      )}

                      {/* Attachment Card (Image / Video / Audio-Voice / PDF / Archive / Sheet / Document) */}
                      {!m.deletedForAll && m.attachmentName && (
                        <div
                          className="mb-2"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (attKind !== 'video' && attKind !== 'audio') {
                              handleOpenOrDownloadAttachment(m, false);
                            }
                          }}
                        >
                          {attKind === 'image' && mediaUrl ? (
                            <div className="rounded-xl overflow-hidden border border-black/10 bg-black/5">
                              <img
                                src={mediaUrl}
                                alt={m.attachmentName}
                                className="max-h-56 w-full object-cover"
                              />
                              <div className="px-2.5 py-1 flex items-center justify-between text-[10.5px] bg-white/80 dark:bg-slate-900/80">
                                <span className="truncate font-semibold">{m.attachmentName}</span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenOrDownloadAttachment(m, true);
                                  }}
                                  className="text-[#3555e8] font-bold inline-flex items-center gap-0.5 ml-2 shrink-0"
                                >
                                  <Download className="w-3 h-3" /> Save
                                </button>
                              </div>
                            </div>
                          ) : attKind === 'video' && mediaUrl ? (
                            <div className="rounded-xl overflow-hidden border border-black/10 bg-black">
                              <video
                                src={mediaUrl}
                                controls
                                playsInline
                                className="max-h-64 w-full bg-black"
                              />
                              <div className="px-2.5 py-1.5 flex items-center justify-between text-[10.5px] bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200">
                                <span className="truncate font-semibold inline-flex items-center gap-1">
                                  <FileVideo className="w-3 h-3 text-purple-600 shrink-0" />
                                  {m.attachmentName} {m.attachmentSizeBytes ? `(${formatFileSize(m.attachmentSizeBytes)})` : ''}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenOrDownloadAttachment(m, true);
                                  }}
                                  className="text-[#3555e8] font-bold inline-flex items-center gap-0.5 ml-2 shrink-0"
                                >
                                  <Download className="w-3 h-3" /> Save
                                </button>
                              </div>
                            </div>
                          ) : attKind === 'audio' && mediaUrl ? (
                            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700 space-y-1.5 min-w-[230px]">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-bold text-[#3555e8] inline-flex items-center gap-1 truncate">
                                  <Mic className="w-3.5 h-3.5 shrink-0" />
                                  {m.attachmentName}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenOrDownloadAttachment(m, true);
                                  }}
                                  className="text-slate-400 hover:text-[#3555e8] shrink-0"
                                  title="Download audio"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <audio src={mediaUrl} controls className="w-full h-9" />
                            </div>
                          ) : (
                            <div className="p-2.5 rounded-xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <div
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                    attKind === 'pdf'
                                      ? 'bg-rose-50 text-rose-600'
                                      : attKind === 'video'
                                      ? 'bg-purple-50 text-purple-600'
                                      : attKind === 'audio'
                                      ? 'bg-indigo-50 text-indigo-600'
                                      : attKind === 'archive'
                                      ? 'bg-amber-50 text-amber-600'
                                      : attKind === 'sheet'
                                      ? 'bg-emerald-50 text-emerald-600'
                                      : 'bg-blue-50 text-[#3555e8]'
                                  }`}
                                >
                                  {attKind === 'pdf' ? (
                                    <BookOpen className="w-4 h-4" />
                                  ) : attKind === 'video' ? (
                                    <FileVideo className="w-4 h-4" />
                                  ) : attKind === 'audio' ? (
                                    <FileAudio className="w-4 h-4" />
                                  ) : attKind === 'archive' ? (
                                    <FileArchive className="w-4 h-4" />
                                  ) : attKind === 'sheet' ? (
                                    <FileSpreadsheet className="w-4 h-4" />
                                  ) : (
                                    <FileText className="w-4 h-4" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold truncate">{m.attachmentName}</div>
                                  <div className="text-[10px] text-slate-500">
                                    {attKind === 'pdf'
                                      ? 'Tap to open in PDF Reader'
                                      : attKind === 'video'
                                      ? 'Video'
                                      : attKind === 'audio'
                                      ? 'Audio / Voice'
                                      : attKind === 'archive'
                                      ? 'ZIP Archive'
                                      : attKind === 'sheet'
                                      ? 'Spreadsheet'
                                      : 'File'}{' '}
                                    {m.attachmentSizeBytes ? `· ${formatFileSize(m.attachmentSizeBytes)}` : ''}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenOrDownloadAttachment(m, true);
                                }}
                                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:text-[#3555e8] shrink-0"
                                title="Download attachment"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Message Body (Safe Text + Clickable Links + Formatted Math) */}
                      {m.deletedForAll ? (
                        <span className="italic text-xs text-slate-400">This message was deleted</span>
                      ) : (
                        <div className="whitespace-pre-wrap break-words leading-relaxed">
                          {richSegments.map((seg, sIdx) => {
                            if (seg.kind === 'link') {
                              return (
                                <a
                                  key={sIdx}
                                  href={seg.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-[#3555e8] dark:text-blue-400 underline break-all font-medium"
                                >
                                  {seg.label}
                                </a>
                              );
                            }
                            if (seg.kind === 'math') {
                              return (
                                <span
                                  key={sIdx}
                                  className="inline-block px-1.5 py-0.5 mx-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800 font-serif italic font-semibold text-slate-900 dark:text-blue-200"
                                  title={seg.raw}
                                >
                                  {seg.rendered}
                                </span>
                              );
                            }
                            return <React.Fragment key={sIdx}>{seg.value}</React.Fragment>;
                          })}
                        </div>
                      )}

                      {/* Footer: Saved / Pinned / Edited / Time / Delivery & Read Status / Retry */}
                      <div className="flex items-center justify-end gap-1.5 mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                        {isSaved && <Bookmark className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />}
                        {m.pinned && <Pin className="w-2.5 h-2.5 text-[#3555e8]" />}
                        {m.edited && <span>edited</span>}
                        <span>{formatMsgTime(m.createdAt)}</span>
                        {isMine && (
                          <>
                            {m.status === 'queued' || m.status === 'failed' ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  retryQueuedMessage(m.id);
                                }}
                                className="inline-flex items-center gap-0.5 text-amber-600 font-bold hover:underline"
                                title="Queued offline — tap to retry sending"
                              >
                                {m.status === 'failed' ? <AlertCircle className="w-3 h-3 text-rose-500" /> : <Clock className="w-3 h-3" />}
                                Retry
                              </button>
                            ) : m.readByBuddyAt || m.status === 'read' ? (
                              <span title="Read by Study Buddy" className="inline-flex">
                                <CheckCheck className="w-3.5 h-3.5 text-[#3555e8]" />
                              </span>
                            ) : m.status === 'delivered' ? (
                              <span title="Delivered" className="inline-flex">
                                <CheckCheck className="w-3.5 h-3.5 text-slate-400" />
                              </span>
                            ) : (
                              <span title="Sent" className="inline-flex">
                                <Check className="w-3.5 h-3.5 text-slate-400" />
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* SECTION H: STUDY PARTNERSHIP SIDE PANEL (DESKTOP SIDEBAR / MOBILE OVERLAY) */}
        {showPartnershipDrawer && (
          <div className="w-full sm:w-80 bg-white dark:bg-slate-900 border-l border-slate-200/80 dark:border-slate-800 overflow-y-auto p-4 space-y-4 text-xs absolute inset-y-0 right-0 sm:static z-30 shadow-xl sm:shadow-none">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#3555e8]" />
                Study Partnership
              </h4>
              <button type="button" onClick={() => setShowPartnershipDrawer(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Shared Streak & Combined Study Time */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900">
                <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400 flex items-center gap-1">
                  <Flame className="w-3 h-3" /> Shared Streak
                </div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {studyStats.sharedStreak} {studyStats.sharedStreak === 1 ? 'day' : 'days'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900">
                <div className="text-[10px] font-bold uppercase text-[#3555e8]">Combined Today</div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {formatDurationHM(studyStats.combinedTodaySec)}
                </div>
              </div>
            </div>

            {/* Individual vs Combined Breakdown */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 space-y-2">
              <div className="font-bold text-slate-800 dark:text-slate-100">Individual &amp; Combined Study Time</div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">{myName} (Today / Week)</span>
                <span className="font-mono font-bold text-[#3555e8]">
                  {formatDurationHM(studyStats.myTodaySec)} / {formatDurationHM(studyStats.myWeekSec)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">{buddyName} (Today / Week)</span>
                <span className="font-mono font-bold text-emerald-600">
                  {buddyPrivacy.showTodayHours
                    ? `${formatDurationHM(studyStats.buddyTodaySec)} / ${formatDurationHM(studyStats.buddyWeekSec)}`
                    : 'Private'}
                </span>
              </div>
              <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-700 flex items-center justify-between">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Combined Weekly</span>
                <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                  {formatDurationHM(studyStats.combinedWeekSec)}
                </span>
              </div>
            </div>

            {/* Shared Daily & Weekly Goals */}
            <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-3">
              <div className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#3555e8]" /> Shared Goals
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span>Daily Goal ({Math.round(sharedDailyGoalMin / 60)}h combined)</span>
                  <span className="font-bold text-[#3555e8]">{sharedDailyPct}%</span>
                </div>
                <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-[#3555e8] rounded-full" style={{ width: `${sharedDailyPct}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span>Weekly Goal ({Math.round(sharedWeeklyGoalMin / 60)}h combined)</span>
                  <span className="font-bold text-emerald-600">{sharedWeeklyPct}%</span>
                </div>
                <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${sharedWeeklyPct}%` }} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Daily (hrs)</label>
                  <input
                    type="number"
                    min={2}
                    max={32}
                    value={sharedDailyGoalDraft}
                    onChange={(e) => setSharedDailyGoalDraft(Math.max(2, Number(e.target.value) || 12))}
                    className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Weekly (hrs)</label>
                  <input
                    type="number"
                    min={10}
                    max={200}
                    value={sharedWeeklyGoalDraft}
                    onChange={(e) => setSharedWeeklyGoalDraft(Math.max(10, Number(e.target.value) || 84))}
                    className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  updateWorkspace({
                    sharedDailyGoalMin: sharedDailyGoalDraft * 60,
                    sharedWeeklyGoalMin: sharedWeeklyGoalDraft * 60,
                  });
                  showToast('Shared daily & weekly study goals updated.', 'success');
                }}
                className="w-full py-1.5 rounded-lg bg-[#3555e8] text-white font-semibold"
              >
                Save Shared Goals
              </button>
            </div>

            {/* Progress Milestones */}
            <div className="space-y-1.5">
              <div className="font-bold text-slate-800 dark:text-slate-100">Progress Milestones</div>
              {studyStats.milestones.map((ms) => (
                <div
                  key={ms.id}
                  className="p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">{ms.label}</div>
                    <div className="text-[10.5px] text-slate-400">
                      {ms.currentHours.toFixed(1)}h / {ms.targetHours}h
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      ms.achieved
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {ms.achieved ? 'Achieved' : `${Math.min(99, Math.round((ms.currentHours / ms.targetHours) * 100))}%`}
                  </span>
                </div>
              ))}
            </div>

            {/* Buddy Recent Activity */}
            <div className="space-y-1.5">
              <div className="font-bold text-slate-800 dark:text-slate-100">{buddyName}&apos;s Recent Activity</div>
              {!buddyPrivacy.showTodayHours ? (
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-400">
                  Hidden by {buddyName}&apos;s privacy settings.
                </div>
              ) : studyStats.buddyRecent.length === 0 ? (
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-400">
                  No logged timer sessions yet.
                </div>
              ) : (
                studyStats.buddyRecent.map((s) => (
                  <div key={s.id} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {s.subject} · {s.activity}
                      </div>
                      <div className="text-[10px] text-slate-400">{s.studyDayIST}</div>
                    </div>
                    <span className="font-mono font-bold text-emerald-600 shrink-0">{formatDurationHM(s.durationSec)}</span>
                  </div>
                ))
              )}
            </div>

            {/* My Privacy Controls for Buddy */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 space-y-2">
              <div className="font-bold text-slate-800 dark:text-slate-100">Your Privacy Controls</div>
              {[
                { key: 'showOnline', label: 'Share Online Status' },
                { key: 'showTodayHours', label: 'Share Today’s Study Time & Activity' },
                { key: 'showCurrentTimer', label: 'Share Currently Studying Status' },
                { key: 'showGoalProgress', label: 'Share Daily Goal Progress' },
                { key: 'showStreak', label: 'Share Study Streak' },
              ].map((opt) => (
                <label key={opt.key} className="flex items-center justify-between gap-2 cursor-pointer text-[11px]">
                  <span className="text-slate-600 dark:text-slate-300">{opt.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(myPrivacy[opt.key as keyof typeof myPrivacy])}
                    onChange={(e) =>
                      updateTogetherConfig({
                        shareActivityWithBuddy: {
                          ...myPrivacy,
                          [opt.key]: e.target.checked,
                        },
                      })
                    }
                    className="accent-[#3555e8] w-3.5 h-3.5"
                  />
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* UPLOAD PROGRESS BAR */}
      {uploadProgress && (
        <div className="px-4 py-2 bg-blue-50 dark:bg-blue-950/60 border-t border-blue-200 dark:border-blue-900 flex items-center gap-3 text-xs">
          <Upload className="w-3.5 h-3.5 text-[#3555e8] animate-bounce shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="flex justify-between text-[11px] font-semibold text-[#3555e8]">
              <span className="truncate">Uploading {uploadProgress.name}</span>
              <span>{uploadProgress.pct}%</span>
            </div>
            <div className="h-1 bg-blue-200 dark:bg-blue-900 rounded-full overflow-hidden mt-1">
              <div className="h-full bg-[#3555e8] transition-all" style={{ width: `${uploadProgress.pct}%` }} />
            </div>
          </div>
        </div>
      )}

      {/* REPLY / EDIT BANNER */}
      {(replyTo || editingMsg) && (
        <div className="px-4 py-2 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
          <div className="truncate text-slate-600 dark:text-slate-300">
            <strong className="text-[#3555e8]">{editingMsg ? 'Editing message:' : 'Replying to:'}</strong>{' '}
            {(editingMsg || replyTo)?.text}
          </div>
          <button
            type="button"
            onClick={() => {
              setReplyTo(null);
              setEditingMsg(null);
              setMsgText('');
            }}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* EMOJI QUICK BAR */}
      {showEmojiPicker && (
        <div className="px-4 py-2 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
          {QUICK_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => setMsgText((t) => t + em)}
              className="text-lg hover:scale-110 transition-transform"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {/* DIRECT UNIVERSAL FILE INPUT (ALL FILES INCL. 10MB+ VIDEOS, PDFs, ZIPs, SHEETS) */}
      <input
        ref={anyFileInputRef}
        type="file"
        accept="*/*"
        onChange={handleAttachFile}
        className="hidden"
      />
      <input
        ref={pfpInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadMyPfp}
        className="hidden"
      />

      {/* BOTTOM MESSAGE COMPOSER (DIRECT ATTACH + VOICE MESSAGE + EMOJI + SEND) */}
      {isRecordingVoice ? (
        <div className="px-3 sm:px-4 py-2.5 bg-rose-50 dark:bg-rose-950/50 border-t border-rose-200 dark:border-rose-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-bold text-rose-700 dark:text-rose-300">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
            <span>Recording Voice Message…</span>
            <span className="font-mono">
              {String(Math.floor(voiceSec / 60)).padStart(2, '0')}:{String(voiceSec % 60).padStart(2, '0')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => stopVoiceRecording(true)}
              className="px-3 py-1.5 rounded-full border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => stopVoiceRecording(false)}
              className="px-3.5 py-1.5 rounded-full bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Square className="w-3 h-3 fill-current" />
              Send Voice
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSend}
          className="px-2.5 sm:px-3.5 py-2.5 bg-white/95 dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-1.5 sm:gap-2"
        >
          <button
            type="button"
            onClick={() => anyFileInputRef.current?.click()}
            className="p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#3555e8] transition-colors"
            title="Attach any file — Images, 10MB+ Videos, PDFs, ZIPs, Sheets (up to 50 MB)"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={startVoiceRecording}
            className="p-2 rounded-full text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 transition-colors"
            title="Record Voice Message"
          >
            <Mic className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowEmojiPicker((v) => !v)}
            className={`p-2 rounded-full transition-colors ${showEmojiPicker ? 'bg-blue-50 text-[#3555e8]' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            title="Emoji"
          >
            <Smile className="w-4 h-4" />
          </button>
          <input
            value={msgText}
            onChange={(e) => setMsgText(e.target.value)}
            placeholder="Type a message, link, or attach videos/files..."
            className="flex-1 min-w-0 px-3.5 sm:px-4 py-2 rounded-full bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#3555e8]/25"
          />
          <button
            type="submit"
            disabled={!msgText.trim()}
            className="w-9 h-9 rounded-full bg-[#3555e8] hover:bg-[#2a47d6] disabled:opacity-45 text-white flex items-center justify-center shrink-0 transition-opacity"
            title="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      )}

      {/* MESSAGE ACTION MODAL */}
      {selectedMsg && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedMsg(null)}
        >
          <div
            className="w-full sm:max-w-xs bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl py-2 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 truncate">
              {selectedMsg.text}
            </div>
            <button
              type="button"
              onClick={() => {
                setReplyTo(selectedMsg);
                setSelectedMsg(null);
              }}
              className="w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 font-medium"
            >
              <Reply className="w-4 h-4 text-slate-400" /> Reply
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(selectedMsg.text);
                showToast('Copied message text.', 'info');
                setSelectedMsg(null);
              }}
              className="w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 font-medium"
            >
              <Copy className="w-4 h-4 text-slate-400" /> Copy
            </button>
            <button
              type="button"
              onClick={() => {
                togglePinChatMessage(selectedMsg.id);
                setSelectedMsg(null);
              }}
              className="w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 font-medium"
            >
              <Pin className="w-4 h-4 text-slate-400" /> {selectedMsg.pinned ? 'Unpin' : 'Pin'}
            </button>
            <button
              type="button"
              onClick={() => {
                const saved = cfg.savedMessageIds || [];
                const already = saved.includes(selectedMsg.id);
                const next = already ? saved.filter((id) => id !== selectedMsg.id) : [...saved, selectedMsg.id];
                updateTogetherConfig({ savedMessageIds: next });
                showToast(already ? 'Removed from Saved Messages.' : 'Saved message.', 'info');
                setSelectedMsg(null);
              }}
              className="w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 font-medium"
            >
              <Bookmark className="w-4 h-4 text-slate-400" />
              {(cfg.savedMessageIds || []).includes(selectedMsg.id) ? 'Unsave Message' : 'Save Message'}
            </button>
            {selectedMsg.studentId === myId && (
              <button
                type="button"
                onClick={() => {
                  setEditingMsg(selectedMsg);
                  setMsgText(selectedMsg.text);
                  setSelectedMsg(null);
                }}
                className="w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 font-medium"
              >
                <Edit3 className="w-4 h-4 text-slate-400" /> Edit
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                updateTogetherConfig({
                  deletedForMeIds: Array.from(new Set([...(cfg.deletedForMeIds || []), selectedMsg.id])),
                });
                showToast('Message removed for you.', 'info');
                setSelectedMsg(null);
              }}
              className="w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 font-medium text-slate-600 dark:text-slate-300"
            >
              <Trash2 className="w-4 h-4 text-slate-400" /> Delete for me
            </button>
            {selectedMsg.studentId === myId && (
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteAllMsg(selectedMsg);
                  setSelectedMsg(null);
                }}
                className="w-full px-4 py-2.5 text-left hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5 font-semibold text-rose-600"
              >
                <Trash2 className="w-4 h-4" /> Delete for everyone
              </button>
            )}
          </div>
        </div>
      )}

      {/* CONFIRM DELETE FOR EVERYONE MODAL */}
      {confirmDeleteAllMsg && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-3 text-xs">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Delete message for everyone?</h4>
            <p className="text-slate-500">
              This will replace the message with &ldquo;This message was deleted&rdquo; for both {myName} and {buddyName}.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteAllMsg(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteChatMessageForEveryone(confirmDeleteAllMsg.id);
                  setConfirmDeleteAllMsg(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold"
              >
                Delete for Everyone
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM CLEAR HISTORY MODAL */}
      {confirmClearHistory && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-3 text-xs">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Clear chat history for you?</h4>
            <p className="text-slate-500">
              Messages sent up to now will be hidden in {myName}&apos;s view. {buddyName}&apos;s chat history will not be deleted.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmClearHistory(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  updateTogetherConfig({ clearedBeforeIso: new Date().toISOString() });
                  logTogetherAudit('history_cleared_self', 'Cleared personal Together chat view.');
                  setConfirmClearHistory(false);
                  showToast('Chat history cleared for you.', 'info');
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold"
              >
                Clear for Me
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECTION D: STUDY BUDDY PROFILE MODAL */}
      {showBuddyProfileModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4" onClick={() => setShowBuddyProfileModal(false)}>
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4 text-xs max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <UserIcon className="w-4 h-4 text-[#3555e8]" /> Study Buddy Profile
              </h3>
              <button type="button" onClick={() => setShowBuddyProfileModal(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setShowBuddyPfpLightbox(true)}
                className="relative w-16 h-16 rounded-2xl bg-emerald-600 text-white font-extrabold text-xl flex items-center justify-center shrink-0 overflow-hidden ring-2 ring-emerald-500/30 hover:ring-[#3555e8] transition-all group"
                title="Tap to view Study Buddy's full profile picture"
              >
                {buddyStudent?.profile.avatarDataUrl ? (
                  <img
                    src={buddyStudent.profile.avatarDataUrl}
                    alt={buddyName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  buddyName.charAt(0).toUpperCase()
                )}
                <span className="absolute inset-x-0 bottom-0 bg-black/55 text-[9px] font-bold text-white py-0.5 text-center opacity-90 group-hover:opacity-100">
                  View PFP
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-base font-bold text-slate-900 dark:text-white truncate">{buddyName}</div>
                <div className="text-[11px] text-slate-500">
                  {buddyStudent?.profile.accountId} ·{' '}
                  <span className={buddyOnline ? 'text-emerald-600 font-semibold' : 'text-slate-400'}>
                    {buddyOnline ? 'Online' : 'Offline'}
                  </span>
                </div>
                <div className="text-[10.5px] text-slate-400 mt-0.5">
                  {buddyStudent?.profile.avatarDataUrl
                    ? 'Tap photo to view full-size PFP'
                    : 'No PFP uploaded by buddy yet'}
                </div>
                {buddyPrivacy.showCurrentTimer && buddyStudent?.activeTimer?.running && (
                  <div className="text-[11px] text-[#3555e8] font-semibold mt-0.5">
                    Currently studying {buddyStudent.activeTimer.subject} ({buddyStudent.activeTimer.activity})
                  </div>
                )}
              </div>
            </div>

            {/* Your Own Profile Photo (PFP) Upload Card (visible to your Study Buddy) */}
            <div className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-950/25 border border-blue-200/70 dark:border-blue-900 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-full bg-[#3555e8] text-white font-bold flex items-center justify-center shrink-0 overflow-hidden">
                  {currentStudent?.profile.avatarDataUrl ? (
                    <img
                      src={currentStudent.profile.avatarDataUrl}
                      alt={myName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    myName.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 dark:text-white truncate">Your Profile Photo (PFP)</div>
                  <div className="text-[10.5px] text-slate-500">Shown when {buddyName} taps your profile</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => pfpInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-[#3555e8] hover:bg-[#2a47d6] text-white font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <Camera className="w-3.5 h-3.5" />
                {currentStudent?.profile.avatarDataUrl ? 'Change PFP' : 'Attach PFP'}
              </button>
            </div>

            {/* Real Timer Study Time Stats */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900">
                <div className="text-[10.5px] font-semibold text-slate-500">Today&apos;s Study Time</div>
                <div className="text-lg font-extrabold text-[#3555e8] mt-0.5">
                  {buddyPrivacy.showTodayHours ? formatDurationHM(studyStats.buddyTodaySec) : 'Private'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                <div className="text-[10.5px] font-semibold text-slate-500">Total Study Time</div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {formatDurationHM(studyStats.buddyTotalSec)}
                </div>
              </div>
            </div>

            {/* Daily Goal Progress */}
            {buddyPrivacy.showGoalProgress && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-semibold">
                  <span className="text-slate-600 dark:text-slate-300">
                    Daily Goal Progress ({Math.round(buddyDailyGoalMin / 60)}h target)
                  </span>
                  <span className="text-emerald-600 font-bold">{buddyDailyPct}%</span>
                </div>
                <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${buddyDailyPct}%` }} />
                </div>
              </div>
            )}

            {/* Profile Fields / Edit Mode */}
            {!editingProfileFields ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/70 dark:border-slate-800 px-3.5">
                {[
                  { label: 'Preferred Language', val: buddyStudent?.profile.studyLanguage || 'English' },
                  { label: 'Shared Target Campus', val: state.workspace.targetCampus || 'IIT Bombay' },
                  { label: 'JEE Target', val: buddyStudent?.profile.targetExam || 'JEE Main & Advanced 2027' },
                  { label: 'Branch Goal', val: buddyStudent?.profile.branchGoal || 'Computer Science & Engineering' },
                ].map((row) => (
                  <div key={row.label} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="text-slate-500">{row.label}</span>
                    <span className="font-bold text-slate-800 dark:text-slate-100 text-right">{row.val}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Study Buddy Display Name</label>
                  <input
                    value={profileDraft.buddyNickname}
                    onChange={(e) => setProfileDraft({ ...profileDraft, buddyNickname: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Shared Target Campus</label>
                  <input
                    value={profileDraft.targetCampus}
                    onChange={(e) => setProfileDraft({ ...profileDraft, targetCampus: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-500 mb-1">Your Language</label>
                    <input
                      value={profileDraft.studyLanguage}
                      onChange={(e) => setProfileDraft({ ...profileDraft, studyLanguage: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-500 mb-1">Your JEE Target</label>
                    <input
                      value={profileDraft.targetExam}
                      onChange={(e) => setProfileDraft({ ...profileDraft, targetExam: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              {!editingProfileFields ? (
                <button
                  type="button"
                  onClick={() => setEditingProfileFields(true)}
                  className="px-4 py-2 rounded-xl bg-[#3555e8] text-white font-semibold inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit Profile Fields
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setEditingProfileFields(false)}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateProfile({
                        buddyNickname: profileDraft.buddyNickname.trim() || 'Study Buddy',
                        studyLanguage: profileDraft.studyLanguage.trim() || 'English',
                        targetExam: profileDraft.targetExam.trim() || 'JEE Main & Advanced 2027',
                      });
                      updateWorkspace({ targetCampus: profileDraft.targetCampus.trim() || 'IIT Bombay' });
                      setEditingProfileFields(false);
                      showToast('Profile & shared target updated.', 'success');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#3555e8] text-white font-semibold"
                  >
                    Save Changes
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION E: PERSONAL CHAT LOCK SETTINGS POPUP */}
      {showPinSettingsModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4" onClick={() => setShowPinSettingsModal(false)}>
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-[#3555e8]" /> Personal Chat Lock
              </h3>
              <button type="button" onClick={() => setShowPinSettingsModal(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 1. Chat Lock Enabled */}
            <label className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">Chat Lock Enabled</div>
                <div className="text-[11px] text-slate-500">Require your personal 4-digit PIN before opening Together</div>
              </div>
              <input
                type="checkbox"
                checked={cfg.pinEnabled}
                onChange={(e) => {
                  if (e.target.checked && !cfg.pinHash) {
                    setShowPinChangeForm(true);
                  } else {
                    updateTogetherConfig({ pinEnabled: e.target.checked });
                    logTogetherAudit('pin_toggled', `Chat Lock ${e.target.checked ? 'enabled' : 'disabled'}.`);
                  }
                }}
                className="w-4 h-4 accent-[#3555e8]"
              />
            </label>

            {/* 2. Change or Recover 4-Digit PIN */}
            <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">Change or Recover 4-Digit PIN</div>
                  <div className="text-[11px] text-slate-500">
                    {cfg.pinHash ? 'PBKDF2-SHA256 PIN configured (never stored in plaintext)' : 'No PIN configured yet'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPinChangeForm((v) => !v)}
                  className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#3555e8] font-semibold"
                >
                  {showPinChangeForm ? 'Hide' : cfg.pinHash ? 'Change PIN' : 'Set PIN'}
                </button>
              </div>

              {showPinChangeForm && (
                <form onSubmit={handleSavePinSetting} className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {cfg.pinHash && (
                    <input
                      type="password"
                      value={pinSettingsPassword}
                      onChange={(e) => setPinSettingsPassword(e.target.value)}
                      placeholder="Account password (optional confirmation)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="password"
                      maxLength={4}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="New 4-digit PIN"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-center tracking-widest"
                    />
                    <input
                      type="password"
                      maxLength={4}
                      value={confirmNewPin}
                      onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="Confirm PIN"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-center tracking-widest"
                    />
                  </div>
                  <button type="submit" className="w-full py-2 rounded-xl bg-[#3555e8] text-white font-semibold">
                    Save 4-Digit PIN
                  </button>
                </form>
              )}
            </div>

            {/* 3. Hide Notification Previews */}
            <label className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-3 cursor-pointer">
              <div className="flex items-center gap-2">
                {cfg.hidePreviews ? <EyeOff className="w-4 h-4 text-[#3555e8]" /> : <Eye className="w-4 h-4 text-slate-400" />}
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">Hide Notification Previews</div>
                  <div className="text-[11px] text-slate-500">Mask message text in alerts while locked</div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(cfg.hidePreviews)}
                onChange={(e) => updateTogetherConfig({ hidePreviews: e.target.checked })}
                className="w-4 h-4 accent-[#3555e8]"
              />
            </label>

            {/* 4. Device Biometric Quick Unlock */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Fingerprint className="w-4 h-4 text-[#3555e8]" />
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">Device Biometric Quick Unlock</div>
                  <div className="text-[11px] text-slate-500">
                    {biometricAvailable ? 'Use Windows Hello / Face ID / Touch ID' : 'Not supported on this browser/device'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleBiometric}
                className={`px-3 py-1.5 rounded-lg font-semibold ${
                  cfg.biometricEnabled
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {cfg.biometricEnabled ? 'Enabled' : 'Enable'}
              </button>
            </div>

            {/* 5. Lock Together Now */}
            <div className="flex justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (!cfg.pinHash) {
                    setShowPinChangeForm(true);
                    showToast('Set a 4-digit PIN first to lock Together.', 'info');
                    return;
                  }
                  updateTogetherConfig({ pinEnabled: true });
                  setShowPinSettingsModal(false);
                  setUnlocked(false);
                  logTogetherAudit('chat_locked_now', 'Locked Together immediately from Chat Lock settings.');
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" /> Lock Together Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT STUDY BUDDY NAME MODAL */}
      {showBuddyNameModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4" onClick={() => setShowBuddyNameModal(false)}>
          <div
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Edit Study Buddy Name</h3>
              <button type="button" onClick={() => setShowBuddyNameModal(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              value={buddyNameDraft}
              onChange={(e) => setBuddyNameDraft(e.target.value)}
              placeholder="Study Buddy nickname"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowBuddyNameModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  updateProfile({ buddyNickname: buddyNameDraft.trim() || 'Study Buddy' });
                  setShowBuddyNameModal(false);
                  showToast('Study Buddy display name updated.', 'success');
                }}
                className="px-4 py-2 rounded-xl bg-[#3555e8] text-white font-semibold"
              >
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECTION G: WALLPAPER & RANDOM GALLERY MODAL */}
      {showWallpaperModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4" onClick={() => { setWallpaperPreviewId(null); setShowWallpaperModal(false); }}>
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Wallpaper &amp; Random Gallery</h3>
              <button
                type="button"
                onClick={() => {
                  setWallpaperPreviewId(null);
                  setShowWallpaperModal(false);
                }}
                className="p-1 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {BUILTIN_WALLPAPERS.map((w) => {
                const selected = !cfg.customWallpaperDataUrl && (wallpaperPreviewId || cfg.wallpaperId) === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onMouseEnter={() => setWallpaperPreviewId(w.id)}
                    onMouseLeave={() => setWallpaperPreviewId(null)}
                    onClick={() => {
                      updateTogetherConfig({ wallpaperId: w.id, customWallpaperDataUrl: undefined });
                      setWallpaperPreviewId(null);
                      showToast(`Wallpaper set to ${w.label}.`, 'success');
                    }}
                    className={`p-3 rounded-xl border text-left transition-all ${w.className} ${
                      selected ? 'border-[#3555e8] ring-2 ring-[#3555e8]/25' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className={`font-bold text-xs ${w.id === 'midnight_ink' ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                      {w.label}
                    </div>
                    <div className={`text-[10px] mt-0.5 ${w.id === 'midnight_ink' ? 'text-slate-300' : 'text-slate-500'}`}>
                      {w.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input ref={wallpaperInputRef} type="file" accept="image/*" onChange={handleUploadCustomWallpaper} className="hidden" />
              <button
                type="button"
                onClick={() => wallpaperInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl border border-dashed border-blue-300 bg-blue-50/40 dark:bg-blue-950/20 text-[#3555e8] font-semibold inline-flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> Upload Wallpaper
              </button>
              <button
                type="button"
                onClick={() => {
                  const picked = pickRandomGalleryWallpaper(cfg.wallpaperId);
                  updateTogetherConfig({
                    wallpaperId: picked.id,
                    customWallpaperDataUrl: undefined,
                    randomGalleryEnabled: true,
                  });
                  showToast(`Random Gallery picked: ${picked.label}`, 'info');
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1.5"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#3555e8]" /> Shuffle Gallery
              </button>
              <button
                type="button"
                onClick={() => {
                  updateTogetherConfig({
                    wallpaperId: 'sage_canvas',
                    customWallpaperDataUrl: undefined,
                    randomGalleryEnabled: false,
                  });
                  showToast('Wallpaper reset to Classic Sage.', 'info');
                }}
                className="ml-auto px-3 py-2 rounded-xl text-slate-500 hover:text-rose-600 font-semibold inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECTION G: MUTE NOTIFICATIONS DURATION MODAL */}
      {showMuteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4" onClick={() => setShowMuteModal(false)}>
          <div
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Chat Notifications &amp; Mute</h3>
              <button type="button" onClick={() => setShowMuteModal(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-[11px] text-slate-500">
              Status: <strong className="text-slate-800 dark:text-slate-200">{formatMuteRemaining(cfg.muted, cfg.mutedUntilIso, nowMs)}</strong>
            </div>

            <div className="space-y-1.5">
              {MUTE_DURATIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    const mutedUntilIso = opt.ms ? new Date(Date.now() + opt.ms).toISOString() : undefined;
                    updateTogetherConfig({ muted: true, mutedUntilIso });
                    setShowMuteModal(false);
                    showToast(`${opt.label} enabled.`, 'info');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#3555e8] text-left font-semibold"
                >
                  {opt.label}
                </button>
              ))}
              {mutedNow && (
                <button
                  type="button"
                  onClick={() => {
                    updateTogetherConfig({ muted: false, mutedUntilIso: undefined });
                    setShowMuteModal(false);
                    showToast('Chat notifications unmuted.', 'success');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold"
                >
                  Unmute Notifications Now
                </button>
              )}
            </div>

            <label className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between cursor-pointer">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Hide Message Previews</span>
              <input
                type="checkbox"
                checked={Boolean(cfg.hidePreviews)}
                onChange={(e) => updateTogetherConfig({ hidePreviews: e.target.checked })}
                className="accent-[#3555e8] w-4 h-4"
              />
            </label>
          </div>
        </div>
      )}

      {/* IMAGE LIGHTBOX */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div className="max-w-4xl max-h-[85vh] flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxImage.url} alt={lightboxImage.name} className="max-h-[75vh] rounded-xl object-contain" />
            <div className="flex items-center gap-3 text-white text-xs">
              <span className="font-semibold">{lightboxImage.name}</span>
              <a
                href={lightboxImage.url}
                download={lightboxImage.name}
                className="px-3 py-1.5 rounded-lg bg-[#3555e8] font-semibold inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Download
              </a>
              <button onClick={() => setLightboxImage(null)} className="px-3 py-1.5 rounded-lg bg-white/15 font-semibold">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STUDY BUDDY PFP FULL-SIZE LIGHTBOX */}
      {showBuddyPfpLightbox && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/90 flex flex-col items-center justify-center p-4"
          onClick={() => setShowBuddyPfpLightbox(false)}
        >
          <div
            className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/20 p-5 shadow-2xl flex flex-col items-center gap-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-white">{buddyName}&apos;s Profile Photo</span>
              <button
                type="button"
                onClick={() => setShowBuddyPfpLightbox(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {buddyStudent?.profile.avatarDataUrl ? (
              <img
                src={buddyStudent.profile.avatarDataUrl}
                alt={buddyName}
                className="w-72 h-72 rounded-2xl object-cover shadow-lg border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <div className="w-56 h-56 rounded-2xl bg-emerald-600 text-white font-extrabold text-6xl flex items-center justify-center shadow-lg">
                {buddyName.charAt(0).toUpperCase()}
              </div>
            )}
            <p className="text-xs text-slate-500">
              {buddyStudent?.profile.avatarDataUrl
                ? `Attached by ${buddyName} · Synced across devices`
                : `${buddyName} hasn't attached a profile photo yet.`}
            </p>
          </div>
        </div>
      )}

      {/* IN-APP 1000-PAGE PDF READER FOR SHARED PDFs */}
      {readerPdf && (
        <PdfBookReader
          title={readerPdf.title}
          subtitle={readerPdf.subtitle}
          blob={readerPdf.blob}
          onClose={() => setReaderPdf(null)}
        />
      )}
    </div>
  );
};
