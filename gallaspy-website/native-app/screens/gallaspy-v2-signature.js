/* V2.17 — local side games, motion identity, decision-oriented Caddie and 19th Hole. */
(() => {
  'use strict';
  // Gross scoring only; no handicap allowances or monetary wagers.
  function calculate(format,players,holes,pars){
    const totals=players.map(()=>0),winners=[],nassau=[0,0,0];let carry=1,completed=0;
    for(let h=0;h<holes.length;h++){
      const scores=holes[h];if(!Array.isArray(scores)||scores.length!==players.length||!scores.every(s=>Number.isInteger(s)&&s>0&&s<=20))break;
      completed++;
      if(format==='skins'){
        const low=Math.min(...scores),indices=scores.map((s,i)=>s===low?i:-1).filter(i=>i>=0);
        if(indices.length===1){totals[indices[0]]+=carry;winners.push({hole:h+1,player:indices[0],skins:carry});carry=1;}else carry++;
      }else if(format==='stableford'){
        const par=pars[h];if(Number.isInteger(par))scores.forEach((s,i)=>totals[i]+=Math.max(0,2+par-s));
      }else if(format==='nassau'&&players.length===2){
        const delta=Math.sign(scores[1]-scores[0]);nassau[h<9?0:1]+=delta;nassau[2]+=delta;
      }
    }
    return {totals,winners,nassau,carry,completed};
  }
  if(typeof module==='object'&&module.exports){module.exports={calculate};return;}
  const $=id=>document.getElementById(id),q=(s,r=document)=>r?.querySelector(s);
  const make=(tag,cls,copy)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(copy!==undefined)e.textContent=copy;return e;};
  const button=(copy,fn,cls='gg-signature-button')=>{const b=make('button',cls,copy);b.type='button';b.addEventListener('click',fn);return b;};
  const watch=(node,fn)=>{if(node)new MutationObserver(fn).observe(node,{childList:true,subtree:true,characterData:true});};
  const read=(key,fallback)=>{try{return JSON.parse(window.gallaspyGolfStorage.getItem(key))??fallback;}catch{return fallback;}};
  const save=(key,value)=>{try{window.gallaspyGolfStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const card=$('myPlayerIdentity');
  if(card){
    card.classList.add('gg-holo-card');
    const front=make('div','gg-holo-front');const original=[...card.children];front.append(...original);card.append(front);
    const sheen=make('span','gg-holo-sheen');sheen.setAttribute('aria-hidden','true');card.append(sheen);
    const back=make('div','gg-holo-back');back.hidden=true;
    const mark=make('img','gg-holo-mark');mark.src='./assets/gallaspy-events/crest.png';mark.alt='The Gallaspy crest';
    const tier=make('strong','gg-holo-tier'),id=make('p','gg-holo-id'),note=make('p','gg-holo-note');
    const retry=button('Try again',()=>window.gallaspyMembership?.refresh());retry.hidden=true;back.append(mark,make('small','gg-r16-label','MEMBERSHIP STATUS'),tier,id,note,retry);card.append(back);
    const status=()=>{const value=$('myMembershipStatus')?.textContent.trim()||'Not verified';tier.textContent=value;retry.hidden=value!=='COULDN’T LOAD MEMBERSHIP';const member=$('myMembershipNumber')?.textContent.trim();id.textContent=['ACTIVE STANDARD MEMBER','FALCON SOCIETY'].includes(value)&&member&&member!=='—'?'Membership no. '+member:'Player ID · '+($('myIdentityGolfId')?.textContent.trim()||'Not assigned');note.textContent=value==='FOUNDING PRESIDENT'
      ? 'Verified founder privileges · Members Locker · Falcon Society'
      : value==='COULDN’T LOAD MEMBERSHIP' ? 'Your Player ID remains available. Retry membership verification.' : 'Display only. Official check-in and reward redemption require a verified club credential.';};
    watch($('myMembershipStatus'),status);watch($('myMembershipNumber'),status);watch($('myIdentityGolfId'),status);status();
    let flipped=false;const flip=button('View membership status →',()=>{flipped=!flipped;front.hidden=flipped;back.hidden=!flipped;flip.textContent=flipped?'← Player ID':'View membership status →';flip.setAttribute('aria-expanded',String(flipped));if(!reduced.matches){card.animate?.([{transform:'perspective(900px) rotateY(-12deg)',opacity:.8},{transform:'perspective(900px) rotateY(0)',opacity:1}],{duration:350,easing:'cubic-bezier(.2,.8,.2,1)'});}},'gg-holo-flip');flip.setAttribute('aria-expanded','false');card.append(flip);
    let motionEnabled=false;const tilt=e=>{if(reduced.matches||$('nativeMyGallaspyScreen')?.hidden||card.hidden)return;const roll=Math.max(-35,Math.min(35,e.gamma||0)),pitch=Math.max(-35,Math.min(35,(e.beta||0)-45));card.style.setProperty('--gg-holo-x',(50+roll)+'%');card.style.setProperty('--gg-holo-y',(50+pitch)+'%');};
    const motion=button('Enable motion effect',async()=>{if(motionEnabled||reduced.matches)return;try{if(typeof DeviceOrientationEvent==='undefined')throw Error('unavailable');if(typeof DeviceOrientationEvent.requestPermission==='function'&&await DeviceOrientationEvent.requestPermission()!=='granted')throw Error('denied');window.addEventListener('deviceorientation',tilt,{passive:true});motionEnabled=true;motion.textContent='Motion enabled';motion.disabled=true;}catch{motion.textContent='Motion unavailable';}},'gg-holo-motion');card.append(motion);
    card.addEventListener('pointermove',e=>{if(motionEnabled||reduced.matches)return;const bounds=card.getBoundingClientRect();card.style.setProperty('--gg-holo-x',(e.clientX-bounds.left)/bounds.width*100+'%');card.style.setProperty('--gg-holo-y',(e.clientY-bounds.top)/bounds.height*100+'%');});
    window.addEventListener('gallaspy:auth-changed',()=>{if(flipped)flip.click();});
  }
  const caddie=$('nativeAiCaddieScreen'),distance=$('caddieDistance'),ask=$('caddieAskButton'),answer=$('caddieAnswer');
  if(caddie&&distance&&ask&&answer){
    const box=make('section','gg-strategy');box.append(make('small','gg-r16-label','RISK VS. REWARD'),make('h3','','Choose your line'));
    const choices=make('div','gg-strategy-choices');let mode='smart';
    const smart=button('Smart play',()=>select('smart'),'gg-strategy-smart'),aggressive=button('Aggressive line',()=>select('aggressive'),'gg-strategy-aggressive');
    const summary=make('p','gg-strategy-summary');const comparison=make('div','gg-strategy-compare');const smartResult=make('p','gg-strategy-answer','Request Smart play to compare.'),aggressiveResult=make('p','gg-strategy-answer','Request Aggressive line to compare.');
    comparison.append(make('strong','','Smart play'),smartResult,make('strong','','Aggressive line'),aggressiveResult);
    function select(next){mode=next;smart.setAttribute('aria-pressed',String(next==='smart'));aggressive.setAttribute('aria-pressed',String(next==='aggressive'));summary.textContent=next==='smart'?'Prioritize a conservative target and reliable carry.':'Consider a higher-reward line only if the carry and miss are acceptable.';try{navigator.vibrate?.(8);}catch{}}
    choices.append(smart,aggressive);box.append(choices,summary,comparison,make('p','gg-holo-note','Advice uses entered distance, lie, wind and carry. Hazard geometry and dispersion probabilities are not verified.'));ask.before(box);select('smart');
    const auth=window.gallaspyAuth;if(auth?.aiCaddieRequest){const original=auth.aiCaddieRequest.bind(auth);auth.aiCaddieRequest=async shot=>{const selected=mode;const guidance=selected==='smart'?'SMART PLAY: favor center target, safer miss, reliable carry.':'AGGRESSIVE LINE: offer a higher-reward alternative, state carry requirements and risks.';const result=await original({...shot,question:(String(shot.question||'').slice(0,Math.max(0,1000-guidance.length-2))+'\n'+guidance).slice(0,1000)});if(typeof result?.advice==='string')(selected==='smart'?smartResult:aggressiveResult).textContent=result.advice;return result;};}
    for(const el of [distance,$('caddieLie'),$('caddieWind'),$('caddieQuestion')])el?.addEventListener('input',()=>{smartResult.textContent='Request Smart play to compare.';aggressiveResult.textContent='Request Aggressive line to compare.';});
  }
  // Local casual competitions. Same-device group scores, not an official leaderboard.
  const round=$('playScorecard'),hole=$('scoreboardHoleLabel'),length=$('playRoundLength'),score=$('scoreboardSelectedScore'),par=$('scoreboardSelectedPar');
  if(round&&hole&&length&&score&&par){
    const KEY='gg-r17-sidegame';let state=read(KEY,null);
    const section=make('details','gg-sidegame');section.append(make('summary','','Casual side games'));
    const form=make('div','gg-sidegame-body');const format=make('select','');format.setAttribute('aria-label','Scoring format');for(const [v,t] of [['skins','Skins · carryovers'],['nassau','Nassau · two players'],['stableford','Stableford · gross']]){const o=make('option','',t);o.value=v;format.append(o);}
    const partners=make('input','');partners.placeholder='Partner names, separated by commas';partners.maxLength=100;partners.setAttribute('aria-label','Partner names');
    const status=make('p','gg-holo-note');status.setAttribute('role','status');const board=make('div','gg-sidegame-board');
    const setup=button('Start side game',()=>{const names=partners.value.split(',').map(s=>s.trim()).filter(Boolean).slice(0,3);if(!names.length||format.value==='nassau'&&names.length!==1){status.textContent='Enter '+(format.value==='nassau'?'one partner.':'one to three partners.');return;}if(format.value==='nassau'&&Number(length.value)!==18){status.textContent='Nassau requires an 18-hole round.';return;}if(state&&!confirm('Replace the existing local side game?'))return;state={format:format.value,players:['You',...names],holes:[],pars:[]};persist();draw();});
    const clear=button('End side game',()=>{if(!state||!confirm('End this local side game?'))return;state=null;persist();draw();});
    form.append(format,partners,setup,board,clear,status,make('p','gg-holo-note','Same-device gross scores only. No official standings, automatic feed posts or wagers.'));section.append(form);q('.gg-shot-capture',round)?.after(section);
    function persist(){save(KEY,state);}
    function hIndex(){return (Number(hole.textContent.match(/\d+/)?.[0])||1)-1;}
    function draw(){
      board.replaceChildren();clear.hidden=!state;if(!state){board.append(make('p','','Choose a format and add playing partners.'));return;}
      const h=hIndex();const active=state.holes[h]||[];board.append(make('strong','gg-r16-label','HOLE '+(h+1)+' · PAR '+par.textContent+' · '+state.format.toUpperCase()));
      const inputs=[];for(const [i,name] of state.players.entries()){const row=make('label','gg-sidegame-player');row.append(make('span','',name));const input=make('input','');input.type='number';input.min='1';input.max='20';input.inputMode='numeric';input.value=i===0&&/^\d+$/.test(score.textContent.trim())?score.textContent.trim():active[i]||'';input.setAttribute('aria-label',name+' strokes');row.append(input);board.append(row);inputs.push(input);}
      board.append(button('Record hole scores',()=>{const values=inputs.map(e=>Number(e.value));if(!values.every(n=>Number.isInteger(n)&&n>=1&&n<=20)){status.textContent='Enter 1–20 strokes for every player.';return;}state.holes[h]=values;state.pars[h]=Number(par.textContent);persist();status.textContent='Hole scores saved locally.';draw();}));
      const result=calculate(state.format,state.players,state.holes,state.pars);
      if(state.format==='skins'){board.append(make('p','gg-sidegame-highlight',result.carry+' skin'+(result.carry===1?'':'s')+' on the line'));for(const [i,name] of state.players.entries())board.append(make('p','',name+' · '+result.totals[i]+' skins'));const last=result.winners.at(-1);if(last?.skins>=3)board.append(make('p','gg-sidegame-highlight',state.players[last.player]+' won '+last.skins+' skins on hole '+last.hole));}
      if(state.format==='stableford')state.players.forEach((name,i)=>board.append(make('p','',name+' · '+result.totals[i]+' points')));
      if(state.format==='nassau'){const label=n=>n===0?'All square':n>0?'You '+n+' up':state.players[1]+' '+Math.abs(n)+' up';['Front 9','Back 9','Overall'].forEach((name,i)=>board.append(make('p','',name+' · '+label(result.nassau[i]))));if(Math.abs(result.nassau[2])>=2)board.append(make('p','gg-holo-note','Press opportunity: agree with your partner before starting another match.'));}
      board.append(make('small','gg-holo-note',result.completed+' consecutive holes scored'));
    }
    watch(hole,draw);draw();

    window.addEventListener(
      'gallaspy:personal-storage-changed',
      () => {
        state = read(KEY, null);
        partners.value = '';
        status.textContent = '';
        section.open = false;
        draw();
      }
    );window.addEventListener('gallaspy:rounds-changed',()=>{if(state){state=null;persist();draw();}});$('playDiscardDraft')?.addEventListener('click',()=>setTimeout(()=>{if(!read('gallaspy-golf-draft-v1',null)){state=null;persist();draw();}},0));
  }
  // 19th Hole uses existing composer controls and genuine video duration.
  const recap=q('.gg-recap');if(recap){const title=q('h2',recap);if(title)title.textContent='The 19th Hole';const line=make('p','gg-holo-note','Review your recap, then add a course photo or Shot Tracer clip in Community before publishing.');title?.after(line);}
  const rich=q('#ggHomeGather .gg-rich-post');
  if(rich){const decorate=()=>{for(const video of rich.querySelectorAll('video')){if(video.dataset.ggScrub)return;video.dataset.ggScrub='true';const bar=make('div','gg-video-scrub');const slider=make('input','');slider.type='range';slider.min='0';slider.max='1';slider.step='.01';slider.value='0';slider.setAttribute('aria-label','Scrub video timeline');const time=make('small','gg-r16-label','0:00');const sync=()=>{if(Number.isFinite(video.duration)&&video.duration>0){slider.max=String(video.duration);slider.value=String(video.currentTime);const seconds=Math.floor(video.currentTime);time.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}};video.addEventListener('loadedmetadata',sync);video.addEventListener('timeupdate',sync);slider.addEventListener('input',()=>{if(Number.isFinite(video.duration))video.currentTime=Number(slider.value);});bar.append(slider,time);video.after(bar);}};watch(rich,decorate);decorate();}
})();
