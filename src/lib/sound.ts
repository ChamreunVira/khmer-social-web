const STORAGE_KEY = 'khsocial:sound-enabled';

type SoundListener = (enabled: boolean) => void;

const isBrowser = typeof window !== 'undefined';

const readStoredPreference = (): boolean => {
  if (!isBrowser) return true;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === null ? true : stored !== '0';
  } catch {
    return true;
  }
};

let soundEnabled = readStoredPreference();
let audioContext: AudioContext | null = null;
const listeners = new Set<SoundListener>();

const notifyListeners = (): void => {
  listeners.forEach((listener) => listener(soundEnabled));
};

export const isSoundEnabled = (): boolean => soundEnabled;

export const setSoundEnabled = (enabled: boolean): void => {
  soundEnabled = enabled;
  if (isBrowser) {
    try {
      window.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // Storage can be unavailable in private browsing modes.
    }
  }
  notifyListeners();
  if (enabled) {
    void unlockAudio();
  }
};

export const subscribeToSoundPreference = (listener: SoundListener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getAudioContext = (): AudioContext | null => {
  if (!isBrowser) return null;
  if (audioContext) return audioContext;
  const AudioContextCtor =
    window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) return null;
  try {
    audioContext = new AudioContextCtor();
  } catch {
    audioContext = null;
  }
  return audioContext;
};

/**
 * Browsers only allow audio after a user gesture. Call this from a click or
 * key handler so later real-time notifications can play.
 */
export const unlockAudio = async (): Promise<void> => {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // Ignore resume failures; a later gesture will try again.
    }
  }
};

interface ToneOptions {
  frequencies: number[];
  volume: number;
  type: OscillatorType;
  noteLength: number;
  gap: number;
}

const playTones = ({ frequencies, volume, type, noteLength, gap }: ToneOptions): void => {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }

  const now = ctx.currentTime + 0.01;
  frequencies.forEach((frequency, index) => {
    const start = now + index * gap;
    const end = start + noteLength;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(end + 0.02);
  });
};

/** Bright two-note chime for incoming chat messages. */
export const playChatMessageSound = (): void => {
  playTones({
    frequencies: [880, 1174.66],
    volume: 0.085,
    type: 'sine',
    noteLength: 0.22,
    gap: 0.11,
  });
};

/** Softer single chime for non-chat social notifications. */
export const playNotificationSound = (): void => {
  playTones({
    frequencies: [659.25],
    volume: 0.06,
    type: 'sine',
    noteLength: 0.25,
    gap: 0,
  });
};

// Keep open tabs in sync when the preference changes elsewhere.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    const next = readStoredPreference();
    if (next === soundEnabled) return;
    soundEnabled = next;
    notifyListeners();
  });
}
