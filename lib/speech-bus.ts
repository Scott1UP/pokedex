// Tiny event bus that PokedexLight subscribes to. The TTS wrapper publishes
// to this bus; the light visualises speech state without owning playback.

export type SpeechEvent =
  | { type: "start" }
  | { type: "amplitude"; value: number } // 0..1, ~60fps while speaking
  | { type: "end" };

type Listener = (e: SpeechEvent) => void;

const listeners = new Set<Listener>();

export function subscribeSpeech(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function emitSpeech(e: SpeechEvent) {
  for (const fn of listeners) fn(e);
}
