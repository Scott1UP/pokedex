import { PokedexShell } from "@/components/pokedex-shell";
import gen1 from "@/lib/gen1-list.json";
import type { Gen1ListEntry } from "@/lib/types";

export default function Home() {
  return <PokedexShell entries={gen1 as Gen1ListEntry[]} />;
}
