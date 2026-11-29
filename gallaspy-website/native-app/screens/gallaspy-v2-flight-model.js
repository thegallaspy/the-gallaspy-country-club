/* V2.24 — deterministic personal analytics and offline yardage-book data. */
((root)=>{
  'use strict';
  const num=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
  const key=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
  const valid=r=>r&&typeof r.course==='string'&&r.course.trim()&&Array.isArray(r.scores)&&[9,18].includes(r.scores.length)&&r.scores.every(s=>Number.isInteger(s)&&num(s,1,20))&&Array.isArray(r.pars)&&r.pars.length===r.scores.length&&r.pars.every(p=>Number.isInteger(p)&&num(p,3,6));
  const sum=a=>a.reduce((s,v)=>s+v,0),rel=n=>n===0?'E':n>0?'+'+n:String(n);
  const season=(records,year,practice=[],stats={})=>{
    const rounds=(Array.isArray(records)?records:[]).filter(valid).filter(r=>String(r.date).startsWith(year+'-'));
    const courses=new Map(),clubs=new Map();let best=null,clutch=null,streak=0,maxStreak=0;
    for(const r of rounds){const k=key(r.course),c=courses.get(k)||{name:r.course,count:0};c.count++;courses.set(k,c);
      const total=sum(r.scores),delta=total-sum(r.pars);if(r.scores.length===18&&(!best||total<best.total))best={course:r.course,date:r.date,total,delta};
      streak=0;r.scores.forEach((s,i)=>{const d=s-r.pars[i];if(d<=0){streak++;maxStreak=Math.max(maxStreak,streak);}else streak=0;if(!clutch||d<clutch.delta)clutch={course:r.course,hole:i+1,delta:d};});
      for(const h of Object.values(stats[r.id]||{}))for(const shot of Array.isArray(h?.shots)?h.shots:[])if(typeof shot.club==='string')clubs.set(shot.club,(clubs.get(shot.club)||0)+1);
    }
    const usage=[...clubs].sort((a,b)=>b[1]-a[1])[0];
    const samples=(Array.isArray(practice)?practice:[]).filter(p=>String(p.date).startsWith(year+'-')&&typeof p.club==='string'&&Array.isArray(p.samples)).flatMap(p=>p.samples.filter(s=>num(s.carry,1,400)).map(s=>({...s,club:p.club})));
    const measured=usage?samples.filter(s=>s.club===usage[0]):[];const average=measured.length?Math.round(sum(measured.map(s=>s.carry))/measured.length):null;
    return {year,rounds:rounds.length,holes:sum(rounds.map(r=>r.scores.length)),courses:[...courses.values()].sort((a,b)=>b.count-a.count),best,clutch,maxStreak,club:usage?{name:usage[0],count:usage[1],average,samples:measured}:null};
  };
  const fields={par:[3,6],yards:[1,800],hcp:[1,18],carry:[1,800],layup:[1,800],front:[1,800],middle:[1,800],back:[1,800]};
  const cleanHole=(h={},i)=>{const out={number:i+1,source:h.source==='verified'?'verified':'personal',notes:String(h.notes||'').slice(0,240)};for(const [f,[lo,hi]] of Object.entries(fields))out[f]=num(h[f],lo,hi)?Math.round(h[f]):null;
    // Geometry is normalized to a 0–100 local diagram. A licensed/verified source must provide it.
    const g=h.geometry;if(g&&Array.isArray(g.fairway)&&g.fairway.length>=3&&g.fairway.length<=100&&g.fairway.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>num(v,0,100)))&&Array.isArray(g.green)&&g.green.length===2&&g.green.every(v=>num(v,0,100)))out.geometry={fairway:g.fairway,green:g.green};return out;};
  const book=(course,count=18,holes=[])=>({version:1,course:String(course||'').trim().slice(0,100),holeCount:count===9?9:18,holes:Array.from({length:count===9?9:18},(_,i)=>cleanHole(holes[i],i)),updated:new Date().toISOString()});
  const plan=(hole,bag={})=>{const choices=Object.entries(bag).filter(([c,v])=>c!=='PT'&&num(v,1,400));if(!choices.length||!hole.layup)return null;const possible=choices.filter(([,v])=>v<=hole.layup).sort((a,b)=>b[1]-a[1]);if(!possible.length)return null;const [club,carry]=possible[0];return {club,carry,remaining:hole.yards?Math.max(0,hole.yards-carry):null};};
  const api={season,book,plan,cleanHole,fields,key,rel,valid};if(typeof module==='object'&&module.exports)module.exports=api;else root.GallaspyFlightModel=api;
})(typeof globalThis!=='undefined'?globalThis:this);
