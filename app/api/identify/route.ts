import { NextRequest, NextResponse } from "next/server";
import { anthropic } from "@/lib/anthropic";
import gen1 from "@/lib/gen1-list.json";
import type { Gen1ListEntry, IdentifyResult } from "@/lib/types";

export const runtime = "nodejs";

const NAME_LIST = (gen1 as Gen1ListEntry[])
  .map((p) => `${p.id}. ${p.displayName}`)
  .join("\n");

const SYSTEM_PROMPT = `You are a classifier that identifies which original Generation 1 Pokémon (Kanto, #1–#151) appears in a photo of a toy, plush, trading card, drawing, or other depiction.

Respond with ONLY valid JSON, no prose, no markdown fences. Schema:

{
  "pokemonId": <integer 1-151 or null>,
  "pokemonName": <string or null>,
  "confidence": "high" | "medium" | "low" | "none",
  "reasoning": <short string, max 12 words>
}

Rules:
- Only choose from the 151 Kanto Pokémon listed below.
- If the image clearly shows a Pokémon outside Kanto, return null with confidence "none" and explain briefly.
- If no Pokémon is visible, return null with confidence "none".
- "low" confidence is fine — still return your best guess so the user can confirm.

The 151 Kanto Pokémon:
${NAME_LIST}`;

function parseDataUrl(input: string): { mediaType: string; base64: string } {
  const match = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(input);
  if (match) return { mediaType: match[1], base64: match[2] };
  // Assume raw base64 jpeg if no data URL wrapper.
  return { mediaType: "image/jpeg", base64: input };
}

export async function POST(req: NextRequest) {
  let body: { imageBase64?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.imageBase64) {
    return NextResponse.json({ error: "Missing imageBase64" }, { status: 400 });
  }

  const { mediaType, base64 } = parseDataUrl(body.imageBase64);

  try {
    const message = await anthropic().messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 256,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mediaType as "image/jpeg" | "image/png" | "image/gif" | "image/webp",
                data: base64,
              },
            },
            {
              type: "text",
              text: "Which Kanto Pokémon is this? Respond with the JSON only.",
            },
          ],
        },
      ],
    });

    const textBlock = message.content.find((b) => b.type === "text");
    const raw = textBlock && "text" in textBlock ? textBlock.text : "";
    const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();

    let parsed: IdentifyResult;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return NextResponse.json(
        { pokemonId: null, pokemonName: null, confidence: "none", reasoning: "parse_error" } satisfies IdentifyResult,
      );
    }

    // Validate id against Gen 1 range.
    if (parsed.pokemonId != null && (parsed.pokemonId < 1 || parsed.pokemonId > 151)) {
      parsed.pokemonId = null;
      parsed.pokemonName = null;
      parsed.confidence = "none";
    }

    return NextResponse.json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Identify failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
