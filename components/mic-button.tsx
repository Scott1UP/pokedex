"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Mic } from "lucide-react";
import { motion } from "motion/react";
import Fuse from "fuse.js";
import type { Gen1ListEntry } from "@/lib/types";
import { matchPokemonName } from "@/lib/recognition";

type Props = {
  entries: Gen1ListEntry[];
  disabled?: boolean;
};

export function MicButton({ entries, disabled }: Props) {
  const router = useRouter();
  const [listening, setListening] = useState(false);
  const [lastHeard, setLastHeard] = useState<string | null>(null);
  const recognitionRef = useRef<unknown | null>(null);
  const fuseRef = useRef<Fuse<Gen1ListEntry> | null>(null);

  useEffect(() => {
    fuseRef.current = new Fuse(entries, {
      keys: ["name", "displayName"],
      threshold: 0.45,
      includeScore: true,
    });
  }, [entries]);

  const start = useCallback(() => {
    if (disabled) return;
    if (typeof window === "undefined") return;
    const SR =
      (window as unknown as { SpeechRecognition?: new () => unknown }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition;
    if (!SR) {
      setLastHeard("not supported");
      return;
    }
    const rec = new SR() as {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
    rec.lang = "en-US";
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 3;

    rec.onresult = (e) => {
      const alternatives = Array.from(e.results[0] as ArrayLike<{ transcript: string }>)
        .map((alt) => (alt as { transcript: string }).transcript)
        .filter(Boolean);
      const match = matchPokemonName(alternatives, fuseRef.current);
      if (match) {
        setLastHeard(`${match.displayName.toUpperCase()}!`);
        router.push(`/pokemon/${match.id}`);
      } else {
        setLastHeard(`"${alternatives[0]}"?`);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };

    try {
      rec.start();
      setListening(true);
      recognitionRef.current = rec;
    } catch {
      setListening(false);
    }
  }, [disabled, router]);

  const stop = useCallback(() => {
    const rec = recognitionRef.current as { stop?: () => void } | null;
    if (rec?.stop) {
      try {
        rec.stop();
      } catch {
        /* noop */
      }
    }
  }, []);

  const toggle = useCallback(() => {
    if (listening) stop();
    else start();
  }, [listening, start, stop]);

  return (
    <div className="flex flex-col items-center gap-2">
      {/* the "well" on the red plastic */}
      <div className="relative rounded-full p-1 shadow-[inset_0_3px_5px_rgba(0,0,0,0.45)]">
        <motion.button
          type="button"
          disabled={disabled}
          onClick={toggle}
          animate={listening ? { y: 2, scale: 0.97 } : { y: 0, scale: 1 }}
          whileTap={{ y: 2, scale: 0.96 }}
          className={`relative size-[clamp(72px,22vw,92px)] rounded-full border border-black/30 shadow-[inset_0_3px_6px_rgba(255,255,255,0.55),inset_0_-5px_8px_rgba(0,0,0,0.45),0_3px_0_rgba(0,0,0,0.45)] disabled:opacity-50 ${
            listening
              ? "bg-gradient-to-b from-amber-200 via-amber-400 to-amber-700"
              : "bg-gradient-to-b from-zinc-100 via-zinc-300 to-zinc-500"
          }`}
          aria-label={listening ? "Stop listening" : "Tap to speak"}
          aria-pressed={listening}
        >
          <span className="absolute inset-0 grid place-items-center">
            <Mic className={listening ? "size-8 text-zinc-900" : "size-8 text-zinc-800"} strokeWidth={2.5} />
          </span>
          {listening && (
            <motion.span
              className="pointer-events-none absolute -inset-2 rounded-full"
              initial={{ boxShadow: "0 0 0 0 rgba(245,158,11,0.55)" }}
              animate={{
                boxShadow: [
                  "0 0 0 0 rgba(245,158,11,0.55)",
                  "0 0 0 16px rgba(245,158,11,0)",
                ],
              }}
              transition={{ duration: 1.0, repeat: Infinity }}
            />
          )}
        </motion.button>
      </div>
      <span className="text-[8px] tracking-widest text-white/85">
        {listening ? "LISTEN" : "MIC"}
      </span>
      {lastHeard && (
        <span className="text-[7px] leading-tight text-white/75 max-w-[12ch] text-center break-words">
          {lastHeard}
        </span>
      )}
    </div>
  );
}
