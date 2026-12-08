/* 들림 기준 v0.1: reproducible audio proxies, not speech comprehension or views. */
globalThis.DeullimCore=(()=>{
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),db=x=>20*Math.log10(Math.max(x,1e-9)),quantile=(a,p)=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y);return s[Math.floor((s.length-1)*p)];};
 function mono(ch){const x=new Float32Array(ch[0].length);for(const a of ch)for(let i=0;i<x.length;i++)x[i]+=a[i]/ch.length;return x;}
 function highpass(x,sr,hz=65){const y=new Float32Array(x.length),a=Math.exp(-2*Math.PI*hz/sr);let last=0,v=0;for(let i=0;i<x.length;i++){v=a*(v+x[i]-last);last=x[i];y[i]=v;}return y;}
 function resample(x,sr,to=16000){if(sr===to)return x.slice();const a=Math.exp(-2*Math.PI*Math.min(7000,to*.43)/sr),filtered=new Float32Array(x.length);let v=0;for(let i=0;i<x.length;i++){v=(1-a)*x[i]+a*v;filtered[i]=v;}const out=new Float32Array(Math.round(x.length*to/sr));for(let i=0;i<out.length;i++){const p=i*sr/to,k=Math.floor(p),t=p-k;out[i]=(filtered[k]||0)*(1-t)+(filtered[Math.min(k+1,x.length-1)]||0)*t;}return out;}
 function flatDamage(x,sr){const events=[];let run=0,start=0;for(let i=1;i<x.length;i++){const near=Math.abs(x[i])>.985,same=Math.abs(x[i])>.02&&Math.abs(x[i]-x[i-1])<1e-7;if(near||same){if(!run)start=i;run++;}else{if(run>=3)events.push({start:start/sr,end:i/sr});run=0;}}if(run>=3)events.push({start:start/sr,end:x.length/sr});return merge(events,.07).slice(0,100);}
 function merge(events,gap=.25){const out=[];for(const e of [...events].sort((a,b)=>a.start-b.start)){const p=out.at(-1);if(p&&e.start<=p.end+gap)p.end=Math.max(p.end,e.end);else out.push({...e});}return out;}
 function frames(x,sr,probs){const out=[],size=Math.round(sr*.1);for(let i=0;i<x.length;i+=size){let sum=0,peak=0;const end=Math.min(x.length,i+size);for(let j=i;j<end;j++){sum+=x[j]*x[j];peak=Math.max(peak,Math.abs(x[j]));}const start=i/sr,stop=end/sr,pp=probs.slice(Math.floor(start/.032),Math.ceil(stop/.032)),max=pp.length?Math.max(...pp):0,avg=pp.reduce((a,b)=>a+b,0)/(pp.length||1);out.push({start,end:stop,rms:Math.sqrt(sum/(end-i)),db:db(Math.sqrt(sum/(end-i))),peak,voice:avg>=.45&&max>=.65,quiet:max<.15,prob:max});}return out;}
 function analyse(x,sr,probs,originalDamage=null){
  const f=frames(x,sr,probs),speech=f.filter(a=>a.voice&&a.db>-65),quiet=f.filter(a=>a.quiet&&a.db>-90),speechSeconds=speech.reduce((n,a)=>n+a.end-a.start,0),quietSeconds=quiet.reduce((n,a)=>n+a.end-a.start,0),voiceMedian=quantile(speech.map(a=>a.db),.5),noiseMedian=quietSeconds>=.4?quantile(quiet.map(a=>a.db),.5):null,contrast=voiceMedian!==null&&noiseMedian!==null?voiceMedian-noiseMedian:null;
  const bins=[];for(let i=0;i<f.length;i+=5){const a=f.slice(i,i+5).filter(t=>t.voice);if(a.length>=2)bins.push({start:f[i].start,end:f[Math.min(i+4,f.length-1)].end,db:db(Math.sqrt(a.reduce((n,z)=>n+z.rms*z.rms,0)/a.length))});}
  const spread=bins.length>=3?quantile(bins.map(a=>a.db),.9)-quantile(bins.map(a=>a.db),.1):null,damage=originalDamage||flatDamage(x,sr),damageSeconds=damage.reduce((n,a)=>n+a.end-a.start,0),damagePenalty=clamp(damageSeconds/Math.max(x.length/sr,.1)*5000,0,55),hasVoice=speechSeconds>=.8;
  const clarity=hasVoice&&contrast!==null?Math.round(clamp(100-clamp((16-contrast)*3,0,55)-clamp((-30-voiceMedian)*2,0,30)-damagePenalty*.3,0,100)):null;
  const consistency=hasVoice&&spread!==null?Math.round(clamp(100-Math.max(0,spread-6)*5,0,100)):null;
  const noise=contrast!==null?Math.round(clamp(100-clamp((20-contrast)*2.5,0,50)-damagePenalty,0,100)):null;
  const metrics={speechSeconds,quietSeconds,voiceMedian,noiseMedian,contrast,spread,damageSeconds,damage,hasVoice};const issues=[];
  if(hasVoice&&contrast!==null&&contrast<14){const ranges=merge(speech.filter(a=>a.db-noiseMedian<12).map(a=>({start:a.start,end:a.end})),.2);for(const r of [...ranges].sort((a,b)=>{const severity=r=>{const z=f.filter(x=>x.start>=r.start&&x.end<=r.end);return z.reduce((n,x)=>n+Math.abs(x.db-(voiceMedian??0)),0)/Math.max(1,z.length);};return severity(b)-severity(a);}).slice(0,4))issues.push({...r,type:'clarity',title:'말이 배경에 묻힐 수 있어요',detail:'이 구간은 말소리와 배경 레벨 차이가 작아요. 배경에는 의도한 음악도 포함될 수 있어요.',fix:'가벼운 잡음 완화와 음량 정돈을 비교해 보세요.',priority:2});}
  if(consistency!==null){const middle=quantile(bins.map(a=>a.db),.5),ranges=merge(bins.filter(a=>Math.abs(a.db-middle)>4).map(a=>({start:a.start,end:a.end})),.15);for(const r of [...ranges].sort((a,b)=>{const severity=r=>{const z=f.filter(x=>x.start>=r.start&&x.end<=r.end);return z.reduce((n,x)=>n+Math.abs(x.db-(voiceMedian??0)),0)/Math.max(1,z.length);};return severity(b)-severity(a);}).slice(0,4))issues.push({...r,type:'consistency',title:'말소리 크기가 달라져요',detail:'다른 대사 구간에 비해 음량 차이가 커요. 강조한 말이라면 그대로 유지해도 괜찮아요.',fix:'변화 폭을 줄이는 음량 정돈을 적용해 보세요.',priority:3});}
  if(noise!==null&&contrast<17){for(const r of merge(quiet.filter(a=>a.db>noiseMedian-2).map(a=>({start:a.start,end:a.end})),.1).filter(a=>a.end-a.start>=.3).sort((a,b)=>{const energy=r=>{const z=quiet.filter(x=>x.start>=r.start&&x.end<=r.end);return z.reduce((n,x)=>n+x.rms*x.rms,0)/Math.max(1,z.length);};return energy(b)-energy(a);}).slice(0,3))issues.push({...r,type:'noise',title:'대사 사이에 배경 소리가 들려요',detail:'잡음인지 의도한 배경음인지 자동으로 확정할 수 없어요. 먼저 들어보세요.',fix:'클리닝이 필요한 경우에만 가벼운 잡음 완화를 선택하세요.',priority:4});}
  for(const r of damage.slice(0,3))issues.push({start:Math.max(0,r.start-.15),end:Math.min(x.length/sr,r.end+.3),type:'noise',title:'클리핑·파형 손상이 의심돼요',detail:'평평하게 잘린 파형이나 큰 피크가 감지됐어요. 음량을 낮춰도 이미 생긴 왜곡은 남을 수 있어요.',fix:'가능하면 원본 녹음·편집에서 음량을 낮춰 다시 내보내세요.',priority:1});
  issues.sort((a,b)=>a.priority-b.priority||a.start-b.start);
  return {version:'deullim-audio-v0.1',scores:{clarity,consistency,noise},metrics,frames:f,issues:issues.slice(0,12),confidence:hasVoice?(contrast!==null?'지표 기반 추정':'배경 비교 구간 부족'):'대사 판단 어려움'};
 }
 function fft(re,im,inverse=false){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}for(let len=2;len<=n;len<<=1){const angle=(inverse?2:-2)*Math.PI/len,wr=Math.cos(angle),wi=Math.sin(angle);for(let i=0;i<n;i+=len){let ar=1,ai=0;for(let j=0;j<len/2;j++){const k=i+j,q=k+len/2,tr=re[q]*ar-im[q]*ai,ti=re[q]*ai+im[q]*ar;re[q]=re[k]-tr;im[q]=im[k]-ti;re[k]+=tr;im[k]+=ti;const t=ar*wr-ai*wi;ai=ar*wi+ai*wr;ar=t;}}}if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}}
 function spectralClean(x,sr,probs,strength=.5,speechFloor=0,speechContext=null){const n=2048,hop=n/2,win=Float64Array.from({length:n},(_,i)=>Math.sin(Math.PI*i/n)),profile=new Float64Array(n),re=new Float64Array(n),im=new Float64Array(n);let count=0;
  for(let at=0;at+n<x.length;at+=hop*3){const t=(at+n/2)/sr,p=probs[Math.floor(t/.032)]??1;if(p>.12)continue;let frameEnergy=0;for(let i=0;i<n;i++){re[i]=x[at+i]*win[i];im[i]=0;frameEnergy+=re[i]*re[i];}if(frameEnergy<n*1e-12)continue;fft(re,im);for(let i=0;i<n;i++)profile[i]+=re[i]*re[i]+im[i]*im[i];if(++count>=200)break;}
  if(count<3)return {data:x.slice(),applied:false};for(let i=0;i<n;i++)profile[i]/=count;
  const out=new Float64Array(x.length+n),weights=new Float64Array(x.length+n),previous=new Float64Array(n).fill(1);
  for(let at=-hop;at<x.length;at+=hop){for(let i=0;i<n;i++){re[i]=(x[at+i]||0)*win[i];im[i]=0;}fft(re,im);const t=Math.max(0,(at+n/2)/sr),voice=(probs[Math.floor(t/.032)]||0)>.4,context=speechContext?.[Math.floor(t/.02)]||0,baseFloor=voice?Math.max(speechFloor,.18,.75-strength*.55):Math.max(.045,.5-strength*.45),floor=Math.max(baseFloor,speechFloor*context);for(let i=0;i<n;i++){const power=re[i]*re[i]+im[i]*im[i],g=Math.sqrt(clamp(1-(.7+strength*1.3)*profile[i]/Math.max(power,1e-20),floor*floor,1));previous[i]=.7*previous[i]+.3*g;re[i]*=previous[i];im[i]*=previous[i];}fft(re,im,true);for(let i=0;i<n;i++)if(at+i>=0&&at+i<x.length){out[at+i]+=re[i]*win[i];weights[at+i]+=win[i]*win[i];}}
  return {data:Float32Array.from(out.subarray(0,x.length),(v,i)=>v/Math.max(weights[i],1e-9)),applied:true};
 }
 // Shared stereo gain, speech-only analysis and interpolated 100ms controls.
 // Quiet gaps inherit the closest speech gain rather than being normalized as speech.
 function levelDialogue(channels,sr,probs,amount=.9,preserve=false,reference=null,continuous=false){
  const out=channels.map(c=>c.slice()),f=frames(mono(out),sr,probs),levels=[];
  for(let j=0;j<f.length;j++){const radius=preserve?4:2,z=f.slice(Math.max(0,j-radius),Math.min(f.length,j+radius+1)).filter(a=>a.voice&&a.db>-60);levels.push(z.length>=2?db(Math.sqrt(z.reduce((n,a)=>n+a.rms*a.rms,0)/z.length)):null);}
  const valid=levels.filter(v=>v!==null);if(!valid.length)return out;
  const target=-22,middle=quantile(valid,.5),base=clamp(target-middle,-18,18),gains=levels.map(v=>v===null?null:continuous?clamp(base+clamp((middle-v)*.35,-2,2),-18,18):clamp((target-v)*(.7+.3*amount),-18,18));
  let previous=null;for(let i=0;i<gains.length;i++){if(gains[i]!==null)previous=gains[i];else if(previous!==null)gains[i]=previous;}
  let next=0;for(let i=gains.length-1;i>=0;i--){if(gains[i]!==null)next=gains[i];else gains[i]=next;}
  // Noise-like pauses must not inherit a large boost from a neighbouring quiet word.
  if(reference&&!continuous)for(let j=0;j<gains.length;j++){const f=reference.frames[j];if(f&&(f.quiet||reference.noiseRejected?.[j]))gains[j]=Math.min(0,gains[j])+Math.max(0,gains[j])*(reference.noiseRejected?.[j]?0:(reference.speechSupport?.[j]||0));}
  let env=gains[0],peak=0;
  for(let i=0;i<out[0].length;i++){const t=i/sr/.1-.5,k=Math.max(0,Math.floor(t)),u=clamp(t-k,0,1),goal=gains[Math.min(k,gains.length-1)]*(1-u)+gains[Math.min(k+1,gains.length-1)]*u;
   env+=(goal-env)*(1-Math.exp(-1/(sr*(continuous?.45:preserve?.15:.045))));const gain=10**(env/20);for(const c of out){c[i]*=gain;peak=Math.max(peak,Math.abs(c[i]));}}
  // Linked peak limiting with 5ms look-ahead: preserve sample alignment and duration.
  const ahead=Math.max(1,Math.round(sr*.005)),capacity=ahead+2,indices=new Int32Array(capacity),values=new Float32Array(capacity),peaks=new Float32Array(out[0].length);let head=0,tail=0;
  for(let i=out[0].length-1;i>=0;i--){let v=0;for(const c of out)v=Math.max(v,Math.abs(c[i]));while(tail>head&&values[(tail-1)%capacity]<=v)tail--;indices[tail%capacity]=i;values[tail%capacity]=v;tail++;while(tail>head&&indices[head%capacity]>=i+ahead)head++;peaks[i]=values[head%capacity];}
  let limiter=1;for(let i=0;i<peaks.length;i++){const goal=Math.min(1,.89/Math.max(peaks[i],1e-9));limiter=goal<limiter?goal:limiter+(goal-limiter)*(1-Math.exp(-1/(sr*.08)));for(const c of out)c[i]*=limiter;}
  return out;
 }
 // Require temporal support before an isolated VAD blip can reopen the dry path.
 // Breaths/consonants remain protected around speech: 180ms lead, 650ms hold,
 // then a 350ms continuous release. This is a speech proxy, not a semantic classifier.
 function speechProtection(probs,count,step=.02,hold=.65,release=.35){
  const supported=probs.map((p,i)=>{const lo=Math.max(0,i-1),hi=Math.min(probs.length,i+2),z=probs.slice(lo,hi);return (p>.08&&z.filter(v=>v>.08).length>=3)||(p>.65&&z.filter(v=>v>.65).length>=2);});
  const core=Array.from({length:count},(_,i)=>!!supported[Math.min(probs.length-1,Math.floor(i*step/.032))]),mask=new Float32Array(count);let last=-1e9;
  for(let j=0;j<count;j++){let future=false;for(let k=j;k<Math.min(count,j+Math.ceil(.18/step));k++)if(core[k]){future=true;break;}if(core[j])last=j;const age=(j-last)*step;mask[j]=future?1:age<hold?1:age<hold+release?1-(age-hold)/release:0;}
  return mask;
 }
 // Repair only very short, isolated impulses in unprotected pauses. Wider sounds,
 // speech/breath guards and file edges are left untouched. Stereo channels share edits.
 function repairImpulses(channels,sr,probs){
  const out=channels.map(c=>c.slice()),n=out[0].length,step=Math.max(1,Math.round(sr*.02)),mask=speechProtection(probs,Math.ceil(n/step)),envelope=new Float32Array(n),bin=Math.max(1,Math.round(sr*.001)),energy=new Float64Array(Math.ceil(n/bin)+1);
  for(let i=0;i<n;i++){for(const c of channels)envelope[i]=Math.max(envelope[i],Math.abs(c[i]));energy[Math.floor(i/bin)+1]+=envelope[i]**2;}
  for(let i=1;i<energy.length;i++)energy[i]+=energy[i-1];
  const radius=Math.max(12,Math.round(sr*.012)),exclude=Math.max(3,Math.round(sr*.002)),join=Math.max(1,Math.round(sr*.0003)),maxWidth=Math.max(2,Math.round(sr*.002)),pad=Math.max(1,Math.round(sr*.00008));let repaired=0,repairedSamples=0;
  const limit=i=>{const a=Math.max(0,Math.floor((i-radius)/bin)),b=Math.max(a,Math.floor((i-exclude)/bin)),c=Math.min(energy.length-1,Math.ceil((i+exclude)/bin)),d=Math.min(energy.length-1,Math.ceil((i+radius)/bin)),rms=Math.sqrt((energy[b]-energy[a]+energy[d]-energy[c])/Math.max(1,(b-a+d-c)*bin));return Math.max(.018,rms*8);};
  for(let i=radius;i<n-radius;i++){
   if(mask[Math.floor(i/step)]>.01||envelope[i]<limit(i))continue;
   const threshold=limit(i);let end=i,last=i;
   while(end+1<n-radius&&end-last<=join){end++;if(envelope[end]>threshold*.6)last=end;}
   if(last-i+1>maxWidth){i=last;continue;}
   const a=i-pad,b=last+pad+1;if(mask[Math.floor(b/step)]>.01){i=last;continue;}
   // Reject broad attacks: the surrounding boundaries must have settled again.
   if(envelope[a]>threshold*.6||envelope[b]>threshold*.6){i=last;continue;}
   for(const c of out){const left=c[a],right=c[b];for(let k=a+1;k<b;k++)c[k]=left+(right-left)*(k-a)/(b-a);}
   repaired++;repairedSamples+=b-a-1;i=b;
  }
  return {channels:out,repaired,repairedSamples};
 }
 // After levelling, cap *rises* in pause noise against a robust quiet reference.
 // Never add room tone or normalize silence upwards. Shared gain, look-ahead and
 // slow recovery avoid independent stereo gates and repeated open/close pumping.
 function stabilizePauses(channels,sr,probs,strength=.9,speechContext=null){
  const n=channels[0].length,step=Math.max(1,Math.round(sr*.02)),count=Math.ceil(n/step),mask=speechProtection(probs,count,.02,.25,.25),rms=new Float32Array(count),quiet=[];
  if(speechContext)for(let j=0;j<count;j++){const t=Math.max(0,j/5-.5),k=Math.floor(t),u=t-k;mask[j]=Math.max(mask[j],(speechContext[Math.min(k,speechContext.length-1)]||0)*(1-u)+(speechContext[Math.min(k+1,speechContext.length-1)]||0)*u);}
  for(let j=0;j<count;j++){let maximum=0;for(const c of channels){let sum=0;for(let i=j*step;i<Math.min(n,(j+1)*step);i++)sum+=c[i]*c[i];maximum=Math.max(maximum,Math.sqrt(sum/Math.max(1,Math.min(step,n-j*step))));}rms[j]=maximum;if(mask[j]<.01&&maximum>1e-7)quiet.push(db(maximum));}
  if(quiet.length<15)return {channels:channels.map(c=>c.slice()),applied:false,referenceDbfs:null};
  const reference=clamp(quantile(quiet,.3),-70,-48),target=10**(reference/20),floor=10**((-12-12*clamp(strength,0,1))/20),goals=new Float32Array(count);
  for(let j=0;j<count;j++){let loud=rms[j];for(let k=j;k<Math.min(count,j+4);k++)loud=Math.max(loud,rms[k]);const quietGain=clamp(target/Math.max(loud,1e-9),floor,1);goals[j]=quietGain+(1-quietGain)*mask[j];}
  const out=channels.map(c=>c.slice());let gain=goals[0];
  for(let i=0;i<n;i++){const t=i/step,j=Math.min(count-1,Math.floor(t)),u=t-j,goal=goals[j]*(1-u)+goals[Math.min(j+1,count-1)]*u,protectedNow=mask[j]>.5;const seconds=goal<gain?.012:protectedNow?.025:.45;gain+=(goal-gain)*(1-Math.exp(-1/(sr*seconds)));for(const c of out)c[i]*=gain;}
  return {channels:out,applied:true,referenceDbfs:reference};
 }
 // Protect uncertain consonants, breaths and phrase tails, not just VAD-positive vowels.
 // A small dry floor keeps room tone continuous instead of snapping to digital silence.
 function protectSpeech(original,filtered,sr,probs,strength=.9){const out=filtered.map(c=>c.slice()),drySignal=mono(original),wetSignal=mono(filtered),step=Math.max(1,Math.round(sr*.02)),count=Math.ceil(drySignal.length/step),mask=speechProtection(probs,count),ratios=new Float32Array(count),contrasts=new Float32Array(count),room=quantile(frames(drySignal,sr,probs).filter(f=>f.quiet&&f.db>-90).map(f=>f.db),.5);
  for(let j=0;j<count;j++){let dry=0,wet=0;for(let i=j*step;i<Math.min(drySignal.length,(j+1)*step);i++){dry+=drySignal[i]**2;wet+=wetSignal[i]**2;}ratios[j]=Math.sqrt(wet/Math.max(dry,1e-15));contrasts[j]=room===null?1:clamp((db(Math.sqrt(dry/Math.max(1,Math.min(step,drySignal.length-j*step))))-room-3)/12,0,1);}
  // Reliable, retained voice anchors protect nearby soft words and breaths. A noise
  // detector alone must not decide to remove a phrase tail. The protection expires
  // continuously, so a distant VAD-positive noise cannot hold the dry path open.
  const reliable=Array.from({length:count},(_,j)=>{const p=probs[Math.min(probs.length-1,Math.floor(j*.02/.032))]||0;return p>.45&&(ratios[j]>.45||contrasts[j]>.8);}),support=new Float32Array(count);let last=-1e9;
  for(let j=0;j<count;j++){let future=false;for(let k=j;k<Math.min(count,j+8);k++)if(reliable[k]){future=true;break;}if(reliable[j])last=j;const age=(j-last)*.02;support[j]=future?1:age<.3?1:age<.7?1-(age-.3)/.4:0;}
  // Only extend gentler spectral processing where retained energy or contrast supports
  // a real soft detail. A VAD hangover over stationary noise is not enough.
  const details=Float32Array.from(support,(v,j)=>v*clamp(Math.max(ratios[j]/.4,contrasts[j]),0,1));
  // Prefer the source for short, supported low-energy syllables between reliable
  // voice anchors. The VAD alone cannot open this path over distant pause noise.
  const supported=speechProtection(probs,count,.02,.12,.12),fragile=Float32Array.from(support,(v,j)=>{const lo=Math.max(0,Math.floor((j*.02-.08)/.032)),hi=Math.min(probs.length,Math.ceil((j*.02+.08)/.032)),pp=probs.slice(lo,hi),p=pp.reduce((a,b)=>a+b,0)/Math.max(1,pp.length);return v>.5&&supported[j]>.5&&p>.15?clamp((.65-ratios[j])/.45,0,1)*v:0;});
  // Keep a short trailing breath guard; do not reopen stationary room noise
  // solely because speech will start shortly. Confident quiet rejections must
  // also avoid inheriting the following word's positive levelling gain.
  let blend=.08,lastSpeech=-1e9;
  for(let i=0;i<out[0].length;i++){const j=Math.min(count-1,Math.floor(i/step)),p=probs[Math.min(probs.length-1,Math.floor(j*.02/.032))]||0;if(p>.15)lastSpeech=j;const loss=clamp((.45-ratios[j])/.45,0,1),protectedDry=Math.min(.23+.4*loss+.1*(1-strength)+.15*details[j],.24+.4*Math.max(contrasts[j],support[j])+.15*details[j]),roomLike=contrasts[j]<.25&&ratios[j]<.15&&p<.08&&j-lastSpeech>15,goal=roomLike?.08:Math.max(.08+mask[j]*(protectedDry-.08),.86*fragile[j]);blend+=(goal-blend)*(1-Math.exp(-1/(sr*(goal>blend?.015:.12))));for(let k=0;k<out.length;k++)out[k][i]=out[k][i]*(1-blend)+original[k][i]*blend;}
  const dryFrames=frames(drySignal,sr,probs),wetFrames=frames(wetSignal,sr,probs);out.speechDetails=Float32Array.from(details,(v,j)=>Math.max(v,fragile[j]));out.speechSupport=dryFrames.map((f,j)=>support[Math.min(count-1,j*5+2)]);out.noiseRejected=dryFrames.map((f,j)=>f.quiet&&Number.isFinite(room)&&f.db<room+6&&wetFrames[j].db-f.db < -16&&Math.max(...out.speechDetails.slice(j*5,j*5+5))<.35);return out;
 }
 // Natural mode keeps one linked dry/wet ratio for the complete recording.
 // No VAD-driven switching: quiet breaths retain source and room tone does not
 // jump when protection opens. Strength controls reduction, not a silence gate.
 function naturalSpeechMix(original,filtered,strength=.85){
  const dry=clamp(.82-.2*clamp(strength,0,1),.62,.82),out=original.map((c,k)=>Float32Array.from(c,(v,i)=>v*dry+filtered[k][i]*(1-dry)));
  out.continuousNatural=true;out.originalMix=dry;return out;
 }
 // Use one fixed, linked low-frequency curve only when measured pauses are
 // bass-heavy relative to speech. No VAD switching during playback; frequencies
 // above 350 Hz (including breath detail) remain unchanged.
 function reduceStationaryRumble(channels,sr,probs){
  const x=mono(channels),n=2048,hop=n/2,win=Float64Array.from({length:n},(_,i)=>Math.sin(Math.PI*i/n)),re=new Float64Array(n),im=new Float64Array(n),energy={noise:[0,0,0],voice:[0,0,0]};
  for(let at=0;at+n<=x.length;at+=hop*3){const p=probs[Math.floor((at+n/2)/sr/.032)]??.5,kind=p<.08?'noise':p>.8?'voice':null;if(!kind)continue;for(let i=0;i<n;i++){re[i]=x[at+i]*win[i];im[i]=0;}fft(re,im);let low=0,total=0;for(let k=1;k<n/2;k++){const hz=k*sr/n,power=re[k]**2+im[k]**2;if(hz<300)low+=power;if(hz<8000)total+=power;}if(total<1e-8)continue;energy[kind][0]+=low;energy[kind][1]+=total;energy[kind][2]++;}
  const noise=energy.noise[0]/Math.max(energy.noise[1],1e-20),voice=energy.voice[0]/Math.max(energy.voice[1],1e-20);
  if(energy.noise[2]*hop*3/sr<.4||energy.voice[2]*hop*3/sr<.8||noise<.55||noise-voice<.3)return {channels,applied:false,noiseLowFraction:noise,voiceLowFraction:voice};
  const curve=Float64Array.from({length:n},(_,k)=>{const hz=Math.min(k,n-k)*sr/n;return 10**(-5*clamp((350-hz)/190,0,1)/20);});
  const out=channels.map(x=>{const y=new Float64Array(x.length),weight=new Float64Array(x.length);for(let at=-hop;at<x.length;at+=hop){for(let i=0;i<n;i++){re[i]=(x[at+i]||0)*win[i];im[i]=0;}fft(re,im);for(let i=0;i<n;i++){re[i]*=curve[i];im[i]*=curve[i];}fft(re,im,true);for(let i=0;i<n;i++)if(at+i>=0&&at+i<x.length){y[at+i]+=re[i]*win[i];weight[at+i]+=win[i]**2;}}return Float32Array.from(y,(v,i)=>v/Math.max(weight[i],1e-9));});
  return {channels:out,applied:true,noiseLowFraction:noise,voiceLowFraction:voice};
 }
 function qualityCheck(original,processed,sr,probs,before,after){let peak=0;for(const c of processed)for(const v of c)peak=Math.max(peak,Math.abs(v));const referenceDelta=(after.metrics.voiceMedian??0)-(before.metrics.voiceMedian??0),voice=before.frames.filter(f=>f.voice&&f.db>-60);const runs=merge(before.frames.filter(f=>f.voice).map(f=>({start:f.start,end:f.end})),.15),reviewRegions=runs.filter(r=>r.end-r.start>.3&&r.end<original[0].length/sr-.2).slice(0,3).map(r=>({start:Math.max(0,r.end-.35),end:Math.min(original[0].length/sr,r.end+.65)}));let attenuated=0;for(const f of voice){const i=Math.round(f.start/.1),next=after.frames[i];if(next&&next.db-f.db-referenceDelta < -12)attenuated++;}return {speechSpreadBefore:before.metrics.spread,speechSpreadAfter:after.metrics.spread,backgroundBefore:before.metrics.noiseMedian,backgroundAfter:after.metrics.noiseMedian,samplePeakDbfs:db(peak),durationPreserved:original[0].length===processed[0].length,reviewRegions,voiceAttenuationFraction:voice.length?attenuated/voice.length:null,note:'RMS·샘플 피크 점검이며 LUFS·트루피크·발음 명료도 평가가 아닙니다.'};}
 function improve(channels,sr,probs,before,options){let out=channels.map(c=>c.slice()),noiseApplied=false;const amount=options.strength??.9,continuousNatural=!!channels.continuousNatural&&!!options.preserveSpeech,levelReference=channels.noiseRejected?{...before,noiseRejected:channels.noiseRejected,speechSupport:channels.speechSupport}:before;
  if((options.noise||options.residual)&&!continuousNatural){out=out.map(x=>{const r=spectralClean(highpass(x,sr),sr,probs,options.residual?amount*(options.preserveSpeech?.3:.75):amount,options.preserveSpeech?.82:0,options.preserveSpeech?channels.speechDetails:null);noiseApplied||=r.applied;return r.data;});}
  const rumble=continuousNatural&&(options.noise||options.residual)?reduceStationaryRumble(out,sr,probs):null;if(rumble?.applied){out=rumble.channels;noiseApplied=true;}
  if(options.level)out=levelDialogue(out,sr,probs,amount,options.preserveSpeech,(options.noise||options.residual)?levelReference:null,continuousNatural);
  const pauses=(options.noise||options.residual)&&!continuousNatural?stabilizePauses(out,sr,probs,amount,options.preserveSpeech?channels.speechSupport:null):null;if(pauses)out=pauses.channels;
  let peak=0;for(const c of out)for(const v of c)peak=Math.max(peak,Math.abs(v));const trim=peak>.89?.89/peak:1;if(trim<1)for(const c of out)for(let i=0;i<c.length;i++)c[i]*=trim;
  return {channels:out,noiseApplied,rumbleApplied:!!rumble?.applied,pauseApplied:!!pauses?.applied,pauseReferenceDbfs:pauses?.referenceDbfs??null,peakTrimDb:db(trim)};
 }
 function wav(ch,sr){const n=ch[0].length,channels=ch.length,bytes=n*channels*3,buffer=new ArrayBuffer(44+bytes),v=new DataView(buffer);const s=(at,t)=>{for(let i=0;i<t.length;i++)v.setUint8(at+i,t.charCodeAt(i));};s(0,'RIFF');v.setUint32(4,36+bytes,true);s(8,'WAVE');s(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,sr,true);v.setUint32(28,sr*channels*3,true);v.setUint16(32,channels*3,true);v.setUint16(34,24,true);s(36,'data');v.setUint32(40,bytes,true);let at=44;for(let i=0;i<n;i++)for(const c of ch){let q=Math.round(clamp(c[i],-1,1)*8388607);v.setUint8(at++,q&255);v.setUint8(at++,(q>>8)&255);v.setUint8(at++,(q>>16)&255);}return buffer;}
 return {clamp,db,quantile,mono,resample,analyse,improve,levelDialogue,spectralClean,speechProtection,repairImpulses,stabilizePauses,protectSpeech,naturalSpeechMix,reduceStationaryRumble,qualityCheck,wav,fft,flatDamage};
})();
