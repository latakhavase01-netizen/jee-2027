import React, { useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Shield,
  Smartphone,
  X,
} from 'lucide-react';
import { detectDeviceDefaults, useApp } from '../context/AppContext';
import { StudentId } from '../types';
import { InstallAppModal } from '../components/InstallAppModal';
import { APP_IDENTITIES, detectUrlAppIdentity, getLockedStudentFromUrl } from '../lib/appIdentity';

export const LoginModule: React.FC = () => {
  const {
    state,
    claimStudentAccount,
    signInStudent,
    connectGoogleCloudSync,
    recoverPasswordWithKey,
    recoverPasswordWithBuddyCode,
    showToast,
  } = useApp();

  const defaults = useMemo(() => detectDeviceDefaults(), []);
  const osLabel = useMemo(() => {
    const parts = defaults.browserInfo.split(' on ');
    return parts[1] || 'Windows';
  }, [defaults]);

  const urlAppIdentity = detectUrlAppIdentity();
  const lockedStudent = getLockedStudentFromUrl();
  const [authTab, setAuthTab] = useState<'paired' | 'email'>('paired');
  const [selectedStudent, setSelectedStudent] = useState<StudentId>(lockedStudent || 'riman');
  const [emailIdentifier, setEmailIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [deviceName, setDeviceName] = useState(defaults.deviceName);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Modals
  const [newRecoveryKey, setNewRecoveryKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [deviceLimitStudent, setDeviceLimitStudent] = useState<StudentId | null>(null);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotMode, setForgotMode] = useState<'key' | 'buddy'>('key');
  const [forgotStudent, setForgotStudent] = useState<StudentId>('riman');
  const [forgotSecret, setForgotSecret] = useState('');
  const [forgotNewPw, setForgotNewPw] = useState('');
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);
  const [showInstallModal, setShowInstallModal] = useState(false);

  const selectedProfile = state.students[selectedStudent].profile;
  const isClaimed = selectedProfile.claimed && !!selectedProfile.passwordHash;

  const handlePairedSubmit = async (e: React.FormEvent, replaceDeviceId?: string) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (!isClaimed) {
        if (password.length < 8) {
          setError('Initial password must be at least 8 characters.');
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          return;
        }
        const res = await claimStudentAccount({
          studentId: selectedStudent,
          password,
          deviceName,
          rememberDevice,
        });
        if (!res.ok) {
          if (res.deviceLimitHit) setDeviceLimitStudent(selectedStudent);
          setError(res.error || 'Could not claim account.');
          return;
        }
        if (res.recoveryKey) {
          setNewRecoveryKey(res.recoveryKey);
        }
      } else {
        const res = await signInStudent({
          identifier: selectedStudent,
          password,
          deviceName,
          rememberDevice,
          replaceDeviceId,
        });
        if (!res.ok) {
          if (res.deviceLimitHit) setDeviceLimitStudent(selectedStudent);
          setError(res.error || 'Sign-in failed.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await signInStudent({
        identifier: emailIdentifier,
        password,
        deviceName,
        rememberDevice,
      });
      if (!res.ok) {
        if (res.deviceLimitHit && res.studentId) setDeviceLimitStudent(res.studentId);
        setError(res.error || 'Sign-in failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotMsg(null);
    const res =
      forgotMode === 'key'
        ? await recoverPasswordWithKey(forgotStudent, forgotSecret, forgotNewPw)
        : await recoverPasswordWithBuddyCode(forgotStudent, forgotSecret, forgotNewPw);
    if (!res.ok) {
      setForgotMsg(res.error || 'Recovery failed.');
    } else {
      setShowForgotModal(false);
      setForgotSecret('');
      setForgotNewPw('');
    }
  };

  const handleInstallClick = () => {
    setShowInstallModal(true);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 flex flex-col items-center justify-center px-4 py-10">
      {/* Centered Brand Header */}
      <div className="flex flex-col items-center text-center mb-6">
        <img
          src={urlAppIdentity !== 'shared' ? APP_IDENTITIES[urlAppIdentity].iconSvg : '/icon.svg'}
          alt="JEE STUDY 2027"
          className="w-12 h-12 rounded-2xl shadow-md mb-3.5"
        />
        <h1 className="text-[24px] font-extrabold tracking-tight text-slate-950 dark:text-white leading-tight">
          {urlAppIdentity !== 'shared' ? APP_IDENTITIES[urlAppIdentity].name : 'JEE STUDY 2027'}
        </h1>
        <p className="text-[13px] font-medium text-slate-500 dark:text-slate-400 mt-1">
          Paired IIT-JEE 2027 Workspace · Riman &amp; Annu
        </p>
      </div>

      {/* Main White Auth Card */}
      <div className="w-full max-w-[440px] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_18px_rgba(15,23,42,0.04)] p-6">
        {/* Segmented Tabs */}
        <div className="grid grid-cols-2 bg-slate-100/90 dark:bg-slate-800 p-1 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => {
              setAuthTab('paired');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-all ${
              authTab === 'paired'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
            }`}
          >
            Paired Access
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab('email');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-all ${
              authTab === 'email'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
            }`}
          >
            Email Login
          </button>
        </div>

        {authTab === 'paired' ? (
          <form onSubmit={(e) => handlePairedSubmit(e)} className="space-y-4">
            {/* Two Student Cards */}
            <div className="grid grid-cols-2 gap-3">
              {(['riman', 'annu'] as StudentId[]).map((sid) => {
                const prof = state.students[sid].profile;
                const active = selectedStudent === sid;
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => {
                      setSelectedStudent(sid);
                      setPassword('');
                      setConfirmPassword('');
                      setError(null);
                    }}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-[1.5px] border-[#3555e8] bg-white dark:bg-slate-800 shadow-[0_0_0_2px_rgba(53,85,232,0.08)]'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#3555e8] text-white font-bold text-sm flex items-center justify-center shrink-0">
                      {prof.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                        Open {prof.displayName}
                      </div>
                      <div className="text-[10.5px] font-medium text-slate-400 truncate mt-0.5">
                        {prof.accountId}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Account Strip */}
            <div className="bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#3555e8] text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {selectedProfile.displayName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-slate-900 dark:text-white leading-tight">
                    {selectedProfile.displayName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {isClaimed ? 'Sign in to paired workspace' : 'First-time account claim'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedStudent(selectedStudent === 'riman' ? 'annu' : 'riman');
                  setPassword('');
                  setConfirmPassword('');
                  setError(null);
                }}
                className="text-xs font-semibold text-[#3555e8] hover:underline shrink-0"
              >
                Switch
              </button>
            </div>

            {/* Password Fields */}
            {isClaimed ? (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    PASSWORD
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStudent(selectedStudent);
                      setShowForgotModal(true);
                    }}
                    className="text-xs font-semibold text-[#3555e8] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#3555e8] focus:ring-2 focus:ring-[#3555e8]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                    CREATE INITIAL PASSWORD (MIN 8 CHARS)
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      required
                      minLength={8}
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#3555e8] focus:ring-2 focus:ring-[#3555e8]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                    CONFIRM PASSWORD
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    required
                    minLength={8}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#3555e8] focus:ring-2 focus:ring-[#3555e8]/15"
                  />
                </div>
              </>
            )}

            {/* Device Name */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                THIS DEVICE NAME
              </label>
              <input
                type="text"
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                placeholder="Windows Laptop"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#3555e8] focus:ring-2 focus:ring-[#3555e8]/15"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Will appear as:{' '}
                <strong className="font-semibold text-slate-700 dark:text-slate-200">
                  {deviceName || defaults.deviceName} · {selectedProfile.displayName} · {osLabel}
                </strong>
              </p>
            </div>

            {/* Remember Device Checkbox */}
            <label className="flex items-center gap-2.5 cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#3555e8] focus:ring-[#3555e8] accent-[#3555e8]"
              />
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Remember this device (persistent session)
              </span>
            </label>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-xs"
            >
              <Lock className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Opening...'
                  : isClaimed
                  ? `Open ${selectedProfile.displayName}`
                  : `Claim & Open ${selectedProfile.displayName}`}
              </span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <div>
              <h2 className="text-[17px] font-bold text-slate-900 dark:text-white leading-tight">
                Welcome back
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Sign in with your JEE STUDY 2027 email or account ID
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Email or Account ID
              </label>
              <input
                type="text"
                value={emailIdentifier}
                onChange={(e) => setEmailIdentifier(e.target.value)}
                placeholder="student@example.com or RIMAN-IIT2027"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#3555e8] focus:ring-2 focus:ring-[#3555e8]/15"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-xs font-semibold text-[#3555e8] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#3555e8] focus:ring-2 focus:ring-[#3555e8]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#3555e8] accent-[#3555e8]"
              />
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Remember me
              </span>
            </label>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] disabled:opacity-60 text-white text-sm font-semibold transition-colors shadow-xs"
            >
              {submitting ? 'Signing in...' : 'Login'}
            </button>
          </form>
        )}
      </div>

      {/* Install Button Below Card */}
      <div className="w-full max-w-[440px] mt-4">
        <button
          type="button"
          onClick={handleInstallClick}
          className="w-full py-2.5 px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-[0_1px_6px_rgba(15,23,42,0.03)] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#3555e8] dark:text-blue-400 flex items-center justify-center gap-2 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install App on Phone (Android / iOS) or Windows</span>
        </button>

        {/* Footer Line */}
        <div className="mt-3.5 flex items-center justify-center gap-3 text-[11px] font-medium text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-emerald-500" />
            Paired Access Only · JEE STUDY 2027
          </span>
          <span>·</span>
          <button
            type="button"
            onClick={() => connectGoogleCloudSync(selectedStudent, deviceName)}
            className="inline-flex items-center gap-1 text-slate-500 hover:text-[#3555e8] transition-colors"
          >
            <Cloud className="w-3 h-3" />
            Google Cloud Sync
          </button>
        </div>
      </div>

      {/* Recovery Key Created Modal */}
      {newRecoveryKey && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center gap-2.5 mb-2">
              <KeyRound className="w-5 h-5 text-[#3555e8]" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Save Your Personal Recovery Key</h3>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Store this key safely. It lets you reset your password anytime without losing any JEE study records.
            </p>
            <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-sm font-bold text-center tracking-wider text-slate-900 dark:text-white mb-4 select-all">
              {newRecoveryKey}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(newRecoveryKey);
                  setCopiedKey(true);
                  setTimeout(() => setCopiedKey(false), 2000);
                }}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey ? 'Copied' : 'Copy Key'}
              </button>
              <button
                type="button"
                onClick={() => setNewRecoveryKey(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#3555e8] text-white text-xs font-semibold"
              >
                I Saved It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Device Limit Replace Modal */}
      {deviceLimitStudent && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Device Limit Reached (Max 2)</h3>
              <button onClick={() => setDeviceLimitStudent(null)} className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              Choose an existing device to replace with <strong>{deviceName}</strong>:
            </p>
            <div className="space-y-2 mb-4">
              {state.devices
                .filter((d) => d.studentId === deviceLimitStudent)
                .map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={async (e) => {
                      setDeviceLimitStudent(null);
                      await handlePairedSubmit(e, d.id);
                    }}
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#3555e8] flex items-center justify-between text-left"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{d.deviceName}</div>
                      <div className="text-[11px] text-slate-500">{d.browserInfo}</div>
                    </div>
                    <span className="text-xs font-semibold text-[#3555e8]">Replace</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Forgot Password Recovery Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recover Account Password</h3>
              <button onClick={() => setShowForgotModal(false)} className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl mb-4">
              <button
                type="button"
                onClick={() => setForgotMode('key')}
                className={`py-1.5 text-xs font-semibold rounded-lg ${forgotMode === 'key' ? 'bg-white dark:bg-slate-700 shadow-xs' : 'text-slate-500'}`}
              >
                Personal Recovery Key
              </button>
              <button
                type="button"
                onClick={() => setForgotMode('buddy')}
                className={`py-1.5 text-xs font-semibold rounded-lg ${forgotMode === 'buddy' ? 'bg-white dark:bg-slate-700 shadow-xs' : 'text-slate-500'}`}
              >
                Study Buddy Code
              </button>
            </div>
            <form onSubmit={handleRecoverSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">Student</label>
                <select
                  value={forgotStudent}
                  onChange={(e) => setForgotStudent(e.target.value as StudentId)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                >
                  <option value="riman">Riman (RIMAN-IIT2027)</option>
                  <option value="annu">Annu (ANNU-IIT2027)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  {forgotMode === 'key' ? 'Recovery Key' : '6-Digit Buddy Verification Code'}
                </label>
                <input
                  type="text"
                  value={forgotSecret}
                  onChange={(e) => setForgotSecret(e.target.value)}
                  placeholder={forgotMode === 'key' ? 'JEE27-XXXX-XXXX-XXXX' : '123456'}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">New Password</label>
                <input
                  type="password"
                  value={forgotNewPw}
                  onChange={(e) => setForgotNewPw(e.target.value)}
                  placeholder="Min 8 characters"
                  required
                  minLength={6}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              {forgotMsg && <p className="text-xs text-rose-600 font-medium">{forgotMsg}</p>}
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#3555e8] text-white text-xs font-semibold">
                Reset Password
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Individual Standalone App Install Modal */}
      <InstallAppModal
        open={showInstallModal}
        defaultIdentity={selectedStudent}
        onClose={() => setShowInstallModal(false)}
        onToast={showToast}
      />
    </div>
  );
};
