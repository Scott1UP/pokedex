"use client";

import { useEffect, useRef } from "react";
import { PokemonRow } from "./pokemon-row";
import type { Gen1ListEntry } from "@/lib/types";

// 2-column grid. Sprites are the focal point; tap target is the whole card.
//
// Scroll position is persisted to sessionStorage so returning from a detail
// page doesn't disorient the toddler — the same cell stays under their thumb.

const SCROLL_KEY = "pokedex-list-scroll";
const SELECTED_KEY = "pokedex-list-selected";

export function PokemonList({ entries }: { entries: Gen1ListEntry[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Restore scroll position on mount. Prefer the exact pixel offset; fall
  // back to scrollIntoView on the last selected card if the layout has
  // shifted (e.g. orientation change).
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const saved = sessionStorage.getItem(SCROLL_KEY);
    if (saved != null) {
      const n = Number(saved);
      if (Number.isFinite(n)) el.scrollTop = n;
    }

    const selectedId = sessionStorage.getItem(SELECTED_KEY);
    if (selectedId && saved == null) {
      // First-paint frame is unreliable; defer one frame.
      requestAnimationFrame(() => {
        const target = el.querySelector<HTMLElement>(`[data-pokemon-id="${selectedId}"]`);
        target?.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
      });
    }
  }, []);

  // Persist scroll offset on every scroll, lightly throttled.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        sessionStorage.setItem(SCROLL_KEY, String(el.scrollTop));
        raf = 0;
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-black/20 px-2 py-1.5">
        <h1 className="text-[8px] text-screen-border">KANTO</h1>
        <span className="text-[7px] text-screen-border/70">151</span>
      </header>
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-2 py-2 [scrollbar-width:thin]"
      >
        <ul className="grid grid-cols-2 gap-2">
          {entries.map((entry) => (
            <li key={entry.id} data-pokemon-id={entry.id}>
              <PokemonRow entry={entry} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
