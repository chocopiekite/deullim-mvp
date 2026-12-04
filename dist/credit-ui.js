'use strict';
const credits=DeullimCredits,{plan}=credits;let creditStorage;try{creditStorage=localStorage;}catch{creditStorage={getItem(){return null;},setItem(){}};}const wallet=new credits.Wallet(creditStorage);
let currentVideoKey=null,currentExample=false,exampleAuto=false,exampleComparePending=false,quoteOpen=false,pendingCheck=null,pendingRepair=null,pendingSound=null,dialogueCovered=false,soundCovered=false;
const exampleCompare=element('div',undefined,'example-quick-compare');exampleCompare.id='example-quick-compare';exampleCompare.hidden=true;exampleCompare.innerHTML='<span>지적해 주신 구간 바로 비교</span><button id="example-before17" class="secondary">17초 원본 듣기</button><button id="example-after17" class="secondary">17초 클리닝 듣기</button>';preview.querySelector('.ab').after(exampleCompare);for(const [id,mode]of [['example-before17','before'],['example-after17','clean']])$(id).onclick=async()=>{setMode(mode);seek(16.7);await play();rangeEnd=Math.min(duration(),19);};
const autoPlacement=element('section',undefined,'auto-placement');autoPlacement.id='auto-placement';autoPlacement.innerHTML='<div><strong>장면에 필요한 소리도 채워볼까요?</strong><p>영상을 분석해 발소리·문 열기 같은 행동을 찾고, 맞는 효과음을 타임라인에 배치해요.</p></div><button id="auto-place" class="primary">영상 분석해 효과음 자동 배치</button><button id="auto-place-cancel" class="secondary" hidden>분석 취소</button><p id="auto-place-status" role="status" aria-live="polite">시작 전에 외부 AI 전송과 체험 크레딧을 확인해요. 실제 결제는 없어요.</p>';
preview.querySelector('.ab').after(autoPlacement);
function refreshAutoPlacement(){const button=$('auto-place');button.disabled=busy||actionBusy||!raw||video.hidden;$('auto-place-cancel').hidden=!actionBusy;button.textContent=actionBusy?'영상 분석·효과음 배치 중…':actionEvents.some(e=>e.assetId)?'영상 다시 분석해 효과음 자동 배치':'영상 분석해 효과음 자동 배치';if(video.hidden&&raw)$('auto-place-status').textContent='행동 자동 배치에는 화면이 있는 영상이 필요해요. 소리 설명으로 직접 추가할 수 있어요.';}
$('auto-place').onclick=()=>{$('analyse-actions').click();};$('auto-place-cancel').onclick=()=>{$('cancel-actions').click();};
const originalSetBusy=setBusy;setBusy=function(v){originalSetBusy(v);refreshAutoPlacement();};
new MutationObserver(()=>{$('auto-place-status').textContent=$('action-status').textContent;refreshAutoPlacement();}).observe($('action-status'),{childList:true,subtree:true,characterData:true});
const billingNames={check:'사운드 점검',dialogue:'대사 클리닝·음량 보완',sound:'장면 효과음 보완'};
const notice=element('div',undefined,'pricing-preview-notice');notice.innerHTML='<span>크레딧 이용 방식 미리보기</span><span>체험 크레딧으로 동작하며 실제 결제는 발생하지 않아요.</span>';document.querySelector('header').after(notice);
const balanceButton=element('button',undefined,'balance-button');balanceButton.id='credit-balance';document.querySelector('header nav').prepend(balanceButton);
const packText=plan.packPriceWon.toLocaleString('ko-KR')+'원 · '+plan.packCredits+'크레딧';
const packValidity='구매일로부터 '+plan.packValidityYears+'년간 사용';
const maxFreeSeconds=plan.freeVideoSeconds;
const packVideos=Math.floor(plan.packCredits/credits.quote('dialogue',60).credits);
const pricing=element('section',undefined,'pricing-section');
pricing.id='pricing';
pricing.innerHTML=`
  <div class="pricing-heading">
    <h2>첫 영상은 보완 결과 다운로드까지 무료</h2>
    <p>${maxFreeSeconds}초 이하 첫 영상 1편은 사운드 점검과 대사 보완 결과 다운로드까지 무료예요.</p>
  </div>
  <div class="price-cards">
    <article>
      <h3>매월 ${plan.monthlyChecks}편 점검 무료</h3>
      <p>편당 ${maxFreeSeconds}초 이하. 남은 무료 점검은 다음 달로 이월되지 않아요.</p>
      <strong>${credits.rates.check} <small>크레딧 / 30초</small></strong>
      <b>월 무료 한도 이후 점검</b>
    </article>
    <article>
      <h3>대사 보완 결과 다운로드</h3>
      <p>점검 후 필요한 경우에 선택하세요. 장면 효과음 요금은 별도 확정 예정이에요.</p>
      <strong>${credits.rates.dialogue} <small>크레딧 / 30초</small></strong>
      <b>점검을 마친 영상에 추가 차감</b>
    </article>
    <article>
      <h3>추가 충전 ${packText}</h3>
      <p>점검을 마친 1분 영상 ${packVideos}편의 대사를 보완할 수 있어요.</p>
      <b>${packValidity}</b>
    </article>
  </div>
  <div class="cost-calculator">
    <div><h3>내 영상은 얼마나 들까요?</h3><p>30초 단위로 올림해요.</p></div>
    <label>영상 길이 <input id="pricing-seconds" type="number" min="1" max="1800" value="60"> 초</label>
    <div id="pricing-estimate" aria-live="polite"></div>
  </div>
  <p class="price-footnote">요금 가설을 체험하는 화면이에요. 예시 영상은 항상 무료이고, 실제 결제와 유료 충전은 아직 제공하지 않아요.</p>`;
document.querySelector('.intro').after(pricing);
const reportHome=element('section',undefined,'report-home');reportHome.id='report-home';reportHome.innerHTML='<div class="report-first-heading"><div><p class="eyebrow">UPLOAD CHECK</p><h2>업로드 전에, 소리부터 확인하세요.</h2><p id="check-receipt"></p></div><button id="save-check" class="secondary">점검 결과 받기</button></div><div id="report-cards"></div><div class="report-two-column"><div id="report-problems"></div><div id="report-listen"></div></div><div class="optional-heading"><span class="step-pill">필요한 경우에만</span><h2>부족한 부분만 보완할까요?</h2><p>점수가 괜찮다면 여기서 끝내도 돼요. 아래 기능은 별도로 선택해요.</p></div><div class="optional-services"><article><h3>대사를 더 듣기 편하게</h3><p>말끝·숨소리를 보호하면서 잡음을 줄이고 크기를 정돈해요.</p><div class="service-price" id="dialogue-quote"></div><button id="repair-start" class="primary">대사 보완 선택</button></article><article><h3>장면에 맞는 소리 더하기</h3><p>행동에 맞는 실제 효과음을 찾고 위치·음량을 직접 바꿔요.</p><div class="service-price" id="sound-quote"></div><button id="sound-start" class="secondary">효과음 보완 선택</button></article></div><p class="optional-note">한 번 완료한 보완은 이 영상에서 재조정·비교·다운로드해도 추가 차감하지 않아요.</p><p id="credit-receipt" role="status"></p>';
$('estimate-note').after(reportHome);$('report-cards').append($('score-grid'));$('report-problems').append(report);$('report-listen').append(preview);diagnostic.remove();$('score-overview').hidden=true;
const backReport=element('button','점검 결과로 돌아가기','secondary');backReport.id='back-report';toolbar.prepend(backReport);const editorLabel=element('span','선택한 보완 작업','editor-step-label');toolbar.prepend(editorLabel);
function enterReport(){reportHome.hidden=false;stage.hidden=true;document.body.dataset.creditView='report';$('report-listen').append(preview);cleanDetails.hidden=true;aiDetails.hidden=true;cutDetails.hidden=true;$('downloads').hidden=true;drawTimeline();drawWave();refreshAutoPlacement();}
function enterEditor(){reportHome.hidden=true;stage.hidden=false;document.body.dataset.creditView='editor';editorTop.prepend(preview);cleanDetails.hidden=false;aiDetails.hidden=false;cutDetails.hidden=false;if(wet||mixed)$('downloads').hidden=false;drawTimeline();drawWave();stage.scrollIntoView({behavior:'smooth',block:'start'});}
backReport.onclick=()=>{enterReport();reportHome.scrollIntoView({behavior:'smooth',block:'start'});};
const purchase=element('dialog',undefined,'credit-dialog');
purchase.id='credit-dialog';
purchase.innerHTML=`
  <div class="dialog-heading"><h2>내 크레딧</h2><button id="credit-close">닫기</button></div>
  <p id="wallet-total"></p>
  <p>월 무료 점검은 다음 달로 이월되지 않아요.</p>
  <h3>추가 충전 ${packText}</h3>
  <p>${packValidity}. 현재는 요금 미리보기예요.</p>
  <button class="primary" disabled>결제 연결 준비 중</button>
  <div class="trial-box"><strong>요금 흐름 체험하기</strong><p>실제 돈이 들지 않는 체험 잔액이에요.</p><button id="trial-topup" class="secondary">체험 100크레딧 추가</button></div>
  <h3>최근 체험 사용 내역</h3><div id="credit-history"></div>`;
document.body.append(purchase);
balanceButton.onclick=()=>{refreshCredits();purchase.showModal();};
$('credit-close').onclick=()=>purchase.close();
$('trial-topup').onclick=()=>{wallet.topUp();refreshCredits();};

function freeCreditLabel(q){
  if(q.example)return '무료 예시 체험';
  if(q.allowance==='firstVideo')return '첫 영상 무료 · 점검과 대사 보완 결과 다운로드 포함';
  if(q.allowance==='monthly')return '월 무료 점검';
  return '이 영상은 보완 완료 · 추가 차감 없음';
}

function dialogueQuote(){
  const firstVideo=wallet.hasFreeDialogue(currentVideoKey);
  return {
    ...credits.quote('dialogue',duration(),currentExample||dialogueCovered||firstVideo),
    example:currentExample,
    allowance:firstVideo?'firstVideo':undefined,
    videoKey:currentVideoKey,
  };
}
const quoteDialog=element('dialog',undefined,'quote-dialog');quoteDialog.id='quote-dialog';quoteDialog.innerHTML='<div class="dialog-heading"><h2 id="quote-title">실행 전에 확인해 주세요.</h2><button id="quote-close">닫기</button></div><p id="quote-file"></p><div class="quote-breakdown" id="quote-breakdown"></div><p id="quote-note"></p><div class="quote-buttons"><button id="quote-cancel" class="secondary">돌아가기</button><button id="quote-confirm" class="primary">시작</button></div><p class="small-note">체험 크레딧 미리보기 · 실제 결제 없음. 처리에 실패하거나 취소하면 차감하지 않아요.</p>';document.body.append(quoteDialog);
function refreshCredits(){balanceButton.textContent='체험 '+wallet.state.balance+' C';$('wallet-total').textContent='체험 잔액 '+wallet.state.balance+' 크레딧 · '+'이번 달 무료 점검 '+wallet.monthlyRemaining+'/'+plan.monthlyChecks+'편 남음'+(wallet.state.firstVideo?'':' · 첫 영상 체험 가능');const list=$('credit-history');list.replaceChildren();for(const e of [...wallet.state.entries].reverse().slice(0,8)){list.append(element('p',billingNames[e.kind]+' · '+Math.round(e.seconds)+'초 · '+(e.credits?'-'+e.credits+' C':'무료')));}if(!list.children.length)list.append(element('p','아직 사용 내역이 없어요.'));if(raw){const dq=dialogueQuote(),sq=credits.quote('sound',duration(),currentExample||soundCovered);$('dialogue-quote').textContent=dq.credits?dq.credits+' 크레딧 · '+dq.units+' × '+dq.rate+' C':freeCreditLabel(dq);$('sound-quote').textContent=sq.credits?sq.credits+' 크레딧 · '+sq.units+' × '+sq.rate+' C (체험)':currentExample?'예시 무료 체험':'이 영상은 보완 완료 · 추가 차감 없음';$('repair-start').textContent=currentExample&&dialogueCovered?'위에서 원본·클리닝 비교':'대사 보완'+(dialogueCovered?'·비교 다시 열기':' 선택');$('sound-start').textContent=soundCovered?'효과음 편집 다시 열기':'영상 분석해 효과음 자동 배치';}}
function confirmCredits(q,file){if(quoteOpen)return Promise.resolve(false);quoteOpen=true;return new Promise(resolve=>{let settled=false;const finish=value=>{if(settled)return;settled=true;quoteOpen=false;quoteDialog.close();resolve(value);};$('quote-title').textContent=q.kind==='check'?'사운드 점검을 시작할까요?':'선택한 보완만 진행할까요?';$('quote-file').textContent=file+' · '+q.seconds.toFixed(1)+'초';$('quote-breakdown').textContent=(q.free?freeCreditLabel(q):q.units+'개 시간 구간 × '+q.rate+' C')+' = '+q.credits+' 크레딧';$('quote-note').textContent=q.kind==='check'?q.allowance==='firstVideo'?'점검 후 대사 보완 결과 다운로드까지 무료로 이용할 수 있어요.':'점수와 문제 구간을 확인한 뒤 필요한 보완을 선택할 수 있어요.':q.kind==='sound'?'영상과 소리가 TwelveLabs로 전송되어 행동·재질·시점을 분석하고, Freesound의 CC0 음원을 추천·배치해요. 이미 들리는 소리와 불확실한 후보는 자동으로 켜지 않아요. 완료 후 재조정·다운로드에는 추가 차감하지 않아요.':'완료한 뒤 같은 영상에서 재조정·비교·다운로드할 때는 더 차감하지 않아요.';const enough=wallet.state.balance>=q.credits;$('quote-confirm').textContent=enough?(q.credits?q.credits+' 크레딧으로 '+(q.kind==='check'?'점검':'보완')+' 시작':'무료로 시작'):'체험 크레딧이 부족해요';$('quote-confirm').disabled=!enough;$('quote-confirm').onclick=()=>finish(true);$('quote-close').onclick=$('quote-cancel').onclick=()=>finish(false);quoteDialog.oncancel=e=>{e.preventDefault();finish(false);};quoteDialog.showModal();});}
function settle(pending){if(!pending||pending.example)return;wallet.settle(pending.id,pending.q);refreshCredits();$('credit-receipt').textContent=(pending.q.credits?pending.q.credits+' 체험 크레딧 사용':freeCreditLabel(pending.q))+' · 남은 체험 '+wallet.state.balance+' C';}
const originalLoad=load;load=async function(file,demo=false){if(busy||quoteOpen)return;const example=demo||/^(Wikitongues_한국어_실제영상|문열기_검증예시|문열기_무음_예시|들림_예시영상|문과_유리잔_싱크편집_예시)\.mp4$/.test(file.name);if(example){currentVideoKey=null;exampleCompare.hidden=true;currentExample=true;dialogueCovered=false;soundCovered=false;pendingCheck=null;pendingRepair=null;exampleAuto=!/문열기|싱크편집/.test(file.name);exampleComparePending=false;if(exampleAuto){$('clean-model').value='natural';$('fix-noise').checked=true;$('fix-level').checked=true;$('fix-clicks').checked=true;$('clean-strength').value='95';$('strength-value').textContent='95%';}autoImproveFile='';return originalLoad(file,demo);}let seconds;try{const url=URL.createObjectURL(file),media=document.createElement(file.type.startsWith('audio/')?'audio':'video');try{seconds=await new Promise((resolve,reject)=>{media.onloadedmetadata=()=>resolve(media.duration);media.onerror=()=>reject(Error());media.src=url;});}finally{media.removeAttribute('src');media.load();URL.revokeObjectURL(url);}}catch{return originalLoad(file,demo);}if(!Number.isFinite(seconds)||seconds<=0||seconds>1800.1)return originalLoad(file,demo);if(busy||quoteOpen)return;const videoKey=file.type.startsWith('audio/')?null:JSON.stringify([file.name,file.size,file.lastModified]);const q=wallet.checkQuote(seconds,videoKey);if(!await confirmCredits(q,file.name))return;currentVideoKey=videoKey;exampleCompare.hidden=true;currentExample=false;exampleAuto=false;exampleComparePending=false;dialogueCovered=false;soundCovered=false;pendingRepair=null;pendingCheck={id:crypto.randomUUID(),q};return originalLoad(file,demo);};
const originalHandle=handle;handle=function(d){if(d.type==='analysed'){if(pendingCheck){settle(pendingCheck);$('check-receipt').textContent=pendingCheck.q.free?freeCreditLabel(pendingCheck.q):pendingCheck.q.credits+' 체험 크레딧으로 점검 완료 · 보완은 별도 선택이에요.';pendingCheck=null;}else $('check-receipt').textContent=currentExample?'무료 예시 점검 · 크레딧은 사용하지 않았어요.':'점검 완료';}if(d.type==='improved'){settle(pendingRepair);pendingRepair=null;dialogueCovered=true;}if(d.type==='error'){pendingCheck=null;pendingRepair=null;}originalHandle(d);if(d.type==='analysed'){$('download-wav').removeAttribute('aria-disabled');enterReport();refreshCredits();if(exampleAuto){exampleAuto=false;$('check-receipt').textContent='무료 예시 · 점검 후 보정본을 자동으로 준비하고 있어요.';originalImprove();}}if(d.type==='rendered'&&exampleComparePending){exampleComparePending=false;setMode('clean');}if(d.type==='improved'){refreshCredits();if(currentExample){exampleComparePending=true;enterReport();setMode('clean');exampleCompare.hidden=!fileName.includes('Wikitongues');preview.scrollIntoView({behavior:'smooth',block:'start'});$('check-receipt').textContent='무료 예시 · 원본과 클리닝을 바로 바꿔 들어보세요. 크레딧 차감은 없어요.';}}};
const originalImprove=$('improve').onclick;$('improve').onclick=async()=>{if(busy||!worker||!before)return;if(!$('fix-level').checked&&!$('fix-noise').checked)return originalImprove();if(currentExample){return originalImprove();}if(dialogueCovered){enterEditor();return originalImprove();}const q=dialogueQuote();if(!await confirmCredits(q,fileName))return;pendingRepair={id:crypto.randomUUID(),q,example:currentExample};enterEditor();originalImprove();};
const originalActions=$('analyse-actions').onclick;$('analyse-actions').onclick=async()=>{if(busy||actionBusy||!raw||video.hidden)return originalActions();if(!soundCovered){const q={...credits.quote('sound',duration(),currentExample),example:currentExample};if(!await confirmCredits(q,fileName))return;pendingSound={id:crypto.randomUUID(),q,example:currentExample};}enterEditor();try{const task=originalActions();refreshAutoPlacement();await task;}finally{pendingSound=null;refreshAutoPlacement();}};
window.finishCreditAction=(result,events)=>{if(pendingSound&&events.some(e=>e.enabled&&e.assetId)){const seconds=Math.min(duration(),result.completed*58);pendingSound.q=credits.quote('sound',Math.max(1,seconds),currentExample);settle(pendingSound);soundCovered=true;refreshCredits();}};
$('repair-start').onclick=()=>{if(currentExample&&wet){setMode('clean');preview.scrollIntoView({behavior:'smooth',block:'start'});return;}if(dialogueCovered){enterEditor();return;}$("improve").click();};$('sound-start').onclick=()=>{if(soundCovered||mixed&&currentExample){enterEditor();return;}$('auto-place').click();};$('save-check').onclick=()=>$('download-report').click();
$('pricing-seconds').oninput=()=>{
  const seconds=Number($('pricing-seconds').value);
  const estimate=$('pricing-estimate');
  try{
    if(seconds<1||seconds>1800)throw Error('범위 밖');
    const check=credits.quote('check',seconds).credits;
    const dialogue=credits.quote('dialogue',seconds).credits;
    const lines=[];
    if(seconds<=maxFreeSeconds){
      lines.push('첫 영상 점검 + 대사 보완 결과 다운로드 0 C');
      lines.push('월 무료 대상 점검 0 C · 대사 보완 '+dialogue+' C');
    }else{
      lines.push('무료 혜택은 편당 '+maxFreeSeconds+'초 이하 영상에 적용돼요.');
    }
    lines.push('유료 점검 '+check+' C · 대사 보완 '+dialogue+' C · 둘 다 유료 '+(check+dialogue)+' C');
    estimate.replaceChildren(...lines.map(value=>element('div',value)));
  }catch{
    estimate.textContent='1~1800초 사이 길이를 입력해 주세요.';
  }
};
$('pricing-seconds').oninput();
refreshCredits();refreshAutoPlacement();stage.hidden=true;
