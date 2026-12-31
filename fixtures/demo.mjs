const people=[['101','mint_j','민트'],['102','daylight','하루'],['103','coffee_12','커피'],['104','star_noon','별빛'],['105','summer_00','여름']];
export function makeFixture(){
 const out=[];let seq=0;
 const emit=(event,fan,d={})=>{const p=people[fan]||null;out.push({event,data:{msgId:'fixture-'+(++seq),...(p?{userId:p[0],uniqueId:p[1],nickname:p[2]}:{}),...d}})};
 emit('chat',0,{comment:'오늘도 방송 기다렸어요!'});
 emit('follow',1);emit('chat',1,{comment:'처음 왔어요. 노래 너무 좋네요!'});
 emit('gift',0,{giftId:1,giftName:'Rose',diamondCount:1,repeatCount:1,giftType:1,repeatEnd:false,streakId:'rose-1'});
 emit('gift',0,{giftId:1,giftName:'Rose',diamondCount:1,repeatCount:2,giftType:1,repeatEnd:false,streakId:'rose-1'});
 emit('gift',0,{giftId:1,giftName:'Rose',diamondCount:1,repeatCount:3,giftType:1,repeatEnd:true,streakId:'rose-1'});
 emit('gift',2,{giftId:2,giftName:'Heart',diamondCount:25,repeatCount:1,giftType:0,repeatEnd:true});
 emit('subscribe',1,{subMonth:1});emit('chat',3,{comment:'다음 방송에 또 올게요'});
 emit('gift',0,{giftId:3,giftName:'Star',diamondCount:120,repeatCount:1,giftType:0,repeatEnd:true});
 emit('chat',4,{comment:'오늘 분위기 정말 좋다'});
 emit('roomUser',null,{viewerCount:23});
 out.push(out[5]); // exact replay duplicate
 return out;
}
export function replay(store){for(const event of makeFixture())store.ingest({...event,data:{...event.data,msgId:store.active()?.id+"-"+event.data.msgId}})}
