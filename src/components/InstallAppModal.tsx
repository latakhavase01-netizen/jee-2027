import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Download,
  HardDrive,
  Laptop,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import {
  APP_IDENTITIES,
  AppIdentityMode,
  applyAppIdentityToDocument,
  detectUrlAppIdentity,
  getNotificationPermissionState,
  requestDeviceNotificationPermission,
  requestPersistentBrowserStorage,
  sendDeviceNotification,
} from '../lib/appIdentity';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const InstallAppModal: React.FC<{
  open: boolean;
  defaultIdentity?: AppIdentityMode;
  onClose: () => void;
  onToast?: (msg: string, type?: 'info' | 'success' | 'error') => void;
}> = ({ open, defaultIdentity, onClose, onToast }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [selectedMode, setSelectedMode] = useState<AppIdentityMode>(
    defaultIdentity || detectUrlAppIdentity()
  );
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState()
  );
  const [storageLocked, setStorageLocked] = useState<boolean>(false);

  useEffect(() => {
    if (!open) return;
    setNotifPerm(getNotificationPermissionState());
    if (navigator.storage?.persisted) {
      navigator.storage.persisted().then(setStorageLocked).catch(() => {});
    }
  }, [open]);

  if (!open) return null;

  const currentUrlMode = detectUrlAppIdentity();
  const meta = APP_IDENTITIES[selectedMode];

  const handleSelectIdentity = (mode: AppIdentityMode) => {
    setSelectedMode(mode);
    applyAppIdentityToDocument(mode);
  };

  const handleDirectInstall = async () => {
    // If the user picked a dedicated Riman or Annu standalone app identity that differs
    // from the current URL (?app=riman / ?app=annu), open that exact identity URL so the
    // browser registers it as an independent app icon, storage, notifications & background.
    if (selectedMode !== currentUrlMode) {
      const targetUrl = new URL(window.location.href);
      if (selectedMode === 'shared') targetUrl.searchParams.delete('app');
      else targetUrl.searchParams.set('app', selectedMode);
      window.location.assign(targetUrl.toString());
      return;
    }

    if (isInstallable) {
      const ok = await install();
      if (ok) {
        onToast?.(`${meta.name} installed cleanly on this device!`, 'success');
        onClose();
      }
      return;
    }

    onToast?.(
      isIOS
        ? 'Tap Safari Share → Add to Home Screen to install as a standalone app.'
        : 'Use browser address-bar Install icon (or Menu → Install App) to install directly.',
      'info'
    );
  };

  const handleEnableNotifications = async () => {
    const res = await requestDeviceNotificationPermission();
    setNotifPerm(res);
    if (res === 'granted') {
      await sendDeviceNotification(
        `${meta.name} Ready`,
        'Timer alarms, 4:00 AM auto-updates, and study buddy notifications are active.',
        { identity: selectedMode }
      );
      onToast?.('Device notifications enabled for this app.', 'success');
    } else if (res === 'denied') {
      onToast?.('Notifications are blocked in browser site settings.', 'error');
    }
  };

  const handleLockStorage = async () => {
    const granted = await requestPersistentBrowserStorage();
    setStorageLocked(granted);
    onToast?.(
      granted
        ? 'Persistent device storage locked — data will never be auto-cleared.'
        : 'Storage persistence requested. Cloud Vault also keeps all data safe.',
      granted ? 'success' : 'info'
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src={meta.iconSvg} alt={meta.name} className="w-9 h-9 rounded-xl shadow-xs" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Install Standalone App (Phone &amp; Laptop)
              </h3>
              <p className="text-[11px] text-slate-500">
                Own icon, splash background, storage, notifications &amp; 4 AM auto-update
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Individual App Identity Selector */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">
              Choose Individual App Identity to Install
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(['riman', 'annu'] as AppIdentityMode[]).map((mode) => {
                const item = APP_IDENTITIES[mode];
                const active = selectedMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleSelectIdentity(mode)}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center gap-3 ${
                      active
                        ? 'border-[#3555e8] bg-blue-50/50 dark:bg-blue-950/30 ring-2 ring-[#3555e8]/15'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <img src={item.iconSvg} alt={item.name} className="w-10 h-10 rounded-xl shrink-0" />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">{item.shortName}</div>
                      <div className="text-[10.5px] text-slate-500 truncate">
                        {mode === 'riman' ? 'Royal Blue · Riman ID' : 'Emerald Teal · Annu ID'}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5">{item.startUrl}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Direct Install CTA */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-slate-900 dark:text-white">
                {selectedMode !== currentUrlMode
                  ? `Switch to ${meta.shortName} & Install`
                  : isInstalled
                  ? `${meta.shortName} is Running as Installed App`
                  : `Install ${meta.shortName} Directly`}
              </div>
              {isInstalled && selectedMode === currentUrlMode && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10.5px] font-bold">
                  <CheckCircle2 className="w-3 h-3" /> Installed
                </span>
              )}
            </div>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
              Each student app installs with its own home-screen icon, standalone window, isolated background storage, dedicated notifications, and persistent never-auto-logout session.
            </p>
            <button
              type="button"
              onClick={handleDirectInstall}
              className="w-full py-2.5 px-4 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              {selectedMode !== currentUrlMode
                ? `Open ${meta.shortName} App URL to Install`
                : isInstallable
                ? `Install ${meta.shortName} Now`
                : isIOS
                ? `Install ${meta.shortName} on iPhone / iPad`
                : `Install ${meta.shortName} on This Device`}
            </button>
          </div>

          {/* Quick Device Readiness Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-left flex items-start gap-2.5"
            >
              <Bell className={`w-4 h-4 mt-0.5 shrink-0 ${notifPerm === 'granted' ? 'text-emerald-600' : 'text-[#3555e8]'}`} />
              <div>
                <div className="font-bold text-slate-900 dark:text-white">
                  {notifPerm === 'granted' ? 'Notifications Active' : 'Enable Notifications'}
                </div>
                <div className="text-[10.5px] text-slate-500 mt-0.5">
                  Timer alarms, buddy alerts &amp; 4 AM sync
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={handleLockStorage}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-left flex items-start gap-2.5"
            >
              <HardDrive className={`w-4 h-4 mt-0.5 shrink-0 ${storageLocked ? 'text-emerald-600' : 'text-[#3555e8]'}`} />
              <div>
                <div className="font-bold text-slate-900 dark:text-white">
                  {storageLocked ? 'Persistent Storage Locked' : 'Lock Persistent Storage'}
                </div>
                <div className="text-[10.5px] text-slate-500 mt-0.5">
                  Prevents OS cache clearing on phone
                </div>
              </div>
            </button>
          </div>

          {/* Platform Quick Steps */}
          <div className="space-y-2">
            <div className="p-3 rounded-xl bg-white dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/70 flex items-start gap-2.5">
              <Smartphone className="w-4 h-4 text-[#3555e8] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-900 dark:text-white">Android (Chrome) &amp; iPhone (Safari)</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Android: tap <strong>Install Now</strong> above (or ⋮ → <strong>Install app</strong>). iPhone/iPad: tap Safari <strong>Share</strong> → <strong>Add to Home Screen</strong>.
                </div>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/70 flex items-start gap-2.5">
              <Laptop className="w-4 h-4 text-[#3555e8] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-900 dark:text-white">Windows / Mac Laptop (Chrome / Edge)</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Click <strong>Install Now</strong> above or the install icon in the address bar. Both Riman &amp; Annu apps can be installed side-by-side!
                </div>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                <strong>Never Auto-Logout &amp; 4 AM Auto-Update:</strong> Stays signed in until manual logout and pulls Studio updates automatically at 4:00 AM IST.
              </span>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
          <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
            <RefreshCw className="w-3 h-3" /> Cloud Vault restores all data even after reinstall
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-xs font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
