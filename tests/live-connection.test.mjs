import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LiveConnection} from '../src/live-connection.mjs';
import {Workspace} from '../src/workspace.mjs';
const chat=(id,text='QA text')=>JSON.stringify({event:'chat',data:{msgId:id,userId:'qa:101',uniqueId:'test_handle',nickname:'Synthetic Person',comment:text,synthetic:true}});
test('live remains voluntary anonymous counters only; no identifiable data or source ID exported',()=>{
 const store=new Workspace(':memory:'),live=new LiveConnection({store});
 for(const x of [chat('1','PRIVATE_TEST_MARKER'),chat('1','PRIVATE_TEST_MARKER'),chat(null),chat(null),JSON.stringify({event:'roomUser',data:{viewerCount:23,topViewers:['PRIVATE_TEST_MARKER']}}),'bad'])live.accept(x);
 assert.equal(live.state().received,4);assert.equal(live.state().duplicates,1);assert.equal(live.state().rejected,1);assert.equal(live.state().viewerCount,23);assert.equal(store.q('SELECT count(*) n FROM events')[0].n,0);
 assert.doesNotMatch(JSON.stringify(live.state()),/PRIVATE_TEST_MARKER|Synthetic Person|qa:101|test_handle/);store.close();
});
test('restrict fixture, source URL, and user allowlist',()=>{
 const store=new Workspace(':memory:'),demo=new Workspace(':memory:',{demo:true});
 assert.throws(()=>new LiveConnection({store,url:'ws://127.0.0.1:1234/',fixture:true,allowlist:['qa:101']}));
 assert.throws(()=>new LiveConnection({store,url:'ws://example.org:21213/'}));
 assert.throws(()=>new LiveConnection({store:demo,url:'ws://127.0.0.1:3456/',fixture:true,allowlist:['ordinary-user']}));
 store.close();demo.close();
});
test('own account requires opt-in, exact handle, challenge, stable ID; unrelated events never persist',()=>{
 const store=new Workspace(':memory:',{demo:true}), live=new LiveConnection({store,fixture:true,allowOwnTest:true,url:'ws://127.0.0.1:4444/',allowlist:['qa:101','qa:102']});live.connect=()=>{};
 assert.throws(()=>live.startOwn('qa_test',false));live.startOwn('@qa_test',true);
 const marker=live.state().ownTest.challenge,frame=(uid,handle,text,id)=>JSON.stringify({event:'chat',data:{synthetic:true,userId:uid,uniqueId:handle,comment:text,msgId:id,nickname:'QA'}});
 live.accept(frame('qa:102','other',marker,'wrong-handle'));
 live.accept(frame('qa:101','qa_test','wrong code','wrong-code'));assert.equal(store.active(),undefined);
 live.accept(frame('qa:101','qa_test',marker,'challenge'));assert.equal(live.state().ownTest.verified,true);assert.equal(store.q('SELECT count(*) n FROM events')[0].n,0);
 live.accept(frame('qa:102','qa_test','spoofed test','wrong-user'));live.accept(frame('qa:101','other','mismatched handle','renamed'));
 live.accept(frame('qa:101','qa_test','own test text','own'));live.accept(frame('qa:101','qa_test','own test text','own'));
 assert.equal(live.state().ownTest.saved,1);assert.equal(store.q('SELECT count(*) n FROM events')[0].n,1);assert.equal(store.q('SELECT fan_id FROM events')[0].fan_id,'qa:101');assert.doesNotMatch(JSON.stringify(store.export()),/wrong code|spoofed test|mismatched handle/);
 live.stop();assert.equal(store.active(),undefined);assert.equal(live.state().ownTest.ended,true);store.close()
});

test('actual flattened source shape counts observation independently of exact normalized identity; control is not activity',()=>{
 const store=new Workspace(':memory:'), live=new LiveConnection({store});
 live.accept(JSON.stringify({event:'state_update',state:{running:true}}));
 live.accept(JSON.stringify({event:'config',data:{events:[]}}));
 live.accept(JSON.stringify({event:'chat',data:{comment:'synthetic',userId:'1234567890123456789',secUid:'test',uniqueId:'ownerqa',nickname:'QA',msgId:'12345',createTime:1760000000}}));
 live.accept(JSON.stringify({event:'gift',data:{userId:1234567890123456789,giftId:'33',giftName:'QA',repeatCount:1,giftType:1,msgId:'12346'}}));
 const s=live.state();assert.equal(s.controls,2);assert.equal(s.observed,2);assert.equal(s.received,1);assert.deepEqual(s.observedTypes,{chat:1,gift:1});assert.equal(s.unverifiedTypes.gift,1);assert.equal(store.q('SELECT count(*) n FROM events')[0].n,0);assert.doesNotMatch(JSON.stringify(s),/ownerqa|1234567890123456789/);store.close();
});


test('current broadcast opt-in stores public events for multiple viewers locally, no ancillary fields, ends on streamEnd',()=>{
 const store=new Workspace(':memory:',{demo:true}),live=new LiveConnection({store,allowBroadcastTest:true});live.connect=()=>{};
 assert.throws(()=>live.startBroadcast(false));live.startBroadcast(true);assert.equal(live.state().mode,'BROADCAST_TEST_ONLY');
 for(const [id,handle] of [['1000000000000000000','qa1'],['2000000000000000000','qa2']])live.accept(JSON.stringify({event:'chat',data:{userId:id,uniqueId:handle,nickname:'QA',msgId:handle,comment:'public fixture',privateField:'DO_NOT_STORE',secUid:'DO_NOT_STORE'}}));
 live.accept(JSON.stringify({event:'roomUser',data:{viewerCount:42,privateField:'DO_NOT_STORE'}}));assert.equal(live.state().broadcastTest.saved,3);assert.equal(store.q('SELECT count(*) n FROM fans')[0].n,2);assert.doesNotMatch(JSON.stringify(store.q('SELECT raw FROM events')),/DO_NOT_STORE/);
 live.accept(JSON.stringify({event:'streamEnd',data:{}}));assert.equal(live.running,false);assert.equal(store.active(),undefined);assert.equal(live.state().broadcastTest.ended,true);store.close();
});
