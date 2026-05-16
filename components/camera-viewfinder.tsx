"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { Camera } from "lucide-react";
import type { IdentifyResult } from "@/lib/types";

// Lives inside the screen aperture. Renders the rear-camera stream clipped
// to the screen's shape (the parent has overflow:hidden), then on "snap"
// posts a frame to /api/identify and navigates to the result.

type Props = {
  onClose: () => void;
};

export function CameraViewfinder({ onClose }: Props) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<"requesting" | "ready" | "snapping" | "identifying" | "error">("requesting");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [result, setResult] = useState<IdentifyResult | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStatus("ready");
      } catch (err) {
        const message = err instanceof Error ? err.message : "Camera unavailable";
        setErrorMessage(message);
        setStatus("error");
      }
    }
    start();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  async function snap() {
    const video = videoRef.current;
    if (!video || status !== "ready") return;
    setStatus("snapping");

    const canvas = document.createElement("canvas");
    const w = video.videoWidth || 640;
    const h = video.videoHeight || 480;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setStatus("error");
      setErrorMessage("Could not capture frame");
      return;
    }
    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.82);

    setStatus("identifying");
    try {
      const res = await fetch("/api/identify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: dataUrl }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Identify failed: ${res.status}`);
      }
      const data: IdentifyResult = await res.json();
      setResult(data);
      if (data.pokemonId) {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        // Tiny pause so the toddler sees the "got it!" beat before nav.
        setTimeout(() => router.push(`/pokemon/${data.pokemonId}`), 700);
      } else {
        setStatus("ready");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Identify failed";
      setErrorMessage(message);
      setStatus("error");
    }
  }

  return (
    <div className="relative h-full w-full bg-black">
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover"
        playsInline
        muted
      />
      {/* viewfinder overlay corners */}
      <div className="pointer-events-none absolute inset-2">
        {(["tl", "tr", "bl", "br"] as const).map((corner) => (
          <span
            key={corner}
            className={`absolute size-5 border-red-400/90 ${
              corner === "tl" ? "left-0 top-0 border-l-2 border-t-2" :
              corner === "tr" ? "right-0 top-0 border-r-2 border-t-2" :
              corner === "bl" ? "left-0 bottom-0 border-l-2 border-b-2" :
              "right-0 bottom-0 border-r-2 border-b-2"
            }`}
          />
        ))}
      </div>

      {/* snap button — overlays the viewfinder bottom */}
      {status !== "error" && (
        <button
          type="button"
          onClick={snap}
          disabled={status !== "ready"}
          className="absolute bottom-4 left-1/2 grid -translate-x-1/2 size-20 place-items-center rounded-full border-4 border-white bg-red-500 active:scale-95 disabled:opacity-50"
          aria-label="Take photo"
        >
          <Camera className="size-8 text-white" strokeWidth={2.5} />
        </button>
      )}

      <AnimatePresence>
        {result && result.pokemonId && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute inset-x-2 bottom-16 rounded-md bg-black/80 px-3 py-2 text-center"
          >
            <p className="text-[9px] text-emerald-300">GOT IT!</p>
            <p className="text-[12px] text-white">{result.pokemonName}</p>
          </motion.div>
        )}
        {result && !result.pokemonId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-x-2 bottom-16 rounded-md bg-black/80 px-3 py-2 text-center"
          >
            <p className="text-[9px] text-amber-300">Not sure — try again</p>
          </motion.div>
        )}
      </AnimatePresence>

      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/85 px-4 text-center">
          <p className="text-[10px] text-red-300">CAMERA ERROR</p>
          <p className="text-[8px] text-white/70">{errorMessage}</p>
          <button
            type="button"
            onClick={onClose}
            className="mt-3 rounded-md bg-red-500 px-3 py-1.5 text-[9px] text-white"
          >
            CLOSE
          </button>
        </div>
      )}
    </div>
  );
}
