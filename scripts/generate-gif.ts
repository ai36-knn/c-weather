/**
 * Generates a preview animated GIF of the weather card scene.
 * Uses @napi-rs/canvas for server-side canvas rendering and gifenc for GIF encoding.
 *
 * Usage: npx tsx scripts/generate-gif.ts
 */

import { createCanvas } from "@napi-rs/canvas";
import { GIFEncoder, quantize, applyPalette } from "gifenc";
import * as fs from "fs";
import * as path from "path";
import { getFallbackData } from "../lib/kma";

// ── Config ────────────────────────────────────────────────────────────────────
const WIDTH = 640;
const HEIGHT = 360;
const FPS = 15;
const LOCATION = "서울";

// ── Animation constants (mirror canvasRenderer.ts) ────────────────────────────
function easeOut(t: number) { return 1 - Math.pow(1 - t, 3); }

function computeState(t: number, n: number) {
  const cardDuration = 0.45, cardStagger = 0.15;
  const barStart = n * cardStagger + cardDuration;
  const barDuration = 0.6;
  const cardProgress = Array.from({ length: n }, (_, i) => {
    const cp = Math.max(0, Math.min(1, (t - i * cardStagger) / cardDuration));
    return easeOut(cp);
  });
  const barProgress = Array.from({ length: n }, (_, i) => {
    const bs = barStart + i * 0.05;
    return easeOut(Math.max(0, Math.min(1, (t - bs) / barDuration)));
  });
  return { cardProgress, barProgress };
}

function totalDuration(n: number) { return n * 0.15 + 0.45 + n * 0.05 + 0.6 + 0.6; }

// ── Draw a single frame ────────────────────────────────────────────────────────
function drawFrame(
  ctx: ReturnType<ReturnType<typeof createCanvas>["getContext"]>,
  days: ReturnType<typeof getFallbackData>,
  cardProgress: number[],
  barProgress: number[],
  scale: number,
  globalMin: number,
  globalMax: number
) {
  const W = WIDTH, H = HEIGHT;

  // Background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0a1628");
  bg.addColorStop(0.5, "#0d1f3c");
  bg.addColorStop(1, "#0a1628");
  ctx.fillStyle = bg as unknown as string;
  ctx.fillRect(0, 0, W, H);

  // Subtle grid
  ctx.strokeStyle = "rgba(255,255,255,0.025)";
  ctx.lineWidth = 0.5;
  const gs = 40 * scale;
  for (let x = 0; x < W; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // Orbs
  const addOrb = (cx: number, cy: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g as unknown as string;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  };
  addOrb(W * 0.1, H * 0.2, 140 * scale, "rgba(56,189,248,0.1)");
  addOrb(W * 0.9, H * 0.8, 140 * scale, "rgba(168,85,247,0.07)");

  // Header
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = `bold ${20 * scale}px sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText("주간 날씨", 44 * scale, 48 * scale);

  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = `${13 * scale}px sans-serif`;
  ctx.textAlign = "right";
  ctx.fillText(`${LOCATION} · ℃`, W - 44 * scale, 48 * scale);

  // Separator
  ctx.beginPath();
  ctx.moveTo(44 * scale, 60 * scale);
  ctx.lineTo(W - 44 * scale, 60 * scale);
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = scale;
  ctx.stroke();

  // Cards
  const n = days.length;
  const pad = 44 * scale;
  const gap = 10 * scale;
  const totalCardW = W - pad * 2;
  const cardW = (totalCardW - gap * (n - 1)) / n;
  const cardH = H * 0.62;
  const cardsY = H * 0.2;
  const safeRange = globalMax === globalMin ? 1 : globalMax - globalMin;

  const WEATHER_TEXT: Record<string, string> = {
    "☀️": "맑음", "⛅": "구름", "🌧️": "비", "❄️": "눈", "☁️": "흐림", "🌨️": "비/눈",
  };
  const ICON_COLOR: Record<string, string> = {
    "☀️": "#fbbf24", "⛅": "#94a3b8", "🌧️": "#60a5fa", "❄️": "#e2e8f0", "☁️": "#94a3b8", "🌨️": "#bae6fd",
  };

  for (let i = 0; i < n; i++) {
    const day = days[i];
    const cp = cardProgress[i] ?? 1;
    const bp = barProgress[i] ?? 1;
    const x = pad + i * (cardW + gap);
    const y = cardsY;
    const offsetY = (1 - cp) * 28 * scale;
    const alpha = cp;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0, offsetY);

    // Card bg
    ctx.fillStyle = i === 0 ? "rgba(125,211,252,0.09)" : "rgba(255,255,255,0.07)";
    ctx.strokeStyle = i === 0 ? "rgba(125,211,252,0.35)" : "rgba(255,255,255,0.1)";
    ctx.lineWidth = scale;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 14 * scale);
    ctx.fill(); ctx.stroke();

    const cx = x + cardW / 2;
    const innerPad = 14 * scale;

    // Day label
    ctx.fillStyle = i === 0 ? "#7dd3fc" : "rgba(255,255,255,0.72)";
    ctx.font = `bold ${13 * scale}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(day.dayLabel, cx, y + innerPad + 13 * scale);

    // Date
    const mo = day.date.slice(4, 6).replace(/^0/, "");
    const dd = day.date.slice(6, 8).replace(/^0/, "");
    ctx.fillStyle = "rgba(255,255,255,0.38)";
    ctx.font = `${10 * scale}px sans-serif`;
    ctx.fillText(`${mo}/${dd}`, cx, y + innerPad + 26 * scale);

    // Weather icon as colored text symbol
    const iconText = WEATHER_TEXT[day.icon] ?? day.condition;
    const iconColor = ICON_COLOR[day.icon] ?? "#94a3b8";
    ctx.fillStyle = iconColor;
    ctx.font = `bold ${11 * scale}px sans-serif`;
    ctx.fillText(iconText, cx, y + innerPad + 56 * scale);

    // Max temp label (top)
    ctx.globalAlpha = alpha * bp;
    ctx.fillStyle = "#f87171";
    ctx.font = `bold ${12 * scale}px sans-serif`;
    ctx.fillText(`${day.tempMax}°`, cx, y + cardH * 0.56);

    // Temperature bar track
    const barH = cardH * 0.26;
    const barW = 7 * scale;
    const barX = cx - barW / 2;
    const barY = y + cardH * 0.59;

    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, barW / 2);
    ctx.fill();

    // Bar fill (scaleY from 0→1)
    const topPct = (1 - (day.tempMax - globalMin) / safeRange) * 100;
    const botPct = (1 - (day.tempMin - globalMin) / safeRange) * 100;
    const fillH = Math.max(4 * scale, ((botPct - topPct) / 100) * barH);
    const fillTop = barY + (topPct / 100) * barH;
    const animH = fillH * bp;
    const animTop = fillTop + fillH - animH;

    if (animH > 0) {
      const fillGrad = ctx.createLinearGradient(0, animTop, 0, animTop + animH);
      fillGrad.addColorStop(0, "#f87171");
      fillGrad.addColorStop(1, "#60a5fa");
      ctx.fillStyle = fillGrad as unknown as string;
      ctx.beginPath();
      ctx.roundRect(barX, animTop, barW, animH, barW / 2);
      ctx.fill();
    }

    // Min temp label (bottom)
    ctx.globalAlpha = alpha * bp;
    ctx.fillStyle = "#93c5fd";
    ctx.font = `bold ${12 * scale}px sans-serif`;
    ctx.fillText(`${day.tempMin}°`, cx, y + cardH * 0.91);

    ctx.restore();
  }
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  const days = getFallbackData();
  const n = days.length;
  const duration = totalDuration(n);
  const totalFrames = Math.ceil(duration * FPS);
  const scale = WIDTH / 1280;
  const globalMax = Math.max(...days.map((d) => d.tempMax));
  const globalMin = Math.min(...days.map((d) => d.tempMin));

  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext("2d");
  const gif = GIFEncoder();

  console.log(`Generating GIF: ${WIDTH}x${HEIGHT} @ ${FPS}fps (${totalFrames} frames)…`);

  for (let f = 0; f < totalFrames; f++) {
    const t = f / FPS;
    const { cardProgress, barProgress } = computeState(t, n);

    drawFrame(ctx as never, days, cardProgress, barProgress, scale, globalMin, globalMax);

    const imageData = ctx.getImageData(0, 0, WIDTH, HEIGHT);
    const rgba = new Uint8Array(imageData.data.buffer);
    const palette = quantize(rgba, 256);
    const indexed = applyPalette(rgba, palette);

    gif.writeFrame(indexed, WIDTH, HEIGHT, {
      palette,
      delay: Math.round(1000 / FPS),
      ...(f === 0 ? { repeat: 0 } : {}),
    });

    if ((f + 1) % 5 === 0 || f === totalFrames - 1) {
      process.stdout.write(`\r  ${f + 1} / ${totalFrames} frames`);
    }
  }

  gif.finish();

  const outDir = path.resolve("public");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "preview.gif");
  fs.writeFileSync(outPath, Buffer.from(gif.bytes()));

  const sizeKB = Math.round(fs.statSync(outPath).size / 1024);
  console.log(`\n✅  ${outPath}  (${sizeKB} KB)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
