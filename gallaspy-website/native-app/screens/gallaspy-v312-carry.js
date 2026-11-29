/* V3.12 — account-partitioned, device-local carry profile. */
(() => {
  'use strict';
  const clubs=['DR','3W','5I','6I','7I','8I','9I','PW','56°','PT'];
  const prefix='gg-v312-carry:', claim='gg-v312-legacy-claimed';
  const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d;}catch{return d;}};
  const valid=n=>Number.isInteger(n)&&n>=1&&n<=400;
  const clean=b=>Object.fromEntries(clubs.filter(c=>valid(b?.[c])).map(c=>[c,b[c]]));
  let owner=null, generation=0;
  const notify=()=>window.dispatchEvent(new Event('gallaspy:practice-changed'));
  function subject(token){try{const p=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));return typeof p.sub==='string'&&/^[a-f0-9-]{36}$/i.test(p.sub)&&p.exp>Date.now()/1000?p.sub:null;}catch{return null;}}
  async function refresh(){const g=++generation;let next=null;try{next=subject(await window.gallaspyAuth?.getCheckoutAccessToken?.());}catch{}if(g!==generation)return null;if(owner!==next){owner=next;notify();}return owner;}
  const empty=()=>({bag:{},sessions:[],sources:{},imported:false});
  function state(){if(!owner)return empty();const x=read(prefix+owner,null);return x&&typeof x==='object'&&!Array.isArray(x)?{bag:clean(x.bag),sessions:Array.isArray(x.sessions)?x.sessions:[],sources:x.sources||{},imported:x.imported===true}:empty();}
  function write(x){if(!owner)throw Error('Sign in to save your carry profile.');localStorage.setItem(prefix+owner,JSON.stringify(x));notify();}
  async function authorized(expected){const current=await refresh();if(!current||current!==expected)throw Error('Account changed or unavailable. Reopen this screen.');}
  const api={refresh,owner:()=>owner,bag:()=>state().bag,sessions:()=>state().sessions,source:c=>state().sources[c]||'Manual',legacyAvailable:()=>!!owner&&!state().imported&&!localStorage.getItem(claim)&&Object.keys(clean(read('gg-r16-bag',{}))).length>0,
    async fillMissing(expected,values){await authorized(expected);const x=state();for(const [c,n] of Object.entries(values)){if(!clubs.includes(c)||!valid(n))throw Error('Enter valid carries from 1 to 400 yards.');if(!x.bag[c]){x.bag[c]=n;x.sources[c]='Manual';}}write(x);},
    async set(expected,c,n){await authorized(expected);if(!clubs.includes(c)||n!==null&&!valid(n))throw Error('Enter a valid carry.');const x=state();if(n===null){delete x.bag[c];delete x.sources[c];}else{x.bag[c]=n;x.sources[c]='Manual';}write(x);},
    async session(expected,c,samples,data){await authorized(expected);if(!clubs.includes(c)||!valid(data.carry)||samples.length<5||samples.length>10)throw Error('Invalid practice session.');const x=state();x.bag[c]=data.carry;x.sources[c]='Measured';x.sessions.push({club:c,date:new Date().toISOString(),samples:[...samples],...data});write(x);},
    async importLegacy(expected){await authorized(expected);if(!api.legacyAvailable())throw Error('No unclaimed legacy carries.');const x=state();const old=clean(read('gg-r16-bag',{}));for(const c of clubs)if(old[c]&&!x.bag[c]){x.bag[c]=old[c];x.sources[c]='Imported';}x.imported=true;localStorage.setItem(claim,owner);try{write(x);}catch(e){localStorage.removeItem(claim);throw e;}}
  };
  window.gallaspyCarry=api;
  window.addEventListener('gallaspy:auth-changed',()=>{generation++;owner=null;notify();void refresh();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
  void refresh();
})();
