(() => {
  'use strict';
  const home=document.getElementById('nativeHomeScreen');
  const panel=home?.querySelector('[data-ng2-page="today"]');
  if(!panel||panel.dataset.ggHomeV2)return;
  panel.dataset.ggHomeV2='true';
  const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el;};
  const hero=panel.querySelector('.gd-pulse-hero'),quick=panel.querySelector('.ng4-quick'),weather=panel.querySelector('.ng3-daily-weather'),round=panel.querySelector('[aria-labelledby="homeRoundsTitle"]'),community=panel.querySelector('.home-community-section'),event=panel.querySelector('.ng3-championship'),account=panel.querySelector('.gd-pulse-account');
  if(!hero||!quick||!weather||!round||!community||!event||!account)return;
  // Move existing elements, keeping all established handlers, subscriptions and access checks.
  panel.querySelectorAll(':scope > .gd-pulse-label').forEach(el=>el.remove());
  const block=(id,label,title,...children)=>{const wrap=make('section','gg-home-section');wrap.id=id;const head=make('header','gg-home-section-head');const heading=make('h2','',title);heading.id=id+'-title';head.append(make('p','gg-home-kicker',label),heading);wrap.setAttribute('aria-labelledby',heading.id);wrap.append(head,...children);return wrap;};
  const clubhouse=block('ggHomePlay','01 / PLAY','Your next round',quick,weather,round);
  const competitions=block('ggHomeCompete','02 / COMPETE','The Gallaspy™',event);
  const social=block('ggHomeGather','03 / GATHER','Around the Club',community,account);
  // The existing Today tab remains the home destination; tools and events retain their separate real routes.
  panel.append(hero,clubhouse,competitions,social);
  const host=quick.querySelector('button:nth-child(2)');if(host){host.querySelector('strong').textContent='Host your own round';host.querySelector('small').textContent='+200 points after verified completion';}
  const feedHeading=community.querySelector('.home-section-heading');if(feedHeading){const title=feedHeading.querySelector('h2');if(title)title.textContent='Latest from the community';}
  const eventLabel=event.querySelector('.ng3-feature-label');if(eventLabel)eventLabel.textContent='THE GALLASPY CHAMPIONSHIP I';
  const tabs=home.querySelector('.ng2-segments');if(tabs){const today=tabs.querySelector('[data-ng2-tab="today"]');const tools=tabs.querySelector('[data-ng2-tab="tools"]');const club=tabs.querySelector('[data-ng2-tab="club"]');if(today)today.textContent='Clubhouse';if(tools)tools.textContent='Golf tools';if(club)club.textContent='Club events';}
})();
