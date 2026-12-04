globalThis.DeullimTimelineMath=(()=>{
const snapFrame=(seconds,fps=30)=>Math.round(seconds*fps)/fps;
function dragBounds(start,end,delta,total,fps=30){const length=end-start,time=Math.max(0,Math.min(total-length,snapFrame(start+delta,fps)));return {time,end:time+length};}
const dragGain=(start,dy,fine=false)=>Math.max(-36,Math.min(0,Math.round((start-dy*(fine?.05:.2))*10)/10));

return {snapFrame,dragBounds,dragGain};})();
