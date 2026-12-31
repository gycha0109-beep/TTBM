import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {mapEvent} from './mapper.mjs';
const now=()=>new Date().toISOString(), uid=()=>randomUUID(), trim=(v,n=2000)=>String(v??'').trim().slice(0,n);
const monthBounds=(d=new Date())=>{const k=new Date(d.getTime()+9*3600000),y=k.getUTCFullYear(),m=k.getUTCMonth();return [new Date(Date.UTC(y,m,1)-9*3600000).toISOString(),new Date(Date.UTC(y,m+1,1)-9*3600000).toISOString()]};
export class Store{
 constructor(file){this.db=new DatabaseSync(file);this.db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;');this.db.exec(`
 CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,started TEXT NOT NULL,ended TEXT,status TEXT NOT NULL,gap INTEGER NOT NULL DEFAULT 0);
 CREATE UNIQUE INDEX IF NOT EXISTS active_session ON sessions(status) WHERE status='ACTIVE';
 CREATE TABLE IF NOT EXISTS fans(id TEXT PRIMARY KEY,handle TEXT,name TEXT,first_seen TEXT,last_seen TEXT,favorite INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,source_id TEXT UNIQUE,session_id TEXT NOT NULL REFERENCES sessions(id),fan_id TEXT REFERENCES fans(id),type TEXT,occurred TEXT,received TEXT,valid INTEGER,payload TEXT,raw TEXT);
 CREATE INDEX IF NOT EXISTS fan_events ON events(fan_id,occurred DESC);
 CREATE TABLE IF NOT EXISTS participation(session_id TEXT REFERENCES sessions(id),fan_id TEXT REFERENCES fans(id),count INTEGER DEFAULT 1,PRIMARY KEY(session_id,fan_id));
 CREATE TABLE IF NOT EXISTS gifts(id TEXT PRIMARY KEY,session_id TEXT REFERENCES sessions(id),fan_id TEXT REFERENCES fans(id),gift_id TEXT,name TEXT,count INTEGER,value INTEGER,state TEXT,occurred TEXT);
 CREATE INDEX IF NOT EXISTS gifts_rank ON gifts(session_id,state,fan_id);
 CREATE TABLE IF NOT EXISTS notes(id TEXT PRIMARY KEY,fan_id TEXT REFERENCES fans(id),body TEXT,created TEXT);
 CREATE TABLE IF NOT EXISTS promises(id TEXT PRIMARY KEY,fan_id TEXT REFERENCES fans(id),body TEXT,created TEXT,due TEXT,status TEXT);
 CREATE TABLE IF NOT EXISTS support(id TEXT PRIMARY KEY,fan_id TEXT REFERENCES fans(id),currency TEXT,amount INTEGER,memo TEXT,created TEXT);
 CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,session_id TEXT REFERENCES sessions(id),fan_id TEXT REFERENCES fans(id),kind TEXT,status TEXT,memo TEXT,attachment TEXT,reasons TEXT,created TEXT,UNIQUE(session_id,fan_id,kind));
 CREATE TABLE IF NOT EXISTS sent(id TEXT PRIMARY KEY,task_id TEXT UNIQUE REFERENCES tasks(id),fan_id TEXT REFERENCES fans(id),kind TEXT,attachment TEXT,created TEXT);
 CREATE TABLE IF NOT EXISTS gaps(id TEXT PRIMARY KEY,session_id TEXT REFERENCES sessions(id),opened TEXT,closed TEXT);
 PRAGMA user_version=1;`)}
 q(sql,...a){return this.db.prepare(sql).all(...a)}
 one(sql,...a){return this.db.prepare(sql).get(...a)}
 run(sql,...a){return this.db.prepare(sql).run(...a)}
 tx(f){this.db.exec('BEGIN IMMEDIATE');try{const r=f();this.db.exec('COMMIT');return r}catch(e){this.db.exec('ROLLBACK');throw e}}
 active(){return this.one("SELECT * FROM sessions WHERE status='ACTIVE'")}
 start(){return this.tx(()=>{if(this.active())throw Error('이미 기록 중인 방송이 있습니다.');const id=uid();this.run("INSERT INTO sessions(id,started,status) VALUES(?,?,'ACTIVE')",id,now());return id})}
 markGap(){const s=this.active();if(!s)return;this.tx(()=>{this.run('UPDATE sessions SET gap=1 WHERE id=?',s.id);if(!this.one('SELECT id FROM gaps WHERE session_id=? AND closed IS NULL',s.id))this.run('INSERT INTO gaps VALUES(?,?,?,NULL)',uid(),s.id,now())})}
 reconnect(){const s=this.active();if(s)this.run('UPDATE gaps SET closed=? WHERE session_id=? AND closed IS NULL',now(),s.id)}
 ingest(raw,received=now()){
  const e=mapEvent(raw,received),s=this.active();if(!s)return {ignored:'idle'};
  if(!e.id){e.id=uid();e.received=received;e.occurred=received;e.payload={}}
  return this.tx(()=>{
   if(e.sourceId&&this.one('SELECT id FROM events WHERE source_id=?',e.sourceId))return{duplicate:true};
   const fan=e.valid&&e.user?e.user:null;
   if(fan){this.run('INSERT INTO fans(id,handle,name,first_seen,last_seen) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET handle=CASE WHEN excluded.handle<>\'\' THEN excluded.handle ELSE fans.handle END,name=CASE WHEN excluded.name<>\'\' THEN excluded.name ELSE fans.name END,last_seen=max(fans.last_seen,excluded.last_seen)',fan,e.handle,e.name,e.occurred,e.occurred);
    this.run('INSERT INTO participation VALUES(?,?,1) ON CONFLICT(session_id,fan_id) DO UPDATE SET count=count+1',s.id,fan)}
   this.run('INSERT INTO events VALUES(?,?,?,?,?,?,?,?,?,?)',e.id,e.sourceId??null,s.id,fan,e.type,e.occurred,e.received,e.valid?1:0,JSON.stringify(e.payload),JSON.stringify(raw));
   if(e.valid&&e.type==='gift'){
    const p=e.payload,key=p.streak?`${s.id}:${fan}:${p.giftId}:${p.key}`:e.id,old=this.one('SELECT * FROM gifts WHERE id=?',key);
    const state=!p.streak||p.ended?'FINALIZED':'PROVISIONAL';
    if(!old)this.run('INSERT INTO gifts VALUES(?,?,?,?,?,?,?,?,?)',key,s.id,fan,p.giftId,p.name,p.count,p.value,state,e.occurred);
    else if(old.state==='PROVISIONAL'&&p.count>=old.count)this.run('UPDATE gifts SET count=?,value=coalesce(?,value),state=? WHERE id=?',p.count,p.value,state,key);
   }return{accepted:e.valid,type:e.type};
  })
 }
 rank(session){return this.q("SELECT f.id,f.name,f.handle,SUM(g.count*g.value) total FROM gifts g JOIN fans f ON f.id=g.fan_id WHERE g.state='FINALIZED' AND g.value IS NOT NULL AND g.session_id=? GROUP BY f.id ORDER BY total DESC,f.id",session)}
 monthly(at){const [a,b]=monthBounds(at);return this.q("SELECT f.id,f.name,f.handle,SUM(g.count*g.value) total FROM gifts g JOIN fans f ON f.id=g.fan_id WHERE g.state='FINALIZED' AND g.value IS NOT NULL AND g.occurred>=? AND g.occurred<? GROUP BY f.id ORDER BY total DESC,f.id",a,b)}
 end(){const s=this.active();if(!s)throw Error('기록 중인 방송이 없습니다.');return this.tx(()=>{
  const rank=this.rank(s.id),by=new Map();
  const add=(fan,kind,reason)=>{const k=fan+'|'+kind,item=by.get(k)||{fan,kind,reasons:[]};item.reasons.push(reason);by.set(k,item)};
  if(rank[0])add(rank[0].id,'THANK YOU','오늘의 MVP');
  for(const x of rank){if(x.total>=20)add(x.id,'PHOTO','후원 20 이상 (검수 기준)');if(x.total>=100)add(x.id,'VIDEO','후원 100 이상 (검수 기준)')}
  for(const x of this.q("SELECT DISTINCT fan_id FROM events WHERE session_id=? AND type='subscribe' AND valid=1 AND fan_id IS NOT NULL",s.id))add(x.fan_id,'THANK YOU','구독 이벤트');
  for(const x of this.q("SELECT DISTINCT fan_id FROM promises WHERE status='OPEN'"))add(x.fan_id,'PROMISE','미완료 약속');
  for(const x of by.values())this.run("INSERT OR IGNORE INTO tasks VALUES(?,?,?,?,'PENDING','','',?,?)",uid(),s.id,x.fan,x.kind,JSON.stringify(x.reasons),now());
  this.run("UPDATE sessions SET ended=?,status='ENDED' WHERE id=?",now(),s.id);return s.id;
 })}
 fan(id){const f=this.one('SELECT * FROM fans WHERE id=?',id);if(!f)throw Error('팬을 찾을 수 없습니다.');return{...f,events:this.q('SELECT * FROM events WHERE fan_id=? ORDER BY occurred DESC LIMIT 100',id).map(e=>({...e,payload:JSON.parse(e.payload),raw:undefined})),notes:this.q('SELECT * FROM notes WHERE fan_id=? ORDER BY created DESC',id),promises:this.q('SELECT * FROM promises WHERE fan_id=? ORDER BY created DESC',id),support:this.q('SELECT * FROM support WHERE fan_id=? ORDER BY created DESC',id),sent:this.q('SELECT * FROM sent WHERE fan_id=? ORDER BY created DESC',id),tasks:this.q('SELECT * FROM tasks WHERE fan_id=? ORDER BY created DESC',id),visits:this.one('SELECT count(*) n FROM participation WHERE fan_id=?',id).n,total:this.one("SELECT coalesce(sum(count*value),0) n FROM gifts WHERE fan_id=? AND state='FINALIZED'",id).n}}
 fans(){return this.q("SELECT f.*, (SELECT count(*) FROM participation p WHERE p.fan_id=f.id) visits, (SELECT coalesce(sum(count*value),0) FROM gifts g WHERE g.fan_id=f.id AND state='FINALIZED') total, (SELECT count(*) FROM tasks t WHERE t.fan_id=f.id AND status='PENDING') pending FROM fans f ORDER BY favorite DESC,last_seen DESC")}
 snapshot(){const s=this.active()||this.one('SELECT * FROM sessions ORDER BY started DESC LIMIT 1');return{session:s||null,rank:s?this.rank(s.id):[],monthly:this.monthly(),fans:this.fans(),events:s?this.q('SELECT e.id,e.type,e.occurred,e.payload,f.name,f.handle FROM events e LEFT JOIN fans f ON f.id=e.fan_id WHERE e.session_id=? AND e.valid=1 ORDER BY e.received DESC LIMIT 40',s.id).map(e=>({...e,payload:JSON.parse(e.payload)})):[],tasks:this.q('SELECT t.*,f.name,f.handle FROM tasks t JOIN fans f ON f.id=t.fan_id ORDER BY t.created DESC').map(t=>({...t,reasons:JSON.parse(t.reasons)})),sessions:this.q("SELECT s.*, (SELECT count(*) FROM participation p WHERE p.session_id=s.id) participants,(SELECT count(*) FROM events e WHERE e.session_id=s.id AND e.type='chat' AND valid=1) chats,(SELECT coalesce(sum(count*value),0) FROM gifts g WHERE g.session_id=s.id AND state='FINALIZED') total,(SELECT count(*) FROM gifts g WHERE g.session_id=s.id AND state='PROVISIONAL') provisional FROM sessions s ORDER BY started DESC"),unresolved:s?this.one("SELECT count(*) n FROM events WHERE session_id=? AND valid=0",s.id).n:0}}
 note(fan,body,id){this.fan(fan);const b=trim(body);if(!b)throw Error('내용을 입력하세요.');if(id)this.run('UPDATE notes SET body=? WHERE id=? AND fan_id=?',b,id,fan);else this.run('INSERT INTO notes VALUES(?,?,?,?)',uid(),fan,b,now())}
 promise(fan,body,due){this.fan(fan);const b=trim(body);if(!b)throw Error('약속을 입력하세요.');this.run("INSERT INTO promises VALUES(?,?,?,?,?,'OPEN')",uid(),fan,b,now(),trim(due,20))}
 task(id,status,memo,attachment){if(!['PENDING','COMPLETED','SKIPPED'].includes(status))throw Error('상태 오류');const t=this.one('SELECT * FROM tasks WHERE id=?',id);if(!t)throw Error('할 일을 찾을 수 없습니다.');this.tx(()=>{this.run('UPDATE tasks SET status=?,memo=?,attachment=? WHERE id=?',status,trim(memo),trim(attachment,1000),id);if(status==='COMPLETED'&&['THANK YOU','PHOTO','VIDEO'].includes(t.kind))this.run('INSERT OR REPLACE INTO sent VALUES(?,?,?,?,?,?)',uid(),id,t.fan_id,t.kind,trim(attachment,1000),now());if(status!=='COMPLETED')this.run('DELETE FROM sent WHERE task_id=?',id)})}
 close(){this.db.close()}
}
