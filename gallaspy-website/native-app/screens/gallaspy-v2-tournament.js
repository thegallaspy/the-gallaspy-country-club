/* V2.22 — official event center, personal event watchlist and pending competition boards. */
(() => {
  'use strict';
  const events=[
    {id:'championship',title:'The Gallaspy Championship I & Summer Festival',date:'2027-06-21',next:'20270622',asset:'the-gallaspy-championship.png',view:'championship',place:'Metro Atlanta',label:'01 / CHAMPIONSHIP'},
    {id:'cup',title:'The Gallaspy Cup',date:'2027-10-23',next:'20271024',asset:'the-gallaspy-cup.png',view:'cup',place:'',label:'02 / TEAM MATCH'},
    {id:'gala',title:'Night at the Nest',date:'2027-12-11',next:'20271212',asset:'night-at-the-nest.png',view:'gala',place:'',label:'03 / GALA'}
  ];
  function daysUntil(date,now=new Date()){
    const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
    const get=k=>Number(parts.find(x=>x.type===k)?.value),[y,m,d]=date.split('-').map(Number);
    return Math.round((Date.UTC(y,m-1,d)-Date.UTC(get('year'),get('month')-1,get('day')))/86400000);
  }
  function calendar(e,now=new Date()){
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//The Gallaspy//Event Calendar//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+e.id+'-'+e.date+'@thegallaspy.com','DTSTAMP:'+now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'),'DTSTART;VALUE=DATE:'+e.date.replace(/-/g,''),'DTEND;VALUE=DATE:'+e.next,'SUMMARY:'+e.title,...(e.place?['LOCATION:'+e.place]:[]),'DESCRIPTION:Date reminder only. Confirm event details at thegallaspy.com.','BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:Gallaspy event tomorrow','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
  }
  if(typeof module==='object'&&module.exports){module.exports={daysUntil,calendar,events};return;}
  const $=id=>document.getElementById(id),q=(s,r=document)=>r?.querySelector(s),screen=$('nativeEventScreen');
  if(!screen)return;
  const el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n;};
  const btn=(v,fn)=>{const b=el('button','gg22-button',v);b.type='button';b.addEventListener('click',fn);return b;};
  const panel=n=>q('[data-gallaspy-hub-panel="'+n+'"]',screen),tab=n=>q('.gallaspy-hub-tabs [data-gallaspy-hub-view="'+n+'"]',screen);
  const read=()=>{try{const v=JSON.parse(window.gallaspyGolfStorage.getItem('gg-r22-watchlist')||'[]');return Array.isArray(v)?v:[];}catch{return[];}};
  const write=v=>{try{window.gallaspyGolfStorage.setItem('gg-r22-watchlist',JSON.stringify(v));return true;}catch{return false;}};
  const dateLabel=e=>new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(e.date+'T12:00:00Z'));
  const countdown=e=>{const n=daysUntil(e.date);return n>0?n+' DAYS TO GO':n===0?'SCHEDULED TODAY':'SCHEDULED DATE PASSED';};
  async function exportDate(e,status){try{const file=new File([calendar(e)],e.id+'-2027.ics',{type:'text/calendar'});if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:e.title});status.textContent='Calendar file shared with a one-day reminder. Confirm the event and reminder in your calendar app.';}else{const url=URL.createObjectURL(file),a=el('a','');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent='Calendar file requested with a one-day reminder. Open it and confirm the event.';}}catch(err){if(err.name!=='AbortError')status.textContent='Unable to export calendar file.';}}
  const home=$('ggHomeCompete'),watchlist=el('section','gg22-watchlist'),savedList=el('div','gg22-list');
  watchlist.append(el('small','gg22-kicker','2027 / YOUR EVENT WATCHLIST'),savedList);
  home?.append(watchlist);
  function renderWatch(){savedList.replaceChildren();const saved=events.filter(e=>read().includes(e.id));for(const e of saved){const row=btn('',()=>tab(e.view)?.click());row.classList.add('gg22-watch-row');row.append(el('strong','',e.title),el('small','',dateLabel(e)+' · '+countdown(e)));savedList.append(row);}if(!saved.length)savedList.append(el('p','gg22-note','Save an event in its event hub to keep it here.'));watchlist.hidden=!saved.length;}
  const cards=[];
  for(const e of events){const target=panel(e.view);if(!target)continue;const card=el('section','gg22-event-card'),timer=el('strong','gg22-count',countdown(e)),status=el('p','gg22-note');status.setAttribute('role','status');
    const follow=btn('',()=>{
      if(!window.gallaspyGolfStorage.available()){
        status.textContent='Sign in to save events.';
        return;
      }
      const a=read(),has=a.includes(e.id);if(write(has?a.filter(x=>x!==e.id):[...a,e.id])){status.textContent=has?'Removed from your event watchlist.':'Saved to your event watchlist on this device.';paint();renderWatch();}else status.textContent='Unable to save event.';});
    function paint(){const on=read().includes(e.id);follow.textContent=on?'✓ Saved · Remove':'Save event';follow.setAttribute('aria-pressed',String(on));}paint();
    const actions=el('div','gg22-actions');actions.append(follow,btn('Save calendar date',()=>exportDate(e,status)));card.append(el('small','gg22-kicker',e.label),timer,el('p','',dateLabel(e)+(e.place?' · '+e.place:'')),actions,status,el('p','gg22-note','Personal reminder only; not registration or a confirmed booking.'));target.prepend(card);cards.push([e,timer]);
    window.addEventListener(
      'gallaspy:personal-storage-changed',
      () => {
        status.textContent='';
        paint();
      }
    );
  }
  const championship=panel('championship');
  if(championship){const board=el('section','gg22-board');board.append(el('small','gg22-kicker','CHAMPIONSHIP I / SCORE CENTER'),el('h3','','Official leaderboard'),el('span','gg22-status','NO SCORES POSTED'));const heading=el('div','gg22-leader');for(const text of ['POS','PLAYER','THRU','SCORE'])heading.append(el('small','',text));board.append(heading,el('p','gg22-note','No official scores have been posted.'),el('p','gg22-note','The Golden Falcon · official winner pending.'));championship.append(board);}
  const cup=panel('cup');
  if(cup){const board=el('section','gg22-board');board.append(el('small','gg22-kicker','THE CUP / MATCH CENTER'),el('h3','','Two teams. One Cup.'),el('span','gg22-status','PAIRINGS PENDING'));const teams=el('div','gg22-teams');for(const [name,file] of [['Team Falcon','falcon-G.png'],['Team Crest','crest.png']]){const team=el('div','gg22-team'),img=el('img','');img.src='./assets/gallaspy-events/'+file;img.alt='';team.append(img,el('strong','',name),el('b','','—'));teams.append(team);}board.append(teams,el('p','gg22-note','8 singles matches · 18 holes · 4½ points to win'));const rows=el('div','gg22-list');for(let i=1;i<=8;i++){const row=el('div','gg22-match');row.append(el('small','gg22-kicker','MATCH '+String(i).padStart(2,'0')),el('strong','','Falcon vs. Crest'),el('small','','Pairing pending'));rows.append(row);}board.append(rows,el('p','gg22-note','Slots represent the announced format, not assigned players or results.'));cup.append(board);}
  window.addEventListener(
    'gallaspy:personal-storage-changed',
    renderWatch
  );

  renderWatch();setInterval(()=>{for(const [e,t] of cards)t.textContent=countdown(e);renderWatch();},60000);
})();
