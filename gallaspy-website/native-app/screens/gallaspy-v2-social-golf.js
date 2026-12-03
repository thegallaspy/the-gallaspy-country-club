/* V2.19 — personal ghost rounds, course notebook and measured dispersion history. */
(() => {
  'use strict';
  const normalize=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
  function matchup(current,ghost){
    if(!Array.isArray(current)||!Array.isArray(ghost)||current.length!==ghost.length)return null;
    let thru=0,delta=0,match=0;
    for(let i=0;i<ghost.length;i++){if(!Number.isInteger(current[i])||current[i]<1||!Number.isInteger(ghost[i])||ghost[i]<1)break;thru++;delta+=current[i]-ghost[i];match+=Math.sign(ghost[i]-current[i]);}
    return {thru,delta,match};
  }
  if(typeof module==='object'&&module.exports){module.exports={matchup,normalize};return;}
  const $=id=>document.getElementById(id),q=(s,r=document)=>r?.querySelector(s);
  const el=(t,c,v)=>{const x=document.createElement(t);if(c)x.className=c;if(v!==undefined)x.textContent=v;return x;};
  const btn=(v,fn)=>{const b=el('button','gg19-button',v);b.type='button';b.addEventListener('click',fn);return b;};
  const read=(k,d)=>{try{return JSON.parse(window.gallaspyGolfStorage.getItem(k))??d;}catch{return d;}},save=(k,v)=>{try{window.gallaspyGolfStorage.setItem(k,JSON.stringify(v));return true;}catch{return false;}};
  const watch=(n,fn)=>{if(n)new MutationObserver(fn).observe(n,{childList:true,subtree:true,characterData:true});};
  const rounds=()=>{const r=read('gallaspy-golf-rounds-v1',[]);return Array.isArray(r)?r.filter(x=>x?.id&&normalize(x.course)&&Array.isArray(x.scores)&&[9,18].includes(x.scores.length)&&x.scores.every(s=>Number.isInteger(s)&&s>0)):[];};
  const score=$('playScorecard'),course=$('playCourseName'),length=$('playRoundLength');
  if(score&&course&&length){
    const box=el('details','gg19-panel');box.append(el('summary','','Ghost round · personal challenge'));
    const pick=el('select','');pick.setAttribute('aria-label','Previous scorecard');const status=el('p','gg19-note');status.setAttribute('role','status');
    const result=el('div','gg19-ghost-result');const KEY='gg-r19-ghost';
    const eligible=()=>rounds().filter(r=>normalize(r.course)===normalize(course.value)&&r.scores.length===Number(length.value));
    const draw=()=>{const id=read(KEY,null),g=eligible().find(r=>r.id===id),d=read('gallaspy-golf-draft-v1',null);result.replaceChildren();if(!g){result.append(el('p','gg19-note','Select a prior scorecard at this course and round length.'));return;}const m=matchup(d?.strokes||Array(g.scores.length).fill(null),g.scores);if(!m)return;result.append(el('small','gg19-kicker','PERSONAL GHOST · '+g.date),el('strong','',m.match===0?'All square':Math.abs(m.match)+(m.match>0?' up':' down')),el('p','gg19-note','Thru '+m.thru+' · '+(m.delta===0?'Even':m.delta>0?'+'+m.delta:m.delta)+' strokes vs. previous round'));};
    const refresh=()=>{const old=pick.value;pick.replaceChildren();const empty=el('option','','Choose a previous round');empty.value='';pick.append(empty);for(const r of eligible()){const o=el('option','',r.date+' · '+r.scores.reduce((a,b)=>a+b,0)+' strokes');o.value=r.id;pick.append(o);}pick.value=old||read(KEY,null)||'';draw();};
    box.append(el('p','gg19-note','Compare against your own recorded scorecard. Same course name and hole count; confirm the same layout and tees yourself.'),pick,btn('Start challenge',()=>{if(!eligible().some(r=>r.id===pick.value)){status.textContent='Choose a matching scorecard.';return;}status.textContent=save(KEY,pick.value)?'Personal challenge started.':'Could not save challenge.';draw();}),btn('End challenge',()=>{save(KEY,null);status.textContent='Challenge ended.';draw();}),result,status);q('.gg18-pace',score)?.after(box);
    window.addEventListener(
      'gallaspy:personal-storage-changed',
      () => {
        pick.value='';
        status.textContent='';
        box.open=false;
        refresh();
      }
    );
    course.addEventListener('input',refresh);length.addEventListener('change',refresh);watch($('scoreboardCompleted'),draw);watch($('scoreboardSelectedScore'),draw);window.addEventListener('gallaspy:rounds-changed',()=>{if(!read('gallaspy-golf-draft-v1',null))save(KEY,null);refresh();});$('playDiscardDraft')?.addEventListener('click',()=>setTimeout(()=>{if(!read('gallaspy-golf-draft-v1',null)){save(KEY,null);refresh();}},0));refresh();
  }
  const passport=q('.gg18-passport');
  if(passport){
    const notebook=el('section','gg19-panel gg-course-notebook'),select=el('select',''),category=el('select',''),note=el('textarea',''),list=el('div','gg19-list'),status=el('p','gg19-note');status.setAttribute('role','status');select.setAttribute('aria-label','Course');category.setAttribute('aria-label','Tip category');note.setAttribute('aria-label','Course note');note.placeholder='Your observation, e.g. green speed or tee strategy';note.maxLength=280;
    for(const c of ['Conditions','Course strategy','Practice facilities','Clubhouse']){const o=el('option','',c);category.append(o);}
    const KEY='gg-r19-notes',entries=()=>{const a=read(KEY,[]);return Array.isArray(a)?a:[];};
    const render=()=>{list.replaceChildren();for(const n of entries().filter(n=>n.course===select.value).slice().reverse()){const row=el('article','gg19-note-card');row.append(el('small','gg19-kicker',n.category+' · '+n.date.slice(0,10)),el('p','',n.note),btn('Delete note',()=>{if(confirm('Delete this personal note?')){save(KEY,entries().filter(x=>x.id!==n.id));render();}}));list.append(row);}if(!list.children.length)list.append(el('p','gg19-note','No personal notes for this course yet.'));};
    const refresh=()=>{
      const previousCourse=select.value;
      const courses=new Map(rounds().map(round=>[normalize(round.course),round.course.trim()]));
      select.replaceChildren();
      for(const [key,name] of courses){
        const option=el('option','',name);
        option.value=key;
        select.append(option);
      }
      if(courses.has(previousCourse))select.value=previousCourse;
      const empty=courses.size===0;
      for(const field of [select,category,note,notebook.querySelector('button')]){
        field.disabled=empty;
        field.hidden=empty;
      }
      if(empty){
        list.replaceChildren(el('p','gg19-note','Your course notes unlock after your first completed scorecard.'));
      }else{
        render();
      }
    };
    select.addEventListener('change',render);notebook.append(el('small','gg19-kicker','COURSE INTEL / PRIVATE'),el('h3','','Course notebook'),el('p','gg19-note','Keep personal course observations. Not live or verified course conditions.'),select,category,note,btn('Save course note',()=>{const value=note.value.trim();if(!select.value||!value){status.textContent='Choose a played course and enter a note.';return;}if(save(KEY,[...entries(),{id:Date.now()+'-'+Math.random(),course:select.value,category:category.value,note:value,date:new Date().toISOString()}])){note.value='';status.textContent='Private note saved.';render();}else status.textContent='Unable to save note.';}),status,list);passport.after(notebook);
    window.addEventListener(
      'gallaspy:personal-storage-changed',
      () => {
        note.value='';
        select.value='';
        category.selectedIndex=0;
        status.textContent='';
        refresh();
      }
    );window.addEventListener('gallaspy:rounds-changed',refresh);refresh();
  }
  const bag=q('.gg-bag');
  if(bag){const panel=el('section','gg19-panel'),list=el('div','gg19-list');panel.append(el('small','gg19-kicker','PERFORMANCE / SESSION HISTORY'),el('h3','','Measured practice history'),list);bag.after(panel);
    function plot(samples){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 300 160');svg.setAttribute('role','img');svg.setAttribute('aria-label','Measured carry and offline shot scatter plot');const add=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);svg.append(n);return n;};add('rect',{width:300,height:160,rx:8,fill:'#08101E'});add('path',{d:'M150 10V145 M15 145H285',stroke:'#718096','stroke-dasharray':'3 4'});const pts=samples.filter(s=>Number.isFinite(s.offline)&&Number.isFinite(s.carry));if(!pts.length)return null;const maxX=Math.max(10,...pts.map(s=>Math.abs(s.offline))),minY=Math.min(...pts.map(s=>s.carry))-5,maxY=Math.max(...pts.map(s=>s.carry))+5;for(const s of pts)add('circle',{cx:150+s.offline/maxX*125,cy:135-(s.carry-minY)/(maxY-minY)*115,r:4,fill:'#18A56B',stroke:'#FFFFFF','stroke-width':.7});return svg;}
    const render=()=>{const a=window.gallaspyCarry.sessions();list.replaceChildren();for(const s of (Array.isArray(a)?a:[]).slice(-5).reverse()){if(!Array.isArray(s.samples))continue;const row=el('article','gg19-note-card');row.append(el('small','gg19-kicker',s.club+' · '+String(s.date).slice(0,10)),el('strong','gg19-metric',s.carry+' YDS'),el('p','gg19-note',s.count+' shots · carry SD '+s.spread+' yd'));const chart=plot(s.samples);if(chart)row.append(chart,el('small','gg19-note','Left / right of target · vertical axis carry (session scale)'));list.append(row);}if(!list.children.length)list.append(el('p','gg19-note','Your range sessions will appear here.'));};window.addEventListener('gallaspy:practice-changed',render);render();
  }
})();
