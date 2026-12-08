'use strict';
// The upload/analysis path remains the existing real worker and credit flow.
// This layer presents scoring first, then the existing optional repair actions.
const checkUpload=element('dialog',undefined,'check-upload-dialog');checkUpload.id='check-upload-dialog';checkUpload.setAttribute('aria-labelledby','check-upload-title');
checkUpload.innerHTML='<div class="dialog-heading"><div><p class="eyebrow">내 숏츠 점수 보기</p><h2 id="check-upload-title">먼저, 영상을 올려주세요.</h2></div><button class="secondary" id="check-upload-close">닫기</button></div><p>대사 전달력·음량 일관성·잡음을 점검해요. 결과를 본 뒤 필요한 보완만 선택할 수 있어요.</p>';
checkUpload.append($('drop-zone'));document.body.append(checkUpload);$('check-upload-close').onclick=()=>checkUpload.close();$('choose-file').textContent='영상 파일 선택';
const scoreEntry=element('div',undefined,'score-entry');scoreEntry.innerHTML='<button class="primary" id="start-sound-check">내 숏츠 점수 보기</button><p>영상 업로드 · 점수 확인 · 필요한 보완 선택</p><small>60초 이하 첫 영상은 점검과 대사 보완 결과 다운로드까지 무료예요.</small>';
document.querySelector('.intro-copy').append(scoreEntry);$('start-sound-check').onclick=()=>checkUpload.showModal();
document.querySelector('.intro h1').innerHTML='내 숏츠,<br><em>얼마나 잘 들릴까요?</em>';
document.querySelector('.intro .lead').textContent='대사 전달력·음량·잡음을 먼저 점수로 확인하세요. 부족한 부분은 결과를 본 뒤 원하는 만큼 보완할 수 있어요.';
const checkHeader=element('div',undefined,'check-result-heading');checkHeader.innerHTML='<div><p class="eyebrow">내 숏츠의 소리 점수</p><h2 id="check-result-title" tabindex="-1">점검 결과가 나왔어요.</h2><p id="check-result-summary"></p></div><span class="check-result-badge">점검 완료</span>';
reportHome.prepend(checkHeader,studioScores);studioScores.classList.add('check-score-cards');
const optionalHeading=reportHome.querySelector('.optional-heading'),optionalServices=reportHome.querySelector('.optional-services'),optionalNote=reportHome.querySelector('.optional-note');
optionalHeading.querySelector('h2').textContent='부족한 부분, 보완할까요?';optionalHeading.querySelector('p').textContent='점수만 확인하고 끝내도 괜찮아요. 필요한 항목만 선택하세요.';
studioScores.after(optionalHeading,optionalServices,optionalNote);optionalServices.classList.add('check-repair-choices');
const checkStatus=element('div',undefined,'check-scan');checkStatus.setAttribute('aria-hidden','true');checkStatus.innerHTML='<div class="check-scan-ring"><span></span></div><div class="check-scan-bars">'+Array.from({length:13},(_,i)=>'<i style="--i:'+i+'"></i>').join('')+'</div>';
$('loading').prepend(checkStatus);const checkProgressNote=element('p','실제 영상의 소리를 분석하고 있어요. 보완은 점수가 나온 다음 선택해요.','check-progress-note');$('loading').append(checkProgressNote);
let checkReveal=0,checkPhase='home';
function revealCheckScores(){cancelAnimationFrame(checkReveal);const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,nodes=[...studioScores.querySelectorAll('strong')],values=nodes.map(n=>Number(n.textContent));for(let j=0;j<nodes.length;j++){const target=values[j];if(Number.isFinite(target))nodes[j].setAttribute('aria-label',target+'점');}
 if(reduced)return;const start=performance.now();function frame(now){const t=Math.min(1,(now-start)/900),eased=1-(1-t)**3;nodes.forEach((n,i)=>{if(Number.isFinite(values[i]))n.textContent=String(Math.round(values[i]*eased));});if(t<1)checkReveal=requestAnimationFrame(frame);}checkReveal=requestAnimationFrame(frame);}
function updateCheckSummary(){if(!before)return;const valid=configs.filter(([id])=>before.scores[id]!==null),lowest=[...valid].sort((a,b)=>before.scores[a[0]]-before.scores[b[0]])[0];$('check-result-summary').textContent=lowest?lowest[1]+'부터 확인해 보세요. 점수는 자체 음향 지표로 추정한 결과예요.':'대사 구간이 충분하지 않아 일부 점수는 보류했어요. 원본을 먼저 들어보세요.';}
const flowLoad=load;load=async function(...args){if(checkUpload.open)checkUpload.close();return flowLoad(...args);};
const flowSetBusy=setBusy;setBusy=function(v){flowSetBusy(v);$('start-sound-check').disabled=v;const scoring=v&&!before;document.body.classList.toggle('checking-score',scoring);checkProgressNote.textContent=scoring?'실제 영상의 소리를 분석하고 있어요. 보완은 점수가 나온 다음 선택해요.':'선택한 보완을 처리하고 있어요. 완료하면 원본과 비교할 수 있어요.';if(scoring){checkPhase='analysing';$('loading').scrollIntoView({behavior:'smooth',block:'center'});}};
const flowEnterReport=enterReport;enterReport=function(){flowEnterReport();updateCheckSummary();if(checkPhase==='revealing')requestAnimationFrame(()=>checkHeader.scrollIntoView({behavior:'instant',block:'start'}));};
const flowHandle=handle;handle=function(d){if(d.type==='analysed')checkPhase='revealing';flowHandle(d);if(d.type==='analysed'){updateCheckSummary();revealCheckScores();requestAnimationFrame(()=>checkHeader.scrollIntoView({behavior:'instant',block:'start'}));checkPhase='report';}if(d.type==='error')checkPhase='home';};
const flowReset=reset;reset=function(){cancelAnimationFrame(checkReveal);checkPhase='home';document.body.classList.remove('checking-score');return flowReset();};
const flowFocusStudio=focusStudio;focusStudio=function(){if(document.body.dataset.creditView==='report')requestAnimationFrame(()=>requestAnimationFrame(()=>checkHeader.scrollIntoView({behavior:'instant',block:'start'})));else flowFocusStudio();};
