"use client";

import { useEffect, useState } from "react";
import { PokedexChassis } from "./pokedex-chassis";
import { PokemonList } from "./pokemon-list";
import { MicButton } from "./mic-button";
import { CameraButton } from "./camera-button";
import { CameraViewfinder } from "./camera-viewfinder";
import { primeAudio } from "@/lib/speech";
import type { Gen1ListEntry } from "@/lib/types";

// Owns the small bits of app-wide state that have to be shared between the
// keypad (camera button) and the screen aperture (viewfinder). Everything
// else routes via Next.js navigation.

type Props = {
  entries: Gen1ListEntry[];
  screenContent?: React.ReactNode; // when a detail page renders, pass its content here
};

export function PokedexShell({ entries, screenContent }: Props) {
  const [cameraOpen, setCameraOpen] = useState(false);

  // iOS Safari blocks AudioContext until a user gesture. Unlock on the first
  // pointerdown anywhere, then detach. Capture phase so we run before any
  // child handler that might trigger speech.
  useEffect(() => {
    const handler = () => {
      primeAudio();
      window.removeEventListener("pointerdown", handler, true);
    };
    window.addEventListener("pointerdown", handler, true);
    return () => window.removeEventListener("pointerdown", handler, true);
  }, []);

  const screen = cameraOpen ? (
    <CameraViewfinder onClose={() => setCameraOpen(false)} />
  ) : screenContent ? (
    screenContent
  ) : (
    <PokemonList entries={entries} />
  );

  return (
    <PokedexChassis
      screen={screen}
      controls={
        <div className="grid grid-cols-2 gap-3">
          <MicButton entries={entries} disabled={cameraOpen} />
          <CameraButton
            open={cameraOpen}
            onToggle={() => setCameraOpen((v) => !v)}
          />
        </div>
      }
    />
  );
}
