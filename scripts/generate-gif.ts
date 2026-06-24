/**
 * Generates a preview animated GIF using Remotion's renderFrames.
 * Chromium renders the actual React composition → PNG frames → GIF via gifenc.
 * This produces the same visual quality as the browser UI.
 *
 * Usage: npx tsx scripts/generate-gif.ts
 */

import { bundle } from "@remotion/bundler";
import { selectComposition, renderFrames, ensureBrowser } from "@remotion/renderer";
import { loadImage, createCanvas } from "@napi-rs/canvas";
import { GIFEncoder, quantize, applyPalette } from "gifenc";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { getFallbackData } from "../lib/kma";

// ─── GIF settings ────────────────────────────────────────────────────────────
const GIF_FPS = 15;         // output fps
const GIF_SCALE = 0.5;      // 1280×720 → 640×360
const LOCATION = "서울";

// ─── Main ────────────────────────────────────────────────────────────────────
async function main() {
  // 1. Ensure Chromium is downloaded
  console.log("🌐 Ensuring Chromium browser...");
  await ensureBrowser();

  // 2. Bundle the Remotion entry point
  console.log("📦 Bundling Remotion composition...");
  const bundleUrl = await bundle({
    entryPoint: path.resolve(process.cwd(), "remotion/index.ts"),
  });

  // 3. Select the composition with fallback weather data
  const days = getFallbackData();
  console.log("🎬 Selecting composition (WeatherVideoHD)...");
  const composition = await selectComposition({
    serveUrl: bundleUrl,
    id: "WeatherVideoHD",
    inputProps: { days, locationName: LOCATION },
  });

  // 4. Decide which frames to render (every Nth to match GIF_FPS)
  const { durationInFrames, fps: compFps } = composition;
  const step = Math.max(1, Math.round(compFps / GIF_FPS));
  const frameNumbers: number[] = [];
  for (let f = 0; f < durationInFrames; f += step) {
    frameNumbers.push(f);
  }
  console.log(
    `🖼  Rendering ${frameNumbers.length} frames ` +
    `(every ${step} of ${durationInFrames} @ ${compFps}fps → ~${GIF_FPS}fps GIF)`
  );

  // 5. Render frames to a temp directory, one at a time
  const tmpDir = path.join(os.tmpdir(), `remotion-gif-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  // renderFrames renders a RANGE; to pick specific frames we call it once per frame
  // (or render all and skip alternates – render all is simpler with frameRange)
  let rendered = 0;
  const start = frameNumbers[0];
  const end = frameNumbers[frameNumbers.length - 1];

  await renderFrames({
    composition,
    serveUrl: bundleUrl,
    inputProps: { days, locationName: LOCATION },
    outputDir: tmpDir,
    imageFormat: "png",
    scale: GIF_SCALE,
    frameRange: [start, end],
    onStart: () => {},
    onFrameUpdate: (n: number) => {
      rendered = n;
      process.stdout.write(`\r  Rendered ${rendered} / ${end - start + 1} frames`);
    },
  });
  console.log();

  // 6. Collect the rendered PNG files in order
  const allFiles = fs
    .readdirSync(tmpDir)
    .filter((f) => f.endsWith(".png"))
    .sort(); // alphabetical = frame order

  // Keep only the frames matching our desired step
  const selectedFiles = allFiles.filter((_, i) => i % step === 0);
  console.log(`🎞  Encoding ${selectedFiles.length} frames into GIF...`);

  // 7. Encode with gifenc
  const gifW = Math.round(composition.width * GIF_SCALE);
  const gifH = Math.round(composition.height * GIF_SCALE);
  const gif = GIFEncoder();
  const delayMs = Math.round(1000 / GIF_FPS);

  for (let i = 0; i < selectedFiles.length; i++) {
    const imgPath = path.join(tmpDir, selectedFiles[i]);
    const img = await loadImage(imgPath);
    const canvas = createCanvas(gifW, gifH);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img as never, 0, 0, gifW, gifH);

    const imageData = ctx.getImageData(0, 0, gifW, gifH);
    const rgba = new Uint8Array(imageData.data.buffer);
    const palette = quantize(rgba, 256);
    const indexed = applyPalette(rgba, palette);

    gif.writeFrame(indexed, gifW, gifH, {
      palette,
      delay: delayMs,
      repeat: i === 0 ? 0 : undefined, // 0 = loop forever (set on first frame)
    });

    process.stdout.write(`\r  Encoded ${i + 1} / ${selectedFiles.length}`);
  }

  gif.finish();
  console.log();

  // 8. Write output and clean up temp dir
  const outPath = path.resolve(process.cwd(), "public/preview.gif");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(gif.bytes()));
  fs.rmSync(tmpDir, { recursive: true, force: true });

  const sizeKB = Math.round(fs.statSync(outPath).size / 1024);
  console.log(`✅  ${outPath}  (${sizeKB} KB, ${selectedFiles.length} frames @ ${GIF_FPS}fps)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
