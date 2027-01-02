const token=document.querySelector('meta[name=ttbm-token]').content,root=document.querySelector('#compact');let privateMode=false,last=null,lang='ko',showAll=false;const tr=(ko,en)=>lang==='en'?en:ko;
const n=(tag,text,cls='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=text;return el};
const types={chat:'채팅',gift:'후원',follow:'팔로우',subscribe:'구독',member:'입장',like:'좋아요',share:'공유',room_snapshot:'시청 현황',sticker:'스티커'};
function groupGiftRows(events){
 const output=[], positions=new Map();
 for(const event of events){
  const p=event.payload||{};
  if(event.type!=='gift'||!p.streak||!p.key||!p.giftId||!event.fan_id){output.push(event);continue}
  const key=JSON.stringify([event.session_id||'',event.fan_id,p.giftId,p.key]);let i=positions.get(key);
  if(i===undefined){positions.set(key,output.length);output.push(event);continue}
  const prev=output[i],old=prev.payload;
  if(p.ended&&!old.ended||!p.ended&&!old.ended&&p.count>old.count||p.ended&&old.ended&&String(event.received||event.occurred)<String(prev.received||prev.occurred))output[i]=event;
 }
 return output;
}
function render(data){last=data;root.replaceChildren();document.querySelector('#source').textContent=data.demo?tr('가상 검수','Synthetic review'):data.liveConnection?.mode==='BROADCAST_TEST_ONLY'?tr('실방 기록 시험','Live recording test'):data.liveConnection?.status==='connected'?tr('실시간 연결','Live connection'):tr('연결 대기','Disconnected');const stats=n('div','','compact-stats');for(const [k,v] of [[tr('기록','Record'),data.session?.status==='ACTIVE'?tr('기록 중','Recording'):tr('대기/종료','Idle/ended')],[tr('참여','Observed fans'),data.stats?.participants||0],[tr('채팅','Chat'),data.stats?.chats||0],[tr('확정 선물','Logged gifts'),data.stats?.total||0]]){const cell=n('div','','card');cell.append(n('small',k),n('strong',v));stats.append(cell)}root.append(stats);if(!privateMode)return;
 let events=n('section','','panel');events.append(n('h2',tr('최근 활동 · 내 전용','Private activity')));const filter=n('button',showAll?tr('주요 활동만','Key activities only'):tr('전체 활동 기록','All activity records'),'secondary');filter.onclick=()=>{showAll=!showAll;render(data)};events.append(filter);for(const e of groupGiftRows(data.events).filter(e=>showAll||!['member','room_snapshot','exit','leave','unknown','malformed'].includes(e.type))){const row=n('div','','compact-event');row.append(n('b',e.name||e.handle||'방송'),n('span',lang==='en'?e.type:types[e.type]||e.type),n('small',e.type==='gift'?(e.payload.name+' × '+e.payload.count+(e.payload.streak&&!e.payload.ended?tr(' (진행 중)',' (pending)'):tr(' (확정)',' (confirmed)'))):e.payload?.text||e.payload?.name||''));events.append(row)}root.append(events)}
async function update(){try{const r=await fetch('/api/monitor'+(privateMode?'?private=1':''),{headers:{'x-ttbm-token':token},cache:'no-store'});if(!r.ok)throw Error('연결 실패');render(await r.json())}catch(e){root.replaceChildren(n('p',e.message,'notice'))}}
document.querySelector('#private').onclick=()=>{if(!privateMode&&!confirm('이 화면은 방송 화면이나 화면 공유에 포함하면 안 됩니다. 이름과 채팅이 표시됩니다. 계속할까요?'))return;privateMode=!privateMode;labels();last=null;root.replaceChildren();update()};
document.querySelector('#refresh').onclick=update;update();setInterval(update,2000);

function labels(){document.querySelector('#private').textContent=privateMode?tr('공유 안전 모드로','Switch to safe view'):tr('내 전용 활동 보기','Show private activity');document.querySelector('#privacy').textContent=privateMode?tr('내 전용 모드: 절대 방송 화면에 캡처하지 마세요.','Private view: do not capture this on stream.'):tr('공유 안전 모드: 이름·채팅·메모를 표시하지 않습니다.','Safe view: names, chat and notes are hidden.');document.querySelector('#refresh').textContent=tr('새로고침','Refresh')}
document.querySelector('#language').onchange=e=>{lang=e.target.value;labels();if(last)render(last)};
