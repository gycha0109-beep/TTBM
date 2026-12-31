import {pathToFileURL} from 'node:url';
// Read-only handshake and schema observation. No command or chat message is sent.
// Actual messages are not printed or persisted; only event type/count and field names.
export async function probe(url='ws://localhost:21213/',durationMs=12000){
 const u=new URL(url);if(u.protocol!=='ws:'||!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.pathname!=='/'||u.search||u.hash||u.username||u.password)throw Error('Local WebSocket only');
 durationMs=Math.min(30000,Math.max(1000,durationMs));
 return new Promise(resolve=>{
  const result={endpoint:u.origin,handshake:false,connectedAt:null,frames:0,validEnvelopes:0,unknownOrMalformed:0,eventTypes:Object.create(null),observedFields:Object.create(null),closedCode:null,configuredEventKinds:[],configEventsShape:null,stateFrames:0,nonEnvelopeShapes:[]};
  let ws,finished=false;
  const finish=reason=>{if(finished)return;finished=true;clearTimeout(timer);try{if(ws?.readyState===WebSocket.OPEN||ws?.readyState===WebSocket.CONNECTING)ws.close()}catch{}resolve({...result,reason})};
  const timer=setTimeout(()=>finish(result.handshake?'observation window ended':'handshake timed out'),durationMs);
  try{ws=new WebSocket(u)}catch{finish('open failed');return}
  ws.addEventListener('open',()=>{result.handshake=true;result.connectedAt=new Date().toISOString()});
  ws.addEventListener('message',e=>{result.frames++;if(typeof e.data!=='string'||e.data.length>250000){result.unknownOrMalformed++;return}let data;try{data=JSON.parse(e.data)}catch{result.unknownOrMalformed++;return}if(data&&typeof data==='object'&&typeof data.event==='string'&&Object.hasOwn(data,'state')&&!Object.hasOwn(data,'data')){result.stateFrames++;return}if(!data||typeof data.event!=='string'||data.event.length>64||!/^[a-zA-Z0-9_-]+$/.test(data.event)||!data.data||typeof data.data!=='object'||Array.isArray(data.data)){result.unknownOrMalformed++;const shape=data&&typeof data==='object'?Object.keys(data).filter(k=>/^[A-Za-z0-9_-]{1,64}$/.test(k)).slice(0,30):[typeof data];if(result.nonEnvelopeShapes.length<10)result.nonEnvelopeShapes.push(shape);return}
   const key=Object.hasOwn(result.eventTypes,data.event)||Object.keys(result.eventTypes).length<40?data.event:'other';if(['__proto__','constructor','prototype'].includes(key)){result.unknownOrMalformed++;return}
   if(key==='config'){const v=data.data.events;const safeKinds=new Set(['chat','gift','share','follow','like','roomUser','subscribe','member','social','streamEnd','roomUserSeq','questionNew','emote','envelope','liveIntro','linkMicBattle','linkMicArmies','linkMicFanTicket','battle','roomInfo','config']);const items=Array.isArray(v)?v:typeof v==='object'&&v?Object.keys(v):[];result.configEventsShape={type:Array.isArray(v)?'array':typeof v,count:items.length,itemFields:Array.isArray(v)?[...new Set(v.filter(x=>x&&typeof x==='object').flatMap(x=>Object.keys(x).filter(k=>/^[A-Za-z0-9_-]{1,64}$/.test(k))))].slice(0,40):[]};const names=items.flatMap(x=>typeof x==='string'?[x]:x&&typeof x==='object'?[x.event,x.type,x.name]:[]);result.configuredEventKinds=[...new Set(names.filter(x=>typeof x==='string'&&safeKinds.has(x)))].sort()}
   result.validEnvelopes++;result.eventTypes[key]=(result.eventTypes[key]||0)+1;
   const fields=(result.observedFields[key]||[]).concat(Object.keys(data.data).filter(k=>/^[a-zA-Z0-9_-]{1,64}$/.test(k)));result.observedFields[key]=[...new Set(fields)].slice(0,80).sort();
  });
  ws.addEventListener('error',()=>finish(result.handshake?'WebSocket error after connection':'local endpoint unavailable'));
  ws.addEventListener('close',e=>{result.closedCode=e.code;finish('socket closed')});
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await probe(),null,2));
