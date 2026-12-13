import React, { useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Clock,
  Download,
  FileText,
  Folder,
  GraduationCap,
  Heart,
  LayoutGrid,
  LogOut,
  Menu,
  Settings,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NavSection } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { InstallAppModal } from './InstallAppModal';
import { APP_IDENTITIES, detectUrlAppIdentity } from '../lib/appIdentity';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'timer', label: 'Timer', icon: Clock },
  { id: 'syllabus', label: 'Syllabus', icon: BookOpen },
  { id: 'pyq', label: 'PYQ Tracker', icon: FileText },
  { id: 'mock', label: 'Mock Test', icon: ClipboardCheck },
  { id: 'practice', label: 'Practice', icon: GraduationCap },
  { id: 'library', label: 'Shared Library', icon: Folder },
  { id: 'together', label: 'Together', icon: Heart },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentStudent,
    activeNav,
    setActiveNav,
    syncStatus,
    connectGoogleCloudSync,
    signOut,
    toast,
    showToast,
  } = useApp();
  const { isInstalled } = usePWAInstall();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);

  const profile = currentStudent?.profile;
  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];
  const urlMode = detectUrlAppIdentity();
  const brandIcon =
    urlMode !== 'shared'
      ? APP_IDENTITIES[urlMode].iconSvg
      : currentStudent?.profile.studentId === 'annu'
      ? APP_IDENTITIES.annu.iconSvg
      : '/icon.svg';

  const handleInstallClick = () => {
    setShowInstallModal(true);
  };

  const handleSyncClick = async () => {
    if (!syncStatus.cloudConnected) {
      await connectGoogleCloudSync();
    } else {
      showToast(`Live Cloud Sync active (${syncStatus.firebaseUserEmail || 'Connected'}).`, 'success');
    }
  };

  const initial = (profile?.displayName || 'R').charAt(0).toUpperCase();

  return (
    <div className="min-h-screen flex bg-[#f8fafc] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[232px] lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 z-30">
        {/* Brand Block */}
        <div className="h-16 px-4 flex items-center gap-3 border-b border-slate-100 dark:border-slate-800/80">
          <img src={brandIcon} alt="JEE STUDY 2027" className="w-9 h-9 rounded-xl shadow-xs shrink-0" />
          <div className="min-w-0">
            <div className="text-[14px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
              JEE STUDY 2027
            </div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
              Riman x {profile?.buddyNickname || 'Study Buddy'}
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] transition-all ${
                  isActive
                    ? 'bg-[#3555e8] text-white font-semibold shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-100/90 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className={`w-[17px] h-[17px] shrink-0 ${isActive ? 'text-white' : 'text-slate-400 dark:text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Student Footer */}
        <div className="px-4 py-3.5 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2">
          <button
            onClick={() => setActiveNav('settings')}
            className="flex items-center gap-2.5 min-w-0 text-left group"
          >
            {profile?.avatarDataUrl ? (
              <img src={profile.avatarDataUrl} alt={profile.displayName} className="w-8 h-8 rounded-full object-cover shrink-0" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#3555e8] text-white flex items-center justify-center text-xs font-bold shrink-0">
                {initial}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-slate-900 dark:text-white truncate leading-tight">
                {profile?.displayName || 'Riman'}
              </div>
              <div className="text-[10.5px] font-medium text-slate-400 truncate mt-0.5">
                {profile?.accountId || 'RIMAN-IIT2027'}
              </div>
            </div>
          </button>
          <button
            onClick={signOut}
            title="Sign Out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-64 max-w-[82vw] bg-white dark:bg-slate-900 h-full flex flex-col shadow-xl">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <img src="/icon.svg" alt="JEE STUDY 2027" className="w-8 h-8 rounded-lg" />
                <div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">JEE STUDY 2027</div>
                  <div className="text-[10px] text-slate-500">Riman x Study Buddy</div>
                </div>
              </div>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm ${
                      isActive ? 'bg-[#3555e8] text-white font-semibold' : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#3555e8] text-white flex items-center justify-center text-xs font-bold">{initial}</div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{profile?.displayName}</div>
                  <div className="text-[10px] text-slate-400">{profile?.accountId}</div>
                </div>
              </div>
              <button onClick={signOut} className="p-1.5 text-slate-400 hover:text-rose-600">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-[232px] min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
              {activeNavMeta.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isInstalled && (
              <button
                onClick={handleInstallClick}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[12px] font-semibold text-[#3555e8] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Get App</span>
              </button>
            )}

            <button
              onClick={handleSyncClick}
              title={
                syncStatus.cloudConnected
                  ? `Connected as ${syncStatus.firebaseUserEmail}`
                  : 'Click to connect Google Cloud Sync across phone & laptop'
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12px] font-semibold transition-colors ${
                !syncStatus.isOnline
                  ? 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300'
                  : syncStatus.cloudConnected
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                  : 'bg-emerald-50/90 border-emerald-200 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800/80 dark:text-emerald-300 hover:bg-emerald-100/70'
              }`}
            >
              {syncStatus.isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{!syncStatus.isOnline ? 'Offline' : 'Live Sync'}</span>
            </button>

            <button
              onClick={() => setActiveNav('settings')}
              className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              {profile?.avatarDataUrl ? (
                <img src={profile.avatarDataUrl} alt={profile.displayName} className="w-6 h-6 rounded-full object-cover" />
              ) : (
                <span className="w-6 h-6 rounded-full bg-[#3555e8] text-white text-[11px] font-bold flex items-center justify-center">
                  {initial}
                </span>
              )}
              <span className="text-[12.5px] font-semibold text-slate-700 dark:text-slate-200 hidden sm:inline">
                {profile?.displayName || 'Riman'}
              </span>
            </button>
          </div>
        </header>

        {/* Workspace Container */}
        <main className="flex-1 p-4 sm:p-5 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm animate-in fade-in slide-in-from-bottom-2">
          <div
            className={`px-4 py-2.5 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white border-rose-500'
                : toast.type === 'success'
                ? 'bg-slate-900 text-white border-slate-800'
                : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700'
            }`}
          >
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Standalone Individual App Install Modal */}
      <InstallAppModal
        open={showInstallModal}
        defaultIdentity={
          urlMode !== 'shared'
            ? urlMode
            : currentStudent?.profile.studentId === 'annu'
            ? 'annu'
            : 'riman'
        }
        onClose={() => setShowInstallModal(false)}
        onToast={showToast}
      />
    </div>
  );
};
