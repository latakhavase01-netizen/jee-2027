import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Clock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  SkipForward,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildCombinedMonthlyRecordCsv, computeMonthlyDailyRecord, getStudentChapters } from '../lib/analytics';
import { sendDeviceNotification } from '../lib/appIdentity';
import { playTimerAlarm, speakAnnouncement, stopTimerAlarm, vibrateDevice } from '../lib/audio';
import {
  formatDurationHM,
  formatDurationHMS,
  formatISTClock,
  getMonthKeyFromStudyDay,
  getStudyDayIST,
  getWeekKeyIST,
} from '../lib/istTime';
import { ActivityCategory, SessionSubject } from '../types';

const SUBJECT_OPTIONS: SessionSubject[] = ['Physics', 'Maths', 'IOC', 'OC', 'PC', 'Mock Test'];
const ACTIVITY_OPTIONS: ActivityCategory[] = ['Lecture', 'Theory', 'Practice', 'PYQ', 'Revision', 'Mock review'];

const SUBJECT_DISPLAY_LABEL: Record<SessionSubject, string> = {
  Physics: 'Physics',
  Maths: 'Mathematics',
  IOC: 'Inorganic Chemistry',
  OC: 'Organic Chemistry',
  PC: 'Physical Chemistry',
  'Mock Test': 'Mock Test',
};

export const TimerModule: React.FC = () => {
  const {
    state,
    currentStudentId,
    buddyStudentId,
    currentStudent,
    buddyStudent,
    serverClockOffsetMs,
    updateActiveTimer,
    updateTimerPrefs,
    logStudySession,
    deleteStudySession,
    saveMonthlyCsvArchive,
    clearWeeklySessions,
    showToast,
  } = useApp();

  const myId = currentStudentId || 'riman';
  const buddyId = buddyStudentId || 'annu';
  const myName = currentStudent?.profile.displayName || 'Riman';
  const buddyName = currentStudent?.profile.buddyNickname || 'Study Buddy';

  const activeTimer = currentStudent?.activeTimer;
  const prefs = currentStudent?.timerPrefs;
  const chapters = useMemo(() => getStudentChapters(state, myId), [state, myId]);

  const [nowMs, setNowMs] = useState(Date.now());
  const [showManualForm, setShowManualForm] = useState(false);
  const [historyTab, setHistoryTab] = useState<'week' | 'all'>('week');
  const [customRingtoneDataUrl, setCustomRingtoneDataUrl] = useState<string | undefined>(undefined);
  const [customVoiceDataUrl, setCustomVoiceDataUrl] = useState<string | undefined>(undefined);

  // Manual entry form
  const [manualSubject, setManualSubject] = useState<SessionSubject>('Physics');
  const [manualChapterId, setManualChapterId] = useState('');
  const [manualActivity, setManualActivity] = useState<ActivityCategory>('Lecture');
  const [manualDate, setManualDate] = useState(getStudyDayIST());
  const [manualHours, setManualHours] = useState(1);
  const [manualMinutes, setManualMinutes] = useState(0);
  const [manualNote, setManualNote] = useState('');

  const completionHandledRef = useRef<boolean>(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  // Server-adjusted clock keeps phone, laptop, Riman & Annu locked to the exact same second
  const syncedNowMs = nowMs + serverClockOffsetMs;

  // Compute live elapsed seconds from synchronized wall-clock startedAtMs
  const liveElapsedSec = useMemo(() => {
    if (!activeTimer) return 0;
    if (!activeTimer.running || !activeTimer.startedAtMs) return activeTimer.accumulatedSec;
    return activeTimer.accumulatedSec + Math.max(0, Math.floor((syncedNowMs - activeTimer.startedAtMs) / 1000));
  }, [activeTimer, syncedNowMs]);

  const displaySec = useMemo(() => {
    if (!activeTimer) return 25 * 60;
    if (activeTimer.mode === 'stopwatch') return liveElapsedSec;
    return Math.max(0, activeTimer.targetSec - liveElapsedSec);
  }, [activeTimer, liveElapsedSec]);

  const progressPct = useMemo(() => {
    if (!activeTimer || activeTimer.mode === 'stopwatch' || activeTimer.targetSec <= 0) return 0;
    return Math.min(100, Math.round((liveElapsedSec / activeTimer.targetSec) * 100));
  }, [activeTimer, liveElapsedSec]);

  const buddyLiveSec = useMemo(() => {
    const bt = buddyStudent?.activeTimer;
    if (!bt) return 0;
    if (!bt.running || !bt.startedAtMs) return bt.accumulatedSec;
    return bt.accumulatedSec + Math.max(0, Math.floor((syncedNowMs - bt.startedAtMs) / 1000));
  }, [buddyStudent?.activeTimer, syncedNowMs]);

  // Handle countdown/pomodoro completion cleanly
  useEffect(() => {
    if (!activeTimer || !prefs) return;
    if (activeTimer.mode === 'stopwatch' || !activeTimer.running) {
      completionHandledRef.current = false;
      return;
    }
    if (displaySec === 0 && !completionHandledRef.current) {
      completionHandledRef.current = true;
      if (prefs.soundOn) {
        const customUrl =
          prefs.alarmTone === 'custom_ringtone'
            ? customRingtoneDataUrl
            : prefs.alarmTone === 'custom_voice'
            ? customVoiceDataUrl
            : undefined;
        playTimerAlarm(prefs.alarmTone, prefs.volume, customUrl);
      }
      const completionMsg =
        activeTimer.mode === 'pomodoro' && activeTimer.phase !== 'focus'
          ? 'Break complete. Time to focus.'
          : `${activeTimer.subject} (${activeTimer.activity}) study block complete. Great work!`;
      if (prefs.voiceAnnouncements) {
        speakAnnouncement(completionMsg, prefs.volume);
      }
      if (prefs.vibrateOnAlarm) vibrateDevice();
      sendDeviceNotification(
        `JEE ${myName} · Timer Complete`,
        completionMsg,
        { identity: myId, tag: 'jee-timer-complete' }
      ).catch(() => {});

      const shouldLog =
        prefs.autoSaveSession &&
        (activeTimer.mode === 'countdown' || (activeTimer.mode === 'pomodoro' && activeTimer.phase === 'focus'));

      if (shouldLog && activeTimer.targetSec >= 1) {
        const endIso = new Date().toISOString();
        const startIso = new Date(Date.now() - activeTimer.targetSec * 1000).toISOString();
        logStudySession({
          mode: activeTimer.mode,
          subject: activeTimer.subject,
          chapterId: activeTimer.chapterId || undefined,
          chapterName: activeTimer.chapterName || undefined,
          activity: activeTimer.activity,
          durationSec: activeTimer.targetSec,
          note: activeTimer.note || `${activeTimer.mode} session completed`,
          startedAt: startIso,
          endedAt: endIso,
        });
        showToast(`Saved ${formatDurationHM(activeTimer.targetSec)} of ${activeTimer.subject}.`, 'success');
      }

      if (activeTimer.mode === 'pomodoro') {
        advancePomodoroPhase(false);
      } else {
        updateActiveTimer({ running: false, startedAtMs: null, accumulatedSec: 0 });
      }
    }
  }, [displaySec, activeTimer?.running]);

  const advancePomodoroPhase = (autoStart = false) => {
    if (!activeTimer || !prefs) return;
    const currentCycle = activeTimer.cycleCount || 1;
    const nowSynced = Date.now() + serverClockOffsetMs;
    if (activeTimer.phase === 'focus') {
      const isLong = currentCycle >= prefs.pomodoroCycles;
      const nextPhase = isLong ? 'long_break' : 'short_break';
      const nextTarget = (isLong ? prefs.pomodoroLongBreakMin : prefs.pomodoroShortBreakMin) * 60;
      updateActiveTimer({
        running: autoStart,
        phase: nextPhase,
        startedAtMs: autoStart ? nowSynced : null,
        accumulatedSec: 0,
        targetSec: nextTarget,
      });
    } else {
      const nextCycle = activeTimer.phase === 'long_break' ? 1 : currentCycle + 1;
      updateActiveTimer({
        running: autoStart,
        phase: 'focus',
        cycleCount: nextCycle,
        startedAtMs: autoStart ? nowSynced : null,
        accumulatedSec: 0,
        targetSec: prefs.pomodoroFocusMin * 60,
      });
    }
  };

  if (!activeTimer || !prefs) return null;

  const handleModeSwitch = (mode: 'pomodoro' | 'stopwatch' | 'countdown') => {
    const targetSec =
      mode === 'pomodoro'
        ? prefs.pomodoroFocusMin * 60
        : mode === 'countdown'
        ? prefs.countdownHours * 3600 + prefs.countdownMinutes * 60 + prefs.countdownSeconds
        : 0;
    updateActiveTimer({
      mode,
      phase: 'focus',
      cycleCount: 1,
      running: false,
      startedAtMs: null,
      accumulatedSec: 0,
      targetSec: Math.max(60, targetSec),
    });
  };

  const handleStartPause = () => {
    if (activeTimer.running) {
      updateActiveTimer({
        running: false,
        startedAtMs: null,
        accumulatedSec: liveElapsedSec,
      });
    } else {
      updateActiveTimer({
        running: true,
        startedAtMs: Date.now() + serverClockOffsetMs,
      });
    }
  };

  const handleReset = () => {
    stopTimerAlarm();
    const targetSec =
      activeTimer.mode === 'pomodoro'
        ? prefs.pomodoroFocusMin * 60
        : activeTimer.mode === 'countdown'
        ? Math.max(60, prefs.countdownHours * 3600 + prefs.countdownMinutes * 60 + prefs.countdownSeconds)
        : 0;
    updateActiveTimer({
      running: false,
      phase: 'focus',
      cycleCount: 1,
      startedAtMs: null,
      accumulatedSec: 0,
      targetSec,
    });
  };

  const handleSaveCurrentProgress = () => {
    if (liveElapsedSec < 5) {
      showToast('Study at least 5 seconds before saving a session.', 'info');
      return;
    }
    const nowIso = new Date().toISOString();
    const startIso = new Date(Date.now() - liveElapsedSec * 1000).toISOString();
    logStudySession({
      mode: activeTimer.mode,
      subject: activeTimer.subject,
      chapterId: activeTimer.chapterId || undefined,
      chapterName: activeTimer.chapterName || undefined,
      activity: activeTimer.activity,
      durationSec: liveElapsedSec,
      note: activeTimer.note || `${activeTimer.mode} session`,
      startedAt: startIso,
      endedAt: nowIso,
    });
    showToast(`Saved ${formatDurationHM(liveElapsedSec)} (${activeTimer.subject}).`, 'success');
    handleReset();
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const totalSec = manualHours * 3600 + manualMinutes * 60;
    if (totalSec <= 0) {
      showToast('Enter a duration greater than 0 minutes.', 'error');
      return;
    }
    const ch = chapters.find((c) => c.id === manualChapterId);
    const iso = `${manualDate}T18:00:00+05:30`;
    logStudySession({
      mode: 'manual',
      subject: manualSubject,
      chapterId: ch?.id,
      chapterName: ch?.name,
      activity: manualActivity,
      durationSec: totalSec,
      note: manualNote || 'Manual IST session',
      startedAt: iso,
      endedAt: iso,
      studyDayIST: manualDate,
    });
    setManualNote('');
    setShowManualForm(false);
    showToast(`Logged ${formatDurationHM(totalSec)} of ${manualSubject}.`, 'success');
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'ringtone' | 'voice') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (target === 'ringtone') {
          setCustomRingtoneDataUrl(reader.result);
          updateTimerPrefs({ alarmTone: 'custom_ringtone', customRingtoneName: file.name });
        } else {
          setCustomVoiceDataUrl(reader.result);
          updateTimerPrefs({ alarmTone: 'custom_voice', customVoiceName: file.name });
        }
        showToast(`Loaded custom ${target}: ${file.name}`, 'success');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Live IST boundaries: automatically roll over at 4:00 AM IST daily & Monday 4:00 AM IST weekly
  const nowDate = new Date(nowMs);
  const todayIST = getStudyDayIST(nowDate);
  const currentWeekKey = getWeekKeyIST(nowDate);
  const currentMonthKey = getMonthKeyFromStudyDay(todayIST);

  const mySessions = useMemo(() => state.sessions.filter((s) => s.studentId === myId), [state.sessions, myId]);
  const buddySessions = useMemo(() => state.sessions.filter((s) => s.studentId === buddyId), [state.sessions, buddyId]);

  const myTodaySessions = useMemo(() => mySessions.filter((s) => s.studyDayIST === todayIST), [mySessions, todayIST]);
  const buddyTodaySessions = useMemo(() => buddySessions.filter((s) => s.studyDayIST === todayIST), [buddySessions, todayIST]);
  const weekSessions = useMemo(() => mySessions.filter((s) => s.weekKeyIST === currentWeekKey), [mySessions, currentWeekKey]);

  const isCountingFocus = activeTimer.mode !== 'pomodoro' || activeTimer.phase === 'focus';
  const myActiveLiveAdd = isCountingFocus ? liveElapsedSec : 0;
  const buddyTimer = buddyStudent?.activeTimer;
  const buddyIsCountingFocus = buddyTimer && (buddyTimer.mode !== 'pomodoro' || buddyTimer.phase === 'focus');
  const buddyActiveLiveAdd = buddyIsCountingFocus ? buddyLiveSec : 0;

  // Today (4:00 AM IST daily reset) & Total Study Time (Weekly Monday 4:00 AM IST reset)
  const myTodaySec = myTodaySessions.reduce((a, b) => a + b.durationSec, 0) + myActiveLiveAdd;
  const myWeeklyTotalSec = weekSessions.reduce((a, b) => a + b.durationSec, 0) + myActiveLiveAdd;

  const visibleHistory = historyTab === 'week' ? weekSessions : mySessions;

  // Daily 4:00 AM IST auto-resetting + live-filling Subject-wise Breakdown
  const subjectBreakdowns = useMemo(() => {
    return SUBJECT_OPTIONS.map((sub) => {
      const savedMine = myTodaySessions.filter((s) => s.subject === sub).reduce((a, b) => a + b.durationSec, 0);
      const savedBuddy = buddyTodaySessions.filter((s) => s.subject === sub).reduce((a, b) => a + b.durationSec, 0);
      const liveMine = activeTimer.subject === sub ? myActiveLiveAdd : 0;
      const liveBuddy = buddyTimer?.subject === sub ? buddyActiveLiveAdd : 0;
      return {
        label: sub,
        mine: savedMine + liveMine,
        buddy: savedBuddy + liveBuddy,
        isLiveMine: activeTimer.running && activeTimer.subject === sub && isCountingFocus,
        isLiveBuddy: Boolean(buddyTimer?.running && buddyTimer.subject === sub && buddyIsCountingFocus),
      };
    });
  }, [myTodaySessions, buddyTodaySessions, activeTimer.subject, activeTimer.running, myActiveLiveAdd, isCountingFocus, buddyTimer?.subject, buddyTimer?.running, buddyActiveLiveAdd, buddyIsCountingFocus]);

  // Daily 4:00 AM IST auto-resetting + live-filling Activity-wise Breakdown
  const activityBreakdowns = useMemo(() => {
    return ACTIVITY_OPTIONS.map((act) => {
      const savedMine = myTodaySessions.filter((s) => s.activity === act).reduce((a, b) => a + b.durationSec, 0);
      const savedBuddy = buddyTodaySessions.filter((s) => s.activity === act).reduce((a, b) => a + b.durationSec, 0);
      const liveMine = activeTimer.activity === act ? myActiveLiveAdd : 0;
      const liveBuddy = buddyTimer?.activity === act ? buddyActiveLiveAdd : 0;
      return {
        label: act,
        mine: savedMine + liveMine,
        buddy: savedBuddy + liveBuddy,
        isLiveMine: activeTimer.running && activeTimer.activity === act && isCountingFocus,
        isLiveBuddy: Boolean(buddyTimer?.running && buddyTimer.activity === act && buddyIsCountingFocus),
      };
    });
  }, [myTodaySessions, buddyTodaySessions, activeTimer.activity, activeTimer.running, myActiveLiveAdd, isCountingFocus, buddyTimer?.activity, buddyTimer?.running, buddyActiveLiveAdd, buddyIsCountingFocus]);

  const maxSubjectSec = Math.max(1800, ...subjectBreakdowns.map((b) => Math.max(b.mine, b.buddy)));
  const maxActivitySec = Math.max(1800, ...activityBreakdowns.map((b) => Math.max(b.mine, b.buddy)));

  const filteredChapters = useMemo(() => {
    if (activeTimer.subject === 'Mock Test') return [];
    return chapters.filter((c) => c.subject === activeTimer.subject);
  }, [chapters, activeTimer.subject]);

  const handleSaveCsvAndClear = () => {
    const rRec = computeMonthlyDailyRecord(state.sessions, 'riman', currentMonthKey);
    const sRec = computeMonthlyDailyRecord(state.sessions, 'annu', currentMonthKey);
    const csv = buildCombinedMonthlyRecordCsv(rRec.rows, sRec.rows);
    const totalH = (rRec.totals.totalSec + sRec.totals.totalSec) / 3600;
    const [y, m] = currentMonthKey.split('-').map(Number);
    const mName = new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    saveMonthlyCsvArchive({
      studentId: myId,
      monthKey: currentMonthKey,
      label: `${mName} (${totalH.toFixed(1)}h)`,
      csvContent: csv,
    });
    clearWeeklySessions(currentWeekKey);
  };

  return (
    <div className="space-y-5">
      {/* TOP 2-COLUMN TIMER WORKBENCH */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* LEFT CARD: MAIN TIMER */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs flex flex-col justify-between">
          <div>
            {/* Mode Pills + Sound Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                {(['pomodoro', 'stopwatch', 'countdown'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => handleModeSwitch(m)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                      activeTimer.mode === m
                        ? 'bg-[#3555e8] text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <button
                onClick={() => updateTimerPrefs({ soundOn: !prefs.soundOn })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                  prefs.soundOn
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                    : 'bg-slate-50 border-slate-200 text-slate-500 dark:bg-slate-800 dark:border-slate-700'
                }`}
              >
                {prefs.soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                {prefs.soundOn ? 'Sound On' : 'Muted'}
              </button>
            </div>

            {/* IST Clock Strip */}
            <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-800 dark:text-slate-100">
                <Clock className="w-3.5 h-3.5 text-[#3555e8]" />
                {formatISTClock(nowDate)} IST
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                Study Day: <strong className="text-slate-700 dark:text-slate-200">{todayIST}</strong> (4:00 AM IST reset)
              </span>
            </div>

            {/* Center Timer Display */}
            <div className="py-10 text-center">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 text-[#3555e8] dark:text-blue-400 text-[11px] font-bold mb-3">
                <span>
                  {activeTimer.mode === 'pomodoro'
                    ? activeTimer.phase === 'focus'
                      ? `Focus Session · Cycle ${activeTimer.cycleCount || 1}/${prefs.pomodoroCycles}`
                      : activeTimer.phase === 'long_break'
                      ? 'Long Break'
                      : 'Short Break'
                    : activeTimer.mode === 'stopwatch'
                    ? 'Stopwatch · Free Study'
                    : 'Countdown Timer'}
                </span>
                <span>·</span>
                <span>{SUBJECT_DISPLAY_LABEL[activeTimer.subject]}</span>
                <span>·</span>
                <span>{activeTimer.activity}</span>
              </div>

              <div className="text-6xl sm:text-7xl font-extrabold font-mono tracking-tight text-slate-950 dark:text-white leading-none my-2">
                {formatDurationHMS(displaySec)}
              </div>

              {/* Thin progress bar */}
              <div className="max-w-md mx-auto h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-5">
                <div
                  className="h-full bg-[#3555e8] transition-all duration-300"
                  style={{ width: `${activeTimer.mode === 'stopwatch' ? (activeTimer.running ? 100 : 0) : progressPct}%` }}
                />
              </div>

              <p className="text-[11.5px] font-medium text-emerald-600 dark:text-emerald-400 mt-3">
                True IST wall-clock timer · auto-fills Subject &amp; Activity breakdowns live as soon as you start
              </p>

              {/* Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-7">
                <button
                  onClick={handleStartPause}
                  className="px-7 py-2.5 rounded-xl bg-[#3555e8] hover:bg-[#2a47d6] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs"
                >
                  {activeTimer.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {activeTimer.running ? 'Pause' : 'Start'}
                </button>
                <button
                  onClick={handleReset}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
                {activeTimer.mode === 'pomodoro' ? (
                  <button
                    onClick={() => advancePomodoroPhase(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    Skip Phase
                  </button>
                ) : (
                  <button
                    onClick={handleSaveCurrentProgress}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Session
                  </button>
                )}
                {activeTimer.mode === 'pomodoro' && liveElapsedSec >= 5 && (
                  <button
                    onClick={handleSaveCurrentProgress}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Elapsed
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Manual Session Trigger */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Watched a lecture earlier or studied offline?
            </span>
            <button
              onClick={() => setShowManualForm((v) => !v)}
              className="px-3.5 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30 text-[#3555e8] dark:text-blue-400 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Manual Session
            </button>
          </div>
        </div>

        {/* RIGHT CARD: SESSION TAGGING & CONFIGURATION (EXACT LAYOUT MATCH) */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Session Tagging &amp; Configuration
            </h3>
            <span
              className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0"
              title={`Today resets 4:00 AM IST (${todayIST}) · Total resets weekly every Monday 4:00 AM IST (${currentWeekKey})`}
            >
              Today: {formatDurationHM(myTodaySec)} · Total: {formatDurationHM(myWeeklyTotalSec)}
            </span>
          </div>

          {/* Row 1: Subject + Activity Category side by side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Subject</label>
              <select
                value={activeTimer.subject}
                onChange={(e) =>
                  updateActiveTimer({
                    subject: e.target.value as SessionSubject,
                    chapterId: '',
                    chapterName: '',
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-medium"
              >
                {SUBJECT_OPTIONS.map((s) => (
                  <option key={s} value={s}>{SUBJECT_DISPLAY_LABEL[s]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Activity Category
              </label>
              <select
                value={activeTimer.activity}
                onChange={(e) => updateActiveTimer({ activity: e.target.value as ActivityCategory })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-medium focus:border-slate-900 dark:focus:border-blue-400"
              >
                {ACTIVITY_OPTIONS.map((act) => (
                  <option key={act} value={act}>{act}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Chapter (86 Syllabus) */}
          <div className="text-xs">
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Chapter ({chapters.length} Syllabus)
            </label>
            <select
              value={activeTimer.chapterId || ''}
              onChange={(e) => {
                const ch = filteredChapters.find((c) => c.id === e.target.value);
                updateActiveTimer({ chapterId: ch?.id || '', chapterName: ch?.name || '' });
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-medium"
            >
              <option value="">General / Mixed Topics</option>
              {filteredChapters.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          {/* Row 3: Session Note */}
          <div className="text-xs">
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Session Note
            </label>
            <input
              type="text"
              value={activeTimer.note}
              onChange={(e) => updateActiveTimer({ note: e.target.value })}
              placeholder="What specific goal are you finishing this block?"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs placeholder:text-slate-400"
            />
          </div>

          {/* Row 4: Pomodoro Presets OR Countdown Duration */}
          {activeTimer.mode === 'countdown' ? (
            <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-3">
              <div className="text-xs font-bold text-slate-900 dark:text-white">Countdown Duration</div>
              <div className="grid grid-cols-3 gap-2.5 text-xs">
                {[
                  { label: 'Hrs', val: prefs.countdownHours, key: 'countdownHours', max: 12 },
                  { label: 'Min', val: prefs.countdownMinutes, key: 'countdownMinutes', max: 59 },
                  { label: 'Sec', val: prefs.countdownSeconds, key: 'countdownSeconds', max: 59 },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">{f.label}</label>
                    <input
                      type="number"
                      min={0}
                      max={f.max}
                      value={f.val}
                      onChange={(e) => {
                        const v = Math.max(0, Math.min(f.max, Number(e.target.value) || 0));
                        const next = { ...prefs, [f.key]: v };
                        updateTimerPrefs({ [f.key]: v });
                        if (!activeTimer.running) {
                          updateActiveTimer({
                            targetSec: Math.max(60, next.countdownHours * 3600 + next.countdownMinutes * 60 + next.countdownSeconds),
                            accumulatedSec: 0,
                          });
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">Pomodoro Presets</span>
                <div className="flex items-center gap-1.5">
                  {[25, 45, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        updateTimerPrefs({ pomodoroFocusMin: m });
                        if (!activeTimer.running && activeTimer.mode === 'pomodoro') {
                          updateActiveTimer({ targetSec: m * 60, accumulatedSec: 0 });
                        }
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition-colors ${
                        prefs.pomodoroFocusMin === m
                          ? 'bg-[#3555e8] text-white shadow-2xs'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Focus</label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={prefs.pomodoroFocusMin}
                    onChange={(e) => {
                      const val = Math.max(1, Number(e.target.value) || 25);
                      updateTimerPrefs({ pomodoroFocusMin: val });
                      if (!activeTimer.running && activeTimer.mode === 'pomodoro' && activeTimer.phase === 'focus') {
                        updateActiveTimer({ targetSec: val * 60 });
                      }
                    }}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Short</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={prefs.pomodoroShortBreakMin}
                    onChange={(e) => updateTimerPrefs({ pomodoroShortBreakMin: Math.max(1, Number(e.target.value) || 5) })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Long</label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={prefs.pomodoroLongBreakMin}
                    onChange={(e) => updateTimerPrefs({ pomodoroLongBreakMin: Math.max(1, Number(e.target.value) || 15) })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Cycles</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={prefs.pomodoroCycles}
                    onChange={(e) => updateTimerPrefs({ pomodoroCycles: Math.max(1, Number(e.target.value) || 4) })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Row 5: Completion Alarm & Voice */}
          <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-[#3555e8]" />
                Completion Alarm &amp; Voice
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    playTimerAlarm(
                      prefs.alarmTone,
                      prefs.volume,
                      prefs.alarmTone === 'custom_ringtone' ? customRingtoneDataUrl : customVoiceDataUrl
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100"
                >
                  Preview
                </button>
                <button
                  type="button"
                  onClick={stopTimerAlarm}
                  title="Stop alarm"
                  className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-rose-600"
                >
                  <Square className="w-3 h-3" />
                </button>
              </div>
            </div>

            <select
              value={prefs.alarmTone}
              onChange={(e) => updateTimerPrefs({ alarmTone: e.target.value as typeof prefs.alarmTone })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
            >
              <option value="classic_chime">Classic Chime</option>
              <option value="soft_bell">Soft Temple Bell</option>
              <option value="digital_beep">Digital Beep</option>
              <option value="focus_gong">Deep Focus Gong</option>
              <option value="custom_ringtone">Custom Ringtone {prefs.customRingtoneName ? `(${prefs.customRingtoneName})` : ''}</option>
              <option value="custom_voice">Custom Voice {prefs.customVoiceName ? `(${prefs.customVoiceName})` : ''}</option>
            </select>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="py-2 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-white/70 dark:bg-slate-900/60 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer inline-flex items-center justify-center gap-1.5 hover:border-[#3555e8]">
                <Upload className="w-3.5 h-3.5 text-[#3555e8]" />
                Upload Ringtone
                <input type="file" accept="audio/*" onChange={(e) => handleAudioUpload(e, 'ringtone')} className="hidden" />
              </label>
              <label className="py-2 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-white/70 dark:bg-slate-900/60 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer inline-flex items-center justify-center gap-1.5 hover:border-[#3555e8]">
                <Upload className="w-3.5 h-3.5 text-[#3555e8]" />
                Upload Voice
                <input type="file" accept="audio/*" onChange={(e) => handleAudioUpload(e, 'voice')} className="hidden" />
              </label>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[11px] font-medium text-slate-500">Volume</span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={prefs.volume}
                onChange={(e) => updateTimerPrefs({ volume: Number(e.target.value) })}
                className="flex-1 accent-[#3555e8]"
              />
              <span className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-200 w-9 text-right">
                {Math.round(prefs.volume * 100)}%
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11.5px]">
              <label className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.autoSaveSession}
                  onChange={(e) => updateTimerPrefs({ autoSaveSession: e.target.checked })}
                  className="w-3.5 h-3.5 rounded accent-[#3555e8]"
                />
                Auto-Save
              </label>
              <label className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.voiceAnnouncements}
                  onChange={(e) => updateTimerPrefs({ voiceAnnouncements: e.target.checked })}
                  className="w-3.5 h-3.5 rounded accent-[#3555e8]"
                />
                Voice Alerts
              </label>
              <label className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.vibrateOnAlarm}
                  onChange={(e) => updateTimerPrefs({ vibrateOnAlarm: e.target.checked })}
                  className="w-3.5 h-3.5 rounded accent-[#3555e8]"
                />
                Vibrate
              </label>
              <button
                type="button"
                onClick={() => speakAnnouncement('Study timer voice announcement active.', prefs.volume)}
                className="font-semibold text-[#3555e8] hover:underline"
              >
                Test Voice
              </button>
            </div>
          </div>

          {/* Weekly Total & Today Summary Note */}
          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <div className="px-3 py-2 rounded-xl bg-blue-50/60 dark:bg-blue-950/25 border border-blue-100 dark:border-blue-900/50 flex items-center justify-between">
              <span className="text-[10.5px] font-semibold text-slate-500">Today (4 AM IST)</span>
              <span className="text-xs font-mono font-extrabold text-[#3555e8]">{formatDurationHM(myTodaySec)}</span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between">
              <span className="text-[10.5px] font-semibold text-slate-500">Weekly Total</span>
              <span className="text-xs font-mono font-extrabold text-slate-900 dark:text-white">{formatDurationHM(myWeeklyTotalSec)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* EXPANDABLE MANUAL STUDY SESSION CARD */}
      {showManualForm && (
        <form
          onSubmit={handleManualSubmit}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200 dark:border-blue-900 p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Log Manual Study Session (IST)</h3>
              <p className="text-xs text-slate-500">Add offline study hours directly into your Daily Record &amp; Analytics</p>
            </div>
            <button type="button" onClick={() => setShowManualForm(false)} className="text-xs font-semibold text-slate-500 hover:text-slate-700">
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Study Day (IST)</label>
              <input
                type="date"
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Subject</label>
              <select
                value={manualSubject}
                onChange={(e) => {
                  setManualSubject(e.target.value as SessionSubject);
                  setManualChapterId('');
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {SUBJECT_OPTIONS.map((s) => (
                  <option key={s} value={s}>{SUBJECT_DISPLAY_LABEL[s]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Activity</label>
              <select
                value={manualActivity}
                onChange={(e) => setManualActivity(e.target.value as ActivityCategory)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {ACTIVITY_OPTIONS.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Hours</label>
              <input
                type="number"
                min={0}
                max={16}
                value={manualHours}
                onChange={(e) => setManualHours(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Minutes</label>
              <input
                type="number"
                min={0}
                max={59}
                value={manualMinutes}
                onChange={(e) => setManualMinutes(Math.max(0, Math.min(59, Number(e.target.value) || 0)))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                Add to Study Data
              </button>
            </div>
          </div>
          <input
            type="text"
            value={manualNote}
            onChange={(e) => setManualNote(e.target.value)}
            placeholder="Optional session note..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
          />
        </form>
      )}

      {/* STUDY BUDDY LIVE TIMER CARD */}
      {(() => {
        const buddyOnline =
          Boolean(buddyStudent?.activeTimer?.running) ||
          state.devices.some(
            (d) => d.studentId === buddyId && nowMs - new Date(d.lastActiveAt).getTime() < 5 * 60 * 1000
          );
        const buddyAvatar = buddyStudent?.profile.avatarDataUrl;
        return (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 px-5 py-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                {buddyAvatar ? (
                  <img
                    src={buddyAvatar}
                    alt={buddyName}
                    className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center">
                    SB
                  </div>
                )}
                <span
                  title={buddyOnline ? `${buddyName} is Online` : `${buddyName} is Offline`}
                  className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full ring-2 ring-white dark:ring-slate-900 ${
                    buddyOnline ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                  {buddyName} · Live Study Timer
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                      buddyStudent?.activeTimer?.running
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        buddyOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                      }`}
                    />
                    {buddyStudent?.activeTimer?.running ? 'Live' : 'Idle'} · {buddyOnline ? 'Online' : 'Offline'}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {buddyStudent?.activeTimer?.running
                    ? `${buddyStudent.activeTimer.subject} · ${buddyStudent.activeTimer.activity}`
                    : `${buddyOnline ? 'Online' : 'Offline'} · HH:MM:SS · Read-Only`}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
                {formatDurationHMS(buddyLiveSec)}
              </div>
              <div className="text-[10.5px] text-slate-400 font-medium">Synced Live Read-Only</div>
            </div>
          </div>
        );
      })()}

      {/* DUAL BREAKDOWN CARDS: DAILY 4:00 AM IST RESET + LIVE AUTO-FILL */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[
          { title: 'Subject-wise Study Breakdown', items: subjectBreakdowns, maxSec: maxSubjectSec },
          { title: 'Activity-wise Study Breakdown', items: activityBreakdowns, maxSec: maxActivitySec },
        ].map((panel) => (
          <div
            key={panel.title}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  {panel.title}
                  {activeTimer.running && (
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 text-[10px] font-bold">
                      LIVE
                    </span>
                  )}
                </h3>
                <p className="text-[10.5px] text-slate-400 mt-0.5">
                  Study Day {todayIST} · Auto-resets daily at 4:00 AM IST
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 text-[#3555e8]">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#3555e8]" /> {myName}
                </span>
                <span className="inline-flex items-center gap-1 text-amber-600">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" /> {buddyName}
                </span>
              </div>
            </div>
            <div className="space-y-3">
              {panel.items.map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      {row.label}
                      {row.isLiveMine && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" title="Filling live" />
                      )}
                    </span>
                    <span className="font-mono text-[11px]">
                      <span className="text-[#3555e8] font-bold">
                        {row.mine > 0 && row.mine < 3600 ? formatDurationHMS(row.mine) : `${(row.mine / 3600).toFixed(2)}h`}
                      </span>
                      <span className="text-slate-300 mx-1.5">|</span>
                      <span className="text-amber-600 font-bold">
                        {row.buddy > 0 && row.buddy < 3600 ? formatDurationHMS(row.buddy) : `${(row.buddy / 3600).toFixed(2)}h`}
                      </span>
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#3555e8] rounded-full transition-all duration-300"
                        style={{ width: `${row.mine > 0 ? Math.max(2, Math.min(100, (row.mine / panel.maxSec) * 100)) : 0}%` }}
                      />
                    </div>
                    <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full transition-all duration-300"
                        style={{ width: `${row.buddy > 0 ? Math.max(2, Math.min(100, (row.buddy / panel.maxSec) * 100)) : 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* SESSION HISTORY */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Session History ({mySessions.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setHistoryTab('week')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                historyTab === 'week'
                  ? 'bg-[#3555e8] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              This Week ({weekSessions.length})
            </button>
            <button
              onClick={() => setHistoryTab('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                historyTab === 'all'
                  ? 'bg-[#3555e8] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              All Archive ({mySessions.length})
            </button>
            <button
              onClick={handleSaveCsvAndClear}
              className="px-3 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-semibold hover:bg-amber-100"
            >
              Save CSV &amp; Clear {currentMonthKey} ({weekSessions.length})
            </button>
          </div>
        </div>

        {visibleHistory.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            No study sessions recorded in this view yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleHistory.slice(0, 40).map((ses) => (
              <div key={ses.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-[#3555e8] dark:text-blue-400 font-bold text-[11px]">
                      {ses.subject}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-100">{ses.activity}</span>
                    {ses.chapterName && <span className="text-slate-400 truncate">· {ses.chapterName}</span>}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {ses.studyDayIST} · {ses.mode} {ses.note ? `· ${ses.note}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {(ses.durationSec / 3600).toFixed(2)}h ({formatDurationHM(ses.durationSec)})
                  </span>
                  <button
                    onClick={() => deleteStudySession(ses.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                    title="Delete session"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
