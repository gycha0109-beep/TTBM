// Local canvas recorder. No network, no sound, no fan names or message content.
globalThis.TTBMRecap = {
 async make({summary,title,image,progress,language='ko'}) {
   if(!globalThis.MediaRecorder)throw Error('이 브라우저는 영상 기록을 지원하지 않습니다.');
   const mime=['video/mp4;codecs=avc1.420034','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
   if(!mime)throw Error('지원 가능한 영상 형식이 없습니다.');
   const en=language==='en',trr=(a,b)=>en?b:a;
   const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;const c=canvas.getContext('2d',{alpha:false});const stream=canvas.captureStream(24),chunks=[];
   const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4500000});
   const done=new Promise((res,rej)=>{rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};rec.onerror=()=>rej(Error('녹화 오류'));rec.onstop=()=>res(new Blob(chunks,{type:rec.mimeType}))});
   const initial=performance.now(),duration=10000;let stopped=false;
   function text(t,y,size,color='#f2eef7'){c.fillStyle=color;c.font='600 '+size+'px "Malgun Gothic",sans-serif';c.textAlign='center';c.fillText(t,540,y,960)}
   function frame(now){const elapsed=now-initial,t=Math.min(elapsed/duration,1);c.fillStyle='#111218';c.fillRect(0,0,1080,1920);const grad=c.createLinearGradient(0,0,1080,1920);grad.addColorStop(0,'#171322');grad.addColorStop(1,'#232233');c.fillStyle=grad;c.fillRect(44,44,992,1832);
     c.strokeStyle='#b5a3ed';c.lineWidth=3;c.strokeRect(90,90,900,1740);text(summary.demo?trr('검수용 가상 방송','Synthetic broadcast'):trr('오늘의 방송','Today’s broadcast'),210,45,'#c3b7e7');if(image){const scale=Math.min(760/image.width,630/image.height);const w=image.width*scale,h=image.height*scale;c.drawImage(image,540-w/2,625-h/2,w,h)}else{text('TTBM',630,170,'#c3b7e7')}
     if(t<0.34){text(title||trr('오늘도 함께해 주셔서','Thank you for joining'),1120,70);text(trr('감사합니다','Thank you'),1230,95,'#e1cfff')}else if(t<0.72){text(trr('함께한 순간','Together today'),1080,74);text(summary.participantCount+trr('명 · 기록된 참여',' observed participants'),1210,56);text(summary.total.toLocaleString('ko-KR')+trr(' ◈ 확인된 선물',' ◈ confirmed gifts'),1325,59,'#e1cfff')}else{text(trr('다음 방송에서','See you next time'),1120,78);text(trr('또 만나요','Thank you'),1240,90,'#e1cfff')}
     if(summary.gap)text(trr('수신 공백이 있어 일부 기록만 포함','Recording gap · partial data only'),1590,35,'#e6c48e');c.fillStyle='#9c88d5';c.fillRect(110,1750,860*t,9);progress?.(Math.round(t*100));if(t<1&&!stopped)requestAnimationFrame(frame);else if(!stopped){stopped=true;rec.stop()}}
   rec.start(500);requestAnimationFrame(frame);
   try{const result=await done;if(!result.size)throw Error('빈 영상이 생성되었습니다.');return {blob:result,extension:result.type.includes('mp4')?'mp4':'webm',mime:result.type}}
   finally{stream.getTracks().forEach(x=>x.stop())}
 }
};
