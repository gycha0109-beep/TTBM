import {Store} from './store.mjs';
import { randomUUID } from 'node:crypto';
import { mapEvent } from './mapper.mjs';
const now=()=>new Date().toISOString(),id=()=>randomUUID(),trim=(v,n=600)=>String(v??'').trim().slice(0,n);
const tables=['sessions','fans','events','participation','gifts','notes','promises','support','tasks','sent','gaps','aliases','tags','candidates','preferences','task_dates'];
export class Workspace extends Store {
 constructor(file,opts={}){
  super(file);this.demo=!!opts.demo;
  this.db.exec(`
  CREATE TABLE IF NOT EXISTS aliases(fan_id TEXT REFERENCES fans(id),handle TEXT NOT NULL,observed TEXT NOT NULL,PRIMARY KEY(fan_id,handle));
  CREATE TABLE IF NOT EXISTS tags(fan_id TEXT REFERENCES fans(id),tag TEXT NOT NULL,PRIMARY KEY(fan_id,tag));
  CREATE TABLE IF NOT EXISTS candidates(id TEXT PRIMARY KEY,session_id TEXT REFERENCES sessions(id),fan_id TEXT REFERENCES fans(id),event_id TEXT UNIQUE REFERENCES events(id),body TEXT NOT NULL,status TEXT NOT NULL,created TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS preferences(key TEXT PRIMARY KEY,value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS task_dates(task_id TEXT PRIMARY KEY REFERENCES tasks(id),due TEXT);
  CREATE INDEX IF NOT EXISTS session_events ON events(session_id,occurred);
  CREATE INDEX IF NOT EXISTS candidates_session ON candidates(session_id,status);
  INSERT OR IGNORE INTO aliases SELECT id,handle,last_seen FROM fans WHERE handle<>'' AND handle IS NOT NULL;
  PRAGMA user_version=2;
  `);
 }
 ingest(raw,received=now()){
  const e=mapEvent(raw,received);const s=this.active();if(!s)return {ignored:'idle'};
  // Unknown envelope & absent stable id: never create an assumed person.
  const previous=e.user?this.one('SELECT name,last_seen FROM fans WHERE id=?',e.user):null;
  const r=super.ingest(raw,received);
  if(r.accepted&&e.user&&e.handle){
   this.run('INSERT INTO aliases VALUES(?,?,?) ON CONFLICT(fan_id,handle) DO UPDATE SET observed=max(aliases.observed,excluded.observed)',e.user,e.handle,e.occurred);
   // A delayed event must not revert the current alias.
   const latest=this.one('SELECT handle,observed FROM aliases WHERE fan_id=? ORDER BY observed DESC,rowid DESC LIMIT 1',e.user);
   if(latest){this.run('UPDATE fans SET handle=? WHERE id=?',latest.handle,e.user);if(previous&&e.occurred<previous.last_seen)this.run('UPDATE fans SET name=? WHERE id=?',previous.name,e.user);}
  }
  return r;
 }
 start(){if(!this.demo)throw Error('실제 방송 이벤트 검증 전에는 기록 시작을 열지 않습니다.');return super.start()}
 end(){const s=this.active();if(!s)throw Error('진행 중 방송 없음');
  const sid=s.id;
  this.tx(()=>{
   const rank=this.rank(sid);
   for(const x of rank){for(const [kind,threshold] of [['PHOTO',20],['VIDEO',100]])if(x.total>=threshold)this.run("INSERT OR IGNORE INTO tasks VALUES(?,?,?,?,'PENDING','','',?,?)",id(),sid,x.id,kind,JSON.stringify(['검수 조건에 따른 자료 후보 · 실제 약속 아님']),now());}
   for(const x of this.q("SELECT DISTINCT fan_id FROM promises WHERE status='OPEN'"))this.run("INSERT OR IGNORE INTO tasks VALUES(?,?,?,'PROMISE','PENDING','','',?,?)",id(),sid,x.fan_id,JSON.stringify(['미완료 약속']),now());
   this.run("UPDATE sessions SET ended=?,status='ENDED' WHERE id=?",now(),sid);
   this.run('UPDATE gaps SET closed=? WHERE session_id=? AND closed IS NULL',now(),sid);
   // Each observed fan, including a non-gifter, merits optional thanks.
   for(const f of this.q('SELECT fan_id FROM participation WHERE session_id=?',sid))this.run("INSERT OR IGNORE INTO tasks VALUES(?,?,?,'THANK YOU','PENDING','','',?,?)",id(),sid,f.fan_id,JSON.stringify(['참여가 확인된 팬']),now());
   // Deterministic *review candidates*, not AI: only explicit future/interest phrases;
   // suppress obvious sensitive patterns and tiny or overly long messages.
   for(const e of this.q("SELECT id,fan_id,payload FROM events WHERE session_id=? AND type='chat' AND valid=1 AND fan_id IS NOT NULL",sid)){
    const t=trim(JSON.parse(e.payload).text,201);
    if(t.length>4&&t.length<=200&&/(다음|기억|좋아|좋네요|좋다|신청곡|약속|또 올|favorite|next|remember)/i.test(t)&&!/(전화번호|주민번호|비밀번호|계좌|주소|진단|password|\b\d{3}[- ]\d{3,4}[- ]\d{4}\b|@\w+\.\w+)/i.test(t)){
     this.run("INSERT OR IGNORE INTO candidates VALUES(?,?,?,?,?,'PENDING',?)",id(),sid,e.fan_id,e.id,t,now());
    }
   }
  });return sid
 }
 fan(fid){const f=super.fan(fid);return {...f,aliases:this.q('SELECT handle,observed FROM aliases WHERE fan_id=? ORDER BY observed DESC',fid),tags:this.q('SELECT tag FROM tags WHERE fan_id=? ORDER BY tag',fid).map(t=>t.tag),candidates:this.q('SELECT * FROM candidates WHERE fan_id=? ORDER BY created DESC',fid),roles:this.q("SELECT type,max(occurred) at FROM events WHERE fan_id=? AND type IN ('subscribe','follow','member') AND valid=1 GROUP BY type",fid),openPromises:f.promises.filter(p=>p.status==='OPEN').length,chatCount:this.one("SELECT count(*) n FROM events WHERE fan_id=? AND type='chat' AND valid=1",fid).n,lastGift:this.one("SELECT max(occurred) d FROM gifts WHERE fan_id=? AND state='FINALIZED'",fid).d}}
 fans(){return super.fans().map(f=>({...f,tags:this.q('SELECT tag FROM tags WHERE fan_id=?',f.id).map(t=>t.tag),aliases:this.q('SELECT handle,observed FROM aliases WHERE fan_id=?',f.id).map(a=>a.handle),lastNote:this.one('SELECT body FROM notes WHERE fan_id=? ORDER BY created DESC LIMIT 1',f.id)?.body||'',previousSeen:this.one('SELECT max(s.started) d FROM participation p JOIN sessions s ON s.id=p.session_id WHERE p.fan_id=? AND s.id<>(SELECT id FROM sessions ORDER BY started DESC LIMIT 1)',f.id)?.d||null,openPromises:this.one("SELECT count(*) n FROM promises WHERE fan_id=? AND status='OPEN'",f.id).n,roles:this.q("SELECT type,max(occurred) at FROM events WHERE fan_id=? AND type IN ('subscribe','follow','member') AND valid=1 GROUP BY type",f.id),lastGift:this.one("SELECT max(occurred) d FROM gifts WHERE fan_id=? AND state='FINALIZED'",f.id).d}))}
 snapshot(){const b=super.snapshot(),sess=b.session;return {...b,events:sess?this.events(sess.id):[],candidates:this.q('SELECT c.*,f.name,f.handle FROM candidates c JOIN fans f ON f.id=c.fan_id ORDER BY c.created DESC'),tasks:b.tasks.map(t=>({...t,due:this.one('SELECT due FROM task_dates WHERE task_id=?',t.id)?.due||''})),gaps:sess?this.q('SELECT * FROM gaps WHERE session_id=? ORDER BY opened',sess.id):[],preferences:Object.fromEntries(this.q('SELECT * FROM preferences').map(x=>[x.key,x.value])),hourly:this.q("SELECT strftime('%w',occurred) weekday,strftime('%H',occurred) hour,coalesce(sum(count*value),0) total FROM gifts WHERE state='FINALIZED' AND value IS NOT NULL GROUP BY weekday,hour"),weekly:this.q("SELECT substr(s.started,1,10) day,count(*) sessions, coalesce(sum((SELECT count(*) FROM participation p WHERE p.session_id=s.id)),0) visits,coalesce(sum((SELECT sum(g.count*g.value) FROM gifts g WHERE g.session_id=s.id AND state='FINALIZED')),0) total FROM sessions s GROUP BY day ORDER BY day DESC LIMIT 30")}}
 events(sid){return this.q('SELECT e.id,e.type,e.occurred,e.received,e.payload,e.fan_id,f.name,f.handle FROM events e LEFT JOIN fans f ON f.id=e.fan_id WHERE e.session_id=? AND e.valid=1 ORDER BY e.received DESC LIMIT 500',sid).map(e=>({...e,payload:JSON.parse(e.payload)}))}
 session(sid){const s=this.one('SELECT * FROM sessions WHERE id=?',sid);if(!s)throw Error('방송을 찾을 수 없습니다.');return {session:s,events:this.events(sid),rank:this.rank(sid),gaps:this.q('SELECT * FROM gaps WHERE session_id=? ORDER BY opened',sid),biggestGift:this.one("SELECT name,count,value,occurred FROM gifts WHERE session_id=? AND state='FINALIZED' AND value IS NOT NULL ORDER BY count*value DESC LIMIT 1",sid)||null,returning:this.one('SELECT count(*) n FROM participation p JOIN sessions s ON s.id=p.session_id WHERE p.session_id=? AND EXISTS (SELECT 1 FROM participation old JOIN sessions prev ON prev.id=old.session_id WHERE old.fan_id=p.fan_id AND prev.started<s.started)',sid).n,participants:this.q('SELECT f.id,f.name,f.handle,p.count FROM participation p JOIN fans f ON f.id=p.fan_id WHERE p.session_id=? ORDER BY p.count DESC',sid)}}
 tag(fid,tag,remove=false){this.fan(fid);tag=trim(tag,32);if(!tag)throw Error('태그를 입력하세요.');return remove?this.run('DELETE FROM tags WHERE fan_id=? AND tag=?',fid,tag):this.run('INSERT OR IGNORE INTO tags VALUES(?,?)',fid,tag)}
 candidate(cid,status,body){if(!['SAVED','SKIPPED'].includes(status))throw Error('상태 오류');
  return this.tx(()=>{const c=this.one('SELECT * FROM candidates WHERE id=?',cid);if(!c||c.status!=='PENDING')throw Error('이미 처리된 후보입니다.');const b=trim(body||c.body,600);if(status==='SAVED'){if(!b)throw Error('기억을 작성하세요.');this.run('INSERT INTO notes VALUES(?,?,?,?)',id(),c.fan_id,b,now())}this.run('UPDATE candidates SET status=?,body=? WHERE id=?',status,b,cid)})}
 taskDue(tid,due){if(!this.one('SELECT id FROM tasks WHERE id=?',tid))throw Error('할 일을 찾을 수 없습니다.');if(due&&!/^\d{4}-\d{2}-\d{2}$/.test(due))throw Error('날짜 오류');this.run('INSERT INTO task_dates VALUES(?,?) ON CONFLICT(task_id) DO UPDATE SET due=excluded.due',tid,due||'')}
 manualFan(name,handle){name=trim(name,100);handle=trim(handle,100);if(!name&&!handle)throw Error('이름이 필요합니다.');const key='manual:'+id();this.run('INSERT INTO fans(id,handle,name,first_seen,last_seen) VALUES(?,?,?,?,?)',key,handle,name,now(),now());return key}
 importFans(rows){if(!Array.isArray(rows)||rows.length>500||!rows.length)throw Error('1~500명의 팬 목록을 확인하세요.');return this.tx(()=>{for(const r of rows){if(!r||typeof r.name!=='string'||r.handle!==undefined&&typeof r.handle!=='string')throw Error('이름 또는 아이디 형식 오류');this.manualFan(r.name,r.handle)}return rows.length})}
 manualTask(fid,kind,memo,due){if(!['THANK YOU','PHOTO','VIDEO','PROMISE','FOLLOWUP'].includes(kind))throw Error('유형 오류');this.fan(fid);const sid=this.snapshot().session?.id;if(!sid)throw Error('방송 기록이 먼저 필요합니다.');const existing=this.one('SELECT id FROM tasks WHERE session_id=? AND fan_id=? AND kind=?',sid,fid,kind);if(existing)throw Error('이미 해당 방송에 같은 할 일이 있습니다.');const tid=id();this.run("INSERT INTO tasks VALUES(?,?,?,?,'PENDING',?,'',?,?)",tid,sid,fid,kind,trim(memo,2000),JSON.stringify(['직접 등록']),now());this.taskDue(tid,due);return tid}
 preference(k,v){if(!['timezone','retention','diagnostics','dormancyDays'].includes(k))throw Error('설정 오류');let val=trim(v,100);if(k==='timezone'){try{new Intl.DateTimeFormat('ko-KR',{timeZone:val})}catch{throw Error('시간대 오류')}}if(k==='retention'&&!['manual','30','90','365'].includes(val))throw Error('기간 오류');if(k==='dormancyDays'&&!['7','14','30','60','90'].includes(val))throw Error('기간 오류');this.run('INSERT INTO preferences VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',k,val)}
 analytics(days=7,asOf=now()){
  if(![7,14,30,90].includes(days)||!Number.isFinite(Date.parse(asOf)))throw Error('기간 오류');
  const end=new Date(asOf),mid=new Date(end.getTime()-days*86400000),start=new Date(mid.getTime()-days*86400000);
  const period=(a,b)=>{a=a.toISOString();b=b.toISOString();
   const sessions=this.one("SELECT count(*) sessions,coalesce(sum(gap),0) gaps,coalesce(sum(CAST((julianday(ended)-julianday(started))*86400000 AS INTEGER)),0) durationMs FROM sessions WHERE started>=? AND started<? AND status='ENDED'",a,b);
   const p=this.one("SELECT count(DISTINCT p.fan_id) fans FROM participation p JOIN sessions s ON s.id=p.session_id WHERE s.started>=? AND s.started<? AND s.status='ENDED'",a,b);
   const returning=this.one("SELECT count(DISTINCT p.fan_id) n FROM participation p JOIN sessions s ON s.id=p.session_id WHERE s.started>=? AND s.started<? AND s.status='ENDED' AND EXISTS (SELECT 1 FROM participation prior JOIN sessions old ON old.id=prior.session_id WHERE prior.fan_id=p.fan_id AND old.started<? AND old.status='ENDED')",a,b,a).n;
   const gifts=this.one("SELECT coalesce(sum(g.count*g.value),0) total FROM gifts g JOIN sessions s ON s.id=g.session_id WHERE s.started>=? AND s.started<? AND s.status='ENDED' AND g.state='FINALIZED' AND g.value IS NOT NULL",a,b).total;
   const chats=this.one("SELECT count(*) n FROM events e JOIN sessions s ON s.id=e.session_id WHERE s.started>=? AND s.started<? AND s.status='ENDED' AND e.valid=1 AND e.type='chat'",a,b).n;
   return {from:a,toExclusive:b,...sessions,fans:p.fans,returning,returnRate:p.fans?returning/p.fans:null,gifts,chats};
  };
  const dormancyDays=Number(this.one("SELECT value FROM preferences WHERE key='dormancyDays'")?.value||30),cutoff=new Date(end.getTime()-dormancyDays*86400000).toISOString();
  const observed=this.q("SELECT f.id,f.name,f.handle,f.last_seen,(SELECT count(*) FROM participation p WHERE p.fan_id=f.id) visits FROM fans f WHERE EXISTS (SELECT 1 FROM participation p WHERE p.fan_id=f.id)");
  const dormant=observed.filter(f=>f.last_seen<cutoff),recent=observed.filter(f=>f.last_seen>=cutoff);
  return {days,current:period(mid,end),previous:period(start,mid),dormancy:{days:dormancyDays,cutoff,observed:observed.length,dormant:dormant.length,recent:recent.length,rate:observed.length?dormant.length/observed.length:null,people:dormant.sort((a,b)=>a.last_seen.localeCompare(b.last_seen)).slice(0,100)}}
 }
 retentionPreview(days){if(![30,90,365].includes(days))throw Error('기간 오류');const cutoff=new Date(Date.now()-days*86400000).toISOString();return {days,cutoff,chats:this.one("SELECT count(*) n FROM events e JOIN sessions s ON s.id=e.session_id WHERE e.type='chat' AND e.occurred<? AND s.status='ENDED'",cutoff).n}}
 retentionApply(days){if(this.active())throw Error('방송 기록 종료 후 진행하세요.');const p=this.retentionPreview(days);return this.tx(()=>{this.run("DELETE FROM candidates WHERE event_id IN (SELECT e.id FROM events e JOIN sessions s ON s.id=e.session_id WHERE e.type='chat' AND e.occurred<? AND s.status='ENDED')",p.cutoff);this.run("DELETE FROM events WHERE type='chat' AND occurred<? AND session_id IN (SELECT id FROM sessions WHERE status='ENDED')",p.cutoff);this.run("UPDATE events SET raw='' WHERE occurred<? AND session_id IN (SELECT id FROM sessions WHERE status='ENDED')",p.cutoff);this.preference('retention',String(days));return p})}
 deleteFan(fid){if(this.active())throw Error('방송 기록을 종료한 후 삭제하세요.');this.fan(fid);return this.tx(()=>{this.run('DELETE FROM sent WHERE fan_id=?',fid);this.run('DELETE FROM task_dates WHERE task_id IN (SELECT id FROM tasks WHERE fan_id=?)',fid);for(const t of ['tasks','candidates','gifts','participation','events','notes','promises','support','aliases','tags'])this.run('DELETE FROM '+t+' WHERE fan_id=?',fid);this.run('DELETE FROM fans WHERE id=?',fid)})}
 export(){return {format:'ttbm-workspace-v2',demo:this.demo,exported:now(),data:Object.fromEntries(tables.map(t=>[t,this.q('SELECT * FROM '+t).map(x=>t==='events'?{...x,raw:''}:x)]))}}
 restore(snapshot){
  if(this.active())throw Error('방송 기록을 종료한 후 복원하세요.');if(snapshot?.format!=='ttbm-workspace-v2'||snapshot.demo!==this.demo||!snapshot.data||tables.some(t=>!Array.isArray(snapshot.data[t])))throw Error('이 환경의 올바른 TTBM 백업이 아닙니다.');
  for(const e of snapshot.data.events){try{if(typeof JSON.parse(e.payload)!=='object')throw Error();}catch{throw Error('이벤트 백업 형식 오류')}}
  for(const t of snapshot.data.tasks){try{if(!Array.isArray(JSON.parse(t.reasons)))throw Error();}catch{throw Error('할 일 백업 형식 오류')}}
  if(snapshot.data.sessions.some(s=>s.status==='ACTIVE'))throw Error('진행 중인 방송 백업은 복원할 수 없습니다.');
  const cols=Object.fromEntries(tables.map(t=>[t,this.q('PRAGMA table_info('+t+')').map(c=>c.name)]));
  for(const t of tables){if(snapshot.data[t].length>1000000)throw Error('백업 크기 제한');for(const row of snapshot.data[t])if(!row||Object.keys(row).some(k=>!cols[t].includes(k)))throw Error('백업 형식 오류');}
  return this.tx(()=>{for(const t of [...tables].reverse())this.run('DELETE FROM '+t);for(const t of tables){const c=cols[t];const q=this.db.prepare('INSERT INTO '+t+'('+c.join(',')+') VALUES('+c.map(()=>'?').join(',')+')');for(const row of snapshot.data[t])q.run(...c.map(k=>row[k]??null))}if(this.q('PRAGMA foreign_key_check').length)throw Error('참조 오류');})
 }
}


