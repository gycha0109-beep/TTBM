// Local-only read adapter. Live observations remain anonymous, bounded, and volatile.
// Synthetic persistence requires a separately launched demo workspace and fixture allowlist.
import {createHash,randomBytes} from 'node:crypto';
import {mapEvent} from './mapper.mjs';
const allowedTypes=new Set(['chat','gift','follow','subscribe','like','share','member','sticker','roomUser']);
const maxIdCache=4096, maxFrames=40;
export class LiveConnection{
 constructor({store,url='ws://localhost:21213/',fixture=false,allowOwnTest=false,allowBroadcastTest=false,allowlist=[],retryMs=500,maxRetries=8}={}){
  const u=new URL(url);
  if(u.protocol!=='ws:'||!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.pathname!=='/'||u.search||u.hash||u.username||u.password)throw Error('Local source only');
  if(fixture){if(!store?.demo||!allowlist.length||allowlist.some(id=>typeof id!=='string'||!id.startsWith('qa:')))throw Error('Isolated fixture only')}
  else if(u.port!=='21213')throw Error('TikFinity port only');
  this.url=u.href;this.store=store;this.fixture=fixture;this.allowOwnTest=allowOwnTest;this.allowBroadcastTest=allowBroadcastTest;this.allowlist=new Set(allowlist);this.retryMs=retryMs;this.maxRetries=maxRetries;this.running=false;this.status='idle';this.reset();
 }
 reset(){this.ws=null;this.retryCount=0;this.received=0;this.duplicates=0;this.rejected=0;this.counts=Object.create(null);this.recent=[];this.seen=new Set();this.lastAt=null;this.startedAt=null;this.connectedAt=null;this.gaps=0;this.sessionId=null;this.viewerCount=null;this.own=null;this.broadcast=null;this.observedTypes=Object.create(null);this.observedFields=Object.create(null);this.observed=0;this.controls=0;this.unverifiedTypes=Object.create(null);this.unknown=0}
 startBroadcast(confirmed){
  if(!this.allowBroadcastTest||confirmed!==true||!this.store?.demo||this.fixture)throw Error('Explicit local broadcast test consent required');
  if(this.store.active()||this.own||this.broadcast&&!this.broadcast.ended)throw Error('Stop existing test first');
  if(!this.running){this.reset();this.running=true;this.startedAt=new Date().toISOString()}
  this.broadcast={expires:Date.now()+20*60*1000,saved:0,ended:false};
  this.sessionId=this.store.start();this.broadcastTimer=setTimeout(()=>this.stop(),20*60*1000);
  if(!this.ws)this.connect();
 }
 startOwn(handle,confirmed){
  if(!this.allowOwnTest||confirmed!==true||!this.store?.demo)throw Error('Own-account review is not enabled');
  const exact=typeof handle==='string'?handle.trim().replace(/^@/,''):'';
  if(!/^[a-zA-Z0-9._]{2,24}$/.test(exact))throw Error('Enter the exact TikTok @username');
  if(this.running&&(this.own||this.fixture)||this.store.active())throw Error('Stop the current review first');
  if(!this.running){this.reset();this.running=true;this.startedAt=new Date().toISOString()}
  this.own={handle:exact,challenge:'TTBM-'+randomBytes(4).toString('hex').toUpperCase(),user:null,expires:Date.now()+10*60*1000,saved:0};
  this.ownTimer=setTimeout(()=>this.stop(),10*60*1000);if(!this.ws)this.connect();
 }
 start(){if(this.running)throw Error('Connection already started');if(this.fixture&&this.store.active())throw Error('End the previous fixture session first');this.reset();this.running=true;this.startedAt=new Date().toISOString();if(this.fixture)this.sessionId=this.store.start();this.connect()}
 connect(){
  if(!this.running)return;this.status='connecting';let ws;try{ws=new WebSocket(this.url)}catch{this.retry();return}
  this.ws=ws;let disconnected=false;
  const drop=()=>{if(disconnected||!this.running||this.ws!==ws)return;disconnected=true;try{ws.close()}catch{}this.retry()};
  this.openTimer=setTimeout(drop,7000);
  ws.addEventListener('open',()=>{if(!this.running||this.ws!==ws)return;clearTimeout(this.openTimer);this.status='connected';this.connectedAt=new Date().toISOString();this.retryCount=0;if((this.fixture||this.own?.user||this.broadcast&&!this.broadcast.ended)&&this.sessionId)this.store.reconnect()});
  ws.addEventListener('message',e=>{if(this.running&&this.ws===ws&&this.status==='connected')this.accept(e.data)});
  ws.addEventListener('close',drop);ws.addEventListener('error',drop);
 }
 retry(){clearTimeout(this.openTimer);if(!this.running)return;this.gaps++;if((this.fixture||this.own?.user||this.broadcast&&!this.broadcast.ended)&&this.sessionId)this.store.markGap();if(++this.retryCount>this.maxRetries){this.status='failed';return}this.status='reconnecting';this.retryTimer=setTimeout(()=>this.connect(),Math.min(15000,this.retryMs*2**(this.retryCount-1)))}
 reconnect(){if(!this.running)throw Error('Start connection first');clearTimeout(this.openTimer);clearTimeout(this.retryTimer);const old=this.ws;this.ws=null;try{old?.close()}catch{}this.gaps++;if((this.fixture||this.own?.user||this.broadcast&&!this.broadcast.ended)&&this.sessionId)this.store.markGap();this.retryCount=0;this.connect()}
 stop(){if(!this.running)return;this.running=false;clearTimeout(this.openTimer);clearTimeout(this.retryTimer);clearTimeout(this.ownTimer);clearTimeout(this.broadcastTimer);const old=this.ws;this.ws=null;try{old?.close()}catch{}if(this.sessionId&&this.store.active()?.id===this.sessionId)this.store.end();if(this.own){this.own.challenge=null;this.own.user=null;this.own.ended=true}if(this.broadcast)this.broadcast.ended=true;this.status='idle';this.seen.clear()}
 accept(raw){
  if(typeof raw!=='string'||raw.length>250000){this.rejected++;return}
  let frame;try{frame=JSON.parse(raw)}catch{this.rejected++;return}
  if(frame?.event==='streamEnd'&&this.broadcast&&!this.broadcast.ended){this.controls++;this.stop();return}
  if(['config','state','state_update','streamEnd'].includes(frame?.event)||frame&&Object.hasOwn(frame,'state')&&!Object.hasOwn(frame,'data')){this.controls++;return} // transport metadata never starts/stops sessions implicitly.
  if(!allowedTypes.has(frame?.event)||!frame.data||typeof frame.data!=='object'||Array.isArray(frame.data)){this.rejected++;this.unknown++;return}
  if(this.fixture&&(frame.data.synthetic!==true||frame.event!=='roomUser'&&!this.allowlist.has(String(frame.data.userId)))){this.rejected++;return}
  const at=new Date().toISOString(), e=mapEvent(frame,at);
  if(this.own&&Date.now()>=this.own.expires||this.broadcast&&Date.now()>=this.broadcast.expires){this.stop();return}
  if(this.own&&!this.own.user&&e.valid&&e.type==='chat'&&e.user&&frame.data.uniqueId===this.own.handle&&e.payload.text.trim()===this.own.challenge){
   if(this.fixture&&frame.data.synthetic!==true)return;
   this.own.user=e.user;this.own.challenge=null;this.sessionId=this.store.start();return;
  }
  const ownMatch=!!(this.own?.user&&e.user===this.own.user&&frame.data.uniqueId===this.own.handle);

  if(!e.valid){this.rejected++;this.unverifiedTypes[e.type]=(this.unverifiedTypes[e.type]||0)+1}
  // Reliable provider-assigned IDs only; duplicate content without an ID can be genuine.
  const key=e.sourceId?createHash('sha256').update(frame.event+':'+e.sourceId).digest('hex'):null;
  if(key&&this.seen.has(key)){this.duplicates++;return}
  if(e.valid&&(this.fixture&&!this.own||ownMatch||this.broadcast&&!this.broadcast.ended)){
   // Explicit synthetic fixture only; avoid retaining arbitrary extra raw keys.
   const d=frame.data, data=this.fixture?{synthetic:true,source:'synthetic-tikfinity-socket'}:{source:this.broadcast?'tikfinity-broadcast-test':'tikfinity-own-account-test'};
   for(const k of ['userId','uniqueId','nickname','timestamp','createTime','comment','giftId','giftName','repeatCount','diamondCount','giftType','repeatEnd','streakId','groupId','likeCount','subMonth','tier','viewerCount','stickerName'])if(Object.hasOwn(d,k)&&['string','number','boolean'].includes(typeof d[k]))data[k]=d[k];
   if(e.sourceId)data.msgId=(this.fixture?'synthetic-socket:':this.broadcast?'broadcast-test:':'own-account-test:')+this.sessionId+':'+frame.event+':'+e.sourceId;
   const r=this.store.ingest({event:frame.event,data},at);if(r.duplicate){this.duplicates++;return}if(!r.accepted){this.rejected++;return}if(ownMatch)this.own.saved++;if(this.broadcast&&!this.broadcast.ended)this.broadcast.saved++;
  }
  if(key){this.seen.add(key);if(this.seen.size>maxIdCache)this.seen.delete(this.seen.values().next().value)}
  this.observed++;this.observedTypes[e.type]=(this.observedTypes[e.type]||0)+1;this.observedFields[e.type]=Object.keys(frame.data).filter(k=>/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(k)).slice(0,50);if(!e.valid){this.lastAt=at;this.recent.unshift({type:e.type,at,unverified:true});if(this.recent.length>maxFrames)this.recent.pop();return}this.received++;this.counts[e.type]=(this.counts[e.type]||0)+1;this.lastAt=at;
  if(e.type==='room_snapshot'&&e.payload.viewerCount!==null)this.viewerCount=e.payload.viewerCount;
  this.recent.unshift({type:e.type,at});if(this.recent.length>maxFrames)this.recent.pop();
 }
 state(){return {source:this.fixture?'SYNTHETIC_TIKFINITY_SOCKET':'TIKFINITY_LOCAL_SOCKET',mode:this.fixture?'FIXTURE_ONLY':this.broadcast&&!this.broadcast.ended?'BROADCAST_TEST_ONLY':'VOLATILE_COUNTS_ONLY',status:this.status,running:this.running,received:this.received,duplicates:this.duplicates,rejected:this.rejected,counts:{...this.counts},recent:[...this.recent],startedAt:this.startedAt,connectedAt:this.connectedAt,lastAt:this.lastAt,gaps:this.gaps,viewerCount:this.viewerCount,observed:this.observed,observedTypes:{...this.observedTypes},observedFields:{...this.observedFields},unverifiedTypes:{...this.unverifiedTypes},controls:this.controls,unknown:this.unknown,broadcastTestEnabled:this.allowBroadcastTest,broadcastTest:this.broadcast?{expiresAt:new Date(this.broadcast.expires).toISOString(),saved:this.broadcast.saved,ended:this.broadcast.ended}:null,ownTestEnabled:this.allowOwnTest,ownTest:this.own?{handle:this.own.handle,challenge:this.own.challenge,verified:!!this.own.user,saved:this.own.saved,expiresAt:new Date(this.own.expires).toISOString(),ended:!!this.own.ended}:null}}
}
