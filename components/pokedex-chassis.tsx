import { ReactNode } from "react";
import { PokedexLight } from "./pokedex-light";

// The whole physical Pokédex. A single mobile-portrait layout — one
// continuous slab of red plastic top-to-bottom, with the screen and
// controls inset into it. The LCD grows to fill all vertical space
// between the top bezel and the controls.
//
//   ┌──────────────────────────┐
//   │  ●   ● ● ●               │  top bezel — blue light + LEDs in a row
//   │ ╔══════════════════════╗ │  thick white screen frame (grows)
//   │ ║   (LCD content)      ║ │
//   │ ║                      ║ │
//   │ ╚══════════════════════╝ │
//   │   [ MIC ]    [ CAMERA ]  │  buttons mounted on the red plastic
//   └──────────────────────────┘

type Props = {
  screen: ReactNode;
  controls: ReactNode;
};

export function PokedexChassis({ screen, controls }: Props) {
  return (
    <div className="fixed inset-0 flex items-stretch justify-center bg-black overflow-hidden">
      <div className="pokedex-red-plastic pokedex-bevel relative flex w-full max-w-[480px] flex-col overflow-hidden pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl">
        {/* ── TOP BEZEL ──────────────────────────────────────────────── */}
        <div className="relative px-5 pt-6 pb-4">
          <div className="flex items-center gap-4">
            <PokedexLight />
            {/* LEDs — all in one row, larger */}
            <div className="flex items-center gap-2.5">
              <span className="led-dot bg-led-red shadow-[inset_0_1px_2px_rgba(0,0,0,0.55),0_0_6px_rgba(239,68,68,0.7)]" />
              <span className="led-dot bg-led-yellow shadow-[inset_0_1px_2px_rgba(0,0,0,0.55),0_0_6px_rgba(250,204,21,0.7)]" />
              <span className="led-dot bg-led-green shadow-[inset_0_1px_2px_rgba(0,0,0,0.55),0_0_6px_rgba(34,197,94,0.7)]" />
            </div>
            {/* speaker grille — four thin recessed slots, centered with the blue light */}
            <div className="ml-auto flex flex-col gap-1">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="h-[3px] w-12 rounded-full bg-pokedex-red-deep/90 shadow-[inset_0_1px_2px_rgba(0,0,0,0.85),0_1px_0_rgba(255,255,255,0.12)]"
                />
              ))}
            </div>
          </div>
        </div>

        {/* ── SCREEN — grows to fill space, thick white plastic frame ──── */}
        <div className="flex min-h-0 flex-1 flex-col px-5">
          <div className="screen-white-frame flex min-h-0 flex-1 flex-col rounded-[10px] p-3">
            {/* twin red dots centered above the LCD */}
            <div className="mb-2 flex justify-center gap-3">
              <span className="size-3 rounded-full bg-led-red shadow-[inset_0_1px_2px_rgba(0,0,0,0.45),0_0_5px_rgba(239,68,68,0.65)]" />
              <span className="size-3 rounded-full bg-led-red shadow-[inset_0_1px_2px_rgba(0,0,0,0.45),0_0_5px_rgba(239,68,68,0.65)]" />
            </div>
            <div className="screen-bezel flex min-h-0 flex-1 flex-col rounded-md p-[3px] shadow-[inset_0_2px_4px_rgba(0,0,0,0.7)]">
              <div className="screen-lcd relative min-h-0 flex-1 w-full overflow-hidden rounded-sm shadow-[inset_0_2px_4px_rgba(0,0,0,0.35)]">
                {screen}
                {/* faint scanline overlay for LCD feel */}
                <div
                  className="pointer-events-none absolute inset-0 mix-blend-multiply opacity-[0.08]"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(0deg, rgba(0,0,0,0.6) 0 1px, transparent 1px 3px)",
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── CONTROLS — embedded into the red plastic ────────────────── */}
        <div className="px-5 pt-6">{controls}</div>
      </div>
    </div>
  );
}
