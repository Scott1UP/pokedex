# Pokédex

A mobile-first Kanto Pokédex webapp styled as the classic Gen 1 device from the anime — bright red plastic chassis, beveled edges, white screen frame, speaker grille, the works. Built for a toddler to use: oversized tap targets, voice readouts of each entry, voice search, and a camera that identifies real-world Pokémon toys/cards/drawings.

![Pokédex](public/preview.png)

## What it does

- **Browse all 151 Kanto Pokémon** in a 2-column visual grid. Sprites are the focal point; name + number sit underneath each card. Scroll position is preserved when you return from a detail page, so a toddler doesn't lose their place.
- **Hear each Pokédex entry read aloud** by a real ElevenLabs voice — pre-generated as MP3s and shipped as static assets, so playback is instant and the app makes zero TTS calls at runtime.
- **The blue light glows in sync** with the voice. Web Audio's `AnalyserNode` reads the live RMS amplitude and drives the lens's brightness, scale, and halo opacity in real time.
- **Tap-to-talk mic search** — say "Ekans" and the app routes to that entry. Uses the browser's Web Speech API and a Fuse.js fuzzy match across multiple transcript alternatives (forgiving of pronunciation).
- **Snap-a-photo identification** — tap the camera button, the viewfinder appears inside the LCD aperture (not fullscreen — clipped to the screen shape). Tap the shutter and Claude Sonnet 4.6 vision identifies which of the 151 Kanto Pokémon it is, then routes to the entry.

## Tech stack

- **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript**
- **Tailwind CSS v4** with custom CSS variables for the Pokédex palette
- **Motion** (Framer Motion v12) — light pulse, button feedback, page transitions
- **Press Start 2P** as the body font, sized down via the Tailwind type scale
- **Anthropic SDK** — Claude Vision for image identification
- **ElevenLabs** — pre-built MP3 audio per Pokémon entry
- **Fuse.js** for fuzzy name matching of voice transcripts
- **idb-keyval** for client-side IndexedDB cache of visited entries
- **lucide-react** for icons

## Project layout

```
app/
  layout.tsx                   root: fonts (Press Start 2P + Geist + VT323), viewport
  page.tsx                     home → renders the chassis with the 2-col grid inside
  pokemon/[id]/page.tsx        detail page (SSG-prerendered for all 151 ids)
  api/identify/route.ts        POST → Claude Vision → { pokemonId, name, confidence }
  globals.css                  Pokédex palette, chassis textures, bevels, screen frame

components/
  pokedex-chassis.tsx          the red plastic frame: bevel, top bezel, speaker grille,
                               white screen frame, LCD aperture, controls slot
  pokedex-shell.tsx            client wrapper that owns camera-open state, audio prime
  pokedex-light.tsx            the blue lens; subscribes to the speech bus, blends an
                               idle pulse with live amplitude
  pokemon-list.tsx             2-col grid with sessionStorage scroll-position restore
  pokemon-row.tsx              one grid card (sprite + name + #), records last-tapped id
  pokemon-detail.tsx           detail view; on mount, plays /speech/{id}.mp3
  mic-button.tsx               tap-on / tap-off; SpeechRecognition + Fuse.js → router.push
  camera-button.tsx            toggles the viewfinder; styled to match the mic button
  camera-viewfinder.tsx        <video> clipped to the LCD aperture + snap button → /api/identify

lib/
  gen1-list.json               151 entries, pre-fetched at build time
  pokeapi.ts                   server-side detail fetcher (Next.js Data Cache, permanent)
  speech.ts                    HTMLAudioElement → AudioContext → AnalyserNode pipeline
  speech-bus.ts                tiny event emitter: { start | amplitude | end }
  recognition.ts               Fuse-backed matcher across transcript alternatives
  anthropic.ts                 server-only Claude client
  types.ts                     shared types
  utils.ts                     cn() helper

scripts/
  build-gen1-list.mjs          one-shot: fetch PokéAPI list, write lib/gen1-list.json
  build-tts.mjs                one-shot: generate public/speech/{1..151}.mp3 via ElevenLabs

public/speech/                 151 pre-generated MP3s (commit these)
```

## Setup

```bash
npm install
cp .env.local.example .env.local
# fill in:
#   ANTHROPIC_API_KEY=…           required at runtime for camera ID
#   ELEVENLABS_API_KEY=…          required only for `npm run build:tts`
#   ELEVENLABS_VOICE_ID=…
npm run dev
```

Camera and microphone APIs require **HTTPS** on real devices. For local testing on a phone, tunnel through Cloudflare/ngrok, or just deploy to Netlify (HTTPS by default).

## Generating the Pokédex voice audio

The 151 voice clips are pre-generated once and shipped as static MP3s — the running app makes zero TTS API calls at runtime, and the audio plays instantly.

```bash
npm run build:tts
```

The script is **idempotent**: it skips any `public/speech/{id}.mp3` that already exists. To regenerate (e.g. after switching voice or model):

```bash
npm run build:tts -- --force
```

Concurrency is 2 with backoff on 429/5xx. Default model is `eleven_multilingual_v2`; override with `ELEVENLABS_MODEL` in `.env.local`. Commit the resulting MP3s so deploys don't need ElevenLabs credentials.

## Regenerating the Pokémon list

If you ever need to rebuild `lib/gen1-list.json` (for example if PokéAPI sprite URLs change):

```bash
node scripts/build-gen1-list.mjs
```

## Caching strategy

PokéAPI has no rate limits but explicitly asks consumers to cache. Three layers:

1. **Build-time list pre-fetch** — `lib/gen1-list.json` is committed; the home grid loads with zero runtime API hits.
2. **Static prerendering** — all 151 detail pages are SSG-built at deploy time via `generateStaticParams`. Each fetch uses Next.js Data Cache with `revalidate: false` (effectively permanent — Pokémon data never changes).
3. **Client IndexedDB** — on first visit, the parsed detail payload is mirrored to IndexedDB via `idb-keyval` so re-visits are instant even cold.

## Deploy to Netlify

1. Push to GitHub.
2. Connect the repo to Netlify.
3. In Site settings → Environment variables, add `ANTHROPIC_API_KEY`.
4. Deploy — `netlify.toml` and `@netlify/plugin-nextjs` handle the rest.

The committed MP3s mean Netlify doesn't need ElevenLabs credentials at build time.

## Notes for later upgrades

- **Speech recognition**: currently uses the browser Web Speech API for zero cost / zero latency. To improve accuracy for toddler pronunciation, add a `/api/transcribe` route that posts recorded audio to Whisper or Claude — `MicButton` calls a single `matchPokemonName()` helper, so swapping the transcription source is a one-file change.
- **Real-time TTS**: the current flow is "static MP3 per Pokémon". For dynamic text (e.g. greeting the kid by name), add `/api/speak` that proxies to ElevenLabs's streaming endpoint; the existing `speak(url)` interface in `lib/speech.ts` already accepts any audio URL.
- **More Pokémon generations**: bump the build-gen1 script's limit (and rename it), re-run `build:tts` for the new ids, and the rest of the app just works — the list view, detail page, mic match, and Claude Vision system prompt all read from `lib/gen1-list.json`.
