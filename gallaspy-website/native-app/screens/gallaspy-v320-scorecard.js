(() => {
  'use strict';
  function init(){
    const recap=document.querySelector('.gg-recap');
    if(!recap||recap.dataset.gg320)return;
    recap.dataset.gg320='true';
    const receipt=document.createElement('div');receipt.className='gg320-receipt';
    const headline=document.createElement('strong');headline.textContent='Personal scorecard saved on this device';
    const details=document.createElement('span');details.textContent='Your personal golf history, Passport and grip tracking reflect completed scorecards. Club Points require eligible, verified club activity. A personal scorecard is not an official handicap record.';
    receipt.append(headline,details);
    recap.querySelector('canvas')?.before(receipt);
    const cloud=document.createElement('button');cloud.type='button';cloud.className='gg-r16-button gg320-cloud-link';cloud.textContent='View My Golf & cloud scorecards →';
    cloud.addEventListener('click',()=>{
      recap.close();
      document.querySelector('.tabbar [data-route="/my-gallaspy"]')?.click();
      if(!document.getElementById('mySettingsPanel')?.hidden)document.getElementById('myCloseSettings')?.click();
      document.querySelector('#myDashboardNavigation [data-my-view="golf"]')?.click();
    });
    recap.append(cloud);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
