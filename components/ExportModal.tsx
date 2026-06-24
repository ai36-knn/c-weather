"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import type { DayWeather } from "@/lib/kma";

interface ExportModalProps {
  days: DayWeather[];
  locationName: string;
  onClose: () => void;
}

const COMPOSITIONS = [
  { label: "1280 × 720 (HD)", id: "WeatherVideoHD" },
  { label: "1920 × 1080 (FHD)", id: "WeatherVideoFHD" },
];
const FPS_OPTIONS = [24, 30, 60];
const MODAL_EASE = [0.22, 1, 0.36, 1] as const;

export default function ExportModal({ days, locationName, onClose }: ExportModalProps) {
  const [compIdx, setCompIdx] = useState(0);
  const [fps, setFps] = useState(30);
  const [status, setStatus] = useState<"idle" | "bundling" | "rendering" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const handleExport = useCallback(async () => {
    setStatus("bundling");
    setError(null);
    setProgress(0);

    // Simulate bundling phase (first request takes 15-30s to webpack bundle)
    const bundlingTimer = setInterval(() => {
      setProgress((p) => Math.min(p + 2, 30));
    }, 600);

    try {
      const res = await fetch("/api/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          days,
          locationName,
          compositionId: COMPOSITIONS[compIdx].id,
          fps,
        }),
      });

      clearInterval(bundlingTimer);

      if (!res.ok) {
        const json = await res.json().catch(() => ({ error: "렌더링 실패" }));
        throw new Error(json.error ?? "렌더링 서버 오류");
      }

      setStatus("rendering");
      setProgress(80);

      const blob = await res.blob();
      setProgress(100);

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `weather-${new Date().toISOString().slice(0, 10)}.mp4`;
      a.click();
      URL.revokeObjectURL(url);

      setStatus("done");
      setTimeout(onClose, 800);
    } catch (err) {
      clearInterval(bundlingTimer);
      console.error(err);
      setError(err instanceof Error ? err.message : String(err));
      setStatus("idle");
      setProgress(0);
    }
  }, [days, locationName, compIdx, fps, onClose]);

  const isRunning = status === "bundling" || status === "rendering";

  const statusLabel = {
    idle: "렌더링 시작",
    bundling: "번들링 중… (최초 1회 시간 소요)",
    rendering: "렌더링 중…",
    done: "완료 ✓",
  }[status];

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <motion.div
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          onClick={isRunning ? undefined : onClose}
        />

        <motion.div
          className="relative w-full max-w-sm mx-4 rounded-2xl bg-[#0d1f3c] border border-white/10 shadow-2xl p-6"
          initial={{ opacity: 0, scale: 0.94, y: 12, filter: "blur(4px)" }}
          animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, scale: 0.96, y: 6 }}
          transition={{ type: "spring", duration: 0.35, bounce: 0 }}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-1">
            <div>
              <h2 className="text-white font-bold text-lg leading-none">Remotion 렌더링</h2>
              <p className="text-white/35 text-xs mt-1">서버에서 고품질 MP4를 생성합니다</p>
            </div>
            <motion.button
              onClick={onClose}
              disabled={isRunning}
              className="text-white/35 hover:text-white/75 transition-colors text-xl leading-none disabled:opacity-20"
              whileHover={{ scale: 1.15 }}
              whileTap={{ scale: 0.9 }}
            >
              ✕
            </motion.button>
          </div>

          {/* Remotion badge */}
          <div className="flex items-center gap-1.5 mt-3 mb-5">
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 border border-sky-400/20 font-medium">
              Remotion 4
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-400 border border-violet-400/20 font-medium">
              H.264
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-400/20 font-medium">
              서버사이드
            </span>
          </div>

          {/* Resolution */}
          <label className="block text-white/45 text-xs mb-1.5 uppercase tracking-wide">해상도</label>
          <div className="flex flex-col gap-2 mb-4">
            {COMPOSITIONS.map((c, i) => (
              <motion.button
                key={i}
                onClick={() => setCompIdx(i)}
                disabled={isRunning}
                className={`text-left px-3 py-2 rounded-lg text-sm border transition-colors ${
                  compIdx === i
                    ? "bg-sky-500/20 border-sky-400/60 text-sky-300"
                    : "border-white/10 text-white/55 hover:border-white/22 hover:text-white/80"
                } disabled:opacity-40`}
                whileTap={{ scale: 0.98 }}
              >
                {c.label}
              </motion.button>
            ))}
          </div>

          {/* FPS */}
          <label className="block text-white/45 text-xs mb-1.5 uppercase tracking-wide">프레임 레이트</label>
          <div className="flex gap-2 mb-5">
            {FPS_OPTIONS.map((f) => (
              <motion.button
                key={f}
                onClick={() => setFps(f)}
                disabled={isRunning}
                className={`flex-1 py-2 rounded-lg text-sm border transition-colors ${
                  fps === f
                    ? "bg-sky-500/20 border-sky-400/60 text-sky-300"
                    : "border-white/10 text-white/55 hover:border-white/22"
                } disabled:opacity-40`}
                whileTap={{ scale: 0.96 }}
              >
                {f} fps
              </motion.button>
            ))}
          </div>

          {/* Error */}
          <AnimatePresence>
            {error && (
              <motion.div
                className="mb-4 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                <p className="font-medium mb-0.5">렌더링 오류</p>
                <p className="text-red-300/70 break-all">{error}</p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Progress bar */}
          <AnimatePresence>
            {isRunning && (
              <motion.div
                className="mb-4"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <div className="flex justify-between text-xs text-white/35 mb-1.5">
                  <span>{status === "bundling" ? "번들링 중…" : "렌더링 중…"}</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full ${status === "rendering" ? "bg-emerald-400" : "bg-sky-400"}`}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.3 }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Render button */}
          <motion.button
            onClick={handleExport}
            disabled={isRunning}
            className={`w-full py-3 rounded-xl font-bold text-sm transition-colors ${
              status === "done"
                ? "bg-emerald-500 text-white"
                : "bg-sky-500 hover:bg-sky-400 disabled:bg-sky-500/25 disabled:cursor-not-allowed text-white"
            }`}
            whileHover={!isRunning ? { scale: 1.02 } : undefined}
            whileTap={!isRunning ? { scale: 0.97 } : undefined}
          >
            {statusLabel}
          </motion.button>

          {/* Help text */}
          <p className="text-white/25 text-[11px] text-center mt-3 leading-relaxed">
            최초 렌더링은 번들링으로 인해 30~60초 소요됩니다
          </p>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
