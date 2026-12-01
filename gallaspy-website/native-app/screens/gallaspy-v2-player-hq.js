/* V2.21 — Player HQ: personal season analytics and achievement collection. */
(() => {
  'use strict';
  const valid=r=>r&&typeof r.course==='string'&&r.course.trim()&&Array.isArray(r.scores)&&[9,18].includes(r.scores.length)&&r.scores.every(s=>Number.isInteger(s)&&s>=1&&s<=20);
  function summarize(records,season='all'){
    const all=(Array.isArray(records)?records:[]).filter(valid).filter(r=>season==='all'||typeof r.date==='string'&&r.date.startsWith(season+'-'));
    const total=r=>r.scores.reduce((a,b)=>a+b,0),eighteen=all.filter(r=>r.scores.length===18),nine=all.filter(r=>r.scores.length===9);
    const best=a=>a.length?Math.min(...a.map(total)):null;
    let birdies=0,eagles=0,parHoles=0,aces=0;
    for(const r of all)for(const [i,s] of r.scores.entries()){if(s===1)aces++;const p=r.pars?.[i];if(![3,4,5,6].includes(p))continue;parHoles++;if(s===p-1)birdies++;if(s<=p-2)eagles++;}
    const trend=eighteen.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')).slice().sort((a,b)=>a.date.localeCompare(b.date)).map(r=>({date:r.date,total:total(r),course:r.course}));
    return {rounds:all.length,holes:all.reduce((n,r)=>n+r.scores.length,0),courses:new Set(all.map(r=>r.course.trim().toLowerCase().replace(/\s+/g,' '))).size,best18:best(eighteen),best9:best(nine),birdies,eagles,aces,parHoles,trend};
  }
  if(typeof module==='object'&&module.exports){module.exports={summarize};return;}
  const $=id=>document.getElementById(id),q=(s,r=document)=>r?.querySelector(s);
  const el=(t,c,v)=>{const x=document.createElement(t);if(c)x.className=c;if(v!==undefined)x.textContent=v;return x;};
  const btn=(v,fn)=>{const b=el('button','gg21-button',v);b.type='button';b.addEventListener('click',fn);return b;};
  const read=(k,d)=>{try{return JSON.parse(window.gallaspyGolfStorage.getItem(k))??d;}catch{return d;}};
  const rounds=()=>{const a=read('gallaspy-golf-rounds-v1',[]);return Array.isArray(a)?a.filter(valid):[];};
  const overview=$('myGolfPerformance'),season=$('mySeasonStats'),year=$('myGolfYear'),passport=$('myGolfPassport');
  if(!overview)return;
  const hero=el('section','gg21-hero'),heroStats=el('div','gg21-grid');
  const analytics=btn('Explore season analytics →',()=>window.gallaspyMyDashboard?.showView('golf'));hero.append(el('small','gg21-kicker','THE GALLASPY / PLAYER HQ'),el('h3','','Your golf. Your legacy.'),heroStats,analytics);
  overview.prepend(hero);
  const firstScorecard = overview.querySelector(".ng5-first-round");
  if (firstScorecard) heroStats.before(firstScorecard);
  const metrics=(box,items)=>{box.replaceChildren();for(const [name,value] of items){const cell=el('div','gg21-cell');cell.append(el('small','',name),el('strong','',String(value??'—')));box.append(cell);}};
  const graph=el('section','gg21-section'),graphBody=el('div','gg21-graph-body');
  graph.append(el('small','gg21-kicker','SEASON PERFORMANCE'),el('h3','','18-hole score trend'),graphBody);season?.after(graph);
  function chart(points){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 320 170');svg.setAttribute('role','img');svg.setAttribute('aria-label','Chronological 18-hole scores: '+points.map(p=>p.date+' '+p.total).join(', '));
    const add=(t,attrs,copy)=>{const n=document.createElementNS(ns,t);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(copy!==undefined)n.textContent=copy;svg.append(n);return n;};
    const lo=Math.min(...points.map(p=>p.total))-2,hi=Math.max(...points.map(p=>p.total))+2,px=i=>35+i*265/Math.max(1,points.length-1),py=v=>14+(hi-v)*126/(hi-lo);
    for(let i=0;i<3;i++){const v=Math.round(lo+(hi-lo)*i/2);add('line',{x1:35,x2:300,y1:py(v),y2:py(v),stroke:'#38465B'});add('text',{x:28,y:py(v)+4,'text-anchor':'end',fill:'#C1CDDC','font-size':10},v);}
    add('polyline',{points:points.map((p,i)=>px(i)+','+py(p.total)).join(' '),fill:'none',stroke:'#18A56B','stroke-width':2.5});points.forEach((p,i)=>add('circle',{cx:px(i),cy:py(p.total),r:4,fill:'#18A56B',stroke:'#fff','stroke-width':1}));
    add('text',{x:35,y:162,fill:'#C1CDDC','font-size':10},points[0].date);add('text',{x:300,y:162,'text-anchor':'end',fill:'#C1CDDC','font-size':10},points.at(-1).date);return svg;}
  const badges=el('section','gg21-section'),badgeGrid=el('div','gg21-badges');
  badges.append(el('small','gg21-kicker','PERSONAL TROPHY CASE'),el('h3','','Performance milestones'),el('p','gg21-note','Based on personal scorecards, not verified tournament results or rewards eligibility.'),badgeGrid);passport?.append(badges);
  const equipment=el('section','gg21-section'),equipmentList=el('div','gg21-equipment');equipment.append(el('small','gg21-kicker','BAG INTELLIGENCE'),el('h3','','Recorded club usage'),el('p','gg21-note','Recorded GPS shot locations and calibrated carry. Counts are not total swings.'),equipmentList);q('.gg-bag')?.append(equipment);
  function render(){const records=rounds(),s=summarize(records),selected=summarize(records,year?.value||'all');
    const eighteen = records.filter(r => r.scores.length === 18);

    const average18 = eighteen.length
      ? Math.round(eighteen.reduce(
          (sum,r) => sum + r.scores.reduce((a,b)=>a+b,0),
          0
        ) / eighteen.length * 10) / 10
      : null;

    heroStats.hidden=s.rounds===0;analytics.hidden=s.rounds===0;overview.classList.toggle("gg-first-use",s.rounds===0);
    metrics(heroStats,[
      ['Holes',s.holes],
      ['Courses',s.courses],
      ['Birdies',s.parHoles?s.birdies:null],
      ['Rounds',s.rounds],
      ['Best 18',s.best18],
      ['Avg 18',average18]
    ]);

    graphBody.replaceChildren();const points=selected.trend.slice(-20);if(points.length>=2)graphBody.append(chart(points),el('p','gg21-note','Latest '+points.length+' dated 18-hole rounds in selected season · lower score is better.'));else graphBody.append(el('p','gg21-note','Record at least two dated 18-hole rounds in this season to view your trend.'));
    const lines=el('div','gg21-grid');metrics(lines,[['Holes',selected.holes],['Birdies',selected.parHoles?selected.birdies:null],['Eagle or better',selected.parHoles?selected.eagles:null],['Recorded aces',selected.aces]]);graphBody.append(lines);
    badgeGrid.replaceChildren();for(const [title,desc,done] of [['First round','Complete a scorecard',s.rounds>0],['Break 100','18-hole score under 100',s.best18!==null&&s.best18<100],['Break 90','18-hole score under 90',s.best18!==null&&s.best18<90],['Break 80','18-hole score under 80',s.best18!==null&&s.best18<80],['Centurion','Record 100 holes',s.holes>=100],['Ace','Record a one-stroke hole',s.aces>0]]){const card=el('article','gg21-badge');card.dataset.unlocked=String(done);card.append(el('small','gg21-kicker',done?'✓ EARNED':'LOCKED'),el('strong','',title),el('small','',desc));badgeGrid.append(card);}
    const bag=window.gallaspyCarry.bag(),stats=read('gg-r16-round-stats',{}),counts={};for(const r of records)for(const h of Object.values(stats[r.id]||{}))for(const shot of Array.isArray(h?.shots)?h.shots:[])if(typeof shot.club==='string')counts[shot.club]=(counts[shot.club]||0)+1;
    equipmentList.replaceChildren();for(const club of ['DR','3W','5I','6I','7I','8I','9I','PW','56°','PT']){const row=el('div','gg21-club-row');row.append(el('strong','',club),el('span','',Number.isFinite(bag[club])?bag[club]+' yd':'Carry not set'),el('small','',(counts[club]||0)+' logged'));equipmentList.append(row);}
  }
  // Keep supplemental overview modules aligned with the existing dashboard navigation.
  const syncView=()=>{const golf=$('myRecentRounds')?.closest('.my-panel');for(const selector of ['.gg-bag','.gg18-passport','.gg18-wear','.gg19-panel'])for(const node of document.querySelectorAll('#nativeMyGallaspyScreen '+selector))if(!node.closest('#myGolfPerformance,#myGolfPassport')&&!golf?.contains(node))node.hidden=overview.hidden;};
  new MutationObserver(syncView).observe(overview,{attributes:true,attributeFilter:['hidden']});syncView();
  const rack=q('.gg-club-rack');if(rack)new MutationObserver(render).observe(rack,{childList:true});
  year?.addEventListener('change',render);window.addEventListener('gallaspy:rounds-changed',render);
  window.addEventListener('gallaspy:personal-storage-changed',render);window.addEventListener('gallaspy:practice-changed',render);window.addEventListener('pageshow',render);document.querySelector('[data-route="/my-gallaspy"]')?.addEventListener('click',render);render();
})();
