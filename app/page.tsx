import WeatherScene from "@/components/WeatherScene";
import { latLonToGrid, getBaseDateTime, parseKMAResponse, getFallbackData } from "@/lib/kma";
import type { DayWeather } from "@/lib/kma";

const DEFAULT_LAT = 35.1796;
const DEFAULT_LON = 129.0756;
const DEFAULT_LOCATION = "부산";
const KMA_ENDPOINT = "https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst";

async function fetchWeather(
  lat: number,
  lon: number
): Promise<{ data: DayWeather[]; isFallback: boolean }> {
  const apiKey = process.env.KMA_API_KEY;
  if (!apiKey) return { data: getFallbackData(), isFallback: true };

  const { nx, ny } = latLonToGrid(lat, lon);
  const { base_date, base_time } = getBaseDateTime();

  const params = new URLSearchParams({
    serviceKey: apiKey,
    pageNo: "1",
    numOfRows: "1000",
    dataType: "JSON",
    base_date,
    base_time,
    nx: String(nx),
    ny: String(ny),
  });

  try {
    const res = await fetch(`${KMA_ENDPOINT}?${params.toString()}`, {
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      console.error("KMA API HTTP error:", res.status);
      return { data: getFallbackData(), isFallback: true };
    }

    const json = await res.json();
    const items = json?.response?.body?.items?.item;

    if (!Array.isArray(items) || items.length === 0) {
      return { data: getFallbackData(), isFallback: true };
    }

    const data = parseKMAResponse(items);
    return data.length > 0
      ? { data, isFallback: false }
      : { data: getFallbackData(), isFallback: true };
  } catch (err) {
    console.error("Weather fetch error:", err);
    return { data: getFallbackData(), isFallback: true };
  }
}

export default async function HomePage() {
  const { data, isFallback } = await fetchWeather(DEFAULT_LAT, DEFAULT_LON);

  return (
    <WeatherScene
      days={data}
      locationName={DEFAULT_LOCATION}
      isFallback={isFallback}
    />
  );
}
