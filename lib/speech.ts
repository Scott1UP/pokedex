"use client";

import { emitSpeech } from "./speech-bus";

// Pokédex voice playback via pre-generated ElevenLabs MP3s. We pipe the
// audio through Web Audio (MediaElementSource → AnalyserNode → destination)
// so the blue light can react to true voice amplitude in real time.

type ActiveSession = {
  audio: HTMLAudioElement;
  source: MediaElementAudioSourceNode;
  rafId: number;
};

let ctx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let session: ActiveSession | null = null;

function ensureContext(): { ctx: AudioContext; analyser: AnalyserNode } | null {
  if (typeof window === "undefined") return null;
  const AudioCtor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;

  if (!ctx) {
    ctx = new AudioCtor();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.4;
  }
  return { ctx: ctx!, analyser: analyser! };
}

// Call from a user-gesture handler to unlock the AudioContext on iOS Safari.
// Safe to call repeatedly; no-op if already running.
export function primeAudio() {
  const handles = ensureContext();
  if (!handles) return;
  if (handles.ctx.state === "suspended") {
    void handles.ctx.resume();
  }
}

function tearDown(emitEnd: boolean) {
  if (!session) return;
  cancelAnimationFrame(session.rafId);
  session.audio.onplay = null;
  session.audio.onended = null;
  session.audio.onerror = null;
  session.audio.pause();
  try {
    session.source.disconnect();
  } catch {
    /* noop */
  }
  session = null;
  if (emitEnd) emitSpeech({ type: "end" });
}

export function stopSpeaking() {
  tearDown(true);
}

export function speak(audioUrl: string) {
  const handles = ensureContext();
  if (!handles) return;

  // Cancel anything currently playing. Suppress its `end` event so it
  // doesn't briefly flicker the light to idle right before the new
  // session emits `start`.
  if (session) tearDown(false);

  const { ctx: audioCtx, analyser: an } = handles;
  // iOS: best-effort resume here too (cheap, covers cases where primeAudio
  // wasn't called from the same gesture chain — e.g. post-camera nav).
  if (audioCtx.state === "suspended") void audioCtx.resume();

  const audio = new Audio();
  audio.crossOrigin = "anonymous";
  audio.preload = "auto";
  audio.src = audioUrl;

  const source = audioCtx.createMediaElementSource(audio);
  source.connect(an);
  an.connect(audioCtx.destination);

  const buf = new Uint8Array(an.fftSize);
  let smooth = 0;

  const tick = () => {
    if (!session || session.audio !== audio) return;
    an.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / buf.length);
    // RMS for speech tops out well below 1.0 in practice; map to 0..1.
    const scaled = Math.min(1, rms * 2.4);
    smooth = smooth * 0.55 + scaled * 0.45;
    emitSpeech({ type: "amplitude", value: smooth });
    session.rafId = requestAnimationFrame(tick);
  };

  audio.onplay = () => {
    emitSpeech({ type: "start" });
    if (session?.audio === audio) {
      session.rafId = requestAnimationFrame(tick);
    }
  };
  audio.onended = () => tearDown(true);
  audio.onerror = () => tearDown(true);

  session = { audio, source, rafId: 0 };

  void audio.play().catch(() => tearDown(true));
}
