"use client";

import Image from "next/image";
import Link from "next/link";
import type { Gen1ListEntry } from "@/lib/types";

// A single grid cell — big sprite, name + number underneath. Sized as
// large finger targets so a toddler can poke at one without missing.
// On tap, records which entry was picked so the list can re-anchor here
// when the toddler navigates back.

const SELECTED_KEY = "pokedex-list-selected";

export function PokemonRow({ entry }: { entry: Gen1ListEntry }) {
  const number = String(entry.id).padStart(3, "0");
  const remember = () => {
    try {
      sessionStorage.setItem(SELECTED_KEY, String(entry.id));
    } catch {
      /* private mode or quota — ignore */
    }
  };
  return (
    <Link
      href={`/pokemon/${entry.id}`}
      prefetch={false}
      onClick={remember}
      className="group flex flex-col items-center gap-1 rounded-lg border border-black/35 bg-screen-bg-dark/35 p-2 active:scale-[0.97] active:bg-screen-bg-dark/55 transition-transform"
    >
      <div className="relative aspect-square w-full">
        <Image
          src={entry.art}
          alt={entry.displayName}
          fill
          unoptimized
          sizes="(max-width: 480px) 40vw, 200px"
          className="object-contain"
        />
      </div>
      <div className="flex w-full flex-col items-center leading-tight">
        <span className="text-[9px] text-screen-border/70">
          No.{number}
        </span>
        <span className="truncate max-w-full text-[11px] text-screen-border">
          {entry.displayName}
        </span>
      </div>
    </Link>
  );
}
