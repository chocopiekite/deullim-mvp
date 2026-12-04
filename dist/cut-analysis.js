'use strict';
globalThis.DeullimCuts=(()=>{
 function difference(a,b){let delta=0,hist=0;for(let i=0;i<a.pixels.length;i++)delta+=Math.abs(a.pixels[i]-b.pixels[i]);for(let i=0;i<a.hist.length;i++)hist+=Math.abs(a.hist[i]-b.hist[i]);return delta/a.pixels.length/255*.55+hist/2*.45;}
 function signature(rgba){const pixels=new Uint8Array(rgba.length/4*3),hist=new Float32Array(24);let j=0;for(let i=0;i<rgba.length;i+=4)for(let k=0;k<3;k++){pixels[j++]=rgba[i+k];hist[k*8+Math.min(7,rgba[i+k]>>5)]++;}for(let i=0;i<hist.length;i++)hist[i]/=rgba.length/4*3;return {pixels,hist};}
 async function scan(url,seconds,update,cancelled){const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.src=url;const canvas=document.createElement('canvas');canvas.width=64;canvas.height=36;const c=canvas.getContext('2d',{willReadFrequently:true});const cuts=[],step=Math.max(.5,seconds/1800);
 const event=(name,action)=>new Promise((resolve,reject)=>{const end=()=>{clearTimeout(timer);v.removeEventListener(name,ok);v.removeEventListener('error',bad);},ok=()=>{end();resolve();},bad=()=>{end();reject(Error('컷 분석용 영상을 읽지 못했어요.'));},timer=setTimeout(()=>{end();reject(Error('컷 분석이 지연됐어요. 다시 시도해 주세요.'));},12000);v.addEventListener(name,ok,{once:true});v.addEventListener('error',bad,{once:true});action?.();});
 try{if(v.readyState<1)await event('loadedmetadata');const frame=async t=>{if(cancelled())throw Error('취소했어요.');if(Math.abs(v.currentTime-t)>.005)await event('seeked',()=>{v.currentTime=t;});if(v.readyState<2)await event('loadeddata');c.drawImage(v,0,0,64,36);return signature(c.getImageData(0,0,64,36).data);};let previous=await frame(.01),previousT=.01;
 for(let t=step;t<seconds-.15;t+=step){const current=await frame(t),score=difference(previous,current);if(score>.23&&t-(cuts.at(-1)?.time||-10)>.9){let lo=previousT,hi=t;for(let j=0;j<4;j++){const mid=(lo+hi)/2,probe=await frame(mid);if(difference(previous,probe)>.23)hi=mid;else lo=mid;}cuts.push({id:'cut-'+cuts.length,time:Math.round(hi*100)/100,score:Math.round(score*100),enabled:true,kind:'soft',gainDb:-18});}previous=current;previousT=t;update(t/seconds,cuts.length);if(cuts.length>=120)break;}
 return {cuts,step,limited:cuts.length>=120};
 }finally{v.pause();v.removeAttribute('src');v.load();}
 }
 return {difference,signature,scan};
})();
