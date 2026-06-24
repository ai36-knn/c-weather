// KMA (Korea Meteorological Administration) API utilities
// Lambert Conformal Conic projection: lat/lon → grid (nx, ny)

const RE = 6371.00877;
const GRID = 5.0;
const SLAT1 = 30.0;
const SLAT2 = 60.0;
const OLON = 126.0;
const OLAT = 38.0;
const XO = 43;
const YO = 136;
const DEGRAD = Math.PI / 180.0;

export function latLonToGrid(lat: number, lon: number): { nx: number; ny: number } {
  const re = RE / GRID;
  const slat1 = SLAT1 * DEGRAD;
  const slat2 = SLAT2 * DEGRAD;
  const olon = OLON * DEGRAD;
  const olat = OLAT * DEGRAD;

  let sn = Math.tan(Math.PI * 0.25 + slat2 * 0.5) / Math.tan(Math.PI * 0.25 + slat1 * 0.5);
  sn = Math.log(Math.cos(slat1) / Math.cos(slat2)) / Math.log(sn);
  let sf = Math.tan(Math.PI * 0.25 + slat1 * 0.5);
  sf = (Math.pow(sf, sn) * Math.cos(slat1)) / sn;
  let ro = Math.tan(Math.PI * 0.25 + olat * 0.5);
  ro = (re * sf) / Math.pow(ro, sn);

  const ra = Math.tan(Math.PI * 0.25 + lat * DEGRAD * 0.5);
  const r = (re * sf) / Math.pow(ra, sn);
  let theta = lon * DEGRAD - olon;
  if (theta > Math.PI) theta -= 2.0 * Math.PI;
  if (theta < -Math.PI) theta += 2.0 * Math.PI;
  theta *= sn;

  const nx = Math.floor(r * Math.sin(theta) + XO + 0.5);
  const ny = Math.floor(ro - r * Math.cos(theta) + YO + 0.5);
  return { nx, ny };
}

// Get the most recent valid base_time for getVilageFcst
// Base times: 0200, 0500, 0800, 1100, 1400, 1700, 2000, 2300
// Data released ~10 min after base_time
export function getBaseDateTime(): { base_date: string; base_time: string } {
  const now = new Date();
  // Work in KST (UTC+9)
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const h = kst.getUTCHours();
  const m = kst.getUTCMinutes();
  const totalMin = h * 60 + m;

  // Times in minutes from midnight, with 10-min release delay
  const baseTimes = [
    { time: "2300", minFrom: 23 * 60 + 10 },
    { time: "2000", minFrom: 20 * 60 + 10 },
    { time: "1700", minFrom: 17 * 60 + 10 },
    { time: "1400", minFrom: 14 * 60 + 10 },
    { time: "1100", minFrom: 11 * 60 + 10 },
    { time: "0800", minFrom: 8 * 60 + 10 },
    { time: "0500", minFrom: 5 * 60 + 10 },
    { time: "0200", minFrom: 2 * 60 + 10 },
  ];

  let selectedTime = "2300";
  let dateOffset = 0;

  for (const bt of baseTimes) {
    if (totalMin >= bt.minFrom) {
      selectedTime = bt.time;
      break;
    }
  }

  // If before 02:10, use yesterday's 23:00
  if (totalMin < 2 * 60 + 10) {
    dateOffset = -1;
    selectedTime = "2300";
  }

  const targetDate = new Date(kst);
  targetDate.setUTCDate(targetDate.getUTCDate() + dateOffset);
  const yyyy = targetDate.getUTCFullYear();
  const mm = String(targetDate.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(targetDate.getUTCDate()).padStart(2, "0");

  return { base_date: `${yyyy}${mm}${dd}`, base_time: selectedTime };
}

export interface DayWeather {
  date: string;       // YYYYMMDD
  dayLabel: string;   // 오늘/내일/월/화/수/목/금/토/일
  icon: string;       // emoji
  condition: string;  // 맑음/구름/흐림/비/눈
  tempMax: number;
  tempMin: number;
  pty: number;        // precipitation type (0=없음)
  sky: number;        // sky condition
}

interface KMAItem {
  category: string;
  fcstDate: string;
  fcstTime: string;
  fcstValue: string;
}

const DAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];

function getWeatherIcon(pty: number, sky: number): { icon: string; condition: string } {
  if (pty === 3) return { icon: "❄️", condition: "눈" };
  if (pty === 2) return { icon: "🌨️", condition: "비/눈" };
  if (pty === 1 || pty === 4) return { icon: "🌧️", condition: "비" };
  if (sky === 4) return { icon: "☁️", condition: "흐림" };
  if (sky === 3) return { icon: "⛅", condition: "구름" };
  return { icon: "☀️", condition: "맑음" };
}

export function parseKMAResponse(items: KMAItem[]): DayWeather[] {
  const byDate: Record<string, {
    tmx?: number;
    tmn?: number;
    tmpList: number[];
    skyList: number[];
    ptyList: number[];
  }> = {};

  for (const item of items) {
    const d = item.fcstDate;
    if (!byDate[d]) byDate[d] = { tmpList: [], skyList: [], ptyList: [] };
    const val = parseFloat(item.fcstValue);
    if (item.category === "TMX") byDate[d].tmx = val;
    else if (item.category === "TMN") byDate[d].tmn = val;
    else if (item.category === "TMP") byDate[d].tmpList.push(val);
    else if (item.category === "SKY") byDate[d].skyList.push(val);
    else if (item.category === "PTY") byDate[d].ptyList.push(val);
  }

  const todayKST = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const todayStr = `${todayKST.getUTCFullYear()}${String(todayKST.getUTCMonth() + 1).padStart(2, "0")}${String(todayKST.getUTCDate()).padStart(2, "0")}`;

  const sortedDates = Object.keys(byDate).sort();
  const result: DayWeather[] = [];

  for (const date of sortedDates) {
    const d = byDate[date];

    // Use TMX/TMN if present; otherwise derive from hourly TMP values.
    // Require at least 4 TMP intervals to use TMP-derived values (partial days are unreliable).
    const hasSufficientTmp = d.tmpList.length >= 4;
    const tempMax = d.tmx ?? (hasSufficientTmp ? Math.max(...d.tmpList) : undefined);
    const tempMin = d.tmn ?? (hasSufficientTmp ? Math.min(...d.tmpList) : undefined);

    // Skip days with insufficient data
    if (tempMax === undefined || tempMin === undefined) continue;

    const ptyNonZero = d.ptyList.filter((v) => v > 0);
    const dominantPty = ptyNonZero.length > 0
      ? (ptyNonZero.sort((a, b) =>
          ptyNonZero.filter(v => v === b).length - ptyNonZero.filter(v => v === a).length
        )[0])
      : 0;

    const skyAvg = d.skyList.length > 0
      ? d.skyList.reduce((a, b) => a + b, 0) / d.skyList.length
      : 1;
    const dominantSky = skyAvg > 3.5 ? 4 : skyAvg > 2 ? 3 : 1;

    const { icon, condition } = getWeatherIcon(dominantPty, dominantSky);

    const dateObj = new Date(
      parseInt(date.slice(0, 4)),
      parseInt(date.slice(4, 6)) - 1,
      parseInt(date.slice(6, 8))
    );
    const dayOfWeek = DAY_LABELS[dateObj.getDay()];

    let dayLabel: string;
    const diff = Math.round(
      (dateObj.getTime() - new Date(parseInt(todayStr.slice(0, 4)), parseInt(todayStr.slice(4, 6)) - 1, parseInt(todayStr.slice(6, 8))).getTime())
      / (1000 * 60 * 60 * 24)
    );
    if (diff === 0) dayLabel = "오늘";
    else if (diff === 1) dayLabel = "내일";
    else dayLabel = dayOfWeek;

    result.push({
      date,
      dayLabel,
      icon,
      condition,
      tempMax: Math.round(tempMax),
      tempMin: Math.round(tempMin),
      pty: dominantPty,
      sky: dominantSky,
    });
  }

  return result.slice(0, 5);
}

// Fallback example data when API is unavailable
export function getFallbackData(): DayWeather[] {
  const todayKST = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const days: DayWeather[] = [];
  const labels = ["오늘", "내일", "수", "목", "금"];
  const icons = ["☀️", "⛅", "🌧️", "☁️", "☀️"];
  const conditions = ["맑음", "구름", "비", "흐림", "맑음"];
  const maxTemps = [28, 25, 22, 20, 26];
  const minTemps = [18, 16, 15, 13, 17];

  for (let i = 0; i < 5; i++) {
    const d = new Date(todayKST);
    d.setUTCDate(d.getUTCDate() + i);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    days.push({
      date: `${yyyy}${mm}${dd}`,
      dayLabel: labels[i],
      icon: icons[i],
      condition: conditions[i],
      tempMax: maxTemps[i],
      tempMin: minTemps[i],
      pty: i === 2 ? 1 : 0,
      sky: [1, 3, 1, 4, 1][i],
    });
  }
  return days;
}
