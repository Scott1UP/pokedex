"use client";

import { useEffect, useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { subscribeSpeech } from "@/lib/speech-bus";

// The big blue light, top-left of the Pokédex.
//
// Two motion values are blended into halo opacity/scale and lens brightness:
//   - speakingAmp: live RMS amplitude from the playing voice (0..1).
//     Decays to 0 after speech ends so the light gracefully dims.
//   - idle: a slow 0..1..0 ping-pong always running, so the light feels
//     "alive" even when nothing is playing.
//
// They additively combine — speaking pulses ride on top of the idle pulse.

export function PokedexLight() {
  const [speaking, setSpeaking] = useState(false);
  const speakingAmp = useMotionValue(0);
  const idle = useMotionValue(0);

  useEffect(() => {
    return subscribeSpeech((e) => {
      if (e.type === "start") {
        setSpeaking(true);
      } else if (e.type === "amplitude") {
        speakingAmp.set(e.value);
      } else if (e.type === "end") {
        setSpeaking(false);
        animate(speakingAmp, 0, { duration: 0.4, ease: "easeOut" });
      }
    });
  }, [speakingAmp]);

  useEffect(() => {
    const controls = animate(idle, [0, 1, 0], {
      duration: 2.8,
      repeat: Infinity,
      ease: "easeInOut",
    });
    return () => controls.stop();
  }, [idle]);

  const haloOpacity = useTransform([speakingAmp, idle] as const, ([amp, i]) =>
    Math.min(1, 0.35 + (i as number) * 0.25 + (amp as number) * 0.55),
  );
  const haloScale = useTransform([speakingAmp, idle] as const, ([amp, i]) =>
    1 + (i as number) * 0.04 + (amp as number) * 0.22,
  );
  const lensBrightness = useTransform(speakingAmp, (amp) => 1 + amp * 0.35);
  const lensFilter = useTransform(lensBrightness, (b) => `brightness(${b})`);
  const lensScale = useTransform(speakingAmp, (amp) => 1 + amp * 0.04);

  return (
    <div className="relative size-[clamp(56px,16vw,84px)] shrink-0">
      {/* outer plastic socket */}
      <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/30 via-zinc-200/10 to-black/40 shadow-[inset_0_2px_4px_rgba(255,255,255,0.4),inset_0_-3px_6px_rgba(0,0,0,0.5)]" />
      {/* glow halo — driven by amplitude when speaking, idle pulse otherwise */}
      <motion.div
        className="absolute -inset-2 rounded-full pointer-events-none"
        style={{
          opacity: haloOpacity,
          scale: haloScale,
          background:
            "radial-gradient(circle, rgba(116,192,252,0.85) 0%, rgba(77,171,247,0.35) 45%, rgba(77,171,247,0) 75%)",
          filter: "blur(8px)",
        }}
      />
      {/* lens */}
      <motion.div
        className="absolute inset-[8%] rounded-full overflow-hidden"
        style={{
          scale: lensScale,
          filter: lensFilter,
          background:
            "radial-gradient(circle at 30% 25%, #ffffff 0%, #74c0fc 22%, #4dabf7 55%, #1971c2 100%)",
          boxShadow:
            "inset 0 -6px 14px rgba(0,0,0,0.45), inset 0 4px 10px rgba(255,255,255,0.5), 0 0 18px rgba(77,171,247,0.55)",
        }}
        aria-hidden={!speaking}
      >
        {/* specular highlight */}
        <div
          className="absolute size-[35%] rounded-full bg-white/85 blur-[2px]"
          style={{ top: "12%", left: "18%" }}
        />
        <div
          className="absolute size-[14%] rounded-full bg-white/95"
          style={{ top: "55%", left: "62%" }}
        />
      </motion.div>
    </div>
  );
}
