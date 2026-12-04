globalThis.DeullimTimelineMath=(()=>{
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const snapFrame=(seconds,fps=30)=>Math.round(seconds*fps)/fps;
function dragBounds(start,end,delta,total,fps=30){const length=end-start,time=Math.max(0,Math.min(total-length,snapFrame(start+delta,fps)));return {time,end:time+length};}
const dragGain=(start,dy,fine=false)=>clamp(Math.round((start-dy*(fine?.05:.2))*10)/10,-36,0);
function fades(length,fadeIn=0,fadeOut=0){return {fadeIn:clamp(fadeIn,0,length),fadeOut:clamp(fadeOut,0,length)};}
function trimBounds(event,side,delta,total,fps=30,sourceDuration=Infinity){const min=1/fps,offset=event.offset||0;let time=event.time,end=event.end,nextOffset=offset;if(side==='left'){time=clamp(snapFrame(time+delta,fps),Math.max(0,event.time-offset),end-min);nextOffset=offset+time-event.time;}else end=clamp(snapFrame(end+delta,fps),time+min,Math.min(total,time+sourceDuration-offset));const length=end-time;return {time,end,offset:nextOffset,sourceEnd:nextOffset+length,...fades(length,event.fadeIn??.004,event.fadeOut??.04)};}
return {snapFrame,dragBounds,dragGain,trimBounds,fades};})();
