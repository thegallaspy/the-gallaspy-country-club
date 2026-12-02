/* V4 layout controller. Move original live nodes; never clone transactional controls. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const q=(s,r=document)=>r?.querySelector(s);
  const make=(tag,cls,copy)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(copy)n.textContent=copy;return n;};
  const move=(node,parent)=>{if(node&&parent)parent.append(node);};
  const title=(copy)=>make('h3','gg4-section-title',copy);
  function init(){
    if(document.body.dataset.gg4)return;
    document.body.dataset.gg4='true';
    const home=$('nativeHomeScreen'), play=$('nativePlayScreen'), shop=$('nativeShopScreen'), my=$('nativeMyGallaspyScreen'), feed=$('communityTimelineView');
    // Clubhouse: brand-led masthead, immediate round action, signature event.
    const hero=q('.gd-pulse-hero',home);
    if(hero){hero.classList.add('gg4-editorial-hero');const caption=make('p','gg4-edition','THE CLUBHOUSE / EST. 2026');hero.prepend(caption);}
    const compete=$('ggHomeCompete'), event=q('.ng3-championship',compete);
    if(event){
      const actions=q('.ng3-event-actions',event);
      if(actions){const buttons=[...actions.querySelectorAll('button')];const secondary=buttons.filter(b=>/sponsor|vendor|visitor|event details/i.test(b.textContent));
        if(secondary.length){const details=make('details','gg4-event-more');details.append(make('summary','','Explore event information'));const row=make('div','gg4-event-links');for(const b of secondary)move(b,row);details.append(row);actions.after(details);}
      }
      const duplicate=q('.gg325-event-status',event);if(duplicate)duplicate.hidden=true;
    }
    // Feed: move club announcement below the existing search/compose controls.
    const updates=q('.gg330-club-updates',feed), tools=q('.gg-final-feed-tools',feed);
    if(updates&&tools)tools.after(updates);
    // Schedule: one primary action, then compact list navigation including calendar.
    const hub=$('ggScheduleHub'), list=q('.gg-schedule-list',hub);
    if(list){
      const host=q('[data-gg-schedule-action=host]',list);
      const rows=make('div','gg4-schedule-rows');
      for(const key of ['find','invites','calendar','club']){
        const b=q('[data-gg-schedule-action='+key+']',list);if(!b)continue;
        b.classList.remove('gg-secondary-schedule-shortcut');
        if(key==='invites'){const name=q('strong',b);if(name)name.textContent='My schedule';}
        if(key==='calendar'){const name=q('strong',b);if(name)name.textContent='Calendar';}
        rows.append(b);
      }
      if(host){host.after(title('Your golf plans'));host.nextElementSibling.after(rows);}
    }
    // PLAY: scorecard first, conditions second, then compact tools.
    const nav=q('.play-dashboard-nav',play);
    if(nav){
      const score=q('[data-play-target=playScorecardLaunch]',nav),weather=q('.ng2-weather-launch',nav),sun=q('.gg325-sunlight',nav);
      if(score){nav.prepend(score);score.classList.add('gg4-score-launch');}
      if(weather&&score)score.after(weather);
      if(sun){const prefs=make('div','gg4-play-preferences');prefs.append(sun);nav.append(prefs);}
      const nodes=[...nav.children].filter(n=>n.matches('button')&&n!==score&&n!==weather&&n!==sun);
      for(const n of nodes)n.classList.add('gg4-tool-row');
    }
    // Shop: collections are primary; feature editorial follows discovery.
    const landing=$('nativeShopLanding'), editorial=q('.shop-editorial',landing), categories=q('.shop-landing-categories',landing);
    if(editorial&&categories){categories.after(editorial);editorial.classList.add('gg4-retail-feature');}
    // Player HQ: retain navigation event delegation, reorganize tiles into compact rows.
    const dash=$('myDashboardNavigation');
    if(dash)dash.classList.add('gg4-player-directory');
    // Mark only currently rendered access notes; discard stale note when original button moved.
    if(shop){for(const note of shop.querySelectorAll('[data-access-note]')){
      const button=q('[data-shop-exclusive="'+note.dataset.accessNote+'"]',note.parentElement);
      if(!button)note.remove();
    }}
    document.documentElement.dataset.gallaspyLayout='V4.0';
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
