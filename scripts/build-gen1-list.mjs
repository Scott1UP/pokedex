#!/usr/bin/env node
// One-shot pre-fetch of the Gen 1 (Kanto) Pokédex list from PokéAPI.
// Writes lib/gen1-list.json — used by the home screen so the list view
// loads instantly with zero runtime API hits.

import { writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, "../lib/gen1-list.json");

const SPRITE = (id) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const ART = (id) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;

function capitalize(name) {
  return name
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("-");
}

async function main() {
  console.log("Fetching Gen 1 Pokémon list from PokéAPI...");
  const res = await fetch("https://pokeapi.co/api/v2/pokemon?limit=151&offset=0");
  if (!res.ok) throw new Error(`PokéAPI returned ${res.status}`);
  const { results } = await res.json();

  const list = results.map((p, i) => {
    const id = i + 1;
    return {
      id,
      name: p.name,
      displayName: capitalize(p.name),
      sprite: SPRITE(id),
      art: ART(id),
    };
  });

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(list, null, 2) + "\n", "utf8");
  console.log(`Wrote ${list.length} entries → ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
