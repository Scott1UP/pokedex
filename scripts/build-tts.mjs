#!/usr/bin/env node
// Pre-generate ElevenLabs audio for every Gen 1 Pokémon's Pokédex entry.
// Idempotent: skips files that already exist. Pass --force to overwrite.
//
//   npm run build:tts            # generate missing entries
//   npm run build:tts -- --force # regenerate all
//
// Reads from env:
//   ELEVENLABS_API_KEY   (required)
//   ELEVENLABS_VOICE_ID  (required)
//   ELEVENLABS_MODEL     (optional, defaults to eleven_multilingual_v2)

import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, "..");
const OUT_DIR = resolve(PROJECT_ROOT, "public/speech");
const LIST_PATH = resolve(PROJECT_ROOT, "lib/gen1-list.json");

const FORCE = process.argv.includes("--force");
const CONCURRENCY = 2;

const API_KEY = process.env.ELEVENLABS_API_KEY;
const VOICE_ID = process.env.ELEVENLABS_VOICE_ID;
const MODEL = process.env.ELEVENLABS_MODEL ?? "eleven_multilingual_v2";

if (!API_KEY) die("ELEVENLABS_API_KEY is not set. Add it to .env.local or export it.");
if (!VOICE_ID) die("ELEVENLABS_VOICE_ID is not set. Add it to .env.local or export it.");

function die(msg) {
  console.error(`✘ ${msg}`);
  process.exit(1);
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

function capitalize(name) {
  return name
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("-");
}

// Same flavor-text + genus picker as lib/pokeapi.ts. Kept inline so this
// script stays a pure Node .mjs with zero TS tooling.
function pickFlavorText(species) {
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

function pickGenus(species) {
  const entry = species.genera.find((g) => g.language.name === "en");
  return entry?.genus ?? "Pokémon";
}

// Must produce the same string components/pokemon-detail.tsx builds.
function buildSpeechText({ displayName, genus, flavorText }) {
  return `${displayName}. The ${genus}. ${flavorText}`;
}

async function fetchPokemonText(id) {
  const [pokemonRes, speciesRes] = await Promise.all([
    fetch(`https://pokeapi.co/api/v2/pokemon/${id}`),
    fetch(`https://pokeapi.co/api/v2/pokemon-species/${id}`),
  ]);
  if (!pokemonRes.ok) throw new Error(`pokemon/${id}: ${pokemonRes.status}`);
  if (!speciesRes.ok) throw new Error(`pokemon-species/${id}: ${speciesRes.status}`);
  const [pokemon, species] = await Promise.all([pokemonRes.json(), speciesRes.json()]);
  return buildSpeechText({
    displayName: capitalize(pokemon.name),
    genus: pickGenus(species),
    flavorText: pickFlavorText(species),
  });
}

async function generateOne(id, displayName, attempt = 1) {
  const text = await fetchPokemonText(id);
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "xi-api-key": API_KEY,
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
    },
    body: JSON.stringify({
      text,
      model_id: MODEL,
      output_format: "mp3_44100_128",
      voice_settings: {
        stability: 0.55,
        similarity_boost: 0.75,
        style: 0.0,
        use_speaker_boost: true,
      },
    }),
  });

  if (res.status === 429 || res.status >= 500) {
    if (attempt >= 4) throw new Error(`#${id} ${displayName}: ${res.status} after ${attempt} attempts`);
    const wait = 600 * 2 ** (attempt - 1);
    console.warn(`  ⚠ #${id} ${displayName}: ${res.status}, retrying in ${wait}ms`);
    await new Promise((r) => setTimeout(r, wait));
    return generateOne(id, displayName, attempt + 1);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`#${id} ${displayName}: ${res.status} ${body.slice(0, 200)}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(resolve(OUT_DIR, `${id}.mp3`), buf);
  return buf.byteLength;
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const list = JSON.parse(await readFile(LIST_PATH, "utf8"));

  const todo = [];
  let skipped = 0;
  for (const entry of list) {
    const outPath = resolve(OUT_DIR, `${entry.id}.mp3`);
    if (!FORCE && (await exists(outPath))) {
      skipped++;
      continue;
    }
    todo.push(entry);
  }

  console.log(
    `ElevenLabs TTS pre-gen — voice ${VOICE_ID}, model ${MODEL}\n` +
      `  ${skipped} already generated, ${todo.length} to generate, ${FORCE ? "FORCE" : "skip-if-exists"}\n`,
  );

  if (!todo.length) {
    console.log("Nothing to do.");
    return;
  }

  let done = 0;
  let totalBytes = 0;
  const errors = [];

  async function worker() {
    while (todo.length) {
      const entry = todo.shift();
      if (!entry) return;
      try {
        const bytes = await generateOne(entry.id, entry.displayName);
        totalBytes += bytes;
        done++;
        console.log(
          `  ✓ ${String(done + skipped).padStart(3, " ")}/151  #${String(entry.id).padStart(3, "0")}  ${entry.displayName} (${(bytes / 1024).toFixed(1)} KB)`,
        );
      } catch (err) {
        console.error(`  ✘ #${entry.id} ${entry.displayName}:`, err.message);
        errors.push({ id: entry.id, name: entry.displayName, error: err.message });
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  console.log(
    `\nDone. Generated ${done} files, ${(totalBytes / 1024 / 1024).toFixed(2)} MB total. ${errors.length} errors.`,
  );
  if (errors.length) {
    for (const e of errors) console.error(`  - #${e.id} ${e.name}: ${e.error}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
