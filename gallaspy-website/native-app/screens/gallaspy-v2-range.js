/* V2.18 — practice, course passport, round pace and environmental polish. */
(() => {
  'use strict';
  function measure(samples){
    if(!Array.isArray(samples)||samples.length<5||samples.length>10||!samples.every(s=>Number.isFinite(s.carry)&&s.carry>=1&&s.carry<=400&&(s.offline===null||Number.isFinite(s.offline)&&Math.abs(s.offline)<=150)))return null;
    const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
    const carry=avg(samples.map(s=>s.carry)), spread=Math.sqrt(avg(samples.map(s=>(s.carry-carry)**2)));
    const lateral=samples.filter(s=>s.offline!==null).map(s=>s.offline);
    return {carry:Math.round(carry),spread:Math.round(spread*10)/10,lateral:lateral.length===samples.length?Math.round(Math.sqrt(avg(lateral.map(x=>x*x)))*10)/10:null,count:samples.length};
  }
  function pace(start,now,completed,count){if(!Number.isFinite(start)||!Number.isFinite(now)||now<start||![9,18].includes(count)||!Number.isInteger(completed)||completed<0||completed>count)return null;return Math.round((now-start)/60000-completed*240/18);}
  if(typeof module==='object'&&module.exports){module.exports={measure,pace};return;}
  const $=id=>document.getElementById(id),q=(s,r=document)=>r?.querySelector(s);
  const el=(tag,cls,copy)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(copy!==undefined)x.textContent=copy;return x;};
  const btn=(copy,fn)=>{const b=el('button','gg18-button',copy);b.type='button';b.addEventListener('click',fn);return b;};
  const read=(k,d)=>{try{return JSON.parse(window.gallaspyGolfStorage.getItem(k))??d;}catch{return d;}};
  const save=(k,v)=>{try{window.gallaspyGolfStorage.setItem(k,JSON.stringify(v));return true;}catch{return false;}};
  const watch=(n,fn)=>{if(n)new MutationObserver(fn).observe(n,{childList:true,subtree:true,characterData:true});};
  const rounds=()=>{const r=read('gallaspy-golf-rounds-v1',[]);return Array.isArray(r)?r.filter(x=>x&&typeof x.course==='string'&&x.course.trim()&&Array.isArray(x.scores)&&[9,18].includes(x.scores.length)&&x.scores.every(s=>Number.isInteger(s)&&s>0)):[];};
  const clubs=['DR','3W','5I','6I','7I','8I','9I','PW','56°'];
  const nav=q('#nativePlayScreen .play-dashboard-nav');
  const range=el('dialog','gg18-range');range.setAttribute('aria-label','Range mode');
  const close=btn('Close',()=>range.close());
  const club=el('select','');club.setAttribute('aria-label','Club');for(const c of clubs){const o=el('option','',c);o.value=c;club.append(o);}
  const rows=el('div','gg18-samples'),result=el('div','gg18-results'),message=el('p','gg18-note');message.setAttribute('role','status');
  const samples=[];let sessionOwner=null;
  function draw(){rows.replaceChildren();samples.forEach((s,i)=>{const row=el('div','gg18-sample');row.append(el('span','',String(i+1).padStart(2,'0')),el('strong','',s.carry+' yd'),el('small','',s.offline===null?'—':s.offline+' yd'),btn('Remove',()=>{samples.splice(i,1);draw();}));rows.append(row);});const data=measure(samples);result.replaceChildren(el('strong','',data?data.carry+' YDS':'— YDS'),el('small','',data?'Carry SD '+data.spread+' yd · Offline RMS '+(data.lateral===null?'not recorded':data.lateral+' yd'):'Record 5–10 measured shots'));};
  const carry=el('input','');carry.type='number';carry.min='1';carry.max='400';carry.placeholder='Carry (yd)';carry.setAttribute('aria-label','Carry in yards');
  const offline=el('input','');offline.type='number';offline.min='-150';offline.max='150';offline.placeholder='Offline (optional)';offline.setAttribute('aria-label','Offline yards, negative left positive right');
  const add=btn('Add shot',()=>{const s={carry:Number(carry.value),offline:offline.value.trim()===''?null:Number(offline.value)};if(samples.length>=10||!Number.isFinite(s.carry)||s.carry<1||s.carry>400||s.offline!==null&&(!Number.isFinite(s.offline)||Math.abs(s.offline)>150)){message.textContent='Enter valid yardages, maximum 10 shots.';return;}samples.push(s);carry.value='';offline.value='';message.textContent='Shot recorded.';draw();});
  const commit=btn('Save session & update My Bag',async()=>{const data=measure(samples);if(!data){message.textContent='Record at least five measured shots.';return;}commit.disabled=true;try{await window.gallaspyCarry.session(sessionOwner,club.value,[...samples],data);samples.length=0;draw();message.textContent=club.value+' measured carry saved to My Bag.';}catch(e){message.textContent=e.message;}finally{commit.disabled=false;}});
  let lastClub=club.value;club.addEventListener('change',()=>{if(samples.length&&!confirm('Discard uncommitted shots and change club?')){club.value=lastClub;return;}lastClub=club.value;samples.length=0;draw();});
  range.append(el('small','gg18-kicker','THE GALLASPY / PRACTICE'),el('h2','','Range mode'),el('p','gg18-note','Enter measured carry from your range or simulator. Negative offline = left, positive = right. No estimated shots.'),club,carry,offline,add,rows,result,commit,message,close);document.body.append(range);draw();
  if(nav){const launch=btn('',async()=>{const next=await window.gallaspyCarry.refresh();if(sessionOwner!==next){samples.length=0;draw();}sessionOwner=next;message.textContent=next?'':'Sign in to save practice sessions.';if(typeof range.showModal==='function')range.showModal();});launch.classList.add('gg18-launch');launch.append(el('strong','','Range mode'),el('small','','Gapping sessions · calibrate your clubs'),el('span','','→'));nav.append(launch);}
  const score=$('playScorecard'),toolbar=q('.gg-round-toolbar',score),timer=el('section','gg18-pace'),paceText=el('strong','','Pace timer off'),paceNote=el('small','gg18-note','4-hour / 18-hole reference · adjust for course conditions');
  if(toolbar){const toggle=btn('Start pace timer',()=>{if(read('gg-r18-pace',null)){if(!confirm('Reset pace timer?'))return;save('gg-r18-pace',null);}else save('gg-r18-pace',{start:Date.now()});update();});timer.append(el('small','gg18-kicker','ROUND PACE'),paceText,paceNote,toggle);toolbar.after(timer);
    function update(){const t=read('gg-r18-pace',null),d=read('gallaspy-golf-draft-v1',null);const completed=Array.isArray(d?.strokes)?d.strokes.filter(s=>Number.isInteger(s)&&s>0).length:0;const diff=t?pace(t.start,Date.now(),completed,Number($('playRoundLength')?.value)):null;paceText.textContent=diff===null?'Pace timer off':diff===0?'On pace':Math.abs(diff)+' min '+(diff>0?'behind':'ahead');paceText.dataset.state=diff===null?'off':diff>0?'behind':'ahead';toggle.textContent=t?'Reset pace timer':'Start pace timer';}
    watch($('scoreboardCompleted'),update);setInterval(()=>{if(!score.hidden&&!$('nativePlayScreen')?.hidden)update();},15000);window.addEventListener('gallaspy:rounds-changed',()=>{if(!read('gallaspy-golf-draft-v1',null)){save('gg-r18-pace',null);update();}});$('playDiscardDraft')?.addEventListener('click',()=>setTimeout(()=>{if(!read('gallaspy-golf-draft-v1',null)){save('gg-r18-pace',null);update();}},0));update();
  }
  const bag=q('.gg-bag'),my=$('myGolfPerformance');
  if(my){const passport=el('section','gg18-passport'),tags=el('div','gg18-tags'),wear=el('section','gg18-wear'),wearInfo=el('p','gg18-note');const reset=btn('Mark grips replaced',()=>{if(confirm('Reset your grip maintenance count from today?')){save('gg-r18-grips',{date:Date.now(),ids:rounds().map(r=>r.id).filter(Boolean)});render();}});passport.append(el('small','gg18-kicker','YOUR COURSE PASSPORT'),el('h3','','Digital bag tags'),tags);wear.append(el('small','gg18-kicker','EQUIPMENT CARE'),el('h3','','Grip maintenance'),wearInfo,reset);(bag||my).after(passport,wear);
    function render(){const all=rounds(),seen=new Map();for(const r of all){const name=r.course.trim(),key=name.toLowerCase().replace(/\s+/g,' ');if(!seen.has(key))seen.set(key,{name,count:0});seen.get(key).count++;}tags.replaceChildren();for(const data of seen.values()){const card=el('article','gg18-tag'),mark=el('img','');mark.src='./assets/gallaspy-events/crest.png';mark.alt='';card.append(mark,el('small','gg18-kicker','COURSE VISITED'),el('strong','',data.name),el('small','',data.count+' recorded round'+(data.count===1?'':'s')));tags.append(card);}if(!seen.size)tags.append(el('p','gg18-note','Complete your first scorecard to unlock a course tag on this device.'));const base=read('gg-r18-grips',null),prior=new Set(base?.ids||[]),count=all.filter(r=>!prior.has(r.id)).length;const stats=read('gg-r16-round-stats',{}),shots=all.flatMap(r=>Object.values(stats[r.id]||{})).reduce((n,s)=>n+(Array.isArray(s?.shots)?s.shots.length:0),0);wearInfo.textContent=count+' / 40 rounds · since '+(base?'your grip reset':'tracking began')+' · '+shots+' recorded GPS shot locations total. '+(count>=40?'Consider inspecting your grips for wear.':'Check grips regularly for comfort and traction.');}
    window.addEventListener('gallaspy:rounds-changed',render);
    window.addEventListener('gallaspy:personal-storage-changed',render);
    render();
  }
  window.addEventListener(
    'gallaspy:personal-storage-changed',
    () => {
      sessionOwner = null;
      samples.length = 0;
      carry.value = '';
      offline.value = '';
      message.textContent = '';
      if (range.open) range.close();
      draw();
    }
  );

  const hero=q('#nativeHomeScreen .gd-pulse-hero'),forecast=q('#nativePlayScreen .ng2-weather-launch');
  function atmosphere(){const conditions=$('weatherConditions')?.textContent||'',hour=new Date().getHours();const state=/rain|drizzle|storm|mist|fog/i.test(conditions)?'mist':/loading|unavailable/i.test(conditions)||!conditions?'neutral':hour>=5&&hour<9?'morning':hour>=17&&hour<20?'twilight':'neutral';for(const x of [hero,forecast])if(x){x.classList.add('gg18-atmosphere');x.dataset.atmosphere=state;}}
  watch($('weatherConditions'),atmosphere);setInterval(atmosphere,60000);atmosphere();
})();
