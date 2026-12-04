/* V2.24 — Flight Log stories and Caddie's Pocket offline viewer. */
(()=>{
  'use strict';
  const M=window.GallaspyFlightModel,P=window.GallaspyPocketPDF;if(!M||!P||document.body.dataset.gg24)return;document.body.dataset.gg24='true';
  const $=id=>document.getElementById(id),q=(s,r=document)=>r?.querySelector(s),el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n;};
  const btn=(v,fn)=>{const b=el('button','gg24-button',v);b.type='button';b.addEventListener('click',fn);return b;};
  const read=(k,d)=>{try{return JSON.parse(window.gallaspyGolfStorage.getItem(k))??d;}catch{return d;}},save=(k,v)=>{try{window.gallaspyGolfStorage.setItem(k,JSON.stringify(v));return true;}catch{return false;}};
  const rounds=()=>read('gallaspy-golf-rounds-v1',[]),bag=()=>window.gallaspyCarry.bag(),yearNow=()=>new Date().getFullYear();
  const open=d=>{if(!d.open)d.showModal();},status=()=>{const p=el('p','gg24-note');p.setAttribute('role','status');return p;};
  async function share(file,feedback){try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:file.name});feedback.textContent='Share completed.';}else{const u=URL.createObjectURL(file),a=el('a','');a.href=u;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);feedback.textContent='Download requested. Open the saved file.';}}catch(e){if(e.name!=='AbortError')feedback.textContent='Unable to share. Try again.';}}
  const flight=el('dialog','gg24-flight'),top=el('div','gg24-top'),progress=el('div','gg24-progress'),slide=el('section','gg24-slide'),foot=el('div','gg24-actions'),flightStatus=status(),years=el('select','');years.setAttribute('aria-label','Flight Log season');
  let stage=0,report=null;const brand=new Image();brand.src='./assets/falcon-G.png';
  const titles=['The flight summary','Signature weapon','Course footprint','The clutch hole','Playing crew'];
  const detail=()=>{
    const r=report;switch(stage){
      case 0:return [['ROUNDS LOGGED',String(r.rounds)],['HOLES PLAYED',String(r.holes)],['YARDS TRAVELED','Not recorded'],['HANDICAP TREND','No historical index data']];
      case 1:return r.club?[['MOST LOGGED CLUB',r.club.name],['GPS LOCATIONS',String(r.club.count)],['MEASURED CARRY',r.club.average===null?'Not recorded':r.club.average+' YDS'],['APEX / HIT RATE','Not measured per club']]:[['SIGNATURE CLUB','Log shots to unlock'],['MEASURED CARRY','No linked data']];
      case 2:return [['COURSES VISITED',String(r.courses.length)],['HOME TURF',r.courses[0]?.name||'Not recorded'],...r.courses.slice(0,5).map(c=>[c.name,c.count+' round'+(c.count===1?'':'s')])];
      case 3:return [['BEST PERSONAL 18',r.best?r.best.total+' / '+M.rel(r.best.delta):'Not recorded'],['COURSE',r.best?.course||'—'],['CLUTCH HOLE',r.clutch?'Hole '+r.clutch.hole+' / '+M.rel(r.clutch.delta):'Not recorded'],['PAR OR BETTER STREAK',String(r.maxStreak)],['VERIFIED BEST','No verified score source']];
      default:return [['DUO OF THE YEAR','Partner history not connected'],['NASSAU / SKINS','No season-wide match records'],['YOUR NEXT FLIGHT','Invite a playing partner']];
    }
  };
  function render(){report=M.season(rounds(),Number(years.value),window.gallaspyCarry.sessions(),read('gg-r16-round-stats',{}));progress.replaceChildren();for(let i=0;i<5;i++){const x=el('span','');x.dataset.done=String(i<=stage);progress.append(x);}
    slide.replaceChildren();slide.append(el('small','gg24-kicker','FLIGHT LOG / '+report.year+' / '+String(stage+1).padStart(2,'0')));
    if(stage===0){const img=el('img','gg24-stamp');img.src=brand.src;img.alt='Gallaspy Falcon';slide.append(img);const id=$('myIdentityGolfId')?.textContent.trim();if(id&&/^GGC[-–]\d+$/i.test(id))slide.append(el('small','gg24-kicker','PLAYER ID / '+id));}
    if(stage===0&&!report.rounds){
      slide.append(el('h2','','Your '+report.year+' Flight Log'),el('p','gg24-note','No completed personal rounds are recorded for this season.'));
      flightStatus.textContent='';
      return;
    }
    slide.append(el('h2','',titles[stage]));const list=el('div','gg24-metrics');for(const [k,v] of detail()){const row=el('div','gg24-metric');row.append(el('small','',k),el('strong','',v));list.append(row);}slide.append(list);
    if(stage===1&&report.club?.samples.length){const bar=el('div','gg24-dispersion');bar.setAttribute('aria-label','Measured carry sample distribution');const max=Math.max(...report.club.samples.map(s=>s.carry));for(const s of report.club.samples.slice(-20)){const x=el('span','');x.style.height=(s.carry/max*100)+'%';x.title=s.carry+' yards';bar.append(x);}slide.append(bar,el('small','gg24-note','Measured range carry samples, not actual flight paths.'));}
    if(stage===2)slide.append(el('p','gg24-note','Map pins require verified course coordinates. Showing your recorded course list instead.'));
    if(stage===0)slide.append(el('p','gg24-note','Personal scorecards on this device. Not official verified results.'));
    flightStatus.textContent='';}
  const go=n=>{stage=Math.max(0,Math.min(4,stage+n));render();};
  top.append(btn('Close',()=>flight.close()),years);years.addEventListener('change',()=>{stage=0;render();});
  function selectYears(){const values=new Set([yearNow(),...(Array.isArray(rounds())?rounds():[]).filter(M.valid).map(r=>Number(String(r.date).slice(0,4))).filter(y=>Number.isInteger(y)&&y>=2000&&y<=yearNow())]);years.replaceChildren();for(const y of [...values].sort((a,b)=>b-a)){const o=el('option','',String(y));o.value=y;years.append(o);}}
  const launchFlight=()=>{
    if(!window.gallaspyGolfStorage.available()){
      alert('Sign in to view your personal Flight Log.');
      return;
    }
    selectYears();const now=new Date();if(now.getMonth()===0&&M.season(rounds(),now.getFullYear()-1).rounds)years.value=String(now.getFullYear()-1);stage=0;render();open(flight);};
  async function imageFile(){const canvas=el('canvas','');canvas.width=1080;canvas.height=1920;const c=canvas.getContext('2d');c.fillStyle='#08101E';c.fillRect(0,0,1080,1920);c.strokeStyle='#C5A059';c.lineWidth=3;c.strokeRect(50,50,980,1820);c.fillStyle='#C5A059';c.font='bold 32px monospace';c.fillText('THE GALLASPY / '+report.year+' FLIGHT LOG',85,145,910);
    if(brand.complete&&brand.naturalWidth)c.drawImage(brand,85,200,150,150);c.fillStyle='white';c.font='bold 70px Arial';c.fillText(titles[stage],85,450,910);let y=540;for(const [k,v] of detail()){c.fillStyle='#B5E5CA';c.font='bold 28px monospace';c.fillText(k,85,y,910);c.fillStyle='white';c.font='bold 49px Arial';c.fillText(v,85,y+65,910);y+=160;}c.fillStyle='#C1CDDC';c.font='28px Arial';c.fillText('Personal records / PLAY. COMPETE. GATHER.',85,1820,910);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('Image unavailable');return new File([blob],'gallaspy-flight-'+report.year+'-'+(stage+1)+'.png',{type:'image/png'});}
  const shareCard=async()=>{try{
    const access=window.gallaspyGolfStorage.capture();
    const file=await imageFile();
    access.getItem('gallaspy-golf-rounds-v1');
    await share(file,flightStatus);}catch{flightStatus.textContent='Unable to generate card.';}};
  const community=async()=>{const body=$('communityPostBody'),photos=$('communityPhotoFiles');if(!body||!photos)return;if((body.value.trim()||photos.files?.length||$('communityVideoFile')?.files?.length)&&!confirm('Replace your current Community draft?'))return;try{
    const access=window.gallaspyGolfStorage.capture();
    const f=await imageFile();
    access.getItem('gallaspy-golf-rounds-v1');
    if(typeof DataTransfer!=='function')throw Error();const dt=new DataTransfer();dt.items.add(f);photos.files=dt.files;photos.dispatchEvent(new Event('change',{bubbles:true}));body.value='My '+report.year+' Gallaspy Flight Log · '+titles[stage];body.dispatchEvent(new Event('input',{bubbles:true}));flight.close();window.showNativeScreen?.('community');const toggle=q('.ng-compose-toggle');if(q('.community-composer')?.hidden)toggle?.click();body.focus();}catch{flightStatus.textContent='Unable to attach image. Save it and upload manually.';}};
  foot.append(btn('← Previous',()=>go(-1)),btn('Next →',()=>go(1)),btn('Share card',shareCard),btn('Share to Clubhouse',community));flight.append(top,progress,slide,foot,flightStatus);document.body.append(flight);
  let x0=null;slide.addEventListener('pointerdown',e=>{x0=e.clientX;});slide.addEventListener('pointerup',e=>{if(x0===null)return;const diff=e.clientX-x0;x0=null;if(Math.abs(diff)>40)go(diff<0?1:-1);else{const rect=slide.getBoundingClientRect();go(e.clientX<rect.left+rect.width/2?-1:1);}});flight.addEventListener('keydown',e=>{if(e.key==='ArrowRight')go(1);if(e.key==='ArrowLeft')go(-1);});
  const banner=btn('Your '+yearNow()+' Flight Log →',launchFlight);banner.classList.add('gg24-banner');banner.hidden=true;$('myGolfPerformance')?.prepend(banner);
  const updateBanner=()=>{const now=new Date(),y=now.getFullYear(),last=M.season(rounds(),y-1),current=M.season(rounds(),y);banner.textContent=now.getMonth()===0&&last.rounds?'Your '+(y-1)+' Flight Log is ready →':current.rounds?'Your '+y+' Flight Log →':'Explore your '+y+' Flight Log →';};
  window.addEventListener('gallaspy:rounds-changed',updateBanner);updateBanner();
  // The personal season can always be opened. Verified-round milestones require a trusted server event.
  const pocket=el('dialog','gg24-pocket'),bookTop=el('div','gg24-top'),course=el('input',''),count=el('select',''),page=el('section','gg24-paper'),pocketStatus=status(),controls=el('div','gg24-actions');course.placeholder='Course name';course.setAttribute('aria-label','Course name');course.maxLength=100;for(const n of [18,9]){const o=el('option','',n+' holes');o.value=n;count.append(o);}count.setAttribute('aria-label','Round length');
  let current=M.book('',18),index=0;const cacheKey='gg-r24-pocket-books';
  function loadBook(name,n){const all=read(cacheKey,{}),old=all[M.key(name)+'|'+n];current=M.book(name,n,old?.holes||[]);index=0;drawBook();}
  function storeBook(){if(!current.course){pocketStatus.textContent='Enter a course name first.';return false;}const all=read(cacheKey,{});all[M.key(current.course)+'|'+current.holeCount]=current;const ok=save(cacheKey,all);pocketStatus.textContent=ok?'Yardage book saved for offline use.':'Unable to save. Check storage.';return ok;}
  function drawBook(){page.replaceChildren();const h=current.holes[index];page.append(el('small','gg24-kicker','HOLE '+String(h.number).padStart(2,'0')+' / PAR '+(h.par??'—')+' / '+(h.yards??'—')+' YDS / HCP '+(h.hcp??'—')),el('h2','',current.course||'Choose a course'));
    if(h.geometry){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('role','img');svg.setAttribute('aria-label','Supplied fairway and green diagram');const p=document.createElementNS(ns,'polygon');p.setAttribute('points',h.geometry.fairway.map(v=>v.join(',')).join(' '));p.setAttribute('fill','#133C2D');svg.append(p);const g=document.createElementNS(ns,'circle');g.setAttribute('cx',h.geometry.green[0]);g.setAttribute('cy',h.geometry.green[1]);g.setAttribute('r','4');g.setAttribute('fill','#18A56B');svg.append(g);page.append(svg);}else page.append(el('div','gg24-map-empty','No verified hole geometry or green contours available.'));
    const fields=el('div','gg24-fields');for(const [name,[min,max]] of Object.entries(M.fields)){const label=el('label','',name==='hcp'?'Handicap':name==='carry'?'Hazard carry (yd)':name==='layup'?'Layup (yd)':name[0].toUpperCase()+name.slice(1));const input=el('input','');input.type='number';input.min=min;input.max=max;input.inputMode='numeric';input.value=h[name]??'';input.placeholder='—';input.addEventListener('change',()=>{const v=input.value===''?null:Number(input.value);h[name]=Number.isInteger(v)&&v>=min&&v<=max?v:null;if(h.source==='verified')h.source='personal';input.value=h[name]??'';storeBook();drawBook();});label.append(input);fields.append(label);}page.append(fields);
    const p=M.plan(h,bag());page.append(el('h3','','Caddie play call'),el('p','',p?p.club+' · '+p.carry+' yd saved carry estimate'+(p.remaining!==null?' · '+p.remaining+' yd nominal remaining':''):'Set a layup target and club carries in My Bag to generate a planning estimate.'));
    const note=el('textarea','');note.placeholder='Personal hole notes';note.maxLength=240;note.value=h.notes;note.setAttribute('aria-label','Personal hole notes');note.addEventListener('change',()=>{h.notes=note.value;storeBook();});page.append(note,el('p','gg24-note',h.source==='verified'?'Source provided as verified. Confirm course conditions.':'Personal entries · not verified course distances or slope.'));
  }
  const launchPocket=(name='')=>{
    if(!window.gallaspyGolfStorage.available()){
      alert('Sign in to access your personal yardage books.');
      return;
    }
    course.value=name||$('playCourseName')?.value||'';count.value=$('playRoundLength')?.value==='9'?'9':'18';loadBook(course.value,Number(count.value));pocketStatus.textContent='';open(pocket);};
  course.addEventListener('change',()=>loadBook(course.value,Number(count.value)));count.addEventListener('change',()=>loadBook(course.value,Number(count.value)));
  const move=n=>{index=Math.max(0,Math.min(current.holeCount-1,index+n));drawBook();};
  let px=null;page.addEventListener('touchstart',e=>{if(!e.target.closest('input,textarea,button'))px=e.touches[0].clientX;},{passive:true});page.addEventListener('touchend',e=>{if(px===null)return;const dx=e.changedTouches[0].clientX-px;px=null;if(Math.abs(dx)>55)move(dx<0?1:-1);},{passive:true});
  bookTop.append(btn('Close',()=>pocket.close()),el('strong','','Caddie’s Pocket'));controls.append(btn('← Previous hole',()=>move(-1)),btn('Next hole →',()=>move(1)),btn('Save offline',storeBook),btn('Export 4 × 6 PDF',()=>{if(!storeBook())return;try{const pdf=P(current,bag(),M.plan);share(new File([pdf],'gallaspy-yardage-book.pdf',{type:'application/pdf'}),pocketStatus);}catch{pocketStatus.textContent='Unable to generate PDF.';}}));pocket.append(bookTop,course,count,page,controls,pocketStatus);document.body.append(pocket);
  $('playScorecardLaunch')?.append(btn('Generate Caddie’s Pocket →',()=>launchPocket()));
  const upcoming=q('#ggScheduleHub .gg-schedule-upcoming');if(upcoming){const picker=el('select','');picker.setAttribute('aria-label','Upcoming round course');const holder=el('div','gg24-schedule-picker');holder.append(picker,btn('Generate Caddie’s Pocket →',()=>launchPocket(picker.value)));upcoming.append(holder);const refresh=()=>{const names=[...new Set([...upcoming.querySelectorAll('.gg-content-row strong')].map(n=>n.textContent.trim()).filter(Boolean))],previous=picker.value;picker.replaceChildren();for(const name of names){const o=el('option','',name);o.value=name;picker.append(o);}if(names.includes(previous))picker.value=previous;holder.hidden=!names.length;};for(const rows of upcoming.querySelectorAll('.gg-activity-rows'))new MutationObserver(refresh).observe(rows,{childList:true,subtree:true});refresh();}
  window.addEventListener(
    'gallaspy:personal-storage-changed',
    () => {
      if(flight.open)flight.close();
      if(pocket.open)pocket.close();

      report=null;
      stage=0;
      index=0;
      current=M.book('',18);

      course.value='';
      count.value='18';
      slide.replaceChildren();
      progress.replaceChildren();
      page.replaceChildren();

      flightStatus.textContent='';
      pocketStatus.textContent='';

      updateBanner();
    }
  );

  // A course-data provider can call this with normalized local geometry; no fabricated map.
  window.gallaspyPocket={open:launchPocket,openCourseData(data){
    if(!window.gallaspyGolfStorage.available())return false;
    if(!data?.course||!Array.isArray(data.holes))return false;current=M.book(data.course,data.holeCount,data.holes.map(h=>({...h,source:'personal'})));course.value=current.course;count.value=String(current.holeCount);index=0;drawBook();open(pocket);return true;}};
})();
