import { NextRequest, NextResponse } from "next/server";
import path from "path";
import os from "os";
import fs from "fs";

// Lazily cached bundle URL (lives for the lifetime of the Next.js process)
let cachedBundleUrl: string | null = null;

async function getBundle(): Promise<string> {
  if (cachedBundleUrl) return cachedBundleUrl;

  const { bundle } = await import("@remotion/bundler");
  const entryPoint = path.resolve(process.cwd(), "remotion/index.ts");

  cachedBundleUrl = await bundle({
    entryPoint,
    // Allow importing from lib/ and other project paths
    webpackOverride: (config) => config,
  });

  return cachedBundleUrl;
}

export const maxDuration = 300; // allow up to 5 min for rendering

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      days,
      locationName = "부산",
      compositionId = "WeatherVideoHD",
      fps = 30,
    } = body;

    if (!days || !Array.isArray(days)) {
      return NextResponse.json({ error: "days 데이터가 필요합니다." }, { status: 400 });
    }

    const { selectComposition, renderMedia } = await import("@remotion/renderer");

    const bundleUrl = await getBundle();

    const composition = await selectComposition({
      serveUrl: bundleUrl,
      id: compositionId,
      inputProps: { days, locationName },
    });

    const tmpDir = os.tmpdir();
    const outputPath = path.join(tmpDir, `weather-${Date.now()}.mp4`);

    await renderMedia({
      composition,
      serveUrl: bundleUrl,
      codec: "h264",
      outputLocation: outputPath,
      inputProps: { days, locationName },
      fps,
      chromiumOptions: {
        disableWebSecurity: false,
      },
      onProgress: ({ progress }) => {
        // progress is 0-1
        console.log(`Remotion render: ${Math.round(progress * 100)}%`);
      },
    });

    const buffer = fs.readFileSync(outputPath);
    fs.unlinkSync(outputPath);

    return new Response(buffer, {
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": `attachment; filename="weather-${new Date().toISOString().slice(0, 10)}.mp4"`,
        "Content-Length": String(buffer.length),
      },
    });
  } catch (err) {
    console.error("Remotion render error:", err);
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
