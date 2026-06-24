import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { WeatherCardComp } from "./WeatherCardComp";
import type { DayWeather } from "../lib/kma";
import { getFallbackData } from "../lib/kma";

export interface WeatherVideoProps {
  days: DayWeather[];
  locationName: string;
}

// Animation timing constants (frames)
const HEADER_START = 0;
const CARDS_START = 20;
const CARD_STAGGER = 8;
const BARS_OFFSET = 38; // frames after last card starts

export const weatherVideoDefaultProps: WeatherVideoProps = {
  days: getFallbackData(),
  locationName: "서울",
};

export function WeatherVideo({ days, locationName }: WeatherVideoProps) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const n = days.length;
  const barsStartFrame = CARDS_START + (n - 1) * CARD_STAGGER + BARS_OFFSET;

  const globalTempMax = Math.max(...days.map((d) => d.tempMax));
  const globalTempMin = Math.min(...days.map((d) => d.tempMin));

  // Header fade/slide in
  const headerOpacity = interpolate(frame, [HEADER_START, HEADER_START + 16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const headerY = interpolate(frame, [HEADER_START, HEADER_START + 16], [-18, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Divider scale-in
  const dividerScale = interpolate(frame, [HEADER_START + 10, HEADER_START + 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Card area layout
  const pad = Math.round(width * 0.047);
  const gap = Math.round(width * 0.013);
  const totalCardW = width - pad * 2;
  const cardW = Math.round((totalCardW - gap * (n - 1)) / n);
  const cardH = Math.round(height * 0.64);
  const cardsY = Math.round(height * 0.2);

  const scale = width / 1280;

  return (
    <AbsoluteFill style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" }}>
      {/* Background */}
      <AbsoluteFill
        style={{
          background: "linear-gradient(135deg, #0a1628 0%, #0d1f3c 50%, #0a1628 100%)",
        }}
      />

      {/* Grid overlay */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.025) 1px,transparent 1px)," +
            "linear-gradient(90deg,rgba(255,255,255,0.025) 1px,transparent 1px)",
          backgroundSize: `${40 * scale}px ${40 * scale}px`,
        }}
      />

      {/* Decorative glow orbs */}
      <div
        style={{
          position: "absolute",
          left: -200 * scale,
          top: -200 * scale,
          width: 500 * scale,
          height: 500 * scale,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(56,189,248,0.1) 0%, transparent 65%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          right: -200 * scale,
          bottom: 0,
          width: 500 * scale,
          height: 500 * scale,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(168,85,247,0.07) 0%, transparent 65%)",
        }}
      />

      {/* Header */}
      <div
        style={{
          position: "absolute",
          left: pad,
          right: pad,
          top: Math.round(height * 0.07),
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          opacity: headerOpacity,
          transform: `translateY(${headerY}px)`,
        }}
      >
        <div>
          <div
            style={{
              fontSize: Math.round(32 * scale),
              fontWeight: 800,
              color: "rgba(255,255,255,0.92)",
              letterSpacing: "-0.5px",
              lineHeight: 1,
            }}
          >
            주간 날씨
          </div>
          <div
            style={{
              fontSize: Math.round(13 * scale),
              color: "rgba(255,255,255,0.3)",
              marginTop: 6,
            }}
          >
            기상청 단기예보
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div
            style={{
              fontSize: Math.round(14 * scale),
              fontWeight: 600,
              color: "rgba(255,255,255,0.72)",
            }}
          >
            {locationName}
          </div>
          <div
            style={{
              fontSize: Math.round(12 * scale),
              color: "rgba(255,255,255,0.3)",
              marginTop: 3,
            }}
          >
            °C
          </div>
        </div>
      </div>

      {/* Divider */}
      <div
        style={{
          position: "absolute",
          left: pad,
          top: Math.round(height * 0.185),
          width: (width - pad * 2) * dividerScale,
          height: 1,
          background: "rgba(255,255,255,0.1)",
          transformOrigin: "left",
        }}
      />

      {/* Weather cards */}
      <div
        style={{
          position: "absolute",
          left: pad,
          top: cardsY,
          display: "flex",
          gap,
          width: totalCardW,
        }}
      >
        {days.map((day, i) => (
          <WeatherCardComp
            key={day.date}
            day={day}
            index={i}
            frame={frame}
            globalTempMin={globalTempMin}
            globalTempMax={globalTempMax}
            cardW={cardW}
            cardH={cardH}
            cardsStartFrame={CARDS_START}
            barsStartFrame={barsStartFrame}
          />
        ))}
      </div>
    </AbsoluteFill>
  );
}
