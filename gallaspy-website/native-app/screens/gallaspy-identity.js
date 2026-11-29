(() => {
  'use strict';
  const screen=document.getElementById('nativeMyGallaspyScreen');
  if(!screen||screen.dataset.identityReady)return;
  screen.dataset.identityReady='true';
  const identity=document.getElementById('myPlayerIdentity');
  const nav=document.getElementById('myDashboardNavigation');
  const heading=screen.querySelector('.my-heading');
  const intro=document.getElementById('myClubhouseIntro');
  const performance=document.getElementById('myGolfPerformance');
  heading.querySelector('.intro-label').textContent='THE GALLASPY / PLAYER HQ';
  heading.querySelector('h2').textContent='MY GALLASPY.';
  heading.querySelector('p:last-child').textContent='Your identity. Your game. Your legacy.';
  if(identity){
    const mark=document.createElement('img');mark.className='gd-identity-mark';mark.src='./assets/gallaspy-events/falcon-G.png';mark.alt='';identity.append(mark);
    const eyebrow=identity.querySelector('.my-identity-eyebrow');if(eyebrow)eyebrow.textContent='GALLASPY PLAYER ID';
  }
  if(performance){
    performance.querySelector('h3').textContent='Your game';
    const subtitle=performance.querySelector('.my-empty');
    if(subtitle)subtitle.textContent='Personal scorecards on this device. Separate from official handicap and verified club records.';
  }
  if(intro){intro.querySelector('p').textContent='YOUR PLAYER HQ';intro.querySelector('h3').textContent='Explore your journey';}
  const rewards=screen.querySelector('.ng3-profile-rewards');
  if(rewards){
    const note=rewards.querySelector('p');
    if(note)note.textContent='Earn points through verified rounds and eligible apparel purchases.';
  }
  if(nav){
    const names={golf:['My golf','Scorecards & round history'],points:['Club points','Rewards & activity'],passport:['Golf passport','Courses & milestones'],membership:['Membership','Status & club privileges']};
    for(const b of nav.querySelectorAll('[data-my-view]')){
      const value=names[b.dataset.myView];if(!value)continue;
      const text=[...b.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
      if(text)text.textContent=value[0]+' ';
      const small=b.querySelector('small');if(small)small.textContent=value[1];
    }
  }
})();
