"use client";

import { motion, useReducedMotion } from "motion/react";
import type { DayWeather } from "@/lib/kma";

interface WeatherCardProps {
  day: DayWeather;
  animationIndex: number;
  globalTempMin: number;
  globalTempMax: number;
  isToday?: boolean;
}

// Easing curve from the skill: cubic-bezier(0.22, 1, 0.36, 1) — the "Enter" curve
const ENTER_EASE = [0.22, 1, 0.36, 1] as const;
const CARD_STAGGER = 0.08; // 80ms per card

export default function WeatherCard({
  day,
  animationIndex,
  globalTempMin,
  globalTempMax,
  isToday,
}: WeatherCardProps) {
  const shouldReduceMotion = useReducedMotion();

  const tempRange = globalTempMax - globalTempMin;
  const safeRange = tempRange === 0 ? 1 : tempRange;

  // Bar fill positions within the track: 0% = top (hot end), 100% = bottom (cold end)
  // A minimum fill size (minHeight: 6px) handles cases where max ≈ min
  const topPct = (1 - (day.tempMax - globalTempMin) / safeRange) * 100;
  const bottomPct = (1 - (day.tempMin - globalTempMin) / safeRange) * 100;

  const cardDelay = animationIndex * CARD_STAGGER;
  const iconDelay = cardDelay + 0.22;
  const barDelay = cardDelay + 0.5;
  const numDelay = cardDelay + 0.65;

  const month = day.date.slice(4, 6).replace(/^0/, "");
  const dd = day.date.slice(6, 8).replace(/^0/, "");

  // Reduced-motion: skip transforms, keep instant opacity
  const cardVariants = shouldReduceMotion
    ? { hidden: { opacity: 0 }, visible: { opacity: 1 } }
    : {
        hidden: { opacity: 0, y: 28, filter: "blur(8px)" },
        visible: { opacity: 1, y: 0, filter: "blur(0px)" },
      };

  return (
    <motion.div
      className="relative flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.07] backdrop-blur-sm px-3 py-4 min-w-0 flex-1 cursor-default select-none"
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      transition={
        shouldReduceMotion
          ? { duration: 0.2, delay: cardDelay }
          : { type: "spring", duration: 0.5, bounce: 0.15, delay: cardDelay }
      }
      whileHover={
        shouldReduceMotion
          ? undefined
          : { y: -7, transition: { type: "spring", stiffness: 380, damping: 22 } }
      }
    >
      {/* Today glow ring */}
      {isToday && (
        <motion.div
          className="absolute inset-0 rounded-2xl pointer-events-none"
          style={{
            boxShadow: "0 0 0 1px rgba(125,211,252,0.45), 0 0 24px 0 rgba(125,211,252,0.12)",
          }}
          animate={shouldReduceMotion ? {} : { opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        />
      )}

      {/* Day label */}
      <span
        className={`text-sm font-bold leading-none ${
          isToday ? "text-sky-300" : "text-white/70"
        }`}
      >
        {day.dayLabel}
      </span>

      {/* Date MM/DD */}
      <span className="text-[11px] text-white/40 mt-1 leading-none">
        {month}/{dd}
      </span>

      {/* Weather icon — spring bounce entrance */}
      <motion.span
        className="text-4xl my-3 leading-none drop-shadow-lg block"
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.4, filter: "blur(6px)" }}
        animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
        transition={
          shouldReduceMotion
            ? { duration: 0.2, delay: iconDelay }
            : { type: "spring", duration: 0.65, bounce: 0.3, delay: iconDelay }
        }
      >
        {day.icon}
      </motion.span>

      {/* Condition text */}
      <motion.span
        className="text-[12px] text-white/65 leading-none"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35, ease: "easeOut", delay: iconDelay + 0.1 }}
      >
        {day.condition}
      </motion.span>

      {/* Temperature section: max label — bar — min label (always fixed positions) */}
      <div className="flex flex-col items-center mt-4 w-full gap-1.5">
        {/* Max temp — always at top, number pop-in */}
        <motion.span
          className="text-[13px] font-bold text-red-400 leading-none"
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.4, ease: ENTER_EASE, delay: numDelay }}
        >
          {day.tempMax}°
        </motion.span>

        {/* Bar track */}
        <div className="relative w-2 rounded-full bg-white/10" style={{ height: 72 }}>
          {/* Animated bar fill — scaleY from 0→1, transformOrigin: bottom */}
          <motion.div
            className="absolute inset-x-0 rounded-full"
            style={{
              top: `${topPct}%`,
              bottom: `${100 - bottomPct}%`,
              minHeight: 6,
              background: "linear-gradient(to bottom, #ff6b6b, #4dabf7)",
              transformOrigin: "bottom center",
            }}
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.2, delay: barDelay }
                : { type: "spring", duration: 0.75, bounce: 0.08, delay: barDelay }
            }
          />
        </div>

        {/* Min temp — always at bottom, number pop-in */}
        <motion.span
          className="text-[13px] font-bold text-blue-300 leading-none"
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.4, ease: ENTER_EASE, delay: numDelay + 0.08 }}
        >
          {day.tempMin}°
        </motion.span>
      </div>
    </motion.div>
  );
}
