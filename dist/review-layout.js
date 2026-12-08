'use strict';
// Keep the existing players, timeline and controls; move their DOM nodes once.
const studioSide=element('div',undefined,'studio-side'),studioTransport=preview.querySelector('.transport'),studioWave=preview.querySelector('.wave-wrap');
preview.classList.add('compact-studio');studioSide.append(preview.querySelector('.panel-heading'),preview.querySelector('.ab'));
const studioScores=element('div',undefined,'studio-scores');studioScores.setAttribute('aria-label','소리 점수 요약');preview.prepend(studioScores);
const studioNote=element('p','원본과 보완을 같은 위치에서 바꿔 들어보세요.','studio-note');studioSide.append(studioNote,autoPlacement,exampleCompare);preview.prepend(studioScores,studioSide);studioTransport.append(studioWave);studioTransport.setAttribute('aria-label','재생과 파형');
const autoDetails=element('details',undefined,'studio-status');autoDetails.innerHTML='<summary>처리 상태·예시 설명</summary>';autoDetails.append($('auto-place-status'),exampleCompare);autoPlacement.append(autoDetails);
const editingHelp=element('details',undefined,'studio-editing-help');editingHelp.innerHTML='<summary>트랙 편집 방법</summary>';editingHelp.append($('preview-timeline-help'));previewTimeline.append(editingHelp);
const reviewTools=element('div',undefined,'studio-review-tools'),reviewButton=element('button','확인할 부분','secondary');reviewButton.id='open-review';reviewButton.setAttribute('aria-haspopup','dialog');reviewButton.setAttribute('aria-controls','review-dialog');reviewTools.append(reviewButton);
const reportHeading=reportHome.querySelector('.report-first-heading');reviewTools.append(reportHeading);preview.append(reviewTools);
const reviewDialog=element('dialog',undefined,'review-dialog');reviewDialog.id='review-dialog';reviewDialog.setAttribute('aria-labelledby','review-dialog-title');reviewDialog.innerHTML='<div class="dialog-heading"><h2 id="review-dialog-title">점수와 확인할 부분</h2><button id="close-review" class="secondary">닫기</button></div><p>문제 구간의 시간을 누르면 팝업을 닫고 해당 부분을 재생해요.</p>';
reviewDialog.append($('estimate-note'),$('score-grid'),report);document.body.append(reviewDialog);
reviewButton.onclick=()=>{pause();reviewDialog.showModal();};$('close-review').onclick=()=>reviewDialog.close();reviewDialog.addEventListener('click',e=>{if(e.target.closest('.time-button'))reviewDialog.close();});
const inspectorDrawer=element('details',undefined,'studio-inspector');inspectorDrawer.innerHTML='<summary>선택한 소리 세부 설정</summary>';inspectorDrawer.append(inspector);stage.append(inspectorDrawer);timeline.hidden=true;
const studioTools=element('details',undefined,'studio-inspector studio-extra-tools');studioTools.innerHTML='<summary>추가 보완 도구·처리 상태</summary>';studioTools.append(toolbar,stage.querySelector('.editor-live-status'));editorTop.after(studioTools);reviewTools.append($('back-report'));previewTimeline.querySelector('.timeline-toolbar').append($('edit-add'));
function focusStudio(){requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!preview.closest('[hidden]'))preview.scrollIntoView({behavior:'instant',block:'start'});}));}

function refreshStudio(){
 reviewButton.textContent='확인할 부분 '+(before?.issues?.length||0)+'곳';
 studioScores.replaceChildren();const part=document.body.dataset.examplePart;studioScores.hidden=part==='sound'||part==='transition'||!before;
 if(before)for(const [id,title]of configs){const button=element('button',undefined,'studio-score');button.type='button';button.setAttribute('aria-label',title+' 점수와 문제 구간 보기');button.append(element('span',title),element('strong',before.scores[id]===null?'—':String(before.scores[id])));if(after)button.append(element('small',after.scores[id]===null?'보정 후 판단 보류':'보정 후 '+after.scores[id]+'점'));button.onclick=()=>reviewButton.click();studioScores.append(button);}
 autoDetails.open=actionBusy;requestAnimationFrame(()=>{drawWave();drawTimeline();});
}
const priorReport=enterReport;enterReport=function(){priorReport();refreshStudio();focusStudio();};const priorEditor=enterEditor;enterEditor=function(){priorEditor();refreshStudio();focusStudio();};
const priorReviewHandle=handle;handle=function(d){priorReviewHandle(d);if(['analysed','improved','rendered'].includes(d.type))refreshStudio();if(['analysed','improved'].includes(d.type))focusStudio();};
new MutationObserver(()=>{reviewButton.textContent='확인할 부분 '+(before?.issues?.length||0)+'곳';}).observe($('issue-count'),{childList:true,subtree:true,characterData:true});
new MutationObserver(()=>{autoDetails.open=actionBusy;}).observe($('action-status'),{childList:true,subtree:true,characterData:true});
preview.querySelector('.hint').textContent='Space 재생·정지 · 파형을 누르면 그 위치로 이동해요.';
