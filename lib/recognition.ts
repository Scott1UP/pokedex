import type Fuse from "fuse.js";
import type { Gen1ListEntry } from "./types";

// Take the candidate transcripts from the Web Speech API and find the best
// Pokémon match across all of them. Trying every alternative — not just the
// top one — is a small accuracy win, especially with toddler pronunciation.

export function matchPokemonName(
  transcripts: string[],
  fuse: Fuse<Gen1ListEntry> | null,
): Gen1ListEntry | null {
  if (!fuse) return null;
  let best: { entry: Gen1ListEntry; score: number } | null = null;

  for (const raw of transcripts) {
    const cleaned = raw.toLowerCase().replace(/[^a-z\s-]/g, "").trim();
    if (!cleaned) continue;
    const tokens = cleaned.split(/\s+/);
    for (const token of [cleaned, ...tokens]) {
      const hits = fuse.search(token, { limit: 1 });
      const top = hits[0];
      if (!top || top.score == null) continue;
      if (!best || top.score < best.score) {
        best = { entry: top.item, score: top.score };
      }
    }
  }

  return best?.entry ?? null;
}
