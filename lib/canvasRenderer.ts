import type { DayWeather } from "./kma";

export interface RenderConfig {
  width: number;
  height: number;
  locationName: string;
}

export interface AnimationState {
  // 0..1 per card (card float-up)
  cardProgress: number[];
  // 0..1 per card (temperature bar fill)
  barProgress: number[];
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

// Compute animation state at time t (seconds), total duration ~3s
export function computeAnimationState(t: number, numCards: number): AnimationState {
  const cardProgress: number[] = [];
  const barProgress: number[] = [];
  const cardDuration = 0.45;
  const cardStagger = 0.15;
  const barStart = numCards * cardStagger + cardDuration; // start after all cards appear
  const barDuration = 0.6;

  for (let i = 0; i < numCards; i++) {
    const cardStart = i * cardStagger;
    const cp = Math.max(0, Math.min(1, (t - cardStart) / cardDuration));
    cardProgress.push(easeOutCubic(cp));

    const bs = barStart + i * 0.05;
    const bp = Math.max(0, Math.min(1, (t - bs) / barDuration));
    barProgress.push(easeOutCubic(bp));
  }

  return { cardProgress, barProgress };
}

export function getTotalDuration(numCards: number): number {
  return numCards * 0.15 + 0.45 + numCards * 0.05 + 0.6 + 0.4;
}

function hexToRgb(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return { r, g, b };
}

// Draw a single card at given position and animation progress
function drawCard(
  ctx: CanvasRenderingContext2D,
  day: DayWeather,
  x: number,
  y: number,
  cardW: number,
  cardH: number,
  cardProg: number,
  barProg: number,
  globalTempMin: number,
  globalTempMax: number,
  scale: number
) {
  const alpha = cardProg;
  const offsetY = (1 - cardProg) * 30 * scale;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(0, offsetY);

  const radius = 16 * scale;
  const px = x;
  const py = y;

  // Card background with glass effect
  ctx.beginPath();
  ctx.roundRect(px, py, cardW, cardH, radius);
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  ctx.fill();

  // Card border
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = scale;
  ctx.stroke();

  const cx = px + cardW / 2;
  const pad = 16 * scale;

  // Day label
  ctx.fillStyle = day.dayLabel === "오늘" ? "#7dd3fc" : "rgba(255,255,255,0.7)";
  ctx.font = `bold ${14 * scale}px 'Noto Sans KR', sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(day.dayLabel, cx, py + pad + 14 * scale);

  // Date (MM/DD)
  const month = day.date.slice(4, 6).replace(/^0/, "");
  const dd = day.date.slice(6, 8).replace(/^0/, "");
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.font = `${11 * scale}px 'Noto Sans KR', sans-serif`;
  ctx.fillText(`${month}/${dd}`, cx, py + pad + 29 * scale);

  // Weather icon
  ctx.font = `${36 * scale}px serif`;
  ctx.textAlign = "center";
  ctx.fillText(day.icon, cx, py + pad + 72 * scale);

  // Condition text
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = `${12 * scale}px 'Noto Sans KR', sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(day.condition, cx, py + pad + 92 * scale);

  // Temperature bar section
  const barAreaTop = py + cardH * 0.56;
  const barAreaBottom = py + cardH - pad * 1.2;
  const barAreaHeight = barAreaBottom - barAreaTop;
  const barW = 8 * scale;
  const barX = cx - barW / 2;

  // Temperature range background bar
  ctx.beginPath();
  ctx.roundRect(barX, barAreaTop, barW, barAreaHeight, barW / 2);
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.fill();

  // Compute bar fill position
  const tempRange = globalTempMax - globalTempMin;
  const safeRange = tempRange === 0 ? 1 : tempRange;
  const topRatio = 1 - (day.tempMax - globalTempMin) / safeRange;
  const bottomRatio = 1 - (day.tempMin - globalTempMin) / safeRange;

  const fillTop = barAreaTop + barAreaHeight * topRatio;
  const fillH = barAreaHeight * (bottomRatio - topRatio);
  const animatedH = fillH * barProg;
  const animatedTop = fillTop + fillH - animatedH;

  if (animatedH > 0) {
    const grad = ctx.createLinearGradient(barX, animatedTop, barX, animatedTop + animatedH);
    grad.addColorStop(0, "#ff6b6b");
    grad.addColorStop(1, "#4dabf7");
    ctx.beginPath();
    ctx.roundRect(barX, animatedTop, barW, animatedH, barW / 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // Max temp
  const maxTempY = fillTop - 6 * scale;
  ctx.fillStyle = "#ff8787";
  ctx.font = `bold ${13 * scale}px 'Noto Sans KR', sans-serif`;
  ctx.textAlign = "center";
  ctx.globalAlpha = alpha * barProg;
  ctx.fillText(`${day.tempMax}°`, cx, maxTempY);

  // Min temp
  const minTempY = barAreaTop + barAreaHeight * bottomRatio + 16 * scale;
  ctx.fillStyle = "#74c0fc";
  ctx.fillText(`${day.tempMin}°`, cx, minTempY);

  ctx.restore();
}

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  days: DayWeather[],
  state: AnimationState,
  config: RenderConfig
) {
  const { width, height } = config;
  const scale = width / 1280;

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#0a1628");
  bgGrad.addColorStop(0.5, "#0d1f3c");
  bgGrad.addColorStop(1, "#0a1628");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle grid pattern
  ctx.strokeStyle = "rgba(255,255,255,0.025)";
  ctx.lineWidth = 0.5;
  const gridSize = 40 * scale;
  for (let gx = 0; gx < width; gx += gridSize) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, height); ctx.stroke();
  }
  for (let gy = 0; gy < height; gy += gridSize) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(width, gy); ctx.stroke();
  }

  // Decorative blur circles
  const circle = (cx: number, cy: number, r: number, color: string) => {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "transparent");
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  };
  circle(width * 0.15, height * 0.2, 200 * scale, "rgba(56,189,248,0.08)");
  circle(width * 0.85, height * 0.8, 200 * scale, "rgba(168,85,247,0.06)");

  // Header: location + °C label
  const headerY = height * 0.14;
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = `bold ${28 * scale}px 'Noto Sans KR', sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText("주간 날씨", 60 * scale, headerY);

  ctx.fillStyle = "rgba(148,163,184,0.8)";
  ctx.font = `${14 * scale}px 'Noto Sans KR', sans-serif`;
  ctx.textAlign = "right";
  ctx.fillText(`${config.locationName} · ℃`, width - 60 * scale, headerY);

  // Separator line
  ctx.beginPath();
  ctx.moveTo(60 * scale, headerY + 12 * scale);
  ctx.lineTo(width - 60 * scale, headerY + 12 * scale);
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = scale;
  ctx.stroke();

  // Cards layout
  const n = days.length;
  const totalCardAreaW = width - 120 * scale;
  const gap = 16 * scale;
  const cardW = (totalCardAreaW - gap * (n - 1)) / n;
  const cardH = height * 0.62;
  const cardsStartX = 60 * scale;
  const cardsY = height * 0.22;

  // Global temp range for bar scaling
  const allMax = Math.max(...days.map((d) => d.tempMax));
  const allMin = Math.min(...days.map((d) => d.tempMin));

  for (let i = 0; i < n; i++) {
    drawCard(
      ctx,
      days[i],
      cardsStartX + i * (cardW + gap),
      cardsY,
      cardW,
      cardH,
      state.cardProgress[i] ?? 1,
      state.barProgress[i] ?? 1,
      allMin,
      allMax,
      scale
    );
  }
}
