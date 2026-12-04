'use strict';
globalThis.DeullimCredits=(()=>{
 const rates={check:1,dialogue:3,sound:4};
 function quote(kind,seconds,free=false){if(!Object.hasOwn(rates,kind)||!Number.isFinite(seconds)||seconds<=0||seconds>1800.1)throw Error('영상 길이를 확인해 주세요.');const units=Math.max(1,Math.ceil(Math.round(seconds*10)/10/30));return {kind,seconds,units,rate:rates[kind],credits:free?0:units*rates[kind],free};}
 class Wallet{constructor(storage){this.storage=storage;this.state={balance:100,freeCheckUsed:false,entries:[]};try{const s=JSON.parse(storage.getItem('deullim-credit-preview-v1'));if(s&&Number.isSafeInteger(s.balance)&&s.balance>=0&&Array.isArray(s.entries))this.state={balance:s.balance,freeCheckUsed:!!s.freeCheckUsed,entries:s.entries.slice(-100)};}catch{}}
 save(){try{this.storage.setItem('deullim-credit-preview-v1',JSON.stringify(this.state));}catch{}}
 settle(id,q){if(this.state.entries.some(e=>e.id===id))return false;if(q.credits>this.state.balance)throw Error('체험 크레딧이 부족해요.');this.state.balance-=q.credits;if(q.kind==='check')this.state.freeCheckUsed=true;this.state.entries.push({id,kind:q.kind,seconds:q.seconds,credits:q.credits,at:Date.now()});this.state.entries=this.state.entries.slice(-100);this.save();return true;}
 topUp(){this.state.balance+=100;this.save();}
 }
 return {quote,Wallet,rates};
})();
