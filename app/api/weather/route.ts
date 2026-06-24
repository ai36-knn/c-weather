import { NextRequest, NextResponse } from "next/server";
import { latLonToGrid, getBaseDateTime, parseKMAResponse, getFallbackData } from "@/lib/kma";

const KMA_ENDPOINT = "https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lat = parseFloat(searchParams.get("lat") ?? "37.5665");
  const lon = parseFloat(searchParams.get("lon") ?? "126.9780");

  const apiKey = process.env.KMA_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ data: getFallbackData(), source: "fallback" });
  }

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
    });

    if (!res.ok) {
      console.error("KMA API error:", res.status);
      return NextResponse.json({ data: getFallbackData(), source: "fallback" });
    }

    const json = await res.json();
    const items = json?.response?.body?.items?.item;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ data: getFallbackData(), source: "fallback" });
    }

    const data = parseKMAResponse(items);

    if (data.length === 0) {
      return NextResponse.json({ data: getFallbackData(), source: "fallback" });
    }

    return NextResponse.json({ data, source: "api", nx, ny, base_date, base_time });
  } catch (err) {
    console.error("Weather fetch failed:", err);
    return NextResponse.json({ data: getFallbackData(), source: "fallback" });
  }
}
