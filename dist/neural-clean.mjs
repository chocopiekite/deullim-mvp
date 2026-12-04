import createRNN from './vendor/rnnoise.mjs';
let cached;
export async function neuralClean(channels,rate,strength=.85,onProgress=()=>{}){
 if(rate!==48000)throw Error('신경망 클리닝에는 48kHz 오디오가 필요해요.');
 if(!cached)cached=(async()=>{const r=await fetch(new URL('./vendor/rnnoise.wasm',import.meta.url));if(!r.ok)throw Error('RNNoise 모델을 불러오지 못했어요.');return createRNN({wasmBinary:await r.arrayBuffer()});})();
 const m=await cached,mix=Math.max(0,Math.min(1,strength)),output=[];
 for(let ch=0;ch<channels.length;ch++){
  const x=channels[ch],y=new Float32Array(x.length),state=m._rnnoise_create(0),ptr=m._malloc(480*4);
  if(!state||!ptr)throw Error('클리닝 모델 메모리를 확보하지 못했어요.');
  try{
   // RNNoise's overlap-add has one 480-sample frame of latency. Flush and remove it,
   // so wet and dry stay aligned during mixing, playback, and export.
   for(let at=0;at<x.length+480;at+=480){const mem=m.HEAPF32.subarray(ptr/4,ptr/4+480);for(let i=0;i<480;i++)mem[i]=(x[at+i]||0)*32768;m._rnnoise_process_frame(state,ptr,ptr);
    for(let i=0;i<480;i++){const dest=at+i-480;if(dest>=0&&dest<x.length)y[dest]=x[dest]*(1-mix)+m.HEAPF32[ptr/4+i]/32768*mix;}
    if(at%48000===0){onProgress((ch+at/x.length)/channels.length);await new Promise(r=>setTimeout(r,0));}
   }
   output.push(y);
  }finally{m._free(ptr);m._rnnoise_destroy(state);}
 }
 return output;
}
