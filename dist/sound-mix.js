'use strict';
globalThis.DeullimSound=(()=>{
 function sample(kind,sr,seed=1,seconds=null){const length=Math.round(sr*(seconds??(kind==='pop'?.13:.32))),x=new Float32Array(length);let noise=0;for(let i=0;i<length;i++){seed=(seed*1664525+1013904223)>>>0;const t=i/sr,u=i/length;noise=.5*noise+.5*(seed/4294967296*2-1);const env=Math.sin(Math.PI*u)**2;if(kind==='pop')x[i]=Math.sin(2*Math.PI*(850*t-1700*t*t))*Math.exp(-u*8)*Math.min(1,u*30)*.7;else x[i]=noise*env*(kind==='soft'?.55:1); }let peak=0;for(const s of x)peak=Math.max(peak,Math.abs(s));if(peak>0)for(let i=0;i<x.length;i++)x[i]*=.9/peak;return x;}
 function audioOnset(data,sr){const size=Math.max(1,Math.round(sr*.005)),energy=[];let maximum=0;for(let i=0;i<data.length;i+=size){let sum=0;for(let j=i;j<Math.min(data.length,i+size);j++)sum+=data[j]*data[j];const rms=Math.sqrt(sum/size);energy.push(rms);maximum=Math.max(maximum,rms);}if(maximum<1e-7)return 0;let onset=0;for(let i=0;i<energy.length;i++){if(energy[i]>maximum*.12&&(energy[i+1]||0)>maximum*.08){onset=i*size;break;}}return Math.max(0,onset-Math.round(sr*.004));}
 function singleStep(data,sr){const start=audioOnset(data,sr);return data.subarray(start,Math.min(data.length,start+Math.round(sr*.38)));}
 function mix(channels,sr,cuts,probs,volumeDb=0,assets={}){const out=channels.map(x=>x.slice());let applied=0;for(const cut of cuts.filter(x=>x.enabled)){const asset=cut.assetId?assets[cut.assetId]:null;if(cut.sourceType==='action'&&!asset)continue;
  const foot=asset&&cut.kind==='footsteps',fx=foot?singleStep(asset.data,sr):asset?.data||sample(cut.kind,sr,Math.round(cut.time*1000)+1,Number.isFinite(cut.end)?Math.max(.03,Math.min(2,cut.end-cut.time)):null),points=foot&&Array.isArray(cut.syncPoints)&&cut.syncPoints.length?cut.syncPoints.filter(t=>t>=cut.time&&t<cut.end):[cut.time];let added=false;
  for(const point of points){const offset=foot?0:Math.max(0,Math.round((cut.offset||0)*sr)),length=asset?Math.min(Math.round(Math.max(.01,cut.end-point)*sr),Math.max(0,Math.min(fx.length,Number.isFinite(cut.sourceEnd)?Math.round(cut.sourceEnd*sr):fx.length)-offset),Math.round(sr*20)):fx.length,start=Math.round(point*sr),distance=cut.perspective==='far'?-6:cut.perspective==='mid'?-2:0,gain=10**((cut.gainDb+volumeDb+distance)/20);if(start<0||start>=out[0].length||length<1)continue;added=true;
   for(let i=0;i<length&&start+i<out[0].length;i++){const voice=(probs[Math.floor((start+i)/sr/.032)]||0)>.45,duck=voice?.25:1,fade=asset||cut.fadeIn||cut.fadeOut?Math.min(1,(cut.fadeIn??.004)>0?i/(sr*(cut.fadeIn??.004)):1,(cut.fadeOut??(foot?.025:.04))>0?(length-1-i)/(sr*(cut.fadeOut??(foot?.025:.04))):1):1,value=fx[i+offset]||0;for(const ch of out)ch[start+i]+=value*gain*duck*Math.max(0,fade);}}
  if(added)applied++;
 }
 let peak=0;for(const c of out)for(const value of c)peak=Math.max(peak,Math.abs(value));const trim=peak>.89?.89/peak:1;if(trim<1)for(const c of out)for(let i=0;i<c.length;i++)c[i]*=trim;return {channels:out,applied,trimDb:20*Math.log10(trim)};
 }

 return {sample,mix,audioOnset,singleStep};
})();
