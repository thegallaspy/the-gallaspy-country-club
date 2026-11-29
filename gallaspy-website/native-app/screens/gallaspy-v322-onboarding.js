/* V3.22: optional account-scoped golf setup. Local preferences only. */
(() => {
  'use strict';
  const identity=document.getElementById('myPlayerIdentity');
  if(!identity)return;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b;};
  const card=el('section',null,'gg322-setup');card.hidden=true;
  const title=el('h3','Make it your game.'),summary=el('p','Set your home course and carry distances.');
  const open=button('Set up your game →',show);card.append(el('small','PLAYER HQ / PERSONAL SETUP'),title,summary,open);identity.after(card);
  const dialog=el('dialog',null,'gg322-dialog');dialog.setAttribute('aria-label','Personal golf setup');document.body.append(dialog);
  const form=el('form'),status=el('p');status.setAttribute('role','status');
  const field=(label,type,max)=>{const l=el('label',label),i=el('input');i.type=type;if(type==='text')i.maxLength=max;else{i.max=max;i.step='1';i.min='1';i.inputMode='numeric';}l.append(i);form.append(l);return i;};
  const course=field('Home course (optional)','text',100),handicap=field('Estimated handicap (optional)','number',54);handicap.min='-10';handicap.step='0.1';handicap.inputMode='decimal';
  const carries=Object.fromEntries([['DR','Driver carry (yards)'],['7I','7 iron carry (yards)'],['PW','Pitching wedge carry (yards)']].map(([key,label])=>[key,field(label,'number',400)]));
  const save=el('button','Save personal setup');save.type='submit';
  const skip=button('Not now',()=>dialog.close());
  form.append(el('p','Existing My Bag distances are preserved. These estimates are personal, not an official Handicap Index.'),save,skip,status);
  dialog.append(el('small','YOUR GAME / YOUR WAY'),el('h2','Make it your game.'),form);
  let owner=null,epoch=0,busy=false;
  const key=id=>'gg-v322-setup:'+id;
  const read=id=>{try{return JSON.parse(localStorage.getItem(key(id))||'{}')||{};}catch{return {};}};
  async function account(){const r=await window.gallaspyAuth?.getUser?.();return !r?.error&&typeof r?.data?.user?.id==='string'?r.data.user.id:null;}
  const settings=document.getElementById('mySettingsPanel');
  function paint(){card.hidden=!owner||identity.hidden||(settings&&!settings.hidden);if(!owner)return;const s=read(owner);title.textContent=s.completed?'Your personal setup.':'Make it your game.';summary.textContent=s.completed?[s.course||'Home course not set',s.handicap==null?'Handicap estimate not set':'Estimated handicap: '+s.handicap].join(' · '):'Set your home course, estimated handicap and three club carries.';open.textContent=s.completed?'Edit personal setup →':'Set up your game →';}
  const observer=new MutationObserver(paint);observer.observe(identity,{attributes:true,attributeFilter:['hidden']});if(settings)observer.observe(settings,{attributes:true,attributeFilter:['hidden']});
  async function refresh(){const rev=++epoch;owner=null;card.hidden=true;if(dialog.open)dialog.close();try{const id=await account();if(rev!==epoch)return;owner=id;paint();}catch{}}
  async function show(){if(!owner||busy)return;const id=owner,rev=epoch;try{if(await account()!==id||rev!==epoch)return;const carry=window.gallaspyCarry;await carry?.refresh();if(rev!==epoch||owner!==id)return;const s=read(id),bag=carry?.owner()===id?carry.bag():{};course.value=s.course||'';handicap.value=s.handicap??'';for(const [c,i] of Object.entries(carries)){i.value=bag[c]??'';i.disabled=Boolean(bag[c])||!carry||carry.owner()!==id;}status.textContent='';dialog.showModal();}catch{}}
  form.onsubmit=async e=>{e.preventDefault();if(busy||!owner||!form.reportValidity())return;const id=owner,rev=epoch;busy=true;save.disabled=true;skip.disabled=true;try{if(await account()!==id||rev!==epoch)throw Error('Account changed. Reopen setup.');const values={};for(const [c,i] of Object.entries(carries))if(!i.disabled&&i.value!=='')values[c]=Number(i.value);if(Object.keys(values).length)await window.gallaspyCarry.fillMissing(id,values);if(rev!==epoch||owner!==id)throw Error('Account changed.');localStorage.setItem(key(id),JSON.stringify({completed:true,course:course.value.trim(),handicap:handicap.value===''?null:Number(handicap.value)}));paint();dialog.close();}catch(err){if(rev===epoch)status.textContent=err.message||'Unable to save setup.';}finally{busy=false;save.disabled=false;skip.disabled=false;}};
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  window.addEventListener('gallaspy:auth-changed',()=>void refresh());
  void refresh();
})();
