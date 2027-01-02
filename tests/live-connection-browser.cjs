const assert=require('node:assert/strict'),{createServer}=require('node:http'),{createHash}=require('node:crypto'),{spawn}=require('node:child_process'),{mkdtempSync,rmSync}=require('node:fs'),os=require('node:os'),path=require('node:path'),{chromium}=require('playwright');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const clients=new Set();
const mock=createServer((q,r)=>r.end());
mock.on('upgrade',(req,s)=>{clients.add(s);s.on('close',()=>clients.delete(s));s.on('error',()=>clients.delete(s));s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+createHash('sha1').update(req.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n')});
function emit(event,data){const b=Buffer.from(JSON.stringify({event,data}));let h;if(b.length<126)h=Buffer.from([0x81,b.length]);else{h=Buffer.alloc(4);h[0]=0x81;h[1]=126;h.writeUInt16BE(b.length,2)}for(const s of clients)s.write(Buffer.concat([h,b]))}
(async()=>{
 await new Promise(r=>mock.listen(0,'127.0.0.1',r));const data=mkdtempSync(path.join(os.tmpdir(),'ttbm-review-'));const port=49417,base='http://127.0.0.1:'+port;let proc,browser;
 try{
 proc=spawn(process.execPath,['src/server.mjs','--demo'],{env:{...process.env,TTBM_DATA_DIR:data,TTBM_PORT:''+port,TTBM_SYNTHETIC_SOCKET:'ws://127.0.0.1:'+mock.address().port+'/'},stdio:'ignore'});
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await wait(100)}
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});const page=await browser.newPage({viewport:{width:1280,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());await page.goto(base);
 await page.getByRole('heading',{name:'오늘의 방송'}).waitFor();
 await page.getByRole('button',{name:'방송 기록 종료'}).click();await page.getByRole('button',{name:'방송 기록 시작'}).waitFor();
 await page.getByRole('button',{name:'TikFinity 연결 시작'}).click();await page.getByRole('button',{name:'연결 종료'}).waitFor();
 await page.getByText('연결됨',{exact:true}).waitFor();
 const d={synthetic:true,userId:'qa:101',uniqueId:'qa_test',nickname:'Synthetic test person'};
 emit('chat',{...d,msgId:'chat1',comment:'SYNTHETIC SOCKET QA'});emit('chat',{...d,msgId:'chat1',comment:'SYNTHETIC SOCKET QA'});
 emit('gift',{...d,msgId:'gift1',giftId:'qa-gift',giftName:'QA Rose',repeatCount:1,diamondCount:5,giftType:0,repeatEnd:true});
 emit('like',{...d,msgId:'like1',likeCount:2});emit('member',{...d,msgId:'member1'});emit('roomUser',{synthetic:true,msgId:'room1',viewerCount:24});
 emit('chat',{...d,synthetic:false,msgId:'third-party',comment:'NOT_ALLOWED_LIVE'});emit('chat',{...d,userId:'qa:other',msgId:'other',comment:'NOT_ALLOWED_ACCOUNT'});
 await page.getByText('수신 5',{exact:true}).waitFor({timeout:10000});await page.getByText('SYNTHETIC SOCKET QA',{exact:true}).waitFor();
 const state=()=>page.evaluate(async()=>{const t=document.querySelector('meta[name=ttbm-token]').content;return (await fetch('/api/state',{headers:{'x-ttbm-token':t}})).json()});
 let x=await state();assert.equal(x.liveConnection.duplicates,1);assert.equal(x.liveConnection.rejected,2);assert.equal(x.events.length,5);assert.equal(x.rank[0].total,5);assert.equal(x.liveConnection.viewerCount,24);
 await page.getByRole('button',{name:'새로고침',exact:true}).click();await page.getByText('최신 상태를 불러왔습니다.').waitFor();let y=await state();assert.equal(y.events.length,5);assert.equal(y.liveConnection.received,5);assert.equal(y.session.id,x.session.id);
 for(const s of clients)s.destroy();for(let i=0;i<40;i++){y=await state();if(y.liveConnection.gaps&&y.liveConnection.status==='connected')break;await wait(100)}
 assert.ok(y.liveConnection.gaps);assert.equal(y.liveConnection.status,'connected');emit('chat',{...d,msgId:'chat1',comment:'SYNTHETIC SOCKET QA'});await wait(150);y=await state();assert.equal(y.events.length,5);assert.equal(y.liveConnection.duplicates,2);
 await page.getByRole('button',{name:'새로고침',exact:true}).click();await page.getByText('중복 2',{exact:true}).waitFor();await page.screenshot({path:'ttbm-live-fixture.png',fullPage:true});
 await page.getByRole('button',{name:'연결 종료'}).click();await page.getByRole('button',{name:'TikFinity 연결 시작'}).waitFor();y=await state();assert.equal(y.session.status,'ENDED');assert.equal(y.liveConnection.status,'idle');assert.equal(y.events.length,5);assert.doesNotMatch(JSON.stringify(y),/NOT_ALLOWED/);assert.deepEqual(errors,[]);console.log('PASS genuine WebSocket frames → browser and SQLite; allowlist, 5 event types, duplicate, auto/manual refresh, reconnect, gap, stop, no page errors');
 }finally{await browser?.close();if(proc){proc.kill('SIGTERM');await new Promise(r=>proc.once('exit',r))}for(const s of clients)s.destroy();mock.close();rmSync(data,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1})
