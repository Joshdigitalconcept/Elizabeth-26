import { useCallback, useEffect, useRef } from 'react';

interface NoteStep {
  freq: number;
  beats: number;
  bass?: number;
  chord?: number[];
}

// Frequencies in Hz (warm F major / C major registers suited to celesta & soft piano)
const N = {
  REST: 0,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
};

// Track 1: Classic "Happy Birthday to You" arranged in warm F Major
const HAPPY_BIRTHDAY_MELODY: NoteStep[] = [
  { freq: N.C4, beats: 0.75 },
  { freq: N.C4, beats: 0.25 },
  { freq: N.D4, beats: 1, bass: N.F3, chord: [N.A3, N.C4] },
  { freq: N.C4, beats: 1 },
  { freq: N.F4, beats: 1, bass: N.F3, chord: [N.A3, N.C4] },
  { freq: N.E4, beats: 2, bass: N.C3, chord: [N.G3, N.C4] },

  { freq: N.C4, beats: 0.75 },
  { freq: N.C4, beats: 0.25 },
  { freq: N.D4, beats: 1, bass: N.C3, chord: [N.G3, N.Bb3] },
  { freq: N.C4, beats: 1 },
  { freq: N.G4, beats: 1, bass: N.C3, chord: [N.G3, N.Bb3] },
  { freq: N.F4, beats: 2, bass: N.F3, chord: [N.A3, N.C4] },

  { freq: N.C4, beats: 0.75 },
  { freq: N.C4, beats: 0.25 },
  { freq: N.C5, beats: 1, bass: N.F3, chord: [N.A3, N.C4] },
  { freq: N.A4, beats: 1 },
  { freq: N.F4, beats: 1, bass: N.Bb3, chord: [N.D3, N.F3] },
  { freq: N.E4, beats: 1 },
  { freq: N.D4, beats: 2, bass: N.Bb3, chord: [N.D3, N.F3] },

  { freq: N.Bb4, beats: 0.75 },
  { freq: N.Bb4, beats: 0.25 },
  { freq: N.A4, beats: 1, bass: N.F3, chord: [N.A3, N.C4] },
  { freq: N.F4, beats: 1 },
  { freq: N.G4, beats: 1, bass: N.C3, chord: [N.G3, N.Bb3] },
  { freq: N.F4, beats: 2.5, bass: N.F3, chord: [N.A3, N.C4] },
  { freq: N.REST, beats: 1.5 },
];

// Track 2: Warm major-7th birthday waltz
const CELEBRATION_WALTZ: NoteStep[] = [
  { freq: N.E5, beats: 1, bass: N.C3, chord: [N.G3, N.B3] },
  { freq: N.D5, beats: 1 },
  { freq: N.C5, beats: 1 },
  { freq: N.B4, beats: 2, bass: N.A3, chord: [N.C4, N.E4] },
  { freq: N.G4, beats: 1 },

  { freq: N.A4, beats: 1, bass: N.F3, chord: [N.A3, N.C4, N.E4] },
  { freq: N.C5, beats: 1 },
  { freq: N.E5, beats: 1 },
  { freq: N.D5, beats: 2, bass: N.G3, chord: [N.B3, N.D4] },
  { freq: N.B4, beats: 1 },

  { freq: N.C5, beats: 1, bass: N.C3, chord: [N.E3, N.G3, N.B3] },
  { freq: N.G4, beats: 1 },
  { freq: N.E4, beats: 1 },
  { freq: N.F4, beats: 2, bass: N.D3, chord: [N.F3, N.A3, N.C4] },
  { freq: N.A4, beats: 1 },

  { freq: N.G4, beats: 1, bass: N.G3, chord: [N.B3, N.D4, N.F4] },
  { freq: N.B4, beats: 1 },
  { freq: N.D5, beats: 1 },
  { freq: N.C5, beats: 2.5, bass: N.C3, chord: [N.E3, N.G3, N.B3] },
  { freq: N.REST, beats: 1 },
];

const PLAYLIST = [
  { notes: HAPPY_BIRTHDAY_MELODY, beatMs: 480, peak: 0.65 },
  { notes: CELEBRATION_WALTZ, beatMs: 520, peak: 0.5 },
];

interface BirthdayMusicPlayerProps {
  active?: boolean;
  muted?: boolean;
}

const TARGET_MASTER_GAIN = 0.78;

export function BirthdayMusicPlayer({ active = true, muted = false }: BirthdayMusicPlayerProps) {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const timerRef = useRef<number | null>(null);
  const trackIndexRef = useRef<number>(0);
  const stepIndexRef = useRef<number>(0);
  const startedRef = useRef<boolean>(false);
  const mutedRef = useRef<boolean>(muted);

  useEffect(() => {
    mutedRef.current = muted;
    const ctx = audioCtxRef.current;
    const master = masterGainRef.current;
    if (ctx && master) {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(muted ? 0 : TARGET_MASTER_GAIN, ctx.currentTime, 0.03);
      } catch {
        master.gain.value = muted ? 0 : TARGET_MASTER_GAIN;
      }
    }
  }, [muted]);

  const ensureAudioContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = mutedRef.current ? 0 : TARGET_MASTER_GAIN;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-10, ctx.currentTime);
      compressor.knee.setValueAtTime(14, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, ctx.currentTime);
      compressor.release.setValueAtTime(0.15, ctx.currentTime);
      master.connect(compressor);
      compressor.connect(ctx.destination);
      audioCtxRef.current = ctx;
      masterGainRef.current = master;
    }
    return audioCtxRef.current;
  }, []);

  const playMusicBoxTone = useCallback(
    (ctx: AudioContext, freq: number, startTime: number, durationSec: number, gainPeak = 0.28) => {
      const master = masterGainRef.current;
      if (!master || freq <= 0) return;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, startTime);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, startTime);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(gainPeak, startTime + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(durationSec * 1.45, 0.55));

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.28, startTime);

      osc1.connect(env);
      osc2.connect(overtoneGain);
      overtoneGain.connect(env);
      env.connect(master);

      osc1.start(startTime);
      osc2.start(startTime);
      const stopAt = startTime + Math.max(durationSec * 1.5, 0.6);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
    },
    []
  );

  const playWarmPad = useCallback(
    (ctx: AudioContext, freq: number, startTime: number, durationSec: number, gainPeak = 0.11) => {
      const master = masterGainRef.current;
      if (!master || freq <= 0) return;

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(gainPeak, startTime + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec * 1.8);

      osc.connect(env);
      env.connect(master);

      osc.start(startTime);
      osc.stop(startTime + durationSec * 1.85);
    },
    []
  );

  useEffect(() => {
    if (!active || muted) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      startedRef.current = false;
      if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
        void audioCtxRef.current.suspend();
      }
      return;
    }

    let cancelled = false;

    const startScheduler = () => {
      if (cancelled || startedRef.current) return;
      const ctx = audioCtxRef.current;
      if (!ctx || ctx.state !== 'running') return;
      startedRef.current = true;

      const scheduleNext = () => {
        if (cancelled || !audioCtxRef.current) return;
        const currentCtx = audioCtxRef.current;
        if (currentCtx.state !== 'running') {
          startedRef.current = false;
          return;
        }

        const currentTrack = PLAYLIST[trackIndexRef.current % PLAYLIST.length];
        const step = currentTrack.notes[stepIndexRef.current];
        const now = currentCtx.currentTime;
        const durationSec = (step.beats * currentTrack.beatMs) / 1000;

        if (step.freq > 0) {
          playMusicBoxTone(currentCtx, step.freq, now, durationSec, currentTrack.peak);
        }
        if (step.bass) {
          playWarmPad(currentCtx, step.bass, now, Math.max(durationSec, 1.2), 0.24);
        }
        if (step.chord) {
          step.chord.forEach((cFreq, idx) => {
            playWarmPad(currentCtx, cFreq, now + idx * 0.025, Math.max(durationSec, 1.1), 0.12);
          });
        }

        stepIndexRef.current += 1;
        if (stepIndexRef.current >= currentTrack.notes.length) {
          stepIndexRef.current = 0;
          trackIndexRef.current = (trackIndexRef.current + 1) % PLAYLIST.length;
        }

        timerRef.current = window.setTimeout(scheduleNext, step.beats * currentTrack.beatMs);
      };

      scheduleNext();
    };

    const tryAutoStart = () => {
      const ctx = ensureAudioContext();
      if (!ctx) return;
      if (ctx.state === 'running') {
        startScheduler();
        return;
      }
      ctx
        .resume()
        .then(() => {
          if (!cancelled && ctx.state === 'running') {
            startScheduler();
            removeUnlockListeners();
          }
        })
        .catch(() => {
          // Will unlock cleanly on first user interaction.
        });
    };

    const unlockEvents: Array<keyof WindowEventMap> = [
      'pointerdown',
      'touchstart',
      'click',
      'keydown',
      'scroll',
    ];

    const onFirstGesture = () => {
      tryAutoStart();
    };

    const removeUnlockListeners = () => {
      unlockEvents.forEach((evt) => {
        window.removeEventListener(evt, onFirstGesture);
      });
    };

    // Attempt immediate autoplay on load, then gracefully unlock on first gesture if browser suspends audio.
    tryAutoStart();
    unlockEvents.forEach((evt) => {
      window.addEventListener(evt, onFirstGesture, { passive: true });
    });

    return () => {
      cancelled = true;
      startedRef.current = false;
      removeUnlockListeners();
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [active, muted, ensureAudioContext, playMusicBoxTone, playWarmPad]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    };
  }, []);

  return null;
}
