import {createServer} from 'node:http';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {Workspace} from './workspace.mjs';
import {workspaceLock} from './workspace-lock.mjs';
import {SyntheticLab} from './synthetic-lab.mjs';
import {LiveConnection} from './live-connection.mjs';
import {replay} from '../fixtures/demo.mjs';
import {probe} from '../scripts/probe-tikfinity.mjs';
const base=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const demo=process.argv.includes('--demo'),ownReview=process.argv.includes('--own-test-review'),broadcastReview=process.argv.includes('--broadcast-test-review');
if((ownReview||broadcastReview)&&(!process.env.TTBM_DATA_DIR||demo||ownReview&&broadcastReview))throw Error('Own-account review requires dedicated workspace, no demo seed.');
const dataDir=path.resolve(process.env.TTBM_DATA_DIR||path.join(base,'data',demo?'review':'local'));mkdirSync(dataDir,{recursive:true});
const releaseLock=workspaceLock(path.join(dataDir,'ttbm.lock'));
const store=new Workspace(path.join(dataDir,broadcastReview?'ttbm-broadcast-test.sqlite':ownReview?'ttbm-own-test.sqlite':'ttbm.sqlite'),{demo:demo||ownReview||broadcastReview}),token=randomBytes(24).toString('hex'),port=Number(process.env.TTBM_PORT||49382),origin='http://127.0.0.1:'+port;
if(demo&&!store.snapshot().sessions.length){
 store.start();replay(store);store.note('101','지난 방송에 노래 신청을 자주 해줌. 감사 인사 챙기기.');store.promise('101','다음 방송 때 신청곡 다시 불러주기','');store.note('102','처음 들어온 뒤 구독 이벤트가 관찰됨.');
}
let lastProbe=null,probePending=null,lab=null;
// A fixture override is permitted only in an explicit demo workspace and never on the live source port.
const fixtureUrl=process.env.TTBM_SYNTHETIC_SOCKET;
if(fixtureUrl&&(!(demo||ownReview)||new URL(fixtureUrl).port==='21213'))throw Error('Fixture socket requires isolated demo.');
const live=new LiveConnection({store,allowOwnTest:ownReview,allowBroadcastTest:broadcastReview,...(fixtureUrl?{url:fixtureUrl,fixture:true,allowlist:['qa:101','qa:102'],retryMs:80}:{})});
const mime={'/':'text/html; charset=utf-8','/app.js':'application/javascript; charset=utf-8','/styles.css':'text/css; charset=utf-8','/monitor.html':'text/html; charset=utf-8','/monitor.js':'application/javascript; charset=utf-8','/recap.js':'application/javascript; charset=utf-8','/export.js':'application/javascript; charset=utf-8','/pdf.js':'application/javascript; charset=utf-8','/i18n.js':'application/javascript; charset=utf-8'};
function json(res,status,obj){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(obj))}
async function body(req){let s='';for await(const chunk of req){s+=chunk;if(s.length>(req.url==='/api/restore'?30000000:20000))throw Error('입력 크기 초과')}return JSON.parse(s||'{}')}
const server=createServer(async(req,res)=>{
 try{
  if(req.headers.host!=='127.0.0.1:'+port)return json(res,403,{error:'로컬 전용'});
  const url=new URL(req.url,origin);
  if(req.method==='GET'&&mime[url.pathname]){const file=url.pathname==='/'?'index.html':url.pathname.slice(1);let text=readFileSync(path.join(base,'public',file),'utf8');if(file==='index.html'||file==='monitor.html')text=text.replace('__SESSION_TOKEN__',token);res.writeHead(200,{'Content-Type':mime[url.pathname],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"});return res.end(text)}
  if(req.headers['x-ttbm-token']!==token)return json(res,403,{error:'로컬 세션 확인 필요'});
  if(req.method==='GET'&&url.pathname==='/api/state')return json(res,200,{...store.snapshot(),demo,connection:live.running?'SOCKET':'REPLAY',liveConnection:live.state(),connectionProbe:lastProbe,syntheticLab:lab?.state()||null,database:'SQLite · local only'});
  if(req.method==='GET'&&url.pathname==='/api/monitor'){const s=store.snapshot();return json(res,200,{demo,session:s.session,events:(url.searchParams.get('private')==='1'?s.events.slice(0,30):[]).map(e=>({type:e.type,occurred:e.occurred,fan_id:e.fan_id,name:e.name,handle:e.handle,payload:e.payload})),stats:s.sessions.find(x=>x.id===s.session?.id)||null,lab:lab?.state()||null,liveConnection:live.state()})}
  if(req.method==='GET'&&url.pathname==='/api/share-preview'){const x=store.session(url.searchParams.get('id'));return json(res,200,{demo,date:x.session.started,ended:x.session.ended,participantCount:x.participants.length,total:x.rank.reduce((a,r)=>a+r.total,0),gap:!!x.session.gap})}
  if(req.method==='GET'&&url.pathname==='/api/analytics')return json(res,200,store.analytics(Number(url.searchParams.get('days')||7)));
  if(req.method==='GET'&&url.pathname==='/api/retention-preview')return json(res,200,store.retentionPreview(Number(url.searchParams.get('days'))));
  if(req.method==='GET'&&url.pathname==='/api/export')return json(res,200,store.export());
  if(req.method==='GET'&&url.pathname==='/api/session')return json(res,200,store.session(url.searchParams.get('id')));
  if(req.method==='GET'&&url.pathname==='/api/fan')return json(res,200,store.fan(url.searchParams.get('id')));
  if(req.method!=='POST'||req.headers.origin!==origin||!req.headers['content-type']?.startsWith('application/json'))return json(res,403,{error:'허용되지 않은 요청'});
  const b=await body(req);
  if(url.pathname.startsWith('/api/live/')){
   const action=url.pathname.slice('/api/live/'.length);
   if(action==='broadcast-start'){live.startBroadcast(b.confirm===true)}
   else if(action==='own-start'){live.startOwn(b.handle,b.confirm===true)}
   else if(action==='start'){if(lab?.room||live.fixture&&store.active())throw Error('End previous review session first');live.start()}
   else if(action==='stop')live.stop();else if(action==='reconnect')live.reconnect();else throw Error('Unknown live action');
   return json(res,200,live.state());
  }
  if(url.pathname==='/api/probe'){
   if(!probePending)probePending=probe('ws://localhost:21213/',2500).then(result=>{lastProbe={...result,checkedAt:new Date().toISOString()};return lastProbe}).finally(()=>{probePending=null});
   return json(res,200,await probePending);
  }
  if(url.pathname.startsWith('/api/lab/')){
    if(!demo||live.running&&live.fixture)throw Error('가상 검수 환경에서만 사용할 수 있습니다.');
    if(!lab){lab=new SyntheticLab(store);await lab.initialize()}
    const action=url.pathname.slice('/api/lab/'.length);
    if(action==='start')await lab.start();else if(action==='activity')await lab.activities();else if(action==='drop')await lab.disrupt();else if(action==='end')await lab.end();else if(action!=='status')throw Error('알 수 없는 검수 동작');
    return json(res,200,lab.state());
  }
  switch(url.pathname){
   case '/api/tag':store.tag(b.fan,b.tag,b.remove===true);break;
   case '/api/candidate':store.candidate(b.id,b.status,b.body);break;
   case '/api/task-due':store.taskDue(b.id,b.due);break;
   case '/api/manual-task':store.manualTask(b.fan,b.kind,b.memo,b.due);break;
   case '/api/manual-fan':store.manualFan(b.name,b.handle);break;
   case '/api/import-fans':if(b.confirm!==true)throw Error('가져오기 확인 필요');store.importFans(b.rows);break;
   case '/api/preference':store.preference(b.key,b.value);break;
   case '/api/fan-delete':if(b.confirm!==true)throw Error('삭제 확인 필요');store.deleteFan(b.fan);break;
   case '/api/restore':if(ownReview||broadcastReview)throw Error('Test workspace cannot restore another database.');if(b.confirm!==true)throw Error('복원 확인 필요');if(store.active())throw Error('기록 종료 후 복원하세요.');writeFileSync(path.join(dataDir,'restore-before-'+Date.now()+'.json'),JSON.stringify(store.export()),{flag:'wx'});store.restore(b.snapshot);break;
   case '/api/retention-apply':if(b.confirm!==true)throw Error('삭제 확인 필요');store.retentionApply(Number(b.days));break;
   case '/api/start':if(ownReview||broadcastReview)throw Error('Use the own-account test controls.');store.start();break;
   case '/api/replay':if(!demo||live.running&&live.fixture)throw Error('검수 모드 전용');replay(store);break;
   case '/api/gap':if(!demo)throw Error('검수 모드 전용');store.markGap();break;
   case '/api/reconnect':if(!demo)throw Error('검수 모드 전용');store.reconnect();break;
   case '/api/end':if(live.running&&(live.fixture||live.own||live.broadcast))throw Error('Stop the connection to end recording.');if(lab?.room)throw Error('가상 방송 종료 버튼을 이용하세요.');store.end();break;
   case '/api/note':store.note(b.fan,b.body,b.id);break;
   case '/api/note-delete':store.run('DELETE FROM notes WHERE id=? AND fan_id=?',b.id,b.fan);break;
   case '/api/promise':store.promise(b.fan,b.body,b.due);break;
   case '/api/promise-status':if(!['OPEN','COMPLETED','CANCELLED'].includes(b.status))throw Error('상태 오류');store.run('UPDATE promises SET status=? WHERE id=? AND fan_id=?',b.status,b.id,b.fan);break;
   case '/api/favorite':store.run('UPDATE fans SET favorite=? WHERE id=?',b.favorite?1:0,b.fan);break;
   case '/api/support':if(!['KRW','USD'].includes(b.currency)||!Number.isSafeInteger(b.amount)||b.amount<=0)throw Error('금액 확인');store.fan(b.fan);store.run('INSERT INTO support VALUES(?,?,?,?,?,?)',randomBytes(16).toString('hex'),b.fan,b.currency,b.amount,String(b.memo||'').slice(0,500),new Date().toISOString());break;
   case '/api/task':store.task(b.id,b.status,b.memo,b.attachment);break;
   default:return json(res,404,{error:'없는 기능'});
  }
  json(res,200,{ok:true});
 }catch(e){json(res,400,{error:e.message||'처리 실패'})}
});
server.listen(port,'127.0.0.1',()=>console.log('TTBM Local Review: '+origin+' · local socket, live counts only'));
function shutdown(){live.stop();lab?.close();server.close();store.close();releaseLock()}
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
