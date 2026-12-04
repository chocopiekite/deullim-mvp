'use strict';importScripts('audio-core.js','vendor/ort.wasm.min.js','sound-mix.js');
let session=null,original=null,rate=0,probs=null,before=null,cleaned=null,soundAssets={};const C=DeullimCore;
const progress=(value,text)=>postMessage({type:'progress',value,text});
async function voice(x){ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths=new URL('vendor/',self.location.href).href;
 if(!session){progress(8,'이 기기에서 음성 분석 모델을 준비하고 있어요');const response=await fetch('models/silero_vad_v5.1.2.onnx');if(!response.ok)throw Error('음성 분석 모델을 불러오지 못했어요. 새로고침 후 다시 시도해 주세요.');const model=await response.arrayBuffer();const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',model)),b=>b.toString(16).padStart(2,'0')).join('');if(hash!=='2623a2953f6ff3d2c1e61740c6cdb7168133479b267dfef114a4a3cc5bdd788f')throw Error('음성 분석 모델 검증에 실패했어요.');session=await ort.InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all'});}
 const data=C.resample(x,rate),p=[],context=new Float32Array(64);let state=new Float32Array(256);
 for(let at=0;at<data.length;at+=512){const frame=new Float32Array(576);frame.set(context);frame.set(data.subarray(at,Math.min(data.length,at+512)),64);const r=await session.run({input:new ort.Tensor('float32',frame,[1,576]),state:new ort.Tensor('float32',state,[2,1,128]),sr:new ort.Tensor('int64',BigInt64Array.from([16000n]),[])});p.push(r.output.data[0]);state=Float32Array.from(r.stateN.data);context.set(frame.subarray(512));r.output.dispose?.();r.stateN.dispose?.();if((at/512)%32===0){progress(12+Math.round(at/data.length*68),'대사가 있는 구간을 확인하고 있어요');await new Promise(r=>setTimeout(r,0));}}
 return p;
}
onmessage=async e=>{try{if(e.data.type==='sound-asset'){soundAssets[e.data.id]={data:new Float32Array(e.data.samples),rate:e.data.rate};return;}if(e.data.type==='analyse'){original=e.data.channels.map(b=>new Float32Array(b));rate=e.data.rate;const x=C.mono(original);probs=await voice(x);progress(88,'점수와 먼저 확인할 구간을 정리하고 있어요');before=C.analyse(x,rate,probs);postMessage({type:'analysed',report:before});}
 else if(e.data.type==='improve'){
 if(!original||!before)throw Error('영상을 먼저 분석해 주세요.');
 const options=e.data.options;const impulses=options.noise&&options.clicks!==false?C.repairImpulses(original,rate,probs):null;const source=impulses?.channels||original;let input=source,neuralApplied=false;
 if(options.noise&&['neural','natural'].includes(options.model)){progress(5,'RNNoise 신경망 모델로 잡음을 줄이고 있어요');const {neuralClean}=await import('./neural-clean.mjs');input=await neuralClean(source,rate,1,p=>progress(8+Math.round(p*60),'신경망 클리닝 중 · '+Math.round(p*100)+'%'));neuralApplied=true;if(options.model==='natural')input=C.protectSpeech(source,input,rate,probs,options.strength);}
 progress(72,'대사 레벨을 정리하고 있어요');await new Promise(r=>setTimeout(r,0));const result=C.improve(input,rate,probs,before,{...options,noise:options.noise&&!neuralApplied,residual:neuralApplied,preserveSpeech:options.model==='natural'});cleaned=result.channels;
 progress(90,'원본과 같은 기준으로 다시 측정하고 있어요');const report=C.analyse(C.mono(cleaned),rate,probs,before.metrics.damage);const wav=C.wav(cleaned,rate),channels=cleaned.map(x=>x.slice().buffer);
 const quality={...C.qualityCheck(original,cleaned,rate,probs,before,report),impulseRepairs:impulses?.repaired||0,pauseStabilized:result.pauseApplied,pauseReferenceDbfs:result.pauseReferenceDbfs};postMessage({type:'improved',report,quality,neuralApplied,noiseApplied:neuralApplied||result.noiseApplied,peakTrimDb:result.peakTrimDb,channels,wav},[...channels,wav]);
 }else if(e.data.type==='render'){
 if(!original)throw Error('영상을 먼저 분석해 주세요.');const mixed=DeullimSound.mix(cleaned||original,rate,e.data.cuts,probs,e.data.volumeDb,soundAssets),channels=mixed.channels.map(x=>x.buffer),wav=C.wav(mixed.channels,rate);
 postMessage({type:'rendered',job:e.data.job,applied:mixed.applied,trimDb:mixed.trimDb,channels,wav},[...channels,wav]);
 }}catch(err){postMessage({type:'error',message:err?.message||'분석을 마치지 못했어요.'});}};
