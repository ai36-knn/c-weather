import { spring, useVideoConfig, interpolate } from "remotion";
import type { DayWeather } from "../lib/kma";

interface Props {
  day: DayWeather;
  index: number;
  frame: number;
  globalTempMin: number;
  globalTempMax: number;
  cardW: number;
  cardH: number;
  cardsStartFrame: number;
  barsStartFrame: number;
}

const CARD_STAGGER = 8; // frames

export function WeatherCardComp({
  day,
  index,
  frame,
  globalTempMin,
  globalTempMax,
  cardW,
  cardH,
  cardsStartFrame,
  barsStartFrame,
}: Props) {
  const { fps } = useVideoConfig();

  const cardFrame = frame - (cardsStartFrame + index * CARD_STAGGER);

  const cardSpring = spring({
    frame: cardFrame,
    fps,
    config: { stiffness: 140, damping: 22, mass: 1 },
    from: 0,
    to: 1,
    durationInFrames: 30,
  });

  const cardOpacity = interpolate(cardFrame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const offsetY = (1 - cardSpring) * 36;

  // Temperature bar
  const barFrame = frame - barsStartFrame;
  const barFill = spring({
    frame: barFrame,
    fps,
    config: { stiffness: 90, damping: 20 },
    from: 0,
    to: 1,
    durationInFrames: 40,
  });

  // Numbers pop in after bar starts filling
  const numFrame = frame - (barsStartFrame + 15);
  const numOpacity = interpolate(numFrame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const numY = interpolate(numFrame, [0, 12], [8, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const safeRange = globalTempMax === globalTempMin ? 1 : globalTempMax - globalTempMin;
  const topPct = (1 - (day.tempMax - globalTempMin) / safeRange) * 100;
  const bottomPct = (1 - (day.tempMin - globalTempMin) / safeRange) * 100;
  const fillH = Math.max(6, ((bottomPct - topPct) / 100) * TRACK_H);
  const fillTop = (topPct / 100) * TRACK_H;
  const animatedFill = fillH * barFill;
  const animatedTop = fillTop + fillH - animatedFill;

  const isToday = index === 0;
  const month = day.date.slice(4, 6).replace(/^0/, "");
  const dd = day.date.slice(6, 8).replace(/^0/, "");

  return (
    <div
      style={{
        width: cardW,
        height: cardH,
        background: isToday
          ? "rgba(125,211,252,0.08)"
          : "rgba(255,255,255,0.06)",
        border: isToday
          ? "1px solid rgba(125,211,252,0.35)"
          : "1px solid rgba(255,255,255,0.1)",
        borderRadius: 20,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "20px 14px",
        opacity: cardOpacity,
        transform: `translateY(${offsetY}px)`,
        boxSizing: "border-box",
        backdropFilter: "blur(12px)",
      }}
    >
      {/* Day label */}
      <span
        style={{
          fontSize: 15,
          fontWeight: 700,
          color: isToday ? "#7dd3fc" : "rgba(255,255,255,0.75)",
          lineHeight: 1,
        }}
      >
        {day.dayLabel}
      </span>

      {/* Date */}
      <span
        style={{
          fontSize: 12,
          color: "rgba(255,255,255,0.38)",
          marginTop: 5,
          lineHeight: 1,
        }}
      >
        {month}/{dd}
      </span>

      {/* Weather icon */}
      <span
        style={{
          fontSize: 42,
          marginTop: 14,
          marginBottom: 8,
          lineHeight: 1,
          transform: `scale(${0.5 + cardSpring * 0.5})`,
          display: "block",
        }}
      >
        {day.icon}
      </span>

      {/* Condition */}
      <span
        style={{
          fontSize: 13,
          color: "rgba(255,255,255,0.65)",
          lineHeight: 1,
        }}
      >
        {day.condition}
      </span>

      {/* Max temp */}
      <div
        style={{
          marginTop: 14,
          fontSize: 14,
          fontWeight: 700,
          color: "#f87171",
          opacity: numOpacity,
          transform: `translateY(${numY}px)`,
          lineHeight: 1,
        }}
      >
        {day.tempMax}°
      </div>

      {/* Temperature bar track */}
      <div
        style={{
          position: "relative",
          width: 9,
          height: TRACK_H,
          borderRadius: 9,
          background: "rgba(255,255,255,0.1)",
          marginTop: 6,
          marginBottom: 6,
          overflow: "hidden",
        }}
      >
        {/* Animated fill */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            borderRadius: 9,
            top: animatedTop,
            height: animatedFill,
            background: "linear-gradient(to bottom, #f87171, #60a5fa)",
          }}
        />
      </div>

      {/* Min temp */}
      <div
        style={{
          fontSize: 14,
          fontWeight: 700,
          color: "#93c5fd",
          opacity: numOpacity,
          transform: `translateY(${-numY}px)`,
          lineHeight: 1,
        }}
      >
        {day.tempMin}°
      </div>
    </div>
  );
}

const TRACK_H = 68;
