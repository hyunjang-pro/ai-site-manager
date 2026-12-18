// 무료·무인증 날씨 (Open-Meteo). 실패하면 조용히 넘어가고 앱은 계속 동작한다.
import { REGIONS } from './constants.js';
import { korMonthDay } from './date.js';

const COORDS = {
  안동: { lat: 36.5684, lon: 128.7294 },
  포항: { lat: 36.019, lon: 129.3435 },
  구미: { lat: 36.1195, lon: 128.3446 },
  대구: { lat: 35.8714, lon: 128.6014 },
  경주: { lat: 35.8562, lon: 129.2247 },
  김천: { lat: 36.1398, lon: 128.1136 },
  영주: { lat: 36.8055, lon: 128.6239 },
  영천: { lat: 35.9733, lon: 128.9386 },
  상주: { lat: 36.4109, lon: 128.1591 },
  문경: { lat: 36.5866, lon: 128.1866 },
  경산: { lat: 35.8251, lon: 128.7414 },
  칠곡: { lat: 35.9955, lon: 128.4016 },
  성주: { lat: 35.9192, lon: 128.2831 },
  예천: { lat: 36.6576, lon: 128.4534 },
  봉화: { lat: 36.8931, lon: 128.7324 },
  울진: { lat: 36.9931, lon: 129.4004 },
  의성: { lat: 36.3526, lon: 128.6971 },
  청송: { lat: 36.4362, lon: 129.0571 },
  영덕: { lat: 36.4151, lon: 129.3654 },
  청도: { lat: 35.6473, lon: 128.7341 },
  고령: { lat: 35.7262, lon: 128.2628 },
  기타: { lat: 36.5684, lon: 128.7294 },
};

// 경북 기본값은 안동
export function coordsFor(region) {
  return COORDS[region] || COORDS.안동;
}

const cache = new Map();
// 라운드163: 캐시가 영원히 살아 앱을 며칠 켜 두면 옛 예보를 오늘 예보처럼
// 보여줬다. 1시간이 지나면 다시 불러온다.
const CACHE_TTL_MS = 60 * 60 * 1000;

function emojiFor(code) {
  if (code === 0) return '☀️';
  if (code <= 3) return '⛅';
  if (code === 45 || code === 48) return '🌫️';
  if (code >= 51 && code <= 67) return '🌦️';
  if (code >= 71 && code <= 77) return '🌨️';
  if (code >= 80 && code <= 82) return '🌧️';
  if (code >= 85 && code <= 86) return '🌨️';
  if (code >= 95) return '⛈️';
  return '🌤️';
}

const dayLabel = (iso, idx) => {
  if (idx === 0) return '오늘';
  if (idx === 1) return '내일';
  const md = korMonthDay(iso);
  return md === iso ? String(iso).slice(5) : md;
};

export async function fetchWeather(region, { days = 4 } = {}) {
  // 모르는 지역은 안동 좌표로 조회하므로 표시도 '안동 기준'으로 정직하게 적는다
  const regionKey = REGIONS.includes(region) ? region : '안동 기준';
  const key = `${regionKey}:${days}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.result;

  const { lat, lon } = coordsFor(region);
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=Asia%2FSeoul&forecast_days=${Math.min(16, Math.max(1, days))}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`http_${res.status}`);
    const json = await res.json();
    const daily = json?.daily;
    if (!daily?.time?.length) throw new Error('no_data');

    // 라운드234: 빠진 값을 NaN℃·비 0%로 지어내지 않는다. 기온이 없는 날은
    // 빼고, 비 확률이 없으면 null로 둬 화면이 '확인 안 됨'으로 적게 한다.
    const numOrNull = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);
    const list = daily.time
      .map((date, i) => ({
        date,
        label: dayLabel(date, i),
        code: daily.weather_code?.[i],
        emoji: typeof daily.weather_code?.[i] === 'number' ? emojiFor(daily.weather_code[i]) : '❔',
        tMax: numOrNull(daily.temperature_2m_max?.[i]),
        tMin: numOrNull(daily.temperature_2m_min?.[i]),
        pop: numOrNull(daily.precipitation_probability_max?.[i]),
      }))
      .filter((d) => d.tMax !== null && d.tMin !== null);
    if (!list.length) throw new Error('no_data');

    const rainy = list.filter((d) => d.pop !== null && d.pop >= 50);
    const cold = list.filter((d) => d.tMin <= 0);
    // 라운드163: 폭염(33℃ 이상) 경고가 없어 여름 철거 열사병 주의가 안 떴다
    const hot = list.filter((d) => d.tMax >= 33);
    let alert = null;
    if (rainy.length || cold.length || hot.length) {
      const parts = [];
      if (rainy.length) parts.push(`비 올 확률 ${Math.max(...rainy.map((d) => d.pop))}%`);
      if (cold.length) parts.push(`최저 ${Math.min(...cold.map((d) => d.tMin))}℃`);
      if (hot.length) parts.push(`최고 ${Math.max(...hot.map((d) => d.tMax))}℃ 폭염`);
      alert = {
        tone: rainy.length || hot.length ? 'warn' : 'bad',
        text: `날씨 주의(${parts.join(' · ')}): 사다리차·폐기물 상차·양생 일정과 폭염 시간대 작업 조정`,
      };
    }

    const result = { ok: true, region: regionKey, list, alert, fetchedAt: new Date().toISOString() };
    cache.set(key, { at: Date.now(), result });
    return result;
  } catch (e) {
    // 실패는 조용히 넘긴다 (앱 동작에 영향 없음)
    return { ok: false, region: regionKey, list: [], alert: null };
  } finally {
    clearTimeout(timer);
  }
}

// 예보 범위(16일)를 벗어난 시공일은 계절·기온 기준으로 주의사항을 안내한다.
export function seasonalNote(month) {
  // 깨진 날짜(month 0·13)가 겨울 안내로 둔갑하지 않게 한다 (라운드163)
  if (!(month >= 1 && month <= 12)) return { label: '계절 확인 필요', lines: ['시공 날짜를 확인한 뒤 계절 주의사항을 보세요.'] };
  if (month === 12 || month <= 2) {
    return {
      label: '겨울철 시공',
      lines: [
        '일 최저 -8~2℃ — 방수·타일·미장 굳히기(양생)이 늦어 1~2일 더 잡으세요.',
        '오전 결빙: 사다리차·외부 작업은 10시 이후가 안전합니다.',
        '난방이 없는 현장은 온풍기·부직포 보온이 필요합니다.',
      ],
    };
  }
  if (month >= 3 && month <= 5) {
    return {
      label: '봄철 시공',
      lines: ['일교차가 큽니다 — 도배·방수 건조 시간을 넉넉히 잡으세요.', '황사·미세먼지가 심한 날은 환기 대신 공기청정기를 쓰세요.'],
    };
  }
  if (month >= 6 && month <= 8) {
    return {
      label: '여름철 시공',
      lines: ['장마·집중호우 — 방수는 비가 그친 뒤 2일 이상 건조 후 시공하세요.', '폭염: 오후 2~4시 철거 작업은 열사병 위험이 큽니다.'],
    };
  }
  return {
    label: '가을철 시공',
    lines: ['일 최저 2~12℃ — 방수·타일 굳히기(양생)에는 문제없는 편입니다.', '11월 하순부터는 오전 결빙과 난방 필요 여부를 확인하세요.'],
  };
}
