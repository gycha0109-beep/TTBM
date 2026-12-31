import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {Workspace} from '../src/workspace.mjs';
import {ReadOnlyReceiver} from '../src/receiver.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
test('synthetic websocket reconnect closes a recorded gap and de-duplicates redelivery',async()=>{
 const store=new Workspace(':memory:',{demo:true});store.start();const sockets=[];let connections=0;const server=createServer();
 const emit=(s,id)=>{let b=Buffer.from(JSON.stringify({event:'chat',data:{msgId:id,userId:'101',comment:'hello'}}));s.write(Buffer.concat([Buffer.from([0x81,b.length]),b]))};
 server.on('upgrade',(r,s)=>{connections++;sockets.push(s);s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+createHash('sha1').update(r.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n');emit(s,'e1');if(connections===1)setTimeout(()=>s.destroy(),100);else emit(s,'e2')});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='ws://127.0.0.1:'+server.address().port+'/';const receiver=new ReadOnlyReceiver({url,store,approvedSynthetic:true,retryMs:30});try{assert.throws(()=>new ReadOnlyReceiver({url,store}));receiver.start();for(let i=0;i<60&&store.export().data.events.length<2;i++)await delay(25);assert.ok(connections>=2);assert.equal(store.export().data.events.length,2);assert.equal(store.export().data.gaps.length,1);assert.ok(store.export().data.gaps[0].closed);assert.equal(receiver.state,'connected');}finally{receiver.stop();sockets.forEach(s=>s.destroy());await new Promise(r=>server.close(r));store.close()}
});

