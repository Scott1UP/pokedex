import { notFound } from "next/navigation";
import { PokedexShell } from "@/components/pokedex-shell";
import { PokemonDetailView } from "@/components/pokemon-detail";
import { fetchPokemonDetail } from "@/lib/pokeapi";
import gen1 from "@/lib/gen1-list.json";
import type { Gen1ListEntry } from "@/lib/types";

export const dynamicParams = false;

export function generateStaticParams() {
  return (gen1 as Gen1ListEntry[]).map((p) => ({ id: String(p.id) }));
}

export default async function PokemonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId < 1 || numId > 151) notFound();

  const pokemon = await fetchPokemonDetail(numId);
  return (
    <PokedexShell
      entries={gen1 as Gen1ListEntry[]}
      screenContent={<PokemonDetailView pokemon={pokemon} />}
    />
  );
}
