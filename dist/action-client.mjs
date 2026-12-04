import './sound-mix.js';
import {Input,ALL_FORMATS,BlobSource,Output,Mp4OutputFormat,BufferTarget,Conversion} from './vendor/mediabunny.mjs';
const ENDPOINT='https://scenesound-mvp.vercel.app/api/deullim-actions';
let access=null;const searchCache=new Map();
export function mapEvents(events,offset,fullDuration){return events.flatMap((e,i)=>{if(!e||!Number.isFinite(e.start)||!Number.isFinite(e.end)||e.end<=e.start)return [];const start=Math.max(0,e.start+offset),end=Math.min(fullDuration,e.end+offset);if(end<=start)return [];return [{id:'action-'+Math.round(start*1000)+'-'+i,kind:e.kind,label:/[가-힣]/.test(e.label||'')?e.label:({footsteps:'발걸음',door_open:'문 열기',door_close:'문 닫기',knock:'두드리기',object_place:'물건 내려놓기',impact:'충돌',clap:'손뼉',water:'물소리',cloth:'옷감 움직임',scratch:'긁는 동작'}[e.kind]||'행동 효과음'),time:start,observedTime:start,end,reason:e.reason,confidence:e.confidence,alreadyAudible:e.alreadyAudible,query:e.searchQuery,material:e.material||'unknown',materialConfidence:e.materialConfidence||0,objectType:e.objectType||'',actor:e.actor||'',perspective:e.perspective||'mid',intensity:e.intensity||'normal',syncPoints:(e.syncPoints||[]).filter(Number.isFinite).map(t=>t+offset),timing:e.timing||'coarse',enabled:e.confidence>=.75&&!e.alreadyAudible,gainDb:e.intensity==='gentle'?-18:e.intensity==='hard'?-12:-15,candidates:[],assetId:null,sourceType:'action'}];});}
async function connection(signal){if(access&&Date.now()-access.created>25*60000)access=null;if(!access){const r=await fetch(ENDPOINT,{signal});const d=await r.json();if(!r.ok||!d.ready||!d.token)throw Error(d.error||'행동 분석 서버 연결을 준비 중이에요.');access={...d,created:Date.now()};}return access;}
async function request(body,signal,binary=false){const c=await connection(signal),r=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,token:c.token}),signal});if(!r.ok){if(r.status===403)access=null;const d=await r.json().catch(()=>({}));throw Error(d.error||'행동 분석 서버에 연결하지 못했어요.');}return binary?r.arrayBuffer():r.json();}
function base64(buffer){const a=new Uint8Array(buffer),pieces=[];for(let i=0;i<a.length;i+=32768)pieces.push(String.fromCharCode(...a.subarray(i,i+32768)));return btoa(pieces.join(''));}
export async function makePreview(file,start,end,signal,update,focused=false){
 if(signal.aborted)throw new DOMException('취소했어요.','AbortError');
 // Small clips can keep their existing codec and original audio, avoiding unnecessary quality loss.
 if(!focused&&start===0&&end<=60&&file.size<=3*1024**2)return {video:base64(await file.arrayBuffer()),duration:end};
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});let conversion;
 const cancel=()=>conversion?.cancel();signal.addEventListener('abort',cancel,{once:true});
 try{const track=await input.getPrimaryVideoTrack();if(!track)throw Error('행동 분석에는 화면이 있는 영상이 필요해요.');const width=await track.getDisplayWidth(),height=await track.getDisplayHeight(),ratio=width/height;
  let w=ratio>=1?Math.round(360*Math.min(2.4,ratio)/2)*2:360,h=ratio>=1?360:Math.round(360*Math.min(2.4,1/ratio)/2)*2;
  const target=new BufferTarget(),output=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target});
  conversion=await Conversion.init({input,output,trim:{start,end},copy:false,tags:{},video:(t,n)=>n>1?{discard:true}:{codec:'avc',width:w,height:h,fit:'contain',frameRate:focused?30:8,bitrate:focused?700000:280000},audio:(t,n)=>n>1?{discard:true}:{codec:'aac',numberOfChannels:1,sampleRate:24000,bitrate:48000}});
  if(!conversion.isValid||conversion.discardedTracks.some(x=>x.track===track))throw Error('이 브라우저에서 분석용 영상을 압축하지 못했어요. 60초·3MB 이하 영상으로 시험하거나 최신 PC Chrome을 이용해 주세요.');
  if(signal.aborted)throw new DOMException('취소했어요.','AbortError');conversion.onProgress=p=>update(Math.round(p*100));await conversion.execute();if(signal.aborted)throw new DOMException('취소했어요.','AbortError');
  if(!target.buffer||target.buffer.byteLength>3*1024**2)throw Error('분석용 영상이 3MB를 넘었어요. 더 짧은 영상으로 시도해 주세요.');return {video:base64(target.buffer),duration:end-start};
 }finally{signal.removeEventListener('abort',cancel);input.dispose();}
}
export async function analyseActions(file,duration,signal,update){
 access=null;await connection(signal);const events=[],summaries=[];const step=58,total=Math.ceil(duration/step);let completed=0,warning=null;
 for(let index=0;index<total;index++){
  const start=index*step,end=Math.min(duration,start+60);if(end-start<1)break;
  try{update(`${index+1}/${total} 구간 · 분석용 사본 준비`);const preview=await makePreview(file,start,end,signal,p=>update(`${index+1}/${total} 구간 · 영상 압축 ${p}%`));update(`${index+1}/${total} 구간 · 보이는 행동과 기존 소리 분석 중`);const result=await request({action:'analyse',...preview},signal);summaries.push(result.summary);completed++;
   for(const e of mapEvents(result.events||[],start,duration)){if(!events.some(x=>x.kind===e.kind&&Math.abs(x.time-e.time)<1))events.push(e);}if(events.length>=80){warning='행동 후보는 처음 80개까지 표시해요.';break;}
  }catch(e){if(signal.aborted)throw e;if(!completed)throw e;warning=`${completed}/${total} 구간만 분석했어요. ${e.message}`;break;}
 }
 // Short focused re-reads improve the onset/contacts instead of pretending the first
 // 60-second spotting pass has frame-exact timestamps. Bound requests for free quota.
 let refined=0;const windows=new Set();
 for(let i=0;i<events.length;i++){
  const event=events[i],anchor=Math.floor(event.time/8)*8,key=event.kind+':'+anchor;if(windows.has(key))continue;if(windows.size>=6){warning=(warning?warning+' ':'')+'시점 재확인은 앞 6개 구간까지 진행했어요.';break;}windows.add(key);
  const start=Math.max(0,event.time-.7),end=Math.min(duration,start+Math.min(10,Math.max(2,event.end-event.time+1.4)));if(end-start<1)continue;
  try{update('행동 시점 재확인 '+windows.size+' · '+event.label);const preview=await makePreview(file,start,end,signal,()=>{},true),result=await request({action:'analyse',...preview,focus:{kind:event.kind,material:event.material,materialConfidence:event.materialConfidence,objectType:event.objectType,actor:event.actor,perspective:event.perspective,intensity:event.intensity}},signal);const matches=mapEvents(result.events||[],start,duration).filter(x=>x.kind===event.kind&&x.time<=event.end+.7&&x.end>=event.time-.7);
   if(matches.length){const candidate=matches.sort((a,b)=>Math.abs(a.time-event.time)-Math.abs(b.time-event.time))[0];candidate.id=event.id;candidate.timing='focused';events[i]=candidate;refined++;}
  }catch(e){if(signal.aborted)throw e;warning=(warning?warning+' ':'')+'일부 시점 재확인을 마치지 못해 검토가 필요해요.';break;}
 }
 let contactsChecked=0;for(const e of events){if(!['door_close','object_place'].includes(e.kind)||e.timing!=='focused'||!e.syncPoints.length||contactsChecked>=6)continue;contactsChecked++;try{update('접촉 프레임 대조 '+contactsChecked+' · '+e.label);const {refineContact}=await import('./contact-frames.mjs'),result=await refineContact(file,e,duration,signal);if(signal.aborted)throw new DOMException('취소했어요.','AbortError');globalThis.DeullimContacts.apply(e,result);}catch(err){if(signal.aborted)throw err;e.contactRefinement={ok:false,reason:'접촉 프레임 대조를 마치지 못해 AI 추정 시점을 유지했어요.'};}}
 for(const e of events){if(['door_close','object_place'].includes(e.kind)&&(!e.syncPoints.length||e.timing!=='focused')){e.enabled=false;e.timingNote='접촉 시점이 불확실해 자동 배치하지 않았어요. 타임라인에서 확인해 주세요.';}if(e.kind==='footsteps'&&!e.syncPoints.length){e.enabled=false;e.timingNote='발 접촉 시점을 확인하지 못해 자동 배치하지 않았어요.';}}
 return {events:events.slice(0,80),summary:summaries.join(' '),completed,total,refined,warning};
}
export async function findSounds(query,signal){const key=query.toLowerCase();if(!searchCache.has(key)){const r=await request({action:'search',query},signal);searchCache.set(key,(r.candidates||[]).filter(x=>x.license==='CC0'&&x.soundToken));}return searchCache.get(key);}
export async function recommendSounds(event,signal){const result=await request({action:'recommend',event:{kind:event.kind,material:event.material,materialConfidence:event.materialConfidence,objectType:event.objectType,actor:event.actor,perspective:event.perspective,intensity:event.intensity,query:event.query}},signal);if(event.kind==='door_open'&&event.intensity==='gentle'){const creaks=await findSounds('door hinge creak',signal);const known=creaks.filter(s=>/creak|squeak/i.test(s.name)&&!/close|slam|latch|click|o,c/i.test(s.name));if(known.length)result.candidates=[...known.map(s=>({...s,autoSuitable:true,matchReasons:['문 열림의 지속 경첩 소리 후보 · 싱크 편집 후 확인']})),...(result.candidates||[])];}return result;}
export async function getSound(sound,ctx,signal){const bytes=await request({action:'audio',soundToken:sound.soundToken},signal,true);const b=await ctx.decodeAudioData(bytes);const sr=ctx.sampleRate,mono=new Float32Array(Math.min(b.length,Math.round(sr*20)));for(let ch=0;ch<b.numberOfChannels;ch++){const data=b.getChannelData(ch);for(let i=0;i<mono.length;i++)mono[i]+=data[i]/b.numberOfChannels;}let peak=0;for(const x of mono)peak=Math.max(peak,Math.abs(x));if(peak<1e-6)throw Error('이 음원에 들을 수 있는 소리가 없어요. 다른 후보를 골라 주세요.');const onset=globalThis.DeullimSound.audioOnset(mono,sr);const data=mono.slice(onset);for(let i=0;i<data.length;i++)data[i]*=.8/peak;return {data,rate:sr};}
export function credit(sound){return sound?{id:sound.id,name:sound.name,creator:sound.creator,source:sound.source,preview:sound.preview,license:sound.license,licenseUrl:sound.licenseUrl}:null;}
export async function interpretSound(text,clip,signal,mode='replace'){
 const c=await connection(signal),r=await fetch('https://scenesound-mvp.vercel.app/api/deullim-edit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:c.token,text,mode,clip:{label:clip?.label,kind:clip?.kind,query:clip?.query,time:clip?.time,end:clip?.end,gainDb:clip?.gainDb}}),signal}),data=await r.json();if(!r.ok)throw Error(data.error||'문맥 AI 연결을 확인해 주세요.');return data;
}
