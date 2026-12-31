import {createServer} from 'node:http';
import {createHash,randomUUID} from 'node:crypto';
import {ReadOnlyReceiver} from './receiver.mjs';
import {makeFixture} from '../fixtures/demo.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function send(socket,message){if(socket.destroyed)return;const b=Buffer.from(JSON.stringify(message));let head;if(b.length<126)head=Buffer.from([0x81,b.length]);else{head=Buffer.alloc(4);head[0]=0x81;head[1]=126;head.writeUInt16BE(b.length,2)}socket.write(Buffer.concat([head,b]))}
export class SyntheticLab {
 constructor(store){if(!store.demo)throw Error('Demo only');this.store=store;this.sockets=new Set();this.room=null;this.running=false;this.sent=0;this.label='가상 소켓 전용';this.server=createServer((req,res)=>{res.writeHead(404);res.end()});this.server.on('upgrade',(req,s)=>{if(req.url!=='/'||req.socket.remoteAddress!=='127.0.0.1'||!req.headers['sec-websocket-key']){s.destroy();return}this.sockets.add(s);s.on('close',()=>this.sockets.delete(s));s.on('error',()=>this.sockets.delete(s));s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+createHash('sha1').update(req.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n');send(s,{event:'config',data:{events:[]}});if(this.room)send(s,{event:'state',data:{roomId:this.room,live:true,synthetic:true}})})}
 async initialize(){await new Promise(r=>this.server.listen(0,'127.0.0.1',r));this.receiver=new ReadOnlyReceiver({url:'ws://127.0.0.1:'+this.server.address().port+'/',store:this.store,approvedSynthetic:true,retryMs:80});this.receiver.start();for(let i=0;i<50&&this.receiver.state!=='connected';i++)await delay(20)}
 broadcast(frame){for(const s of this.sockets)send(s,frame)}
 async waitFor(predicate){for(let i=0;i<100;i++){if(predicate())return;await delay(20)}throw Error('가상 소켓 응답 시간이 초과되었습니다.')}
 async start(){if(this.room||this.store.active())throw Error('현재 기록을 먼저 종료하세요.');this.room='synthetic:'+randomUUID();this.sent=0;this.broadcast({event:'state',data:{roomId:this.room,live:true,synthetic:true}});await this.waitFor(()=>this.store.active()&&this.receiver.room===this.room);return this.state()}
 async activities(){if(!this.room)throw Error('가상 방송을 먼저 시작하세요.');const before=this.receiver.total;const fixtures=[...makeFixture(),{event:'sticker',data:{msgId:'synthetic-sticker',userId:'101',uniqueId:'mint_j',nickname:'민트',stickerName:'Synthetic hello'}}];for(const obj of fixtures){this.broadcast({...obj,data:{...obj.data,msgId:this.room+':'+obj.data.msgId}});this.sent++}await this.waitFor(()=>this.receiver.total>=before+fixtures.length);return this.state()}
 async disrupt(){if(!this.room)throw Error('가상 방송을 먼저 시작하세요.');const gaps=this.store.q('SELECT count(*) n FROM gaps')[0].n;for(const s of this.sockets)s.destroy();await this.waitFor(()=>this.store.q('SELECT count(*) n FROM gaps')[0].n>gaps);await this.waitFor(()=>this.receiver.state==='connected'&&this.sockets.size>0);return this.state()}
 async end(){if(!this.room)throw Error('가상 방송 없음');const room=this.room;this.broadcast({event:'streamEnd',data:{roomId:room,synthetic:true}});await this.waitFor(()=>!this.store.active());this.room=null;return this.state()}
 state(){return {mode:'SYNTHETIC_SOCKET',room:this.room,connection:this.receiver?.state||'idle',received:this.receiver?.total||0,lastAt:this.receiver?.lastAt||null,gaps:this.store.q('SELECT count(*) n FROM gaps')[0].n,sent:this.sent,diagnostics:this.receiver?.diagnostics||[]}}
 close(){this.receiver?.stop();for(const s of this.sockets)s.destroy();this.server.close()}
}

