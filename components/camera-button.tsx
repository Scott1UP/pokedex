"use client";

import { Camera, X } from "lucide-react";
import { motion } from "motion/react";

type Props = {
  open: boolean;
  onToggle: () => void;
};

export function CameraButton({ open, onToggle }: Props) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative rounded-full p-1 shadow-[inset_0_3px_5px_rgba(0,0,0,0.45)]">
        <motion.button
          type="button"
          onClick={onToggle}
          whileTap={{ y: 2, scale: 0.96 }}
          className={`relative size-[clamp(72px,22vw,92px)] rounded-full border border-black/30 shadow-[inset_0_3px_6px_rgba(255,255,255,0.55),inset_0_-5px_8px_rgba(0,0,0,0.45),0_3px_0_rgba(0,0,0,0.45)] ${
            open
              ? "bg-gradient-to-b from-red-300 to-red-600"
              : "bg-gradient-to-b from-sky-300 via-sky-500 to-sky-700"
          }`}
          aria-label={open ? "Close camera" : "Open camera"}
        >
          <span className="absolute inset-0 grid place-items-center">
            {open ? (
              <X className="size-8 text-white" strokeWidth={3} />
            ) : (
              <Camera className="size-8 text-white" strokeWidth={2.5} />
            )}
          </span>
        </motion.button>
      </div>
      <span className="text-[8px] tracking-widest text-white/85">
        {open ? "CLOSE" : "CAMERA"}
      </span>
    </div>
  );
}
