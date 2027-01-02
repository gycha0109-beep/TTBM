import {createHash,randomUUID} from 'node:crypto';
const txt=(v,max=500)=>typeof v==='string'?v.slice(0,max):'';
const sid=v=>typeof v==='string'&&v.length<=128&&v.trim()?v:typeof v==='number'&&Number.isSafeInteger(v)?String(v):null;
const integer=(v,min=0,max=1e7)=>Number.isSafeInteger(v)&&v>=min&&v<=max?v:null;
const dateFrom=(d,received)=>{if(typeof d.timestamp==='string'&&Number.isFinite(Date.parse(d.timestamp)))return new Date(d.timestamp).toISOString();const v=d.createTime;if((typeof v==='number'||typeof v==='string'&&/^\d{10,13}$/.test(v))&&Number.isSafeInteger(Number(v))){const ms=Number(v)<1000000000000?Number(v)*1000:Number(v);if(ms>=946684800000&&ms<=Date.now()+86400000)return new Date(ms).toISOString()}return received};
const known=new Set(['chat','gift','follow','subscribe','like','share','member','sticker','roomUser']);
export function mapEvent(raw,received=new Date().toISOString()){
 if(!raw||typeof raw!=='object'||typeof raw.event!=='string'||!raw.data||typeof raw.data!=='object'||Array.isArray(raw.data))return {valid:false,type:'malformed',raw};
 const d=raw.data,type=raw.event==='roomUser'?'room_snapshot':known.has(raw.event)?raw.event:'unknown';
 const user=type==='room_snapshot'||type==='unknown'?null:sid(d.userId);
 const timestamp=dateFrom(d,received);
 const sourceId=sid(d.msgId||d.eventId), id=randomUUID();
 const event={id,sourceId,type,user,handle:txt(d.uniqueId,100),name:txt(d.nickname,100),occurred:timestamp,received,raw,valid:true,payload:{}};
 // Missing source ID cannot prove replay identity. Do not collapse identical genuine chats.
 event.fingerprint=sourceId?createHash('sha256').update('tikfinity:'+sourceId).digest('hex'):id;
 if(type==='chat')event.payload={text:txt(d.comment,2000)};
 if(type==='gift'){
  const giftId=sid(d.giftId),count=integer(d.repeatCount,1,100000),value=integer(d.diamondCount,0,100000),streak=d.giftType===1,ended=d.repeatEnd===true||d.repeatEnd===1,key=sid(d.streakId||d.groupId);
  event.payload={giftId,name:txt(d.giftName,100),count,value,streak,ended,key};
  // Missing streak correlation or reliable source event ID is unresolved, not guessed.
  if(!user||!giftId||count===null||!sourceId||(streak&&!key))event.valid=false;
 }
 if(type==='chat'&&(!event.payload.text||!user))event.valid=false;
 if(['member','follow','subscribe','like','share'].includes(type)&&!user)event.valid=false;
 if(type==='sticker'){event.payload={name:txt(d.stickerName,100)};if(!user||!event.payload.name)event.valid=false;}
 if(type==='like')event.payload={count:integer(d.likeCount,1,1000000)};
 if(type==='subscribe')event.payload={months:integer(d.subMonth,1,1000),tier:txt(d.tier,50)};
 if(type==='room_snapshot')event.payload={viewerCount:integer(d.viewerCount,0,1e8)};
 return event;
}
