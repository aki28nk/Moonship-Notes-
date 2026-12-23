"use client";

/**
 * #48: tiny synthesised page-flip sound for sliding between note pages.
 * No audio assets - a short filtered noise "swish" with a soft tick, played
 * through WebAudio so it works offline inside the APK.
 */
let context: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!context) context = new Ctor();
  if (context.state === "suspended") void context.resume();
  return context;
}

export function playPageSound(): void {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Paper swish: short band-passed noise burst.
  const duration = 0.16;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    const envelope = Math.sin((Math.PI * i) / data.length);
    data[i] = (Math.random() * 2 - 1) * envelope;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.setValueAtTime(1900, now);
  band.frequency.exponentialRampToValueAtTime(700, now + duration);
  band.Q.value = 0.8;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.09, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  noise.connect(band).connect(noiseGain).connect(ctx.destination);
  noise.start(now);

  // Soft tick under the swish.
  const tick = ctx.createOscillator();
  tick.type = "sine";
  tick.frequency.setValueAtTime(540, now);
  tick.frequency.exponentialRampToValueAtTime(320, now + 0.07);
  const tickGain = ctx.createGain();
  tickGain.gain.setValueAtTime(0.05, now);
  tickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  tick.connect(tickGain).connect(ctx.destination);
  tick.start(now);
  tick.stop(now + 0.1);
}
