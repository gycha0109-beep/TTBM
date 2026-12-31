// Separate adapter, deliberately unavailable for actual broadcasts until schema approval.
// Tests connect to a localhost-only mock endpoint. No outbound message.
export class ReadOnlyReceiver{
 constructor({url,store,approvedSynthetic=false,retryMs=50,maxRetries=5}){
  const u=new URL(url);if(!approvedSynthetic||!store.demo||u.protocol!=='ws:'||!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.username||u.password)throw Error('Synthetic localhost only');
  this.url=url;this.store=store;this.retryMs=retryMs;this.maxRetries=maxRetries;this.state='idle';this.attempt=0;this.total=0;this.lastAt=null;this.stopFlag=true;this.timer=null;this.room=null;this.endedRooms=new Set();this.diagnostics=[];
 }
 log(kind){this.diagnostics.push({kind,at:new Date().toISOString()});if(this.diagnostics.length>50)this.diagnostics.shift()}
 start(){if(!this.stopFlag)throw Error('Already running');this.stopFlag=false;this.connect()}
 connect(){
  if(this.stopFlag)return;this.state='connecting';let ws;
  try{ws=new WebSocket(this.url)}catch{this.retry();return}
  this.ws=ws;let dropped=false;
  const drop=()=>{if(dropped||this.ws!==ws||this.stopFlag)return;dropped=true;this.retry()};
  ws.addEventListener('open',()=>{if(this.ws!==ws||this.stopFlag)return;this.state='connected';this.attempt=0;this.log('connected');this.store.reconnect()});
  ws.addEventListener('message',e=>{if(this.ws!==ws||this.stopFlag||typeof e.data!=='string'||e.data.length>250000)return;try{const frame=JSON.parse(e.data);if(!frame||frame.event==='config'||!frame.data)return;
   if(frame.event==='state'){const {roomId,live,synthetic}=frame.data;if(synthetic!==true||typeof roomId!=='string'||!roomId.startsWith('synthetic:'))return;
    if(live===true&&!this.endedRooms.has(roomId)){if(this.room===roomId)return;if(this.store.active()){this.log('conflicting_session');return}this.store.start();this.room=roomId;this.log('session_started')}return;}
   if(frame.event==='streamEnd'){const {roomId,synthetic}=frame.data;if(synthetic===true&&roomId===this.room&&this.store.active()){this.store.end();this.endedRooms.add(roomId);this.room=null;this.log('session_ended')}return;}
   this.store.ingest(frame);this.total++;this.lastAt=new Date().toISOString()}catch{}});
  ws.addEventListener('error',drop);ws.addEventListener('close',drop)
 }
 retry(){this.store.markGap();this.log('disconnected');this.state='reconnecting';if(++this.attempt>this.maxRetries){this.state='failed';this.stopFlag=true;return}this.timer=setTimeout(()=>this.connect(),Math.min(2000,this.retryMs*2**(this.attempt-1)))}
 stop(){this.stopFlag=true;clearTimeout(this.timer);this.state='idle';try{this.ws?.close()}catch{}}
}

