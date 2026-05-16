import type { PokemonDetail, PokemonType } from "./types";

const BASE = "https://pokeapi.co/api/v2";

// Server-side fetch. Next.js's Data Cache de-dupes and persists across
// requests; Pokémon data never changes, so we just opt into the cache.
async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url, { next: { revalidate: false } });
  if (!res.ok) throw new Error(`PokéAPI ${url} → ${res.status}`);
  return res.json() as Promise<T>;
}

type PokeApiPokemon = {
  id: number;
  name: string;
  height: number;
  weight: number;
  types: { slot: number; type: { name: PokemonType } }[];
  sprites: {
    front_default: string | null;
    other: {
      "official-artwork": { front_default: string | null };
    };
  };
};

type PokeApiSpecies = {
  flavor_text_entries: {
    flavor_text: string;
    language: { name: string };
    version: { name: string };
  }[];
  genera: { genus: string; language: { name: string } }[];
};

function pickFlavorText(species: PokeApiSpecies): string {
  const order = ["red", "blue", "yellow", "firered", "leafgreen"];
  for (const v of order) {
    const entry = species.flavor_text_entries.find(
      (e) => e.language.name === "en" && e.version.name === v,
    );
    if (entry) return entry.flavor_text.replace(/[\f\n\r]+/g, " ").trim();
  }
  const any = species.flavor_text_entries.find((e) => e.language.name === "en");
  return any ? any.flavor_text.replace(/[\f\n\r]+/g, " ").trim() : "";
}

function pickGenus(species: PokeApiSpecies): string {
  const entry = species.genera.find((g) => g.language.name === "en");
  return entry?.genus ?? "Pokémon";
}

function capitalize(name: string) {
  return name
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("-");
}

export async function fetchPokemonDetail(id: number): Promise<PokemonDetail> {
  const [pokemon, species] = await Promise.all([
    getJSON<PokeApiPokemon>(`${BASE}/pokemon/${id}`),
    getJSON<PokeApiSpecies>(`${BASE}/pokemon-species/${id}`),
  ]);

  return {
    id: pokemon.id,
    name: pokemon.name,
    displayName: capitalize(pokemon.name),
    types: pokemon.types.sort((a, b) => a.slot - b.slot).map((t) => t.type.name),
    heightDecimetres: pokemon.height,
    weightHectograms: pokemon.weight,
    sprite:
      pokemon.sprites.front_default ??
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`,
    art:
      pokemon.sprites.other["official-artwork"].front_default ??
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
    flavorText: pickFlavorText(species),
    genus: pickGenus(species),
  };
}
