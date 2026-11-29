/* V2.24 — dependency-free 4 × 6 inch PDF booklet, one hole per page. */
((root)=>{
  'use strict';
  const ascii=s=>String(s??'').replace(/[^\x20-\x7e]/g,'?').replace(/([\\()])/g,'\\$1');
  function pdf(book,bag,plan){
    const objects=['','<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
    const pages=[];for(const h of book.holes){const lines=[];const text=(s,x,y,size=11)=>lines.push('BT /F1 '+size+' Tf '+x+' '+y+' Td ('+ascii(s)+') Tj ET');const line=(x,y,X,Y)=>lines.push(x+' '+y+' m '+X+' '+Y+' l S');
      lines.push('0.03 0.06 0.12 rg');text('THE GALLASPY / CADDIE\'S POCKET',18,410,10);text(book.course.slice(0,42),18,386,14);text('HOLE '+String(h.number).padStart(2,'0')+'  /  PAR '+(h.par??'-')+'  /  '+(h.yards??'-')+' YDS',18,360,12);text('HCP '+(h.hcp??'-')+'  |  '+(h.source==='verified'?'SOURCE: VERIFIED':'PERSONAL / UNVERIFIED'),18,342,9);
      lines.push('0.8 0.83 0.85 RG');line(18,332,270,332);
      if(h.geometry){const pts=h.geometry.fairway.map(([x,y])=>[30+x*2.28,135+(100-y)*1.8]);lines.push('0.075 0.235 0.176 rg',pts[0].join(' ')+' m',...pts.slice(1).map(p=>p.join(' ')+' l'),'h f');const [x,y]=h.geometry.green;lines.push('0.1 0.55 0.32 rg',(30+x*2.28-5)+' '+(135+(100-y)*1.8-5)+' 10 10 re f');}else{text('COURSE DIAGRAM NOT AVAILABLE',18,270,11);text('No verified geometry or slope data supplied.',18,251,9);}
      lines.push('0.75 0.1 0.12 rg');text('HAZARD CARRY '+(h.carry??'-')+' YD',18,116,10);lines.push('0.075 0.235 0.176 rg');text('LAYUP '+(h.layup??'-')+' YD',18,101,10);lines.push('0.03 0.06 0.12 rg');text('FRONT / MIDDLE / BACK: '+[h.front,h.middle,h.back].map(v=>v??'-').join(' / '),18,86,9);
      const p=plan(h,bag);text(p?'Bag estimate: '+p.club+' / '+p.carry+' yd':'Bag estimate unavailable',18,70,10);
      const note=h.notes||'';text(note.slice(0,48),18,54,9);text(note.slice(48,96),18,42,9);text('Confirm distances on course. Personal planning only.',18,20,8);
      const stream=lines.join('\n'),streamId=objects.length;objects.push('<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');const pageId=objects.length;objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 288 432] /Resources << /Font << /F1 3 0 R >> >> /Contents '+streamId+' 0 R >>');pages.push(pageId+' 0 R');
    }
    objects[2]='<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.join(' ')+'] >>';let out='%PDF-1.4\n',offsets=[0];for(let i=1;i<objects.length;i++){offsets[i]=out.length;out+=i+' 0 obj\n'+objects[i]+'\nendobj\n';}const start=out.length;out+='xref\n0 '+objects.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';return out;
  }
  if(typeof module==='object'&&module.exports)module.exports=pdf;else root.GallaspyPocketPDF=pdf;
})(typeof globalThis!=='undefined'?globalThis:this);
