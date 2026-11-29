(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const q = (s,r=document) => r?.querySelector(s);
  const watch = (el,fn,options={childList:true,subtree:true,characterData:true}) => {
    if(el) new MutationObserver(fn).observe(el,options);
  };
  function init(){
    const home=$('nativeHomeScreen'), hero=q('.gd-pulse-hero',home);
    const welcome=$('homePersonalWelcome'), play=$('ggHomePlay');
    if(hero && !hero.dataset.gg318){
      hero.dataset.gg318='true';
      function greeting(){
        const verified=typeof window.gallaspyVerifiedPlayerName==='string' && Boolean(window.gallaspyVerifiedPlayerName.trim());
        hero.classList.toggle('gg318-returning',verified && /^Good (morning|afternoon|evening),\s/i.test(welcome?.textContent||''));
      }
      watch(welcome,greeting);
      window.addEventListener('gallaspy:auth-changed',greeting);
      greeting();
    }
    const next=q('.gg301-next-round',play), pulse=q('.gg-club-activity',play);
    const official=$('homeNextRoundName'), rows=q('.gg-activity-rows',pulse);
    if(play && pulse && rows && !pulse.dataset.gg318){
      pulse.dataset.gg318='true';
      const officialSection=official?.closest('[aria-labelledby="homeRoundsTitle"]');
      // Keep the original action and live records; prioritize the dashboard's next personal round.
      if(officialSection?.parentElement===play) officialSection.before(pulse);
      const summary=document.createElement('p');
      summary.className='gg318-pulse-summary';summary.textContent='Explore official club rounds, registration and recent results.';
      summary.hidden=true;
      rows.after(summary);
      function update(){
        const name=official?.textContent.trim();
        const empty=q(':scope > p',rows);
        const duplicate=Boolean(name && officialSection && !officialSection.hidden && empty?.textContent.includes(name) && /^Explore upcoming club golf:/i.test(empty.textContent));
        if(rows.classList.contains('gg318-duplicate')!==duplicate)rows.classList.toggle('gg318-duplicate',duplicate);
        if(summary.hidden===duplicate)summary.hidden=!duplicate;
        const heading=$('ggHomePlay-title');
        const label=next&&!next.hidden?'Your next round':'Plan your next round';
        if(heading && heading.textContent!==label) heading.textContent=label;
      }
      watch(rows,update);watch(official,update);
      watch(officialSection,update,{attributes:true,attributeFilter:['hidden']});
      watch(next,update,{attributes:true,attributeFilter:['hidden']});update();
    }
    const timeline=$('communityTimelineView'), composer=q('.community-composer',timeline);
    const toggle=q('.ng-compose-toggle',timeline), body=$('communityPostBody');
    if(composer && toggle && body && !composer.dataset.gg318){
      composer.dataset.gg318='true';
      body.setAttribute('aria-label','Write a community post');
      body.rows=3;
      const count=document.createElement('small');
      count.className='gg318-character-count';
      body.after(count);
      const refresh=()=>{
        const label= composer.hidden ? 'Share your game +' : 'Close composer −';
        if(toggle.textContent!==label)toggle.textContent=label;
        const text=body.value.length.toLocaleString('en-US')+' / '+(body.maxLength>0?body.maxLength:3000).toLocaleString('en-US');
        if(count.textContent!==text)count.textContent=text;
      };
      body.addEventListener('input',refresh);
      watch(composer,refresh,{attributes:true,attributeFilter:['hidden']});
      // Recap insertion and server-cleared posts use the existing composer and status.
      watch($('communityPostStatus'),refresh);
      refresh();
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
