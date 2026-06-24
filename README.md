# 날씨 요일 카드

기상청 단기예보 API 기반 **주간 날씨 카드** 웹앱.  
카드 등장 애니메이션과 **Remotion** 기반 MP4 영상 내보내기를 지원합니다.

![날씨 카드 미리보기](public/preview.gif)

---

## 기능

| 기능 | 설명 |
|---|---|
| **주간 날씨 카드** | 오늘부터 최대 5일 · 요일 / 날씨 아이콘 / 최고·최저 기온 / 기온 막대 |
| **입장 애니메이션** | 카드 순서대로 떠오르며 기온 막대 채움 (Framer Motion 스프링) |
| **다시 재생** | 버튼 클릭으로 애니메이션 재생 |
| **MP4 내보내기** | Remotion 서버사이드 렌더링 → HD / FHD 선택 |
| **기상청 API 연동** | `getVilageFcst` 단기예보 · Lambert 격자 좌표 자동 변환 |
| **API 키 보호** | Next.js API 라우트로 키를 서버에서만 사용 |
| **폴백 데이터** | API 실패 시 예시 데이터로 그대로 동작 |

---

## 시작하기

### 1. 설치

```bash
git clone https://github.com/ai36-knn/c-weather.git
cd c-weather
npm install
```

### 2. 환경 변수 설정

`.env.local` 파일을 만들고 기상청 API 인증키를 입력하세요.

```
KMA_API_KEY=your_api_key_here
```

> [공공데이터포털](https://www.data.go.kr) → 기상청 단기예보 조회서비스 신청

### 3. 개발 서버 실행

```bash
npm run dev
# → http://localhost:3000
```

### 4. 위치 변경

`app/page.tsx`에서 기본 위치를 수정합니다.

```ts
const DEFAULT_LAT = 35.1796;   // 위도
const DEFAULT_LON = 129.0756;  // 경도
const DEFAULT_LOCATION = "부산";
```

---

## MP4 영상 내보내기

### 웹 UI에서 내보내기

브라우저에서 **MP4 내보내기** 버튼 클릭 → 해상도 · fps 선택 → Remotion으로 렌더링

> 최초 1회는 번들링으로 30–60초 소요됩니다.

### CLI로 내보내기

```bash
# Remotion Studio (프레임별 미리보기)
npm run studio

# HD 렌더링 (1280×720)
npm run render:hd

# FHD 렌더링 (1920×1080)
npm run render:fhd

# 미리보기 GIF 생성
npm run gif
```

---

## 기술 스택

| 분류 | 기술 |
|---|---|
| 프레임워크 | Next.js 15 (App Router) |
| UI / 애니메이션 | Tailwind CSS v4, Framer Motion (motion/react) |
| 영상 | Remotion 4 (`@remotion/renderer`, `@remotion/bundler`) |
| 날씨 API | 기상청 단기예보 `getVilageFcst` |
| GIF 생성 | `@napi-rs/canvas` + `gifenc` |

---

## 프로젝트 구조

```
├── app/
│   ├── page.tsx              # 서버 컴포넌트 (날씨 데이터 fetch)
│   └── api/
│       ├── weather/route.ts  # KMA API 프록시
│       └── render/route.ts   # Remotion 서버사이드 렌더링
├── components/
│   ├── WeatherScene.tsx      # 메인 씬 (애니메이션 루프)
│   ├── WeatherCard.tsx       # 날씨 카드 컴포넌트
│   └── ExportModal.tsx       # MP4 내보내기 모달
├── lib/
│   ├── kma.ts               # 격자 변환 / 응답 파싱
│   └── canvasRenderer.ts    # GIF 생성용 캔버스 렌더러
├── remotion/
│   ├── index.ts             # registerRoot 진입점
│   ├── Root.tsx             # Composition 등록 (HD / FHD)
│   ├── WeatherVideo.tsx     # 메인 영상 씬
│   └── WeatherCardComp.tsx  # 카드 컴포넌트 (Remotion용)
└── scripts/
    └── generate-gif.ts      # 미리보기 GIF 생성 스크립트
```

---

## 라이선스

MIT
