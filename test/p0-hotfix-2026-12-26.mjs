// P0 핫픽스 회귀 (2026-12-26): 남는 돈 상시 노출 제거 · 홈 보고서 이동 ·
// 차량 대수 단일 공식(정격 기준, 단가 동결) · 석면 unknown = 확인 필요.
import { readFileSync } from 'node:fs';
import { assessAsbestos } from '../src/lib/asbestos.js';
import { computeWaste, wasteVehicleCount, vehicleRealCost } from '../src/lib/waste.js';
import { defaultCrew } from '../src/lib/docs.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) throw new Error(`FAIL ${label}`); };

// 차량 공식: 정격 초과 전제 없음, 화면 간 동일
ok(wasteVehicleCount(6, 2.5) === 3, '6톤 2.5톤차 3대(엔진과 동일)');
ok(wasteVehicleCount(6, 1) === 6, '6톤 1톤차 6대');
ok(wasteVehicleCount(0, 1) === 1 && wasteVehicleCount(2.5, 2.5) === 1, '경계값');
const w = computeWaste({}, { sizeUnit: '톤', sizeValue: '6', trade: 'demolition' });
ok(w.vehicles[0].count === 6 && w.vehicles[1].count === 3, '답사 차량 대수 정격 기준');
const crew = defaultCrew('waste', { sizeValue: '6', sizeUnit: '톤' }, null);
ok(crew.find((r) => r.unit === '대').count === 6, '문서 차량 대수 정격 기준(1톤차)');
const crewBig = defaultCrew('waste', { sizeValue: '10', sizeUnit: '톤' }, null);
ok(crewBig.find((r) => r.unit === '대').count === 4, '문서 차량 대수 정격 기준(2.5톤차)');
// 단가 동결: 실비 단가 그대로
const real = vehicleRealCost({}, w, null);
ok(real.oneTon === Math.round(6 * 42.5) && real.twoHalf === 3 * 75, '차량 단가 동결');

// 석면 unknown: 하나라도 모르면 확인 필요, 의심 없음 금지
const only2005 = assessAsbestos({ builtYear: '2005' });
ok(only2005.unknown === true && only2005.suspected === false, '2005만 입력 시 unknown');
ok(only2005.summary.includes('확인 필요') && !only2005.summary.includes('의심 조건은 없습니다'), '2005만 입력 시 거짓 안심 없음');
ok(only2005.missing.includes('천장재') && only2005.missing.includes('지붕재'), '모르는 항목 나열');
ok(assessAsbestos({ builtYear: '2020', ceiling: 'gypsum', roof: 'tile', insulation: 'no' }).unknown === false, '전부 확인 시 판정 가능');
ok(assessAsbestos({ builtYear: '2020', ceiling: 'gypsum', roof: 'tile' }).unknown === true, '보온재 모르면 unknown');
ok(assessAsbestos({ builtYear: '1996', ceiling: 'tex', roof: 'tile', insulation: 'no' }).suspected === true, '의심 판정 유지');

// 화면 노출: 상단·홈 카드에 남는 돈 금액 없음, 보고서 카드는 목록 뒤
const ws = readFileSync(new URL('../src/components/Workspace.jsx', import.meta.url), 'utf8');
ok(!ws.includes("남는 돈{' '}"), '상단 요약 남는 돈 금액 제거');
const home = readFileSync(new URL('../src/components/HomeScreen.jsx', import.meta.url), 'utf8');
ok(!home.includes('남는 돈 (넉넉히 잡아도)'), '홈 카드 남는 돈 제거');
ok(home.indexOf('끝난 현장 실측') > home.indexOf('관공서 일감 입구'), '보고서 카드가 목록 뒤로 이동');
ok(home.indexOf('실측 적기') < home.indexOf('관공서 일감 입구'), '실측 적기 한 줄은 홈 유지');

console.log(`p0-hotfix ${n} checks PASS`);
