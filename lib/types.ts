export type Gen1ListEntry = {
  id: number;
  name: string;
  displayName: string;
  sprite: string;
  art: string;
};

export type PokemonType =
  | "normal" | "fire" | "water" | "electric" | "grass" | "ice"
  | "fighting" | "poison" | "ground" | "flying" | "psychic" | "bug"
  | "rock" | "ghost" | "dragon" | "dark" | "steel" | "fairy";

export type PokemonDetail = {
  id: number;
  name: string;
  displayName: string;
  types: PokemonType[];
  heightDecimetres: number;
  weightHectograms: number;
  sprite: string;
  art: string;
  flavorText: string;
  genus: string;
};

export type IdentifyResult = {
  pokemonId: number | null;
  pokemonName: string | null;
  confidence: "high" | "medium" | "low" | "none";
  reasoning: string;
};
