import test from 'node:test';import assert from 'node:assert/strict';import {Workspace} from '../src/workspace.mjs';
test('equal non-overlapping periods, unique observed fans, prior-period returning, dormant denominator',()=>{const s=new Workspace(':memory:',{demo:true});try{
 const add=(timestamp,fans)=>{let sid=s.start();for(let i=0;i<fans.length;i++)s.ingest({event:'chat',data:{userId:fans[i],msgId:sid+i,comment:'hello',timestamp}});s.end();s.run('UPDATE sessions SET started=?,ended=? WHERE id=?',timestamp,new Date(Date.parse(timestamp)+3600000).toISOString(),sid)};
 add('2026-12-16T12:00:00Z',['a','old']);add('2026-12-22T12:00:00Z',['a','b']);add('2026-12-27T12:00:00Z',['a','b','new']);
 s.manualFan('manual only','manual');s.preference('dormancyDays','7');const x=s.analytics(7,'2026-12-31T00:00:00Z');assert.equal(x.current.sessions,1);assert.equal(x.current.fans,3);assert.equal(x.current.returning,2);assert.equal(x.previous.sessions,1);assert.equal(x.previous.fans,2);assert.equal(x.previous.returning,1);assert.equal(x.dormancy.observed,4);assert.equal(x.dormancy.dormant,1);assert.equal(x.dormancy.rate,.25);assert.equal(x.current.from,x.previous.toExclusive);assert.throws(()=>s.analytics(1));
 }finally{s.close()}});

