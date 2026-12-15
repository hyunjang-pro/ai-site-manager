// 라운드3~4 회귀: 줄 편집·추가작업·합의잠금·공정 간섭·입금기록
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { processPlan, checkParallel, spaceWarning } from '../src/lib/process.js';
import { clientQuoteMessage } from '../src/lib/docs.js';
const errors=[]; const ok=(n,c,d='')=>{if(!c)errors.push(`${n} ${d}`)};
const base=composeCase({trade:'demolition',patch:{sizeValue:'24',sizeUnit:'평',notes:'아파트 전체 철거'}});
const calc0=computeEstimate(base);
const labor=calc0.items.find(i=>i.id==='labor');
ok('안정 키 존재', !!labor.key, labor.key);
// 줄 편집: 인원×일수×일당
const edited=computeEstimate({...base,lineEdits:{[labor.key]:{kind:'labor',people:2,days:2,wage:22,engineAmountMan:labor.engineAmount}}});
const editedLabor=edited.items.find(i=>i.key===labor.key);
ok('줄 편집 금액', editedLabor.amount===88 && editedLabor.edited, `${editedLabor.amount}`);
ok('줄 편집 총액 반영', edited.totalDirectCost!==calc0.totalDirectCost, `${calc0.totalDirectCost}→${edited.totalDirectCost}`);
// 수량×단가
const qty=computeEstimate({...base,lineEdits:{[labor.key]:{kind:'qty',qty:10,unit:5,engineAmountMan:labor.engineAmount}}});
ok('수량×단가 편집', qty.items.find(i=>i.key===labor.key).amount===50);
// 추가 작업 + 합의 전 표시 + 손님 문서 내부어 없음
const extra=computeEstimate({...base,extraLines:[{id:'x1',name:'배관 교체',clientName:'배관 교체',axis:'labor',kind:'amount',amount:40,agreed:false}]});
ok('합의 전 추가작업은 원가·고객가 제외', extra.totalDirectCost===calc0.totalDirectCost && extra.clientPrice===calc0.clientPrice, `${calc0.totalDirectCost}→${extra.totalDirectCost} ${calc0.clientPrice}→${extra.clientPrice}`);
ok('추가 작업 합의 전', extra.items.find(i=>i.isExtraLine)?.agreed===false);
const extraAgreed=computeEstimate({...base,calledPrice:400,extraLines:[{id:'x1',name:'배관 교체',clientName:'배관 교체',axis:'labor',kind:'amount',amount:40,agreed:true}]});
ok('합의 추가작업 고객가 가산', extraAgreed.clientPrice===440 && extraAgreed.totalDirectCost>=calc0.totalDirectCost+40, `${extraAgreed.clientPrice}`);
const paidBase=computeEstimate({...base,paidAmount:330,paymentsLog:[{date:'2026-12-15',amount:10,memo:'잔금'}]});
ok('입금 첫 기록이 기존 받은 돈 안 지움', paidBase.paid===340, `${paidBase.paid}`);
// 합의금액 잠금: 원가 편집해도 고객가 고정, 순익만 변동
const locked0=computeEstimate({...base,calledPrice:400});
const locked1=computeEstimate({...base,calledPrice:400,lineEdits:{[labor.key]:{kind:'amount',amount:200,engineAmountMan:labor.engineAmount}}});
ok('합의금액 잠금', locked1.clientPrice===400 && locked1.netProfit!==locked0.netProfit, `${locked1.clientPrice} ${locked0.netProfit}→${locked1.netProfit}`);
// 작업일수 대기형
const wait=computeEstimate({...base,scheduleEdit:{days:5,mode:'wait'}});
ok('대기형 일수', wait.workDays===5 && wait.totalDirectCost===calc0.totalDirectCost, `${wait.workDays} ${wait.totalDirectCost}`);
// 입금 기록
const paid=computeEstimate({...base,paymentsLog:[{date:'2026-12-15',amount:100,memo:'계약금'},{date:'2026-12-20',amount:50,memo:'중도금'}]});
ok('입금 합계', paid.paid===150 && paid.remaining===Math.max(0,paid.finalPrice-150), `${paid.paid}`);
// 공정: 욕실 담수 달력일 > 작업일, 간섭 판정
const bath=composeCase({trade:'bathroom',patch:{sizeValue:'1',sizeUnit:'칸',notes:'욕실 올수리'}});
const plan=processPlan(bath,computeEstimate(bath));
ok('욕실 담수 대기 반영', plan.cureDays>=2 && plan.calendarDays===plan.workDays+plan.cureDays, JSON.stringify(plan));
ok('방수-타일 금지', checkParallel('waterproof','tile').level==='forbidden');
ok('도배-바닥 주의', checkParallel('wallpaper','floor').level==='caution');
ok('욕실 공간 겹침', /겹칩니다/.test(spaceWarning('욕실',3)));
// 손님 문서 내부 노출 스캔
const msg=clientQuoteMessage({...base,extraLines:[{id:'x1',name:'배관 교체',clientName:'배관 교체',amount:40,agreed:true}]},extra);
ok('손님 문자 내부어 없음', !/원가|마진|순익|예비비|신호등/.test(msg), msg.slice(0,80));
console.log(`라운드3~4 검사 ${15}건 · 문제 ${errors.length}건`);
errors.forEach(e=>console.log('✗',e));
process.exit(errors.length?1:0);
