import { TimerPreferences } from '../types';

let activeAudioCtx: AudioContext | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;

export function stopTimerAlarm() {
  if (activeHtmlAudio) {
    activeHtmlAudio.pause();
    activeHtmlAudio.currentTime = 0;
    activeHtmlAudio = null;
  }
  if (activeAudioCtx) {
    try {
      activeAudioCtx.close();
    } catch {
      // ignore
    }
    activeAudioCtx = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function playTimerAlarm(
  tone: TimerPreferences['alarmTone'],
  volume: number = 0.7,
  customDataUrl?: string
) {
  stopTimerAlarm();
  const safeVol = Math.min(1, Math.max(0.05, volume));

  if ((tone === 'custom_ringtone' || tone === 'custom_voice') && customDataUrl) {
    const audio = new Audio(customDataUrl);
    audio.volume = safeVol;
    activeHtmlAudio = audio;
    audio.play().catch(() => {});
    return;
  }

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  const ctx = new AudioCtx();
  activeAudioCtx = ctx;
  const now = ctx.currentTime;

  const notesByTone: Record<string, Array<{ freq: number; start: number; dur: number; type: OscillatorType }>> = {
    classic_chime: [
      { freq: 523.25, start: 0, dur: 0.28, type: 'sine' },
      { freq: 659.25, start: 0.22, dur: 0.28, type: 'sine' },
      { freq: 783.99, start: 0.44, dur: 0.42, type: 'sine' },
      { freq: 1046.5, start: 0.72, dur: 0.65, type: 'sine' },
    ],
    soft_bell: [
      { freq: 440, start: 0, dur: 0.6, type: 'triangle' },
      { freq: 660, start: 0.35, dur: 0.8, type: 'triangle' },
    ],
    digital_beep: [
      { freq: 880, start: 0, dur: 0.14, type: 'square' },
      { freq: 880, start: 0.2, dur: 0.14, type: 'square' },
      { freq: 1174.66, start: 0.4, dur: 0.28, type: 'square' },
    ],
    focus_gong: [
      { freq: 220, start: 0, dur: 1.2, type: 'sine' },
      { freq: 330, start: 0.05, dur: 1.0, type: 'triangle' },
    ],
  };

  const sequence = notesByTone[tone] || notesByTone.classic_chime;
  sequence.forEach((n) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = n.type;
    osc.frequency.setValueAtTime(n.freq, now + n.start);
    gain.gain.setValueAtTime(0.001, now + n.start);
    gain.gain.exponentialRampToValueAtTime(safeVol * 0.35, now + n.start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.05);
  });
}

export function speakAnnouncement(text: string, volume: number = 0.8) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.98;
    utter.volume = Math.min(1, Math.max(0.1, volume));
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech errors on restricted browsers
  }
}

export function vibrateDevice(pattern: number[] = [180, 90, 180]) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore
    }
  }
}
