(() => {
  'use strict';
  if(document.body.dataset.ggPolished)return;document.body.dataset.ggPolished='true';
  for(const selector of ['.gallaspy-welcome-tagline','.gallaspy-auth-tagline']){
    const el=document.querySelector(selector);if(!el)continue;el.classList.add('gg-auth-lockup');el.replaceChildren();
    for(const [label,cls] of [['PLAY.','gg-play'],['COMPETE.','gg-compete'],['GATHER.','gg-gather']]){const span=document.createElement('span');span.className=cls;span.textContent=label;el.append(span);}
  }
  const create=document.getElementById('gallaspyWelcomeCreate');if(create)create.textContent='CREATE AN ACCOUNT';
  const auth=document.querySelector('#gallaspyAuthScreen .my-auth-panel');const copy=auth?.querySelector('p:not(.intro-label)');if(copy&&copy.textContent.includes('Accounts are available at no cost'))copy.textContent='Use your email to access My Gallaspy.';
  const nav=document.querySelector('.tabbar');if(nav)nav.setAttribute('aria-label','Main navigation');
  // Keep original route handlers and use concise, consistent sentence-case descriptions.
  const playNav=document.querySelector('#nativePlayScreen .play-dashboard-nav');
  if(playNav){
    for(const [selector,copy] of [['[data-play-caddie]','On-course advice'],['[data-play-target=playShotTracer]','Record and trace shots'],['[data-play-target=playGolfRules]','On-course guide'],['[data-play-target=playProgressSection]','Stats and round history']]){
      const detail=playNav.querySelector(selector+' small');if(detail)detail.textContent=copy;
    }
  }
  // Escape the tactical mode without touching stored round data, via existing back route.
  const screen=document.getElementById('nativePlayScreen'),card=document.getElementById('playScorecard');if(screen&&card){const sync=()=>{document.body.classList.toggle('gg-on-course',!screen.hidden&&!card.hidden);};new MutationObserver(sync).observe(screen,{attributes:true,attributeFilter:['hidden']});new MutationObserver(sync).observe(card,{attributes:true,attributeFilter:['hidden']});sync();}
  // V2.15: live data, role-based navigation and native-safe presentation.
  const q=(s,r=document)=>r.querySelector(s), $=id=>document.getElementById(id);
  const make=(tag,cls,copy)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(copy)e.textContent=copy;return e;};
  const observe=(node,fn,attributes=false)=>{if(node)new MutationObserver(fn).observe(node,attributes?{attributes:true,attributeFilter:['hidden','class']}:{childList:true,subtree:true,characterData:true});};
  const button=(label,fn,cls='gg-inline-action')=>{const b=make('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
  const home=$('nativeHomeScreen'),today=q('[data-ng2-page=today]',home),gather=$('ggHomeGather'),compete=$('ggHomeCompete'),homePlay=$('ggHomePlay');
  if(today&&gather&&compete&&homePlay){
    q('[data-ng2-tab=tools]',home)?.setAttribute('hidden','');
    q('[data-ng2-page=tools]',home)?.setAttribute('hidden','');
    q('[data-ng2-tab=today]',home)?.click();
    const quick=q('.ng4-quick',homePlay);
    if(quick){[...quick.children].slice(2).forEach(b=>b.hidden=true);quick.classList.add('gg-social-rounds');}
    q('.ng3-daily-weather',homePlay)?.setAttribute('hidden','');
    const activity=make('section','gg-club-activity');activity.append(make('h3','','Recent club activity'));
    const rows=make('div','gg-activity-rows');activity.append(rows,button('All Gallaspy Rounds →',()=>window.openGallaspyPlayFeature?.('playClubRounds')));
    const rounds=$('nativeRoundsList');
    const refreshActivity=()=>{rows.replaceChildren();const finished=[...rounds?.querySelectorAll('.round-card')||[]].filter(r=>q('.round-card-status',r)?.textContent.trim().toLowerCase()==='completed').slice(0,3);if(!finished.length){rows.append(make('p','','Completed club rounds will appear here when available.'));return;}for(const r of finished){const row=make('div','gg-content-row');row.append(make('strong','',q('h3',r)?.textContent),make('small','',q('.round-card-date',r)?.textContent));rows.append(row);}};
    observe(rounds,refreshActivity);refreshActivity();homePlay.append(activity);
    fetch('https://thegallaspy.com/api/mobile/rounds',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('rounds');return r.json();}).then(data=>{if(!Array.isArray(data.rounds))return;const done=data.rounds.filter(r=>r.status==='COMPLETED').slice(0,3);if(!done.length)return;rows.replaceChildren();for(const r of done){const row=make('div','gg-content-row');row.append(make('strong','',r.name||'Gallaspy Round'),make('small','',r.dateLabel||r.date||''));rows.append(row);}}).catch(()=>{});
    // Existing official round preview already loads live public round data.
    today.append(gather,compete);
    const eventButton=button('Explore all club events →',()=>q('[data-ng2-tab=club]',home)?.click());compete.append(eventButton);
    const preview=q('.ng4-community-preview',gather),feed=$('communityFeed');
    if(preview&&feed){
      const rich=make('div','gg-rich-post');preview.after(rich);
      const open=()=>q('[data-home-community]',gather)?.click();
      const draw=()=>{
        rich.replaceChildren();rich.hidden=true;preview.classList.remove('gg-preview-replaced');
        // The old preview is the existing authenticated visibility gate.
        if(!q('.ng5-post-meta strong',preview)&&!q(':scope > strong',preview))return;
        const post=q('article.community-post',feed);if(!post)return;
        const header=make('div','gg-preview-author');
        const avatar=make('span','gg-preview-avatar');
        const author=q('.community-post-author',post)?.textContent.trim()||'Gallaspy golfer';
        avatar.textContent=author.replace(/^@/,'').charAt(0).toUpperCase()||'G';
        const sourcePhoto=q('.community-post-avatar img',post);
        if(sourcePhoto&&/^https:\/\//.test(sourcePhoto.getAttribute('src')||'')){
          const photo=document.createElement('img');photo.alt='';photo.width=32;photo.height=32;photo.loading='lazy';photo.referrerPolicy='no-referrer';photo.src=sourcePhoto.getAttribute('src');photo.addEventListener('error',()=>photo.remove());avatar.append(photo);
        }
        const authorInfo=make('div','gg-preview-author-copy');authorInfo.append(make('strong','',author),make('small','',q('.community-post-time',post)?.textContent||''));header.append(avatar,authorInfo);rich.append(header);
        const body=q('.community-post-body',post);if(body)rich.append(make('p','community-post-body',body.textContent));
        const gallery=q('.gallaspy-community-gallery',post);if(gallery){const media=gallery.cloneNode(true);media.classList.add('gg-preview-media');rich.append(media);}
        const video=q('.gallaspy-community-video video',post);if(video){const clip=video.cloneNode(false);clip.controls=true;clip.playsInline=true;clip.preload='none';rich.append(clip,button('Open clip in Community →',open));}
        // Only display metadata actually supplied by the rendered post.
        for(const tag of post.querySelectorAll('.community-course-tag,.community-score-tag'))rich.append(tag.cloneNode(true));
        const actions=make('div','gg-rich-actions');
        for(const selector of ['.gallaspy-social-like','.gallaspy-social-comments']){
          const source=q(selector,post);if(!source)continue;
          const b=button(source.textContent,()=>{if(selector.includes('comments'))open();if(source.isConnected&&!source.disabled)source.click();},'gg-rich-action');
          if(source.hasAttribute('aria-pressed'))b.setAttribute('aria-pressed',source.getAttribute('aria-pressed'));
          b.disabled=source.disabled;actions.append(b);
        }
        rich.append(actions);const feedback=q('.gallaspy-social-feedback',post);if(feedback?.textContent.trim())rich.append(make('p','gg-feed-feedback',feedback.textContent));
        preview.classList.add('gg-preview-replaced');rich.hidden=false;
      };
      let pending=false;const queue=()=>{if(pending)return;pending=true;queueMicrotask(()=>{pending=false;draw();});};
      observe(preview,queue);observe(feed,queue);window.addEventListener('gallaspy:auth-changed',queue);queue();
    }
  }
  const hub=$('ggScheduleHub');
  if(hub){
    const list=q('.gg-schedule-list',hub),note=q('.gg-schedule-note',hub);
    for(const key of ['partners','calendar','club','host','find','invites']){const el=q('[data-gg-schedule-action='+key+']',list);if(el)list.append(el);}
    // Personal schedule and available rounds belong to their dedicated destinations.
    // Do not duplicate their lists or label public groups as received invitations.
  }
  const conditions=q('#nativePlayScreen .ng2-weather-launch');if(conditions){const wind=make('small','gg-weather-wind');q('span:nth-child(2)',conditions)?.append(wind);const source=$('weatherWind');const sync=()=>wind.textContent=source?.textContent.trim()?'Wind · '+source.textContent.trim():'';observe(source,sync);sync();const arrow=conditions.lastElementChild;if(arrow)arrow.textContent='→';}
  const score=q('#nativePlayScreen [data-play-target=playScorecardLaunch]');if(score){const meta=make('small','gg-course-preview');score.append(meta);const course=$('playCourseName');const sync=()=>{let recent;try{const all=JSON.parse(window.gallaspyGolfStorage.getItem('gallaspy-golf-rounds-v1')||'[]');recent=Array.isArray(all)?all.at(-1):null;}catch{}const selected=course?.value.trim();const par=recent?.pars?.every(n=>Number.isFinite(n))?recent.pars.reduce((a,b)=>a+b,0):null;meta.textContent=selected?'Selected course · '+selected:recent?.course?'Recent · '+recent.course+(par?' · Par '+par:''):'Choose your course and round length';};course?.addEventListener('input',sync);observe(screen,sync,true);window.addEventListener('gallaspy:rounds-changed',sync);
    window.addEventListener('gallaspy:personal-storage-changed',sync);sync();}
  const note=q('#myPlayerIdentity .my-identity-note');if(note){const identity=$('myPlayerIdentity');identity.after(note);note.classList.add('gg-profile-footer');}
  const shop=q('.shop-landing-categories');if(shop){fetch('./data/apparel-catalog.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json();}).then(({products})=>{if(!Array.isArray(products))return;for(const b of shop.querySelectorAll('button[data-shop-landing-category]')){const category=b.dataset.shopLandingCategory;const product=products.find(p=>p.collection===category&&p.color==='Navy'&&p.mark==='Falcon')||products.find(p=>p.collection===category);if(!product)continue;const img=q('img',b);if(img&&typeof product.image==='string'&&product.image.startsWith('/images/')){
    const bundledImages={
      '/images/apparel/men/polos/navy-falcon-mens-polo.png':'navy-falcon-mens-polo.png',
      '/images/apparel/women/quarter-zips/navy-falcon-womens-sleeveless-quarter-zip.png':'navy-falcon-womens-quarter-zip.webp',
      '/images/apparel/headwear/falcon/navy-falcon-hat.png':'nextgen-hat.webp'
    };
    const bundledImage=bundledImages[product.image];
    img.src=bundledImage?'./assets/gallaspy-events/'+bundledImage:'https://thegallaspy.com'+product.image;
  }const copy=make('span','gg-collection-copy');copy.append(make('strong','',({men:'Men',women:'Women',headwear:'Hats'})[category]||category),make('small','gg-collection-tag','Explore →'));for(const n of [...b.childNodes])if(n.nodeType===3)n.remove();b.append(copy);}}).catch(()=>{});}
  // Preserve external arrows on actual web routes, use a single in-app arrow elsewhere.
  for(const b of document.querySelectorAll('.gg-schedule-arrow,.gd-pulse-arrow'))b.textContent='→';
  for(const b of document.querySelectorAll('[data-gallaspy-hub-view]:not([data-gallaspy-web-route])'))for(const n of b.childNodes)if(n.nodeType===3)n.textContent=n.textContent.replace(/↗/g,'→');
})();

/* V2.16 — personal round state, measured telemetry and shareable recaps. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id), q=(s,r=document)=>r.querySelector(s);
  const make=(tag,cls,copy)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(copy!==undefined)e.textContent=copy;return e;};
  const btn=(copy,fn,cls='gg-r16-button')=>{const b=make('button',cls,copy);b.type='button';b.addEventListener('click',fn);return b;};
  const read=(key,fallback)=>{try{return JSON.parse(window.gallaspyGolfStorage.getItem(key))??fallback;}catch{return fallback;}};
  const save=(key,value)=>{try{window.gallaspyGolfStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}};
  const watch=(node,fn,attrs=false)=>{if(node)new MutationObserver(fn).observe(node,attrs?{attributes:true,attributeFilter:['hidden','class']}:{childList:true,subtree:true,characterData:true});};
  const DRAFT='gallaspy-golf-draft-v1',ROUNDS='gallaspy-golf-rounds-v1',TRACK='gg-r16-draft-stats',HISTORY='gg-r16-round-stats',BAG='gg-r16-bag';
  const play=$('nativePlayScreen'),card=$('playScorecard'),start=$('playStartScorecard'),course=$('playCourseName'),length=$('playRoundLength'),hole=$('scoreboardHoleLabel');
  if(!play||!card||!start||!course||!length||!hole)return;
  const draft=()=>read(DRAFT,null), history=()=>{const a=read(ROUNDS,[]);return Array.isArray(a)?a:[];};
  const validDraft=()=>{const d=draft();return d&&Array.isArray(d.strokes)&&(d.strokes.some(n=>Number.isInteger(n)&&n>0)||String(d.course||'').trim())?d:null;};
  const currentHole=()=>Math.max(0,Math.min(17,(Number(hole.textContent.match(/\d+/)?.[0])||1)-1));
  const relative=n=>n===0?'E':n>0?'+'+n:String(n);
  const resume=()=>{if(window.openGallaspyPlayFeature?.('playScorecardLaunch')){const resumeButton=$('playContinueScorecard');if(resumeButton&&!resumeButton.hidden)resumeButton.click();else if(!draft())start.click();requestAnimationFrame(()=>card.scrollIntoView({block:'start'}));}};
  const pill=btn('',resume,'gg-live-round-pill');pill.hidden=true;const dot=make('span','gg-live-dot');const pillText=make('span','');pill.replaceChildren(dot,pillText,make('span','','Resume →'));q('.app > .tabbar')?.before(pill);
  function syncRound(){
    const d=validDraft(),visible=!play.hidden&&!card.hidden;
    pill.hidden=!d||visible||document.body.classList.contains('gg-caddie-in-round');
    if(d){const scores=d.strokes||[],pars=d.pars||[];const rel=scores.reduce((n,s,i)=>n+(Number.isInteger(s)&&Number.isInteger(pars[i])?s-pars[i]:0),0);const entered=scores.filter(n=>Number.isInteger(n)&&n>0).length;const label=entered?'Hole '+String(Math.min(currentHole()+1,Number(length.value))).padStart(2,'0')+' · '+relative(rel):'Scorecard ready';pillText.textContent='LIVE ROUND · '+label;}
    if(document.body.classList.contains('gg-has-live-round')===pill.hidden)document.body.classList.toggle('gg-has-live-round',!pill.hidden);
  }
  for(const el of [play,card,document.body])watch(el,syncRound,true);
  // Normalize the legacy nine-hole draft format after its existing input handlers.
  const normalize=()=>{const d=draft();const count=Number(length.value);if(d&&[9,18].includes(count)&&Array.isArray(d.strokes)&&(d.holeCount!==count||d.strokes.length!==count)){d.holeCount=count;d.strokes=d.strokes.slice(0,count);save(DRAFT,d);}syncRound();};
  for(const el of [course,length,$('playRoundDate')]){el?.addEventListener('input',normalize);el?.addEventListener('change',normalize);}
  for(const el of [$('scoreboardSelectedScore'),hole,$('scoreboardCompleted')])watch(el,normalize);
  start.addEventListener('click',normalize);syncRound();
  const toolbar=q('.gg-round-toolbar',card);if(toolbar){const exit=q('.gg-round-pause',toolbar);if(exit)exit.textContent='← Exit';}
  // Confirmed rounds only; course time is interpreted in the device's local timezone.
  const home=$('nativeHomeScreen'),panel=q('[data-ng2-page=today]',home);
  if(panel){
    const banner=make('section','gg-preround');banner.hidden=true;panel.prepend(banner);
    let next=null,revision=0;
    const draw=()=>{banner.replaceChildren();const left=next?new Date(next.round_date+'T'+next.tee_time).getTime()-Date.now():NaN;banner.hidden=!Number.isFinite(left)||left<0||left>10800000||!!validDraft();if(banner.hidden)return;banner.append(make('small','gg-r16-label','UP NEXT · CONFIRMED ROUND'),make('h3','', next.course_name||'Golf round'),make('p','gg-r16-countdown',Math.floor(left/3600000)+'h '+Math.floor(left%3600000/60000)+'m to tee time'),make('p','',[$('weatherTemperature')?.textContent,$('weatherWind')?.textContent].filter(Boolean).join(' · ')+' · regional forecast'),btn('Launch scorecard →',()=>{if(!validDraft()){course.value=next.course_name||'';const date=$('playRoundDate');if(date)date.value=next.round_date;course.dispatchEvent(new Event('input'));}resume();}));};
    let last=0;const load=async()=>{if(home.hidden||Date.now()-last<60000)return;last=Date.now();const rev=++revision;try{const data=await window.gallaspyAuth.foursomeRequest('/mine');if(rev!==revision)return;const candidates=[...(data.hosting||[]).filter(r=>['open','full'].includes(r.status)),...(data.joined||[]).filter(r=>r.status==='approved'&&r.round).map(r=>r.round)];next=candidates.filter(r=>{const t=new Date(r.round_date+'T'+r.tee_time).getTime()-Date.now();return t>=0&&t<=10800000;}).sort((a,b)=>new Date(a.round_date+'T'+a.tee_time)-new Date(b.round_date+'T'+b.tee_time))[0]||null;draw();}catch{if(rev===revision){next=null;draw();}}};
    watch(home,load,true);window.addEventListener('gallaspy:auth-changed',e=>{revision++;next=null;last=0;draw();if(e.detail?.signedIn)load();});setInterval(()=>{if(!home.hidden){draw();load();}},60000);load();
  }
  // Record only explicit user-entered measurements; never infer FIR/GIR/putts from scores.
  // Keep telemetry scoped to the same persisted round ID and account as the scorecard.
  const legacyTrack=TRACK, scopedTrack=legacyTrack+'-by-round';
  const readTracks=()=>{const v=read(scopedTrack,{});return v&&typeof v==='object'&&!Array.isArray(v)?v:{};};
  const readRoundStats=id=>{const v=id?readTracks()[id]:null;return v&&typeof v==='object'&&!Array.isArray(v)?v:{};};
  let statsRoundId=draft()?.id||null, draftStats=readRoundStats(statsRoundId);
  const syncStats=()=>{const id=draft()?.id||null;if(id!==statsRoundId){statsRoundId=id;draftStats=readRoundStats(id);}return id;};
  const persistStats=(id,stats,access)=>{if(!id)return false;try{const storage=access||window.gallaspyGolfStorage;const raw=JSON.parse(storage.getItem(scopedTrack)||'{}');const all=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};all[id]=stats;storage.setItem(scopedTrack,JSON.stringify(all));return true;}catch{return false;}};
  const forgetStats=id=>{if(!id)return;const all=readTracks();delete all[id];save(scopedTrack,all);};
  // Old unbound telemetry is preserved in storage but never attributed to a new round.
  const statsPanel=make('section','gg-hole-telemetry');const statsTitle=make('h4','','Shot details');statsPanel.append(statsTitle);
  const groups=[['fairway','Fairway',[['left','← Left'],['hit','✓ Hit'],['right','Right →'],['na','N/A']]],['gir','Green in regulation',[['yes','✓ Yes'],['no','✕ No']]],['putts','Putts',Array.from({length:7},(_,i)=>[String(i),String(i)])]];
  const selected=()=>{syncStats();return draftStats[currentHole()]||{};};
  const statButtons=[];const statFeedback=make('p','gg-telemetry-note');statFeedback.setAttribute('role','status');
  for(const [key,label,choices] of groups){const row=make('div','gg-stat-choice');row.append(make('small','gg-r16-label',label));const options=make('div','gg-stat-options');for(const [value,text] of choices){const b=btn(text,()=>{const id=syncStats();if(!id){statFeedback.textContent='Start a scorecard first.';return;}const h=currentHole();const record={...selected()};if(record[key]===value)delete record[key];else record[key]=value;const next={...draftStats,[h]:record};if(persistStats(id,next)){draftStats=next;statFeedback.textContent='';}else statFeedback.textContent='Unable to save shot details.';paint();},'gg-stat-option');statButtons.push([b,key,value]);options.append(b);}row.append(options);if(key==='fairway')row.dataset.ggFairway='true';statsPanel.append(row);}statsPanel.append(statFeedback);
  const paint=()=>{const s=selected(),par=Number($('scoreboardSelectedPar')?.textContent);const fairway=statsPanel.querySelector('[data-gg-fairway]');if(fairway)fairway.hidden=par===3;for(const [b,k,v] of statButtons){b.setAttribute('aria-pressed',String(s[k]===v));b.disabled=!statsRoundId;}};watch(hole,paint);watch($('scoreboardSelectedPar'),paint);window.addEventListener('gallaspy:draft-changed',()=>{paint();updateYards();});paint();q('.gallaspy-hole-editor',card)?.append(statsPanel);
  const tactical=make('section','gg-tactical-yardages');tactical.append(make('small','gg-r16-label','HOLE TELEMETRY · MANUAL YARDAGES'));
  const hud=make('div','gg-tactical-hud');const yardage={};for(const name of ['Front','Center','Back']){const field=make('label','gg-yardage-field',name);const input=make('input','');input.type='number';input.inputMode='numeric';input.min='1';input.max='600';input.placeholder='—';input.setAttribute('aria-label',name+' yardage');field.append(input);hud.append(field);yardage[name]=input;}
  const updateYards=()=>{const data=selected();for(const name of Object.keys(yardage))yardage[name].value=data['yard'+name]||'';};
  for(const [name,input] of Object.entries(yardage))input.addEventListener('change',()=>{const id=syncStats();if(!id){updateYards();return;}const s={...selected()};const value=Number(input.value);if(value>=1&&value<=600)s['yard'+name]=Math.round(value);else delete s['yard'+name];const next={...draftStats,[currentHole()]:s};if(persistStats(id,next)){draftStats=next;statFeedback.textContent='';}else statFeedback.textContent='Unable to save yardage.';updateYards();});
  let weather=make('p','gg-tactical-wind');const windSync=()=>weather.textContent='Regional wind · '+($('weatherWind')?.textContent||'Unavailable');watch($('weatherWind'),windSync);windSync();
  tactical.append(hud,weather,make('p','gg-telemetry-note','Course map, GPS pin distances and slope require verified course mapping.'));
  const ask=btn('AI Caddie →',()=>{const value=Number(yardage.Center.value);if(value>=1&&value<=600){const input=$('caddieDistance');if(input){input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));}}q('.gg-round-caddie',card)?.click();});tactical.append(ask);q('.gg-round-toolbar',card)?.after(tactical);watch(hole,updateYards);updateYards();
  const shot=make('section','gg-shot-capture');const shotLabel=make('label','','Club');const shotClub=make('select','');for(const c of ['DR','3W','5I','6I','7I','8I','9I','PW','56°','PT']){const o=make('option','',c);o.value=c;shotClub.append(o);}shotLabel.append(shotClub);const feedback=make('p','gg-telemetry-note');feedback.setAttribute('role','status');
  const log=btn('+ Log shot location',()=>{if(!navigator.geolocation){feedback.textContent='Location unavailable on this device.';return;}let access;
    try {
      access = window.gallaspyGolfStorage.capture();
    } catch {
      feedback.textContent = 'Sign in to log shot locations.';
      return;
    }

    const roundId = draft()?.id;

    if (!roundId) {
      feedback.textContent = 'Start a scorecard first.';
      return;
    }

    const h=currentHole(),club=shotClub.value;log.disabled=true;feedback.textContent='Getting location…';navigator.geolocation.getCurrentPosition(pos=>{
      try {
        access.getItem(DRAFT);
        if (draft()?.id !== roundId) return;
      } catch {
        return;
      } finally {
        log.disabled = false;
      }

      if(syncStats()!==roundId||!validDraft()||!card.isConnected||card.hidden){feedback.textContent='Round no longer active.';log.disabled=false;return;}const s={...(draftStats[h]||{})};s.shots=[...(Array.isArray(s.shots)?s.shots:[]),{club,latitude:pos.coords.latitude,longitude:pos.coords.longitude,accuracy:pos.coords.accuracy,at:Date.now()}];const next={...draftStats,[h]:s};const saved=persistStats(roundId,next,access);if(saved)draftStats=next;

    feedback.textContent=saved?'Shot location saved on this device.':'Unable to save shot.';log.disabled=false;},()=>{feedback.textContent='Location unavailable. Check permission and try again.';log.disabled=false;},{enableHighAccuracy:true,timeout:10000,maximumAge:0});});shot.append(shotLabel,log,feedback);tactical.after(shot);
  const allStats=()=>{const data=read(HISTORY,{});return data&&typeof data==='object'?data:{};};
  const my=$('myGolfPerformance');let refreshTelemetry=()=>{};
  if(my){
    const telemetry=make('section','gg-personal-telemetry');telemetry.append(make('h3','','Performance telemetry'),make('p','','Your recorded shot statistics'));
    const rings=make('div','gg-telemetry-grid');const hint=make('p','gg-telemetry-note');telemetry.append(rings,hint);my.append(telemetry);
    refreshTelemetry=()=>{rings.replaceChildren();const all=allStats(),rounds=history();const records=rounds.flatMap(r=>Object.entries(all[r.id]||{}).filter(([i])=>Number(i)<(r.holeCount||18)).map(([,s])=>s));const f=records.filter(s=>['left','hit','right'].includes(s.fairway)),g=records.filter(s=>['yes','no'].includes(s.gir));const puttRounds=rounds.map(r=>({r,stats:all[r.id]})).filter(({r,stats})=>stats&&Array.from({length:r.holeCount||18},(_,i)=>stats[i]?.putts).every(v=>v!==undefined&&/^\d+$/.test(v)));const putts=puttRounds.map(({r,stats})=>Array.from({length:r.holeCount||18},(_,i)=>Number(stats[i].putts)).reduce((a,b)=>a+b,0)*18/(r.holeCount||18));const metrics=[['Fairways hit',f.length?Math.round(100*f.filter(s=>s.fairway==='hit').length/f.length):null,'%'],['Greens in regulation',g.length?Math.round(100*g.filter(s=>s.gir==='yes').length/g.length):null,'%'],['PUTTS / 18',putts.length?Math.round(putts.reduce((a,b)=>a+b,0)/putts.length*10)/10:null,'']];rings.hidden=metrics.every(([,value])=>value===null);for(const [label,value,unit] of metrics){const cell=make('div','gg-telemetry-cell');const ring=make('div','gg-telemetry-ring',value===null?'—':value+unit);ring.style.setProperty('--gg-ring',String(value===null?0:unit==='%'?value:Math.min(100,value/54*100))+'%');ring.classList.toggle('gg-no-data',value===null);cell.append(ring,make('small','gg-r16-label',label));rings.append(cell);}hint.textContent=records.length?'Based only on logged shot details. Putts normalized to 18 holes.':'Record shot details during a scorecard to see your performance.';};refreshTelemetry();
    const bag=make('section','gg-bag');bag.append(make('h3','','My bag'),make('p','','Set your average carry in yards for more personal Caddie advice.'));
    const rack=make('div','gg-club-rack');const clubs=['DR','3W','5I','6I','7I','8I','9I','PW','56°','PT'];const edit=make('div','gg-bag-edit');edit.hidden=true;const label=make('label','','');const input=make('input','');input.type='number';input.min='1';input.max='400';input.inputMode='numeric';input.placeholder='Carry in yards';label.append(input);let chosen='', editOwner=null;const message=make('p','gg-telemetry-note');message.setAttribute('role','status');
    const labelCopy=make('span','','Average carry in yards');label.prepend(labelCopy);
    const drawBag=()=>{rack.replaceChildren();const values=window.gallaspyCarry.bag();for(const c of clubs){const b=btn('',()=>{chosen=c;editOwner=window.gallaspyCarry.owner();edit.hidden=false;input.value=values[c]||'';labelCopy.textContent=c+' average carry in yards';input.focus();},'gg-club');b.append(make('strong','',c),make('small','',values[c]?values[c]+' yd · '+window.gallaspyCarry.source(c):'Set carry'));rack.append(b);}};
    const profile=window.gallaspyCarry;
    const importButton=btn('Import carries from this device',async()=>{if(!confirm('Import legacy distances into this signed-in account? Only missing clubs will be filled.'))return;try{await profile.importLegacy(profile.owner());message.textContent='Legacy carries imported.';}catch(e){message.textContent=e.message;}});
    const saveCarry=async(clear)=>{const n=Number(input.value);if(!chosen||!clear&&(!Number.isInteger(n)||n<1||n>400)){message.textContent='Enter a carry between 1 and 400 yards.';return;}try{await profile.set(editOwner,chosen,clear?null:n);message.textContent=clear?'Carry cleared.':'Carry saved on this device.';edit.hidden=true;}catch(e){message.textContent=e.message;}};
    edit.append(label,btn('Save carry',()=>void saveCarry(false)),btn('Clear',()=>void saveCarry(true)));bag.append(rack,edit,importButton,message);my.after(bag);drawBag();importButton.hidden=!profile.legacyAvailable();
    window.addEventListener('gallaspy:practice-changed',()=>{drawBag();edit.hidden=true;importButton.hidden=!profile.legacyAvailable();});
    // Add carry context to the existing authenticated AI request without changing its API contract.
    const auth=window.gallaspyAuth;if(auth?.aiCaddieRequest){const original=auth.aiCaddieRequest.bind(auth);auth.aiCaddieRequest=async shot=>{const before=profile.owner();const current=await profile.refresh();if(before!==current)throw Error("Account changed. Request advice again.");const data=profile.bag(),carry=Object.entries(data).filter(([,v])=>Number.isFinite(v)).map(([c,v])=>c+': '+v+' yd').join(', ');if(!carry)return original(shot);const suffix='\nPersonal average carry distances: '+carry;return original({...shot,question:(String(shot.question||'').slice(0,Math.max(0,1000-suffix.length))+suffix).slice(0,1000)});};}
  }
  // Save a recap only after the existing scorecard successfully records a completed round.
  const knownIds=new Set(history().map(r=>r.id));
  const recap=make('dialog','gg-recap');const recapTitle=make('h2','','Round complete');const recapText=make('p','');const canvas=make('canvas','gg-recap-canvas');const status=make('p','gg-recap-status');status.setAttribute('role','status');let recapRound=null,ratio='story';
  const crest=new Image();crest.src='./assets/gallaspy-events/crest.png';
  function drawCard(){
    if(!recapRound)return;
    const r=recapRound,w=1080,h=ratio==='story'?1920:1350;
    canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d');if(!c)return;
    const gold='#D4AF37',white='#F8F9FA';
    c.fillStyle='#0B1320';c.fillRect(0,0,w,h);
    c.strokeStyle=gold;c.lineWidth=3;c.strokeRect(48,48,w-96,h-96);
    c.textAlign='center';
    const text=(value,y,size,color=white,weight='600',max=900)=>{c.fillStyle=color;c.font=weight+' '+size+'px Arial';c.fillText(String(value),540,y,max);};
    text('THE GALLASPY GOLF CLUB',125,34,gold);
    if(crest.complete&&crest.naturalWidth)c.drawImage(crest,465,151,150,150);
    text('THE 19TH HOLE',357,36,gold,'700');
    text(r.course,424,48,white,'700');
    text(r.date+' · '+r.scores.length+' holes',476,28,'#C9D3DF');
    const total=r.scores.reduce((a,b)=>a+b,0),par=r.pars.reduce((a,b)=>a+b,0);
    text(total,658,144,white,'700');text('Gross strokes · '+relative(total-par)+' to par',715,36,gold);
    const front=r.scores.slice(0,9).reduce((a,b)=>a+b,0),back=r.scores.slice(9).reduce((a,b)=>a+b,0);
    text('Front 9: '+front+(r.scores.length===18?'   ·   Back 9: '+back:''),785,38);
    const stats=allStats()[r.id]||{};
    const rows=Array.from({length:r.scores.length},(_,i)=>stats[i]||{});
    const fair=rows.filter((v,i)=>r.pars[i]!==3&&['left','hit','right'].includes(v.fairway));
    const greens=rows.filter(v=>['yes','no'].includes(v.gir));
    const putts=rows.map(v=>v.putts).filter(v=>typeof v==='string'&&/^[0-6]$/.test(v)).map(Number);
    const ring=(x,label,value,den,count,possible)=>{
      const y=945;c.beginPath();c.arc(x,y,82,0,Math.PI*2);c.lineWidth=13;c.strokeStyle='#23324D';c.stroke();
      if(den>0){c.beginPath();c.arc(x,y,82,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,Math.max(0,count/den)));c.strokeStyle=gold;c.stroke();}
      c.fillStyle=white;c.font='700 38px Arial';c.fillText(value,x,y+14);
      c.font='600 25px Arial';c.fillText(label,x,y+126);
      c.fillStyle='#C9D3DF';c.font='22px Arial';c.fillText(possible,x,y+160);
    };
    ring(240,'Fairways',fair.length?Math.round(100*fair.filter(v=>v.fairway==='hit').length/fair.length)+'%':'—',fair.length,fair.filter(v=>v.fairway==='hit').length,fair.length+' recorded');
    ring(540,'Greens',greens.length?Math.round(100*greens.filter(v=>v.gir==='yes').length/greens.length)+'%':'—',greens.length,greens.filter(v=>v.gir==='yes').length,greens.length+' recorded');
    ring(840,'Putts',putts.length?String(putts.reduce((a,b)=>a+b,0)):'—',r.scores.length,putts.length,putts.length+'/'+r.scores.length+' holes');
    text('Personal scorecard · recorded statistics only',1180,25,'#C9D3DF');
    text('PLAY. COMPETE. GATHER.',h-80,28,gold);
  }
  crest.addEventListener('load',drawCard);
  const file=()=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(new File([blob],'gallaspy-round-recap.png',{type:'image/png'})):reject(Error('Unable to create image.')),'image/png'));
  const share=async()=>{try{
    const access=window.gallaspyGolfStorage.capture();
    if(!recapRound)return;
    const image=await file();
    access.getItem(ROUNDS);if(navigator.canShare?.({files:[image]})){await navigator.share({files:[image],title:'My Gallaspy round'});}else{const url=URL.createObjectURL(image);const a=make('a','');a.href=url;a.download=image.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent='Image download requested.';}}catch(e){if(e.name!=='AbortError')status.textContent='Unable to share image. Try again.';}};
  const community=async()=>{if(!recapRound)return;
    let access;
    try {
      access=window.gallaspyGolfStorage.capture();
    } catch {return;}const body=$('communityPostBody');if(!body)return;const r=recapRound;if(window.gallaspyCommunityPhotos?.isPreparing?.()) {status.textContent='Wait for your selected photos to finish preparing.';return;}if((body.value.trim()||window.gallaspyCommunityPhotos?.hasPhotos?.()||$('communityVideoFile')?.files?.length)&&!confirm('Replace your existing Community post draft with this recap?'))return;let image;try{image=await file();access.getItem(ROUNDS);}catch{status.textContent='Unable to generate recap image. Try again.';return;}if(typeof DataTransfer!=='function'||!$('communityPhotoFiles')){status.textContent='Sharing to Feed is unavailable; save or share the image instead.';return;}window.gallaspyCommunityPhotos?.clear?.();$('communityRemoveVideo')?.click();recap.close();window.showNativeScreen?.('community');const toggle=q('.ng-compose-toggle');if(toggle?.getAttribute('aria-expanded')==='false')toggle.click();body.value='Round recap · '+r.course+' · '+r.total+' ('+relative(r.total-r.pars.reduce((a,b)=>a+b,0))+') · '+r.date;
  const measured=allStats()[r.id]||{};
  const rows=Array.from({length:r.scores.length},(_,i)=>measured[i]||{});
  const fairways=rows.filter((row,i)=>r.pars[i]!==3&&['left','hit','right'].includes(row.fairway));
  const greens=rows.filter(row=>['yes','no'].includes(row.gir));
  if(fairways.length)body.value+=' · FIR '+Math.round(100*fairways.filter(row=>row.fairway==='hit').length/fairways.length)+'%';
  if(greens.length)body.value+=' · GIR '+Math.round(100*greens.filter(row=>row.gir==='yes').length/greens.length)+'%';body.dispatchEvent(new Event('input',{bubbles:true}));const photos=$('communityPhotoFiles');if(image&&photos&&typeof DataTransfer==='function'){try{const dt=new DataTransfer();dt.items.add(image);photos.files=dt.files;photos.dispatchEvent(new Event('change',{bubbles:true}));}catch{}}body.focus();};
  recap.append(recapTitle,recapText,canvas,btn('9:16 Story',()=>{ratio='story';drawCard();}),btn('4:5 Feed',()=>{ratio='feed';drawCard();}),btn('Save / share image',share),btn('Share to Clubhouse',community),btn('Close',()=>recap.close()),status);document.body.append(recap);
  window.addEventListener('gallaspy:rounds-changed',event=>{const completedId=event.detail?.completedRoundId;const r=completedId?history().find(round=>round.id===completedId):null;if(r?.id&&!knownIds.has(r.id)&&Array.isArray(r.pars)&&Array.isArray(r.scores)){knownIds.add(r.id);const all=allStats();all[r.id]=readRoundStats(r.id);if(save(HISTORY,all))forgetStats(r.id);syncStats();recapRound=r;ratio='story';recapText.textContent=r.course+' · '+r.total+' strokes';drawCard();if(typeof recap.showModal==='function'&&!recap.open)recap.showModal();}refreshTelemetry();setTimeout(syncRound,0);});
  $('playDiscardDraft')?.addEventListener('click',()=>{setTimeout(()=>{syncStats();syncRound();},0);});
  window.addEventListener(
    'gallaspy:personal-storage-changed',
    () => {
      statsRoundId=draft()?.id||null;
      draftStats=readRoundStats(statsRoundId);
      statFeedback.textContent='';

      knownIds.clear();
      for (const r of history()) knownIds.add(r.id);

      recapRound = null;
      if (recap.open) recap.close();

      recapText.textContent = '';
      status.textContent = '';
      feedback.textContent = '';

      canvas.width = canvas.width;

      log.disabled = false;

      paint();
      updateYards();
      refreshTelemetry();
      syncRound();
    }
  );

  // Consistent sentence case on the existing primary cards.
  for(const [selector,copy] of [['[data-play-caddie]','AI Caddie'],['[data-play-target=playShotTracer]','Shot tracer'],['[data-play-target=playGolfRules]','Golf rules'],['[data-play-target=playProgressSection]','My progress']]){const label=q('#nativePlayScreen .play-dashboard-nav '+selector+' span:not(.ng4-icon)');if(label)label.textContent=copy;}
})();
