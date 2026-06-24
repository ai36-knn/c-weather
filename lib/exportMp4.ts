"use client";

import type { DayWeather } from "./kma";
import { drawFrame, computeAnimationState, getTotalDuration, type RenderConfig } from "./canvasRenderer";

export interface ExportOptions {
  width: number;
  height: number;
  fps: number;
  locationName: string;
  onProgress?: (pct: number) => void;
}

export async function exportMp4(
  days: DayWeather[],
  options: ExportOptions
): Promise<Blob> {
  const { width, height, fps, locationName, onProgress } = options;

  // Dynamic import to avoid SSR issues
  const { Muxer, ArrayBufferTarget } = await import("mp4-muxer");

  // Ensure even dimensions (H.264 requirement)
  const w = width % 2 === 0 ? width : width - 1;
  const h = height % 2 === 0 ? height : height - 1;

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: "avc",
      width: w,
      height: h,
    },
    fastStart: "in-memory",
  });
  const bitrateForRes = w >= 3840 ? 20_000_000 : w >= 1920 ? 10_000_000 : 6_000_000;

  // Candidates: High→Main→Baseline, hardware→software
  const candidates: VideoEncoderConfig[] = [
    { codec: "avc1.640033", width: w, height: h, bitrate: bitrateForRes, framerate: fps, hardwareAcceleration: "prefer-hardware" },
    { codec: "avc1.640033", width: w, height: h, bitrate: bitrateForRes, framerate: fps, hardwareAcceleration: "prefer-software" },
    { codec: "avc1.4D4028", width: w, height: h, bitrate: bitrateForRes, framerate: fps, hardwareAcceleration: "prefer-hardware" },
    { codec: "avc1.4D4028", width: w, height: h, bitrate: bitrateForRes, framerate: fps, hardwareAcceleration: "prefer-software" },
    { codec: "avc1.42E028", width: w, height: h, bitrate: bitrateForRes, framerate: fps, hardwareAcceleration: "no-preference" },
  ];

  let chosenConfig: VideoEncoderConfig | null = null;
  for (const cfg of candidates) {
    try {
      const support = await VideoEncoder.isConfigSupported(cfg);
      if (support.supported) {
        chosenConfig = support.config ?? cfg;
        break;
      }
    } catch {
      // continue
    }
  }
  if (!chosenConfig) {
    throw new Error(
      "이 브라우저/GPU에서 지원되는 H.264 인코더를 찾을 수 없습니다.\nChrome 94+ 또는 Edge 94+를 최신 버전으로 업데이트해 주세요."
    );
  }

  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta ?? undefined);
    },
    error: (e) => { throw new Error(`VideoEncoder: ${e.message}`); },
  });

  encoder.configure(chosenConfig);

  const totalDuration = getTotalDuration(days.length);
  const totalFrames = Math.ceil(totalDuration * fps);
  const offscreen = new OffscreenCanvas(w, h);
  const ctx = offscreen.getContext("2d")!;

  const renderConfig: RenderConfig = {
    width: w,
    height: h,
    locationName,
  };

  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps;
    const state = computeAnimationState(t, days.length);

    drawFrame(ctx as unknown as CanvasRenderingContext2D, days, state, renderConfig);

    const videoFrame = new VideoFrame(offscreen, {
      timestamp: Math.round((f / fps) * 1_000_000),
      duration: Math.round((1 / fps) * 1_000_000),
    });

    const isKeyFrame = f % (fps * 2) === 0;
    encoder.encode(videoFrame, { keyFrame: isKeyFrame });
    videoFrame.close();

    if (onProgress) {
      onProgress(Math.round(((f + 1) / totalFrames) * 100));
    }

    // Yield to keep UI responsive every 10 frames
    if (f % 10 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  await encoder.flush();
  encoder.close();
  muxer.finalize();

  const { buffer } = target;
  return new Blob([buffer], { type: "video/mp4" });
}
