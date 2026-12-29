// Apple/iOS-style Web Audio API scanner feedback sounds (ported from Pereoblik PRO)
let audioCtx: AudioContext | null = null;

export function playScanBeep(
  type: 'scan' | 'complete' | 'overstock' | 'error' | 'undo',
  enabled = true,
  volume = 75
) {
  if (!enabled) return;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const volScale = Math.max(0.05, Math.min(1, volume / 100));
    const peakGain = 0.18 * volScale;
    const now = audioCtx.currentTime;

    const patterns: Record<string, Array<{ freq: number; delay: number; dur: number; wave: OscillatorType }>> = {
      scan: [
        { freq: 660, delay: 0, dur: 0.065, wave: 'sine' },
        { freq: 880, delay: 0.075, dur: 0.085, wave: 'sine' },
      ],
      complete: [
        { freq: 523.25, delay: 0, dur: 0.07, wave: 'triangle' },
        { freq: 659.25, delay: 0.07, dur: 0.07, wave: 'triangle' },
        { freq: 783.99, delay: 0.14, dur: 0.07, wave: 'triangle' },
        { freq: 1046.5, delay: 0.21, dur: 0.16, wave: 'triangle' },
      ],
      overstock: [
        { freq: 920, delay: 0, dur: 0.09, wave: 'triangle' },
        { freq: 740, delay: 0.1, dur: 0.09, wave: 'triangle' },
        { freq: 980, delay: 0.2, dur: 0.14, wave: 'triangle' },
      ],
      undo: [
        { freq: 520, delay: 0, dur: 0.06, wave: 'sine' },
        { freq: 410, delay: 0.065, dur: 0.08, wave: 'sine' },
      ],
      error: [
        { freq: 240, delay: 0, dur: 0.13, wave: 'sawtooth' },
        { freq: 180, delay: 0.15, dur: 0.2, wave: 'sawtooth' },
      ],
    };

    for (const note of patterns[type] || patterns.scan) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = note.wave;
      osc.frequency.setValueAtTime(note.freq, now + note.delay);
      gain.gain.setValueAtTime(peakGain, now + note.delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + note.delay + note.dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + note.delay);
      osc.stop(now + note.delay + note.dur + 0.02);
    }
  } catch {
    // ignore audio errors
  }
}
