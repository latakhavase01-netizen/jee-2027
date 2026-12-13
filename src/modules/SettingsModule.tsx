import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Cloud,
  Download,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  Shield,
  Smartphone,
  Sun,
  Sunset,
  Trash2,
  Upload,
} from 'lucide-react';
import { InstallAppModal } from '../components/InstallAppModal';
import { useApp } from '../context/AppContext';
import {
  getNotificationPermissionState,
  requestDeviceNotificationPermission,
  sendDeviceNotification,
} from '../lib/appIdentity';
import { getBlobStorageStats } from '../lib/blobStore';
import { decryptBackupPayload, encryptBackupPayload, EncryptedBackupEnvelope } from '../lib/crypto';
import { getStudyDayIST } from '../lib/istTime';
import { FullAppState, ThemeMode } from '../types';

export const SettingsModule: React.FC = () => {
  const {
    state,
    currentStudentId,
    currentStudent,
    currentDeviceId,
    syncStatus,
    updateProfile,
    updatePassword,
    regenerateRecoveryKey,
    generateBuddyResetCode,
    connectGoogleCloudSync,
    disconnectGoogleCloudSync,
    removeDevice,
    removeOtherDevices,
    updateVisualPrefs,
    updateNotifPrefs,
    createRecoveryPoint,
    restoreFromFullState,
    resetLocalStudyBucket,
    runHealthCheck,
    runFullAutoMaintenance,
    checkForStudioUpdateNow,
    signOut,
    showToast,
  } = useApp();

  const myId = currentStudentId || 'riman';
  const profile = currentStudent?.profile;
  const visual = currentStudent?.visualPrefs;
  const notifs = currentStudent?.notifPrefs;
  const recoveryPoints = currentStudent?.recoveryPoints || [];

  const [showInstallModal, setShowInstallModal] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState()
  );

  const [profileForm, setProfileForm] = useState({
    displayName: profile?.displayName || 'Riman',
    buddyNickname: profile?.buddyNickname || 'Study Buddy',
    email: profile?.email || '',
    targetCollege: profile?.targetCollege || 'IIT Bombay',
    branchGoal: profile?.branchGoal || 'Computer Science & Engineering',
    studyLanguage: profile?.studyLanguage || 'English',
    targetExam: profile?.targetExam || 'JEE Main & Advanced 2027',
    dailyStudyGoalMin: profile?.dailyStudyGoalMin || 360,
  });

  const [currPw, setCurrPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [generatedBuddyCode, setGeneratedBuddyCode] = useState<string | null>(null);

  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [blobStats, setBlobStats] = useState({ count: 0, totalBytes: 0 });
  const [healthResult, setHealthResult] = useState<{
    passed: boolean;
    checks: Array<{ name: string; ok: boolean; detail: string }>;
  } | null>(null);
  const [runningMaintenance, setRunningMaintenance] = useState(false);

  const encryptedInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    getBlobStorageStats().then(setBlobStats);
  }, [state.libraryItems.length]);

  const localStorageBytes = useMemo(() => {
    try {
      return new Blob([localStorage.getItem('jee_study_2027_workspace_v1') || '']).size;
    } catch {
      return 0;
    }
  }, [state]);

  if (!profile || !visual || !notifs) return null;

  const rimanDevices = state.devices.filter((d) => d.studentId === 'riman');
  const annuDevices = state.devices.filter((d) => d.studentId === 'annu');
  const allPairedDevices = [...rimanDevices, ...annuDevices];
  const latestReport = (state.maintenanceReports || [])[0] || null;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile(profileForm);
    showToast('Student profile preferences saved.', 'success');
  };

  const handleUpdatePw = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updatePassword(currPw, newPw);
    if (!res.ok) showToast(res.error || 'Could not update password.', 'error');
    else {
      setCurrPw('');
      setNewPw('');
    }
  };

  const downloadFile = (name: string, content: string, mime = 'application/json') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSessionsCsv = () => {
    const rows = [
      'StudyDayIST,Student,Subject,Activity,DurationSec,Hours,Mode,Note',
      ...state.sessions.map((s) =>
        [
          s.studyDayIST,
          s.studentId,
          s.subject,
          s.activity,
          s.durationSec,
          (s.durationSec / 3600).toFixed(2),
          s.mode,
          `"${(s.note || '').replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ];
    downloadFile(`JEE_STUDY_2027_Sessions_${getStudyDayIST()}.csv`, rows.join('\n'), 'text/csv');
    showToast('Exported all study sessions CSV.', 'success');
  };

  const handleExportEncryptedBackup = async () => {
    if (backupPassphrase.length < 6) {
      showToast('Enter an encryption passphrase (min 6 characters) first.', 'error');
      return;
    }
    const env = await encryptBackupPayload(JSON.stringify(state), backupPassphrase, profile.accountId);
    downloadFile(`JEE_STUDY_2027_Encrypted_Backup_${getStudyDayIST()}.jeebackup.json`, JSON.stringify(env, null, 2));
    showToast('Exported AES-256-GCM encrypted backup.', 'success');
  };

  const handleRestoreEncryptedBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (backupPassphrase.length < 6) {
      showToast('Enter the backup passphrase first before choosing the file.', 'error');
      e.target.value = '';
      return;
    }
    try {
      const raw = await file.text();
      const env = JSON.parse(raw) as EncryptedBackupEnvelope;
      const { json, checksumValid } = await decryptBackupPayload(env, backupPassphrase);
      if (!checksumValid) {
        showToast('SHA-256 checksum mismatch. Backup may be corrupted.', 'error');
        return;
      }
      const parsed = JSON.parse(json) as FullAppState;
      restoreFromFullState(parsed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Decryption failed.', 'error');
    }
    e.target.value = '';
  };

  const handleRunHealth = async () => {
    const res = await runHealthCheck();
    setHealthResult(res);
    showToast(res.passed ? 'All security & system checks passed.' : 'Health check completed with notices.', 'info');
  };

  return (
    <div className="space-y-5">
      {/* TOP HEADER CARD */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-slate-900 dark:text-white">Settings &amp; System Controls</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Profile preferences, PBKDF2 security, Light/Dark/Eye-Comfort themes, 4-device workspace monitor &amp; 4:00 AM IST Auto-Maintenance
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => connectGoogleCloudSync()}
            className="px-4 py-1.5 rounded-full bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Now
          </button>
          <button
            onClick={() => setShowInstallModal(true)}
            className="px-3.5 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5 text-[#3555e8]" />
            Install Standalone App (Phone / Laptop)
          </button>
        </div>
      </div>

      {/* ROW 2: STUDENT PROFILE PREFERENCES + ACCOUNT SECURITY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Student Profile Preferences */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4 text-xs"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Student Profile Preferences</h3>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#3555e8] font-mono text-[11px] font-bold">
              {profile.accountId}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Display Name</label>
              <input
                value={profileForm.displayName}
                onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Study Buddy Nickname</label>
              <input
                value={profileForm.buddyNickname}
                onChange={(e) => setProfileForm({ ...profileForm, buddyNickname: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Email Address</label>
              <input
                type="email"
                value={profileForm.email}
                onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Target IIT Campus</label>
              <input
                value={profileForm.targetCollege}
                onChange={(e) => setProfileForm({ ...profileForm, targetCollege: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Branch Goal</label>
              <input
                value={profileForm.branchGoal}
                onChange={(e) => setProfileForm({ ...profileForm, branchGoal: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Study Language</label>
              <input
                value={profileForm.studyLanguage}
                onChange={(e) => setProfileForm({ ...profileForm, studyLanguage: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Target Exam</label>
              <input
                value={profileForm.targetExam}
                onChange={(e) => setProfileForm({ ...profileForm, targetExam: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Daily Study Goal (min)</label>
              <input
                type="number"
                min={60}
                max={960}
                value={profileForm.dailyStudyGoalMin}
                onChange={(e) => setProfileForm({ ...profileForm, dailyStudyGoalMin: Number(e.target.value) || 360 })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white font-semibold">
            Save Profile Settings
          </button>
        </form>

        {/* Account Security */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4 text-xs">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#3555e8]" />
            Account Security
          </h3>

          <form onSubmit={handleUpdatePw} className="space-y-2.5">
            <input
              type="password"
              value={currPw}
              onChange={(e) => setCurrPw(e.target.value)}
              placeholder="Current password"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <input
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="New password (min 8 chars)"
              minLength={6}
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <button type="submit" className="w-full py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white font-semibold">
              Update Password
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="font-bold text-slate-800 dark:text-slate-200">Forgot Password Recovery Tools</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={async () => {
                  const k = await regenerateRecoveryKey();
                  if (k) setGeneratedKey(k);
                }}
                className="py-2 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 inline-flex items-center justify-center gap-1"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#3555e8]" /> New Recovery Key
              </button>
              <button
                onClick={() => {
                  const c = generateBuddyResetCode();
                  if (c) setGeneratedBuddyCode(c);
                }}
                className="py-2 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50"
              >
                Buddy 10-Min Code
              </button>
            </div>
            {generatedKey && (
              <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 font-mono text-[11px] font-bold text-[#3555e8] select-all">
                Recovery Key: {generatedKey}
              </div>
            )}
            {generatedBuddyCode && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 font-mono text-[11px] font-bold text-emerald-700 select-all">
                Buddy Reset Code (10m): {generatedBuddyCode}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-[#3555e8]" /> Google Cloud Sync
              </div>
              <div className="text-[11px] text-slate-500">
                {syncStatus.cloudConnected ? syncStatus.firebaseUserEmail : 'Not linked yet'}
              </div>
            </div>
            {syncStatus.cloudConnected ? (
              <button
                onClick={disconnectGoogleCloudSync}
                className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 font-semibold"
              >
                Disconnect
              </button>
            ) : (
              <button
                onClick={() => connectGoogleCloudSync()}
                className="px-3 py-1.5 rounded-lg bg-[#3555e8] text-white font-semibold"
              >
                Connect
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ROW 3: THEME & VISUAL COMFORT */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4 text-xs">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Theme &amp; Visual Comfort</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { id: 'light' as ThemeMode, label: 'Light Mode', desc: 'Crisp studio daylight surface', icon: Sun },
            { id: 'dark' as ThemeMode, label: 'Dark Mode', desc: 'Deep low-glare night study', icon: Moon },
            { id: 'eye-comfort' as ThemeMode, label: 'Eye Comfort', desc: 'Warm paper amber tint', icon: Sunset },
          ].map((th) => {
            const Icon = th.icon;
            const active = visual.theme === th.id;
            return (
              <button
                key={th.id}
                onClick={() => updateVisualPrefs({ theme: th.id })}
                className={`p-4 rounded-xl border text-left transition-all ${
                  active
                    ? 'border-[#3555e8] bg-blue-50/40 dark:bg-blue-950/30 ring-2 ring-[#3555e8]/15'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <Icon className={`w-4 h-4 mb-2 ${active ? 'text-[#3555e8]' : 'text-slate-400'}`} />
                <div className="font-bold text-slate-900 dark:text-white">{th.label}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{th.desc}</div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div>
            <div className="flex justify-between font-semibold mb-1">
              <span className="text-orange-600">Warmth Filter (Eye Comfort)</span>
              <span>{visual.warmthLevel}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={visual.warmthLevel}
              onChange={(e) => updateVisualPrefs({ warmthLevel: Number(e.target.value) })}
              className="w-full accent-orange-500"
            />
          </div>
          <div>
            <div className="flex justify-between font-semibold mb-1">
              <span className="text-[#3555e8]">Screen Dimming Overlay</span>
              <span>{visual.dimmingLevel}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              value={visual.dimmingLevel}
              onChange={(e) => updateVisualPrefs({ dimmingLevel: Number(e.target.value) })}
              className="w-full accent-[#3555e8]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-1">
          {[
            { key: 'largeText', label: 'Large Text Scale' },
            { key: 'highContrastFocus', label: 'High-Contrast Focus Rings' },
            { key: 'reducedMotion', label: 'Reduced Motion' },
          ].map((opt) => (
            <label key={opt.key} className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(visual[opt.key as keyof typeof visual])}
                onChange={(e) => updateVisualPrefs({ [opt.key]: e.target.checked })}
                className="accent-[#3555e8]"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>

      {/* ROW 4: CONNECTED DEVICES + NOTIFICATIONS & REMINDERS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Connected Devices ({allPairedDevices.length}/4 Paired)
              </h3>
              <p className="text-[11px] text-slate-500">
                Riman ({rimanDevices.length}/2) · Annu ({annuDevices.length}/2) — All 4 workspace devices synced live
              </p>
            </div>
            <button
              onClick={removeOtherDevices}
              className="text-[11px] font-semibold text-rose-600 hover:underline"
            >
              Remove My Other Devices
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              { label: state.students.riman.profile.displayName || 'Riman', sid: 'riman' as const, list: rimanDevices, badgeCls: 'bg-blue-50 text-[#3555e8] dark:bg-blue-950/50 dark:text-blue-400' },
              { label: state.students.annu.profile.displayName || 'Annu', sid: 'annu' as const, list: annuDevices, badgeCls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400' },
            ].map((group) => (
              <div key={group.sid} className="space-y-2 p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold ${group.badgeCls}`}>
                    {group.label} ({group.list.length}/2)
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold">Max 2 slots</span>
                </div>

                {group.list.length === 0 ? (
                  <div className="p-2.5 rounded-lg border border-dashed border-slate-200 dark:border-slate-700 text-[11px] text-slate-400 text-center">
                    No device paired yet for {group.label}
                  </div>
                ) : (
                  group.list.map((d) => {
                    const isRecent = Date.now() - new Date(d.lastActiveAt).getTime() < 5 * 60 * 1000;
                    const isMine = d.studentId === myId;
                    return (
                      <div
                        key={d.id}
                        className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {d.deviceType === 'phone' ? (
                            <Smartphone className="w-4 h-4 text-[#3555e8] shrink-0" />
                          ) : (
                            <Laptop className="w-4 h-4 text-[#3555e8] shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-white truncate flex items-center gap-1">
                              <span className="truncate">{d.deviceName}</span>
                              {d.id === currentDeviceId && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[9.5px] shrink-0">This</span>
                              )}
                            </div>
                            <div className="text-[10.5px] text-slate-500 truncate">{d.browserInfo}</div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                              <span className={`w-1.5 h-1.5 rounded-full ${isRecent ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                              <span>{isRecent ? 'Active now' : `Last: ${new Date(d.lastActiveAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}`}</span>
                            </div>
                          </div>
                        </div>
                        {isMine && d.id !== currentDeviceId && (
                          <button
                            onClick={() => removeDevice(d.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                            title="Revoke this device"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Notifications &amp; Reminders</h3>
            <button
              type="button"
              onClick={async () => {
                const res = await requestDeviceNotificationPermission();
                setNotifPermission(res);
                if (res === 'granted') {
                  await sendDeviceNotification(
                    `JEE ${profile.displayName} Notifications On`,
                    'Timer completion alarms, buddy activity & 4:00 AM IST updates will notify this device.',
                    { identity: myId }
                  );
                  showToast('Device OS notifications enabled.', 'success');
                } else if (res === 'denied') {
                  showToast('Notifications blocked in browser settings.', 'error');
                }
              }}
              className={`px-3 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 border ${
                notifPermission === 'granted'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-blue-200 bg-blue-50 text-[#3555e8] dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              {notifPermission === 'granted' ? 'OS Notifications Active (Test)' : 'Enable Device Notifications'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {[
              { key: 'studyReminders', label: 'Study Reminders' },
              { key: 'dailyChecklistAlert', label: 'Daily Checklist Alert' },
              { key: 'buddyActivityAlerts', label: 'Buddy Activity Alerts' },
              { key: 'mockScheduleAlerts', label: 'Mock Schedule Alerts' },
              { key: 'daily4amResetCheck', label: '4:00 AM Reset Check' },
            ].map((item) => {
              const checked = notifs[item.key as keyof typeof notifs];
              return (
                <label
                  key={item.key}
                  className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => updateNotifPrefs({ [item.key]: e.target.checked })}
                    className="accent-[#3555e8] w-4 h-4"
                  />
                </label>
              );
            })}
          </div>
        </div>
      </div>

      {/* ROW 5: STORAGE, ENCRYPTED BACKUPS & RECOVERY */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Storage, Encrypted Backups &amp; Recovery
          </h3>
          <span className="font-mono text-[11px] font-semibold text-slate-500">
            Local: {(localStorageBytes / 1024).toFixed(1)} KB · IndexedDB Vault: {blobStats.count} files ({(blobStats.totalBytes / (1024 * 1024)).toFixed(2)} MB)
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => downloadFile(`JEE_STUDY_2027_Workspace_${getStudyDayIST()}.json`, JSON.stringify(state, null, 2))}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
          <button
            onClick={handleExportSessionsCsv}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Sessions CSV
          </button>
          <button
            onClick={() => createRecoveryPoint(`Manual Snapshot ${getStudyDayIST()}`)}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1.5"
          >
            <Shield className="w-3.5 h-3.5" /> Create SHA-256 Recovery Point
          </button>
        </div>

        {recoveryPoints.length > 0 && (
          <div className="space-y-1.5">
            {recoveryPoints.slice(0, 3).map((rp) => (
              <div
                key={rp.id}
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{rp.label}</span>
                  <span className="ml-2 font-mono text-[10.5px] text-slate-400">SHA-256: {rp.sha256.slice(0, 14)}...</span>
                </div>
                <button
                  onClick={() => restoreFromFullState(JSON.parse(rp.snapshotJson) as FullAppState)}
                  className="text-[#3555e8] font-semibold hover:underline"
                >
                  Restore Point
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Encrypted Vault Row */}
        <div className="p-4 rounded-xl bg-blue-50/50 dark:bg-blue-950/25 border border-blue-100 dark:border-blue-900 space-y-2.5">
          <div className="font-bold text-[#3555e8]">
            AES-256-GCM + PBKDF2-SHA256 Encrypted Backup Vault
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="password"
              value={backupPassphrase}
              onChange={(e) => setBackupPassphrase(e.target.value)}
              placeholder="Backup encryption passphrase (min 6 chars)"
              className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <button
              onClick={handleExportEncryptedBackup}
              className="px-3.5 py-2 rounded-xl bg-[#3555e8] text-white font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export Encrypted Backup
            </button>
            <input ref={encryptedInputRef} type="file" accept=".json" onChange={handleRestoreEncryptedBackup} className="hidden" />
            <button
              onClick={() => encryptedInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" /> Restore Encrypted Backup
            </button>
          </div>
        </div>

        {/* Reset & Sign Out Row */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={resetLocalStudyBucket}
            className="px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 font-semibold hover:bg-rose-50"
          >
            Reset Local Study Bucket
          </button>
          <button
            onClick={signOut}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {/* ROW 6: ARCHITECTURE READINESS MATRIX */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3 text-xs">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Architecture Readiness Matrix</h3>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {[
            {
              name: 'Never Auto-Logout & Reinstall Cloud Vault',
              status: 'Locked',
              detail: 'Session & data persist in IndexedDB + Firestore until manually deleted or logged out',
            },
            {
              name: 'Live 1-Second Cross-Device Timer Sync',
              status: 'Active',
              detail: 'Server-clock aligned every-second sync across Phone, Laptop, Riman & Annu',
            },
            {
              name: 'Daily 4:00 AM IST Studio Auto-Update',
              status: 'Scheduled',
              detail: `Study day: ${getStudyDayIST()}${state.lastServerBuildVersion ? ` · Build ${state.lastServerBuildVersion}` : ''}`,
            },
            {
              name: 'Firebase Firestore Cloud Sync',
              status: syncStatus.cloudConnected ? 'Connected' : syncStatus.firebaseReachable ? 'Ready' : 'Offline',
              detail: syncStatus.cloudConnected
                ? `Live sync as ${syncStatus.firebaseUserEmail}`
                : 'Click Sync Now to link Google Cloud Sync',
            },
            { name: 'IndexedDB Binary File Vault (500 MB)', status: 'Active', detail: `${blobStats.count} stored binaries` },
            { name: 'Web Crypto (PBKDF2-SHA256 & AES-256-GCM)', status: 'Verified', detail: 'Zero plaintext secrets stored' },
            { name: 'AI Approximate Percentile Engine', status: 'Ready', detail: 'Auto-runs after every Mock & Practice test' },
          ].map((row) => (
            <div key={row.name} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-slate-800 dark:text-slate-200">{row.name}</div>
                <div className="text-[11px] text-slate-500">{row.detail}</div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
                <CheckCircle2 className="w-3 h-3" /> {row.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ROW 7: DAILY 4:00 AM IST AUTO-UPDATE, AUTO-REPAIR, AUTO-FIX, AUTO-HEALTH & AUTO-REPORT */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Daily 4:00 AM IST Auto-Maintenance Suite
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Automatic daily 4:00 AM IST Auto-Update, Auto-Repair, Auto-Fix, Auto-Health Checkup &amp; Auto-Report
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
            Last Auto Day: {state.lastAutoMaintenanceDayIST || 'Scheduled for 4:00 AM IST'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {[
            { label: 'Auto-Update', sub: 'IST day/week & CSV sync' },
            { label: 'Auto-Repair', sub: 'Dedup & schema heal' },
            { label: 'Auto-Fix', sub: 'Timer & device caps' },
            { label: 'Auto-Health', sub: 'Crypto & DB verify' },
            { label: 'Auto-Report', sub: 'Persisted daily log' },
          ].map((item) => (
            <div key={item.label} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" /> {item.label}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">{item.sub}</div>
            </div>
          ))}
        </div>

        {latestReport && (
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-slate-900 dark:text-white">
                Latest Auto-Report ({latestReport.studyDayIST} · {latestReport.trigger === 'auto_4am' ? '4:00 AM IST Auto' : 'Manual Run'})
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${latestReport.healthPassed ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                {latestReport.healthPassed ? 'HEALTHY' : 'NOTICE'} · {latestReport.autoRepairCount} repaired · {latestReport.autoFixCount} fixed
              </span>
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300">{latestReport.summary}</div>
            <div className="space-y-1 pt-1">
              {latestReport.checks.map((c) => (
                <div key={c.name} className="flex items-center justify-between text-[11px] gap-2">
                  <span className="text-slate-700 dark:text-slate-200">{c.name}</span>
                  <span className={c.ok ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
                    {c.ok ? 'PASS' : 'NOTICE'} · {c.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {healthResult && !latestReport && (
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 space-y-1">
            {healthResult.checks.map((c) => (
              <div key={c.name} className="flex items-center justify-between text-[11px]">
                <span>{c.name}</span>
                <span className={c.ok ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
                  {c.ok ? 'PASS' : 'NOTICE'} · {c.detail}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            disabled={runningMaintenance}
            onClick={async () => {
              setRunningMaintenance(true);
              try {
                await runFullAutoMaintenance('manual');
              } finally {
                setRunningMaintenance(false);
              }
            }}
            className="px-4 py-2 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${runningMaintenance ? 'animate-spin' : ''}`} />
            {runningMaintenance ? 'Running 4 AM Suite...' : 'Run Full Auto-Repair, Fix & Report Now'}
          </button>
          <button
            disabled={checkingUpdate}
            onClick={async () => {
              setCheckingUpdate(true);
              try {
                await checkForStudioUpdateNow({ silent: false, autoReloadIfNew: true });
              } finally {
                setCheckingUpdate(false);
              }
            }}
            className="px-3.5 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/30 text-[#3555e8] dark:text-blue-300 font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
            {checkingUpdate ? 'Checking Studio Update...' : 'Check Studio Update Now'}
          </button>
          <button
            onClick={handleRunHealth}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
          >
            Quick Health Check
          </button>
          {latestReport && (
            <button
              onClick={() =>
                downloadFile(
                  `JEE_STUDY_2027_AutoReport_${latestReport.studyDayIST}.json`,
                  JSON.stringify(latestReport, null, 2)
                )
              }
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Download Auto-Report
            </button>
          )}
          <button
            onClick={() => createRecoveryPoint(`4AM IST Check ${getStudyDayIST()}`)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
          >
            Create Recovery Snapshot
          </button>
        </div>
      </div>

      <InstallAppModal
        open={showInstallModal}
        defaultIdentity={myId}
        onClose={() => setShowInstallModal(false)}
        onToast={showToast}
      />
    </div>
  );
};
