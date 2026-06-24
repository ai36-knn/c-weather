import { Composition } from "remotion";
import { WeatherVideo, weatherVideoDefaultProps } from "./WeatherVideo";

// Duration calculation: header(20) + cards(20 + 4*8 = 52) + bars(38+40) + hold(50) ≈ 200 frames
const DURATION_FRAMES = 200;

export function Root() {
  return (
    <>
      <Composition
        id="WeatherVideoHD"
        component={WeatherVideo}
        durationInFrames={DURATION_FRAMES}
        fps={30}
        width={1280}
        height={720}
        defaultProps={weatherVideoDefaultProps}
      />
      <Composition
        id="WeatherVideoFHD"
        component={WeatherVideo}
        durationInFrames={DURATION_FRAMES}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={weatherVideoDefaultProps}
      />
    </>
  );
}
