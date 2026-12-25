/**
 * Web Audio helpers: a soft chime and a few generated ambient sounds.
 * Everything is synthesized in the browser. No audio files are loaded.
 */

/** Shared AudioContext, created on first use (browsers need a user gesture). */
let audioCtx: AudioContext | null = null;
function ctx(): AudioContext {
  if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  return audioCtx;
}

/** Play a short rising sine tone when a timer ends. Safe to call if audio fails. */
export function chime() {
  try {
    const c = ctx();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(660, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(880, c.currentTime + 0.15);
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.2, c.currentTime + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.6);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + 0.65);
  } catch {
    /* ignore */
  }
}

/** The loop currently playing, so a new sound can stop the old one. */
let ambientNode: { stop: () => void } | null = null;

/** Stop the ambient loop if one is playing. */
export function stopAmbient() {
  if (ambientNode) {
    try { ambientNode.stop(); } catch {}
    ambientNode = null;
  }
}

/**
 * Start a looping ambient sound. The noise is generated into a 2-second
 * buffer and looped through a low-pass filter.
 * "lofi" here is filtered noise, not music.
 */
export function startAmbient(kind: 'rain' | 'brown' | 'lofi') {
  stopAmbient();
  try {
    const c = ctx();
    const bufferSize = 2 * c.sampleRate;
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);

    if (kind === 'brown') {
      // Brown noise: integrator over white noise gives deeper, softer sound.
      let last = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (last + 0.02 * white) / 1.02;
        last = data[i];
        data[i] *= 3.5;
      }
    } else if (kind === 'rain') {
      // Rain: bright white noise, filtered down by the low-pass below.
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.4;
      }
    } else {
      // Lofi: quieter white noise with a higher filter cut-off.
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.25;
      }
    }

    const source = c.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    // Low-pass filter makes the noise less harsh.
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = kind === 'rain' ? 1200 : kind === 'brown' ? 600 : 2000;

    const gain = c.createGain();
    gain.gain.value = 0.15;

    source.connect(filter).connect(gain).connect(c.destination);
    source.start();
    ambientNode = { stop: () => { try { source.stop(); } catch {} } };
  } catch {
    /* ignore */
  }
}
