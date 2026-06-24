"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import WeatherCard from "./WeatherCard";
import ExportModal from "./ExportModal";
import type { DayWeather } from "@/lib/kma";

interface WeatherSceneProps {
  days: DayWeather[];
  locationName: string;
  isFallback: boolean;
}

const ENTER_EASE = [0.22, 1, 0.36, 1] as const;
// Total animation duration before replay button re-enables (~2.2s)
const ANIM_TOTAL_MS = 2200;

export default function WeatherScene({ days, locationName, isFallback }: WeatherSceneProps) {
  const shouldReduceMotion = useReducedMotion();
  const [replayKey, setReplayKey] = useState(0);
  const [isAnimating, setIsAnimating] = useState(true);
  const [showExport, setShowExport] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const globalTempMax = Math.max(...days.map((d) => d.tempMax));
  const globalTempMin = Math.min(...days.map((d) => d.tempMin));

  // Mark animation done after cards + bars have settled
  useEffect(() => {
    setIsAnimating(true);
    timerRef.current = setTimeout(
      () => setIsAnimating(false),
      shouldReduceMotion ? 300 : ANIM_TOTAL_MS
    );
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [replayKey, shouldReduceMotion]);

  const replay = useCallback(() => {
    setReplayKey((k) => k + 1);
  }, []);

  return (
    <>
      <div className="relative min-h-screen w-full flex flex-col items-center justify-center overflow-hidden bg-[#0a1628]">
        {/* Decorative orbs */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-40 -top-40 w-96 h-96 rounded-full bg-sky-500/10 blur-3xl" />
          <div className="absolute -right-40 bottom-10 w-96 h-96 rounded-full bg-violet-600/8 blur-3xl" />
          <div className="absolute left-1/2 bottom-0 w-72 h-72 rounded-full bg-blue-600/6 blur-3xl -translate-x-1/2" />
        </div>

        {/* Subtle grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.7) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.7) 1px,transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        <div className="relative z-10 w-full max-w-5xl px-6 py-10 flex flex-col gap-8">
          {/* Header */}
          <motion.div
            className="flex items-end justify-between"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: ENTER_EASE }}
          >
            <div>
              <h1 className="text-white/90 text-3xl font-bold tracking-tight leading-none">
                주간 날씨
              </h1>
              <p className="text-white/30 text-sm mt-1.5">
                {isFallback ? "예시 데이터" : "기상청 단기예보"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-white/70 text-sm font-semibold">{locationName}</p>
              <p className="text-white/30 text-xs mt-0.5">°C</p>
            </div>
          </motion.div>

          {/* Divider */}
          <motion.div
            className="h-px bg-white/10"
            initial={{ scaleX: 0, originX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.5, ease: ENTER_EASE, delay: 0.1 }}
          />

          {/* Cards — key resets all spring animations on replay */}
          <div key={replayKey} className="flex gap-3 sm:gap-4">
            {days.map((day, i) => (
              <WeatherCard
                key={day.date}
                day={day}
                animationIndex={i}
                globalTempMin={globalTempMin}
                globalTempMax={globalTempMax}
                isToday={i === 0}
              />
            ))}
          </div>

          {/* Controls */}
          <motion.div
            className="flex items-center gap-3 justify-center pt-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.3 }}
          >
            {/* Replay button */}
            <motion.button
              onClick={replay}
              disabled={isAnimating}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white/70 border border-white/10 hover:border-white/25 hover:text-white/90 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
              whileHover={shouldReduceMotion ? undefined : { scale: 1.04 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
            >
              <ReplayIcon />
              다시 재생
            </motion.button>

            {/* Export button */}
            <motion.button
              onClick={() => setShowExport(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-sky-500/15 text-sky-300 border border-sky-400/30 hover:bg-sky-500/25 hover:border-sky-400/50 transition-colors"
              whileHover={shouldReduceMotion ? undefined : { scale: 1.04 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
            >
              <DownloadIcon />
              MP4 내보내기
            </motion.button>
          </motion.div>
        </div>
      </div>

      {showExport && (
        <ExportModal
          days={days}
          locationName={locationName}
          onClose={() => setShowExport(false)}
        />
      )}
    </>
  );
}

function ReplayIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M15.312 11.424a5.5 5.5 0 01-9.201 2.466l-.312-.311h2.433a.75.75 0 000-1.5H3.989a.75.75 0 00-.75.75v4.242a.75.75 0 001.5 0v-2.43l.31.31a7 7 0 0011.712-3.138.75.75 0 00-1.449-.389zm1.23-3.723a.75.75 0 00.219-.53V2.929a.75.75 0 00-1.5 0V5.36l-.31-.31A7 7 0 003.239 8.188a.75.75 0 101.448.389A5.5 5.5 0 0113.89 6.11l.311.31h-2.432a.75.75 0 000 1.5h4.243a.75.75 0 00.53-.219z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M10 3a.75.75 0 01.75.75v7.44l2.47-2.47a.75.75 0 011.06 1.06l-3.75 3.75a.75.75 0 01-1.06 0L5.72 9.78a.75.75 0 111.06-1.06L9.25 11.19V3.75A.75.75 0 0110 3zM3.5 14.75a.75.75 0 011.5 0v.5a.5.5 0 00.5.5h9a.5.5 0 00.5-.5v-.5a.75.75 0 011.5 0v.5A2 2 0 0114.5 17h-9a2 2 0 01-2-2v-.25z"
        clipRule="evenodd"
      />
    </svg>
  );
}
