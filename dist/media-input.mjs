import {Input,ALL_FORMATS,BlobSource,AudioBufferSink} from './vendor/mediabunny.mjs';
export const MAX_BYTES=2*1024**3,MAX_SECONDS=1800;
export function estimatedWorkingBytes(seconds,channels=2){return Math.ceil(seconds*48000*channels*4*6);}
export function memoryBudget(){const gb=navigator.deviceMemory||(/iPhone|iPad|Android/.test(navigator.userAgent)?3:8);return Math.max(384*1024**2,Math.min(3*1024**3,gb*1024**3*.4));}
export async function readAudio(file,ctx,seconds,onProgress,isCancelled){
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});
 try{
  const track=await input.getPrimaryAudioTrack();if(!track)throw Object.assign(Error('영상에 오디오 트랙이 없어요.'),{code:'NO_AUDIO'});
  if(track.numberOfChannels>2)throw Error('모노 또는 스테레오 음원을 넣어 주세요.');
  if(!await track.canDecode())throw Error('이 브라우저는 오디오 조각 디코딩을 지원하지 않아요.');
  const channels=track.numberOfChannels,rate=48000,n=Math.ceil(seconds*rate);
  if(estimatedWorkingBytes(seconds,channels)>memoryBudget())throw Object.assign(Error('이 기기의 예상 메모리보다 긴 영상이에요. PC Chrome에서 시도하거나 영상을 구간으로 나눠 주세요.'),{code:'MEMORY'});
  const out=ctx.createBuffer(channels,n,rate),sink=new AudioBufferSink(track);let count=0;
  for await(const packet of sink.buffers()){
   if(isCancelled())throw Error('취소했어요.');
   const b=packet.buffer,start=Math.round(packet.timestamp*rate),len=Math.round(b.duration*rate);
   for(let ch=0;ch<channels;ch++){const src=b.getChannelData(ch),dest=out.getChannelData(ch);for(let i=0;i<len;i++){const at=start+i;if(at<0||at>=n)continue;const t=i*b.sampleRate/rate,k=Math.floor(t),f=t-k;dest[at]=(src[k]||0)*(1-f)+(src[Math.min(k+1,src.length-1)]||0)*f;}}
   if(++count%32===0){onProgress(Math.min(1,(packet.timestamp+b.duration)/seconds));await new Promise(r=>setTimeout(r,0));}
  }
  if(!count)throw Error('읽을 수 있는 오디오가 없어요.');return {buffer:out,reader:'오디오 분할 읽기'};
 }finally{input.dispose();}
}

export async function readFrameRate(file){const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});try{const track=await input.getPrimaryVideoTrack();if(!track)return 30;const stats=await track.computePacketStats(120),n=stats.averagePacketRate,rates=[23.976,24,25,29.97,30,50,59.94,60];return Number.isFinite(n)&&n>10&&n<121?rates.reduce((a,b)=>Math.abs(n-a)<Math.abs(n-b)?a:b):30;}finally{input.dispose();}}
