// Fast, bounded local Korean editing intents. No eval and no claim of arbitrary chat understanding.
export function parseEdit(text){const s=String(text||'').trim().toLowerCase().replace(/(한|일)\s*초/g,'1초').replace(/반\s*초/g,'0.5초');if(!s||s.length>300)return {error:'수정할 내용을 300자 이내로 적어 주세요.'};if(/하지\s*마|말고|말아|지우지|삭제하지|안\s*돼/.test(s))return {error:'부정 조건이 섞인 요청은 안전하게 처리하지 않았어요. 원하는 동작만 적어 주세요. 예: 조금 작게 해줘'};const operations=[];
 if(/삭제|지워|지우|없애|빼\s*줘|제거/.test(s))return {operations:[{type:'delete'}]};
 if(/다시\s*켜|음소거\s*해제|소리\s*켜/.test(s))operations.push({type:'enabled',value:true});else if(/음소거|소리\s*꺼|끄기/.test(s))operations.push({type:'enabled',value:false});
 const seconds=s.match(/(-?\d+(?:\.\d+)?)\s*초/),number=seconds?Number(seconds[1]):null;
 if(/재생\s*(막대|위치)|여기(에|로)/.test(s))operations.push({type:'playhead'});
 else if(/다음\s*컷/.test(s))operations.push({type:'next-cut'});
 else if(/원래\s*(자리|위치|시점)|분석한\s*위치/.test(s))operations.push({type:'observed'});
 else if(/대사\s*(시작\s*)?(직)?전/.test(s))operations.push({type:'before-voice'});
 else if(/(앞으로|앞당|빠르|당겨|땡겨)/.test(s))operations.push({type:'move',delta:-Math.min(600,Math.abs(number??.2))});
 else if(/(뒤로|늦|미뤄|밀어)/.test(s))operations.push({type:'move',delta:Math.min(600,Math.abs(number??.2))});
 else if(number!==null&&/위치|이동|맞춰|옮겨|초(에|로)/.test(s))operations.push({type:'position',value:Math.max(0,Math.min(1800,number))});
 if(/짧게|줄여.*길이|길이.*줄|끝.*잘라/.test(s))operations.push({type:'duration-delta',delta:-Math.abs(number??.3)});
 else if(/길게|늘려/.test(s)&&!s.includes('페이드'))operations.push({type:'duration-delta',delta:Math.abs(number??.3)});
 const db=s.match(/(-?\d+(?:\.\d+)?)\s*(?:db|데시벨)/),amount=db?Math.min(24,Math.abs(Number(db[1]))):3;
 if(/작게|낮춰|조용|음량.*줄|볼륨.*줄/.test(s))operations.push({type:'gain',delta:-amount});
 else if(/크게|높여|키워|볼륨.*올|음량.*올/.test(s))operations.push({type:'gain',delta:amount});
 else if(db)operations.push({type:'gain-to',value:Number(db[1])});
 if(/페이드|부드럽|자연스럽/.test(s))operations.push({type:'soften'});
 if(/바꿔|바꾸|교체|다른.*소리/.test(s)){
  const material=/나무|목재/.test(s)?'wood':/금속|철문|철제/.test(s)?'metal':/유리/.test(s)?'glass':/카펫/.test(s)?'carpet':/자갈/.test(s)?'gravel':/콘크리트/.test(s)?'concrete':/풀밭|잔디/.test(s)?'grass':null;
  let kind=/발소리|발걸음/.test(s)?'footsteps':/문.*닫|닫.*문/.test(s)?'door_close':/문.*(열|여는)|열.*문/.test(s)?'door_open':/노크|두드/.test(s)?'knock':/물소리|물.*붓/.test(s)?'water':/옷|천.*소리/.test(s)?'cloth':null;
  const base={footsteps:'footsteps',door_open:'door open',door_close:'door close',knock:'knock',water:'water pouring',cloth:'cloth rustle'}[kind];if(!kind&&!material)return {error:'교체할 소리를 구체적으로 적어 주세요. 예: 나무 문 여는 소리로 바꿔줘 / 카펫 발소리로 바꿔줘'};operations.push({type:'replace',kind,material,query:[material,base].filter(Boolean).join(' ')});
 }
 if(!operations.length)return {error:'이 요청은 아직 이해하지 못했어요. 예: 0.5초 뒤로 / 조금 작게 / 삭제 / 나무 문 여는 소리로 바꿔줘'};return {operations};}

// Sound descriptions are separate from transport controls. Retain negative timbre
// constraints; never turn “A 말고 B” into deletion of the selected clip.
export function soundDescription(text,clip={}){
 const s=String(text||'').trim();if(!s||s.length>1500)return {error:'원하는 소리를 1,500자 이내로 설명해 주세요.'};
 const target=s.split(/보다|말고|대신/).at(-1),door=/문|door|hinge/i.test(s+' '+clip.label+' '+clip.query),creak=/끼[이익]+|끼익|삐걱|경첩|creak|squeak/i.test(target),material=/나무|목재/.test(target)?'wood':/금속|철문|철제/.test(target)?'metal':/유리/.test(target)?'glass':null;
 let kind=door&&creak?'door_open':/발소리|발걸음/.test(target)?'footsteps':/문.*닫|닫.*문/.test(target)?'door_close':/문.*(열|여는)|열.*문/.test(target)?'door_open':/노크|두드/.test(target)?'knock':/물소리|물.*붓/.test(target)?'water':/옷|천.*소리/.test(target)?'cloth':/새.*소리|새소리/.test(target)?'manual':/빗소리|비.*소리/.test(target)?'manual':null;
 const base=creak&&door?'door hinge creak':/새.*소리|새소리/.test(target)?'birds chirping':/빗소리|비.*소리/.test(target)?'rain ambience':({footsteps:'footsteps',door_open:'door open',door_close:'door close',knock:'knock',water:'water pouring',cloth:'cloth rustle'})[kind];
 if(!base){if(/^[a-zA-Z][a-zA-Z0-9 -]{1,79}$/.test(s))return {summary:'설명한 소리 검색',operations:[{type:'replace',kind:'manual',query:s,label:s,exclude:[],required:[]}],source:'기본 해석'};return {error:'소리의 종류·재질·느낌을 조금 더 알려 주세요. 예: 이미 열린 문이 경첩에서 끼익하는 소리'};}
 const quiet=/살살|조용|은은|작은|부드럽/.test(target),query=[material,quiet?'gentle':null,base].filter(Boolean).join(' '),op={type:'replace',kind,query,label:creak&&door?'문 경첩이 끼익 열리는 소리':target.replace(/(로|으로)?\s*(수정|바꿔|교체).*/,'').slice(0,80),exclude:creak&&door?['latch','click','slam','close','closing','shut']:[],required:creak&&door?['creak','squeak']:[]};
 return {summary:creak&&door?'찰칵하는 걸쇠·문 닫힘 소리를 제외하고, 경첩이 끼익하는 후보를 찾아요.':'요청한 소리의 후보를 찾아요.',operations:[op],source:'기본 해석'};
}
export function matchesDescription(sound,op){const text=[sound.name,...(sound.tags||[]),sound.description||''].join(' ').toLowerCase().replace(/[_-]/g,' '),has=term=>new RegExp('\\b'+term+'[a-z]*\\b','i').test(text);if(op.kind==='door_open'&&(/\b(close|closing|shut|slam)\b/.test(text)||/\bo\s*,\s*c\b/.test(text)))return false;if(op.kind?.startsWith('door_')&&(!/\b(door|hinge)[a-z]*\b/.test(text)||/\b(dishwasher|cabinet|cupboard|drawer|elevator|fridge|car|microwave)\b/.test(text)&&!new RegExp('\\b(dishwasher|cabinet|cupboard|drawer|elevator|fridge|car|microwave)\\b').test(op.query)))return false;return !(op.exclude||[]).some(has)&&(!(op.required||[]).length||op.required.some(has));}
export function validatePlan(plan){if(!plan||!Array.isArray(plan.operations)||!plan.operations.length||plan.operations.length>8)throw Error('해석 결과를 확인하지 못했어요.');const types=['delete','enabled','playhead','next-cut','observed','before-voice','move','position','duration-delta','gain','gain-to','soften','replace'];for(const o of plan.operations){if(!types.includes(o.type))throw Error('지원하지 않는 편집이에요.');if(['move','duration-delta','gain'].includes(o.type)&&(!Number.isFinite(o.delta)||Math.abs(o.delta)>(o.type==='gain'?24:600)))throw Error('변경 수치를 확인해 주세요.');if(['position','gain-to'].includes(o.type)&&(!Number.isFinite(o.value)||(o.type==='position'?(o.value<0||o.value>1800):(o.value< -36||o.value>0))))throw Error('변경 수치를 확인해 주세요.');if(o.type==='enabled'&&typeof o.value!=='boolean')throw Error('음소거 값을 확인해 주세요.');if(o.type==='replace'&&(typeof o.query!=='string'||!o.query.trim()||o.query.length>80))throw Error('검색 조건을 확인해 주세요.');}return plan;}
export async function interpretSound(text,clip,signal,mode='replace'){
 const local=soundDescription(text,clip);try{const api=await import('./action-client.mjs'),plan=await api.interpretSound(text,clip,signal,mode);if(plan.question)return {error:plan.question};return {...validatePlan(plan),source:'문맥 AI · '+(plan.interpreter||'연결된 모델')};}catch(e){if(signal?.aborted)throw e;if(local.error)return {error:e.message+' '+local.error};return {...local,notice:e.message};}
}
