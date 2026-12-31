// Local XLSX workbook, ZIP stored (no compression or network), inline string cells.
globalThis.TTBMExport={
 xlsx(rows){
 const enc=new TextEncoder(),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])),col=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s};
 const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const files={
 '[Content_Types].xml':xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':xml+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Activities" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
 'xl/worksheets/sheet1.xml':xml+'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+rows.map((r,y)=>'<row r="'+(y+1)+'">'+r.map((v,x)=>'<c r="'+col(x)+(y+1)+'" t="inlineStr"><is><t xml:space="preserve">'+esc(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'')+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>'};
 const words=[],central=[];let offset=0,centralSize=0;
 const header=(len)=>{const a=new Uint8Array(len),d=new DataView(a.buffer);return{a,d}},crc=b=>{let c=0xffffffff;for(const v of b){c^=v;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^0xffffffff)>>>0};
 for(const [name,body] of Object.entries(files)){const n=enc.encode(name),b=enc.encode(body),sum=crc(b),{a:l,d:ld}=header(30),{a:q,d:qd}=header(46);ld.setUint32(0,0x04034b50,true);ld.setUint16(4,20,true);ld.setUint32(14,sum,true);ld.setUint32(18,b.length,true);ld.setUint32(22,b.length,true);ld.setUint16(26,n.length,true);qd.setUint32(0,0x02014b50,true);qd.setUint16(4,20,true);qd.setUint16(6,20,true);qd.setUint32(16,sum,true);qd.setUint32(20,b.length,true);qd.setUint32(24,b.length,true);qd.setUint16(28,n.length,true);qd.setUint32(42,offset,true);words.push(l,n,b);central.push(q,n);offset+=l.length+n.length+b.length;centralSize+=q.length+n.length}
 const {a:end,d:e}=header(22);e.setUint32(0,0x06054b50,true);e.setUint16(8,Object.keys(files).length,true);e.setUint16(10,Object.keys(files).length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
 return new Blob([...words,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
 }
};
