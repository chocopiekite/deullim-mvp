'use strict';
// Audio landmarks are energy-based estimates, not semantic recognition of a sound.
globalThis.DeullimFoleySync=(()=>{
 const supported=new Set(['door_open','door_close','object_place']);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const quantile=(a,q)=>[...a].sort((a,b)=>a-b)[Math.floor((a.length-1)*q)]||0;
 function inspect(data,rate){
  const size=Math.max(1,Math.round(rate*.005)),rms=[],peak=[];
  for(let at=0;at<data.length;at+=size){let e=0,p=0;for(let i=at;i<Math.min(data.length,at+size);i++){e+=data[i]**2;p=Math.max(p,Math.abs(data[i]));}rms.push(Math.sqrt(e/Math.min(size,data.length-at)));peak.push(p);}
  const maximum=Math.max(0,...rms),floor=quantile(rms,.15),threshold=Math.max(maximum*.07,Math.min(maximum*.3,floor*2.5),1e-6),dt=size/rate,runs=[];
  let begin=-1,last=-1;
  for(let j=0;j<rms.length;j++){if(rms[j]>=threshold){if(begin<0)begin=j;last=j;}if(begin>=0&&(j-last>Math.round(.035/dt)||j===rms.length-1)){if((last-begin+1)*dt>=.025)runs.push({start:begin*dt,end:Math.min(data.length/rate,(last+1)*dt),energy:rms.slice(begin,last+1).reduce((a,v)=>a+v*v,0),peak:Math.max(...rms.slice(begin,last+1))});begin=-1;}}
  const attacks=[];
  for(let j=1;j<rms.length-3;j++){const prior=quantile(rms.slice(Math.max(0,j-8),j),.5),rise=rms[j]-prior,next=rms.slice(j+1,j+4);if(rise<maximum*.09||Math.max(...next)<rms[j]*.12)continue;const score=rise*Math.sqrt(rms.slice(j,j+4).reduce((a,v)=>a+v*v,0));if(attacks.at(-1)&&j*dt-attacks.at(-1).at<.06){if(score>attacks.at(-1).score)attacks.pop();else continue;}attacks.push({at:j*dt,score,index:j});}
  const impact=attacks.sort((a,b)=>b.score-a.score)[0];let anchor=impact?.at??runs[0]?.start??0;
  if(impact){let j=impact.index;while(j>Math.max(0,impact.index-12)&&rms[j-1]>Math.max(threshold,rms[impact.index]*.15))j--;anchor=j*dt;}
  const motion=[...runs].filter(r=>r.end-r.start>=.14).sort((a,b)=>(b.end-b.start)-(a.end-a.start)||b.energy-a.energy)[0];
  let impactEnd=Math.min(data.length/rate,anchor+1.5);if(impact){const quiet=Math.max(threshold*.65,maximum*.025);for(let j=impact.index+4;j<rms.length-8;j++){if(rms.slice(j,j+8).every(v=>v<quiet)){impactEnd=Math.min(data.length/rate,j*dt+.08);break;}}const following=attacks.filter(a=>a.at>anchor+.12).sort((a,b)=>a.at-b.at)[0];if(following)impactEnd=Math.min(impactEnd,following.at-.015);}
  return {duration:data.length/rate,rate,step:dt,maximum,hasAudio:maximum>1e-6,motion:motion?{start:motion.start,end:motion.end}:null,impact:{anchor,end:Math.max(anchor+.035,impactEnd),confidence:impact?.score>0?'energy-attack':'uncertain'},method:'5ms-energy-landmarks-v1'};
 }
 function plan(event,profile,{fps=30,duration=1800,manual=false}={}){
  if(!supported.has(event.kind))return null;
  const fail=reason=>({ok:false,reason});if(!profile?.hasAudio)return fail('들을 수 있는 소리가 없어요.');fps=Number.isFinite(fps)&&fps>=10&&fps<=120?fps:30;
  const opening=event.kind==='door_open',contacts=(event.syncPoints||[]).filter(t=>Number.isFinite(t)&&t>=event.time-.1&&t<=event.end+.1).sort((a,b)=>a-b);
  let target=opening?event.time:event.kind==='door_close'?contacts.at(-1):contacts[0];
  if(manual)target=event.syncEdit?.targetTime??event.time;
  if(!Number.isFinite(target))return fail('화면의 접촉 순간을 확인하지 못해 자동 싱크를 보류했어요. 재생 막대로 직접 타격점을 정할 수 있어요.');
  if(!manual&&event.timing!=='focused')return fail('동작 시점 재확인을 완료하지 못해 자동 싱크를 보류했어요.');
  target=clamp(Math.round(target*fps)/fps,0,duration);
  const landmark=opening?profile.motion:profile.impact;if(!landmark)return fail('지속되는 경첩 소리를 찾지 못했어요. 다른 음원을 골라 주세요.');
  if(!opening&&landmark.confidence==='uncertain')return fail('명확한 타격점을 찾지 못했어요. 다른 음원을 골라 주세요.');
  const sourceAnchor=opening?landmark.start:landmark.anchor,sourceEnd=Math.min(profile.duration,landmark.end),pre=opening?0:Math.min(.02,sourceAnchor),start=clamp(Math.floor((target-pre)*fps+1e-7)/fps,0,duration),offset=Math.max(0,sourceAnchor-(target-start));
  const actionEnd=opening?Math.max(event.end,target+.08):Math.min(duration,target+(event.kind==='door_close'?1.2:.8)),rawEnd=Math.min(duration,actionEnd,start+sourceEnd-offset),end=Math.max(start+1/fps,Math.floor(rawEnd*fps+1e-7)/fps);
  if(rawEnd-start<.035||offset>=profile.duration)return fail('동작에 맞춰 사용할 수 있는 음원 구간이 너무 짧아요.');
  const fadeIn=opening?Math.min(.025,(end-start)*.12):Math.min(.002,Math.max(0,(target-start)*.5)),fadeOut=Math.min(opening?.08:.04,(end-start)*.2);
  return {ok:true,time:start,end:Math.min(duration,end),offset,sourceEnd,fadeIn,fadeOut,syncEdit:{version:2,contactRefinement:event.contactRefinement,kind:event.kind,anchorType:opening?'motion-start':'contact',targetTime:target,sourceAnchor,sourceOffset:offset,sourceEnd,outputStart:start,outputEnd:Math.min(duration,end),fps,alignmentErrorMs:1000*(start+sourceAnchor-offset-target),method:profile.method,status:manual?'manual':'automatic',note:opening?'문이 움직이기 시작하는 시점에 지속 소리 시작을 맞췄어요.':'접촉 시점에 음원의 타격점을 맞췄어요.'}};
 }
 return {inspect,plan,supported:kind=>supported.has(kind)};
})();
