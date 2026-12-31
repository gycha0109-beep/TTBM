globalThis.TTBMPdf={
 async make(summary,language='ko'){
  const en=language==='en',tr=(a,b)=>en?b:a;
  const canvas=document.createElement('canvas');canvas.width=1240;canvas.height=1754;
  const c=canvas.getContext('2d',{alpha:false});c.fillStyle='#fff';c.fillRect(0,0,1240,1754);
  const line=(txt,y,size=36,color='#252535',weight=500)=>{c.fillStyle=color;c.font=weight+' '+size+'px "Malgun Gothic","Segoe UI",sans-serif';c.fillText(txt,96,y,1048)};
  c.fillStyle='#181622';c.fillRect(0,0,1240,340);line('TTBM',128,50,'#d4c5ff',700);line(tr('방송 요약','Broadcast summary'),236,76,'#fff',700);
  line(summary.demo?tr('가상 검수 자료','Synthetic review data'):tr('사용자 방송 기록','Creator broadcast'),425,40,'#776494',700);
  const date=(v)=>v?new Date(v).toLocaleString(en?'en-GB':'ko-KR',{timeZone:'UTC'}):tr('미종료','Not ended');
  line(tr('방송 시작 (UTC)','Started (UTC)'),535,30,'#777');line(date(summary.date),596,35);line(tr('방송 종료 (UTC)','Ended (UTC)'),700,30,'#777');line(date(summary.ended),765,35);
  c.fillStyle='#eeeaf5';c.fillRect(85,845,1070,450);line(tr('관찰된 참여','Observed participants'),920,32);line(String(summary.participantCount),1025,75,'#584978',700);
  line(tr('확정 선물 다이아','Confirmed gift diamonds'),1105,32);line(String(summary.total.toLocaleString(en?'en-US':'ko-KR')),1240,60,'#584978',700);
  line(summary.gap?tr('수신 공백 포함: 일부 기록만 집계','Connection gap: partial observations only'):tr('공백 기록 없음: 전체 수신 보장 아님','No recorded gap: coverage not guaranteed'),1370,28);
  line(tr('개인 이름·채팅·메모 제외. 현금 정산과 다릅니다.','No names, chat or notes. Not a cash payout statement.'),1460,26,'#555');
  line(tr('이 문서는 이 PC에서만 생성되었습니다.','Generated locally on this computer.'),1600,28,'#888');
  const jpeg=new Uint8Array(await new Promise((resolve,reject)=>canvas.toBlob(async b=>{if(!b){reject(Error('Image creation failed'));return}resolve(await b.arrayBuffer())},'image/jpeg',0.94)));
  const enc=new TextEncoder(),parts=[];let pos=0,offsets=[0];const push=x=>{let b=typeof x==='string'?enc.encode(x):x;parts.push(b);pos+=b.length};
  push('%PDF-1.4\n');const obj=(id,body)=>{offsets[id]=pos;push(id+' 0 obj\n'+body+'\nendobj\n')};
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
  offsets[4]=pos;push('4 0 obj\n<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n');push(jpeg);push('\nendstream\nendobj\n');
  const stream='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';obj(5,'<< /Length '+enc.encode(stream).length+' >>\nstream\n'+stream+'endstream');
  const xref=pos;push('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');push('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(parts,{type:'application/pdf'})
 }
};

