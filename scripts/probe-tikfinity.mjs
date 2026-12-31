import {pathToFileURL} from 'node:url';
// Read-only handshake and schema observation. No command or chat message is sent.
// Actual messages are not printed or persisted; only event type/count and field names.
export async function probe(url='ws://localhost:21213/',durationMs=12000){
 const u=new URL(url);if(u.protocol!=='ws:'||!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.pathname!=='/'||u.search||u.hash||u.username||u.password)throw Error('Local WebSocket only');
 durationMs=Math.min(30000,Math.max(1000,durationMs));
 return new Promise(resolve=>{
  const result={endpoint:u.origin,handshake:false,connectedAt:null,frames:0,validEnvelopes:0,unknownOrMalformed:0,eventTypes:Object.create(null),observedFields:Object.create(null),closedCode:null};
  let ws,finished=false;
  const finish=reason=>{if(finished)return;finished=true;clearTimeout(timer);try{if(ws?.readyState===WebSocket.OPEN||ws?.readyState===WebSocket.CONNECTING)ws.close()}catch{}resolve({...result,reason})};
  const timer=setTimeout(()=>finish(result.handshake?'observation window ended':'handshake timed out'),durationMs);
  try{ws=new WebSocket(u)}catch{finish('open failed');return}
  ws.addEventListener('open',()=>{result.handshake=true;result.connectedAt=new Date().toISOString()});
  ws.addEventListener('message',e=>{result.frames++;if(typeof e.data!=='string'||e.data.length>250000){result.unknownOrMalformed++;return}let data;try{data=JSON.parse(e.data)}catch{result.unknownOrMalformed++;return}if(!data||typeof data.event!=='string'||data.event.length>64||!/^[a-zA-Z0-9_-]+$/.test(data.event)||!data.data||typeof data.data!=='object'||Array.isArray(data.data)){result.unknownOrMalformed++;return}
   const key=Object.hasOwn(result.eventTypes,data.event)||Object.keys(result.eventTypes).length<40?data.event:'other';if(['__proto__','constructor','prototype'].includes(key)){result.unknownOrMalformed++;return}
   result.validEnvelopes++;result.eventTypes[key]=(result.eventTypes[key]||0)+1;
   const fields=(result.observedFields[key]||[]).concat(Object.keys(data.data).filter(k=>/^[a-zA-Z0-9_-]{1,64}$/.test(k)));result.observedFields[key]=[...new Set(fields)].slice(0,80).sort();
  });
  ws.addEventListener('error',()=>finish(result.handshake?'WebSocket error after connection':'local endpoint unavailable'));
  ws.addEventListener('close',e=>{result.closedCode=e.code;finish('socket closed')});
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await probe(),null,2));
