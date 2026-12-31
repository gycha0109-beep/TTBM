import test from 'node:test';
import assert from 'node:assert/strict';
import {Workspace} from '../src/workspace.mjs';
import {SyntheticLab} from '../src/synthetic-lab.mjs';
test('actual localhost synthetic state start, socket event replay, reconnect and end auto-detected',async()=>{const s=new Workspace(':memory:',{demo:true}),lab=new SyntheticLab(s);try{await lab.initialize();assert.equal(s.active(),undefined);await lab.start();const sid=s.active().id;await assert.rejects(()=>lab.start());await lab.activities();assert.equal(s.fans().length,5);const count=s.export().data.events.length;await lab.disrupt();assert.equal(s.active().id,sid);await lab.activities();assert.equal(s.export().data.events.length,count);await lab.end();assert.equal(s.active(),undefined);assert.equal(s.snapshot().session.status,'ENDED');assert.ok(s.snapshot().tasks.length);assert.equal(s.snapshot().gaps.length,1);assert.ok(s.snapshot().gaps[0].closed);assert.ok(lab.state().diagnostics.some(d=>d.kind==='session_ended'));}finally{lab.close();s.close()}});
test('non-demo lab blocked',()=>{const s=new Workspace(':memory:');assert.throws(()=>new SyntheticLab(s));s.close()});

