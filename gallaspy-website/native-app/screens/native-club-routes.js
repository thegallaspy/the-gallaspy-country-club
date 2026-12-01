(() => {
  'use strict';
  const dialog=document.createElement('dialog');
  dialog.className='native-club-route';
  dialog.setAttribute('aria-labelledby','nativeClubRouteTitle');
  dialog.innerHTML='<button type="button" class="native-route-back">← Back</button><h2 id="nativeClubRouteTitle"></h2><p class="native-route-description"></p><div class="native-route-content"></div><p role="status" aria-live="polite"></p>';
  document.body.append(dialog);
  const title=dialog.querySelector('h2'),description=dialog.querySelector('.native-route-description'),content=dialog.querySelector('.native-route-content'),status=dialog.querySelector('[role=status]');
  let generation=0,busy=false;
  const el=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
  function close(){if(!busy)dialog.close();}
  dialog.querySelector('.native-route-back').onclick=close;
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  dialog.addEventListener('close',()=>{generation++;busy=false;content.replaceChildren();});
  function open(name,detail){dialog.classList.remove('gg342-championship-registration');generation++;title.textContent=name;description.textContent=detail;status.textContent='';content.replaceChildren();if(!dialog.open)dialog.showModal();dialog.scrollTop=0;}
  window.addEventListener('gallaspy:auth-changed',()=>{
    if(dialog.classList.contains('gg342-championship-registration')){
      generation++;
      busy=false;
      if(dialog.open)dialog.close();
      content.replaceChildren();
      status.textContent='';
    }
  });
  function info(name,detail,lines){open(name,detail);for(const line of lines)content.append(el('p',line));}
  async function post(path,data){
    const url='https://thegallaspy.com'+path;
    const http=window.Capacitor?.Plugins?.CapacitorHttp;
    if(window.Capacitor?.isNativePlatform?.()&&http?.post){const response=await http.post({url,headers:{'Content-Type':'application/json'},data});return {ok:response.status>=200&&response.status<300,data:typeof response.data==='string'?JSON.parse(response.data):response.data};}
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),credentials:'omit'});return {ok:response.ok,data:await response.json()};
  }
  const field=(name,label,type='text',required=true,max=160)=>({name,label,type,required,max});
  function form(name,detail,endpoint,fields,extra={},consent=false){
    open(name,detail);const current=generation;const form=el('form');let completed=false;const key=globalThis.crypto?.randomUUID?.();
    for(const f of fields){const label=el('label',f.label);
      if (consent && f.required) {
        const required = el('span', ' · Required');
        required.className = 'native-route-required';
        required.setAttribute('aria-hidden', 'true');
        label.append(required);
      }
      const input=el(f.type==='textarea'?'textarea':Array.isArray(f.type)?'select':'input');input.name=f.name;input.required=f.required;input.maxLength=f.max;if(Array.isArray(f.type)){for(const [value,label] of f.type){const option=el('option',label);option.value=value;input.append(option);}}else if(f.type!=='textarea')input.type=f.type;label.append(input);form.append(label);}
    if(consent){const label=el('label','I agree to be contacted about this inquiry.');const input=el('input');input.type='checkbox';input.name='contactConsent';input.required=true;label.className='native-route-consent';label.prepend(input);form.append(label);}
    const submit=el('button','Submit');submit.type='submit';form.append(submit);content.append(form);
    form.onsubmit=async e=>{e.preventDefault();if(busy||completed)return;busy=true;submit.disabled=true;status.textContent='Submitting…';try{const data=Object.fromEntries(new FormData(form));if(consent){if(!key)throw Error('Unable to create a secure reference.');data.submissionKey=key;data.contactConsent=true;}const result=await post(endpoint,{...data,...extra});if(current!==generation)return;if(!result.ok||result.data?.success!==true)throw Error(result.data?.error||'Submission was not confirmed.');completed=true;form.replaceChildren();status.textContent=result.data.message||'Your submission has been received.';}catch(error){if(current===generation)status.textContent=(error.message||'Unable to submit')+'. If the request may have reached us, contact the club before retrying.';}finally{if(current===generation){busy=false;submit.disabled=completed;}}};
  }
  const contactFields=[field('name','Full name'),field('email','Email','email',true,254),field('phone','Phone','tel',false,32),field('message','Message','textarea',true,3000)];
  function contact(interest){form(interest,'Send your inquiry directly to The Gallaspy Golf Club.','/api/contact',contactFields,{interest});}
  function sponsor(vendor){const packages=[['presenting','Presenting'],['championship','Championship'],['official_event','Official event'],['hole','Hole'],['junior_falcon','Junior Falcon'],['custom','Custom']];form(vendor?'Become a vendor':'Become a sponsor','Championship I & Summer Festival · June 21, 2027 · Metro Atlanta. Inquiries are subject to approval.','/api/invitational/sponsors',[field('companyName','Business name'),field('contactName','Contact name'),field('email','Email','email',true,254),field('phone','Phone','tel',true,32),field('website','Website','url',false,300),field('industry','Industry','text',true,100),...(vendor?[]:[field('sponsorshipInterest','Sponsorship interest',packages)]),field('estimatedBudget','Estimated budget','text',true,100),field('partnershipType','Partnership type','text',true,100),field('proposedActivation','Proposed activation','textarea',false,1500),field('message','Additional information','textarea',false,3000),field('preferredContactMethod','Contact preference',[['email','Email'],['phone','Phone']])],vendor?{sponsorshipInterest:'marketplace_vendor'}:{},true);}
  function round(id){form('Register for a Gallaspy Round','Submit your registration for the selected round. Green fees are separate. Registration is subject to availability.','/api/rounds/register',[field('firstName','First name'),field('lastName','Last name'),field('email','Email','email',true,254),field('phone','Phone','tel',true,32),field('city','City','text',false),field('state','State','text',false),field('ghinNumber','GHIN number','text',false),field('handicapIndex','Handicap index','text',false),field('notes','Notes','textarea',false,1500)],{eventId:id});}

  // Public registration uses the existing authoritative secure checkout.
  // Native sandbox experiments are not exposed in the public app.
  function championshipRegistration() {
    open('CHAMPIONSHIP I.','June 21, 2027 · Greater Atlanta, Georgia');
    const current=generation;
    dialog.classList.add('gg342-championship-registration');
    const summary=el('section');
    summary.className='gg342-entry-summary';
    for(const [label,value] of [['INDIVIDUAL ENTRY','$200'],['PLAYER FIELD','72'],['FORMAT','18 Holes']]){
      const item=el('div');item.append(el('small',label),el('strong',value));summary.append(item);
    }
    content.append(summary,el('h3','Register for the Championship'),el('p','Individual stroke play · Gross & Net. Complete your player information, review the official tournament agreements and pay securely to confirm your entry.'));
    const button=el('button','CONTINUE TO SECURE REGISTRATION →');
    button.type='button';
    button.onclick=async()=>{
      if(busy||current!==generation)return;
      busy=true;button.disabled=true;
      try{
        const url='https://thegallaspy.com/invitational/checkout';
        if(window.Capacitor?.isNativePlatform?.()){
          const browser=window.Capacitor?.Plugins?.Browser;
          if(!browser?.open)throw Error('Secure checkout could not be opened.');
          await browser.open({url});
        }else window.location.assign(url);
        if(current===generation)status.textContent='Complete your entry in secure registration. Your confirmation is issued after payment verification.';
      }catch{
        if(current===generation)status.textContent='Unable to open registration. Check your connection and try again.';
      }finally{
        if(current===generation){busy=false;button.disabled=false;}
      }
    };
    content.append(button);
  }

  window.openClubRoute=function(route){
    if(busy)return;
    let url;try{url=new URL(route,'https://thegallaspy.com');if(url.origin!=='https://thegallaspy.com')throw Error();}catch{info('Unavailable','This destination cannot be opened in the app.',[]);return;}
    const p=url.pathname;
    // Native-first routing: these destinations already have native screens.
    // Keep remote requests limited to the APIs used by those screens.
    if(p==='/'||p==='/clubhouse'||p==='/club')return window.showNativeScreen?.('home');
    if(p==='/play')return window.showNativeScreen?.('play');
    if(p==='/rounds')return window.openGallaspyPlayFeature?.('playClubRounds');
    if(p==='/shop'||p==='/apparel')return window.showNativeScreen?.('shop');
    if(p==='/my-gallaspy')return window.showNativeScreen?.('my-gallaspy');
    if(p==='/community'||p==='/club/clubhouse')return window.showNativeScreen?.('community');
    if(p==='/events'||p==='/the-gallaspy')return window.openGallaspyEventHub?.('annuals');
    if(p==='/rounds/register'&&url.searchParams.get('round'))return round(url.searchParams.get('round'));
    if(p==='/invitational/sponsors')return sponsor(url.hash==='#vendor-application');
    if(p==='/calendar')return window.openGallaspyPlayFeature?.('playGolfCalendar');
    if(p==='/gallaspy-cup')return window.openGallaspyEventHub?.('cup');
    if(p==='/night-at-the-nest')return url.hash?contact('Night at the Nest inquiry'):window.openGallaspyEventHub?.('gala');
    if(p==='/contact'){
      const cupInterests={ 'cup-registration':'Gallaspy Cup registration interest', 'cup-sponsorship':'Gallaspy Cup sponsorship inquiry', 'cup-vendor':'Gallaspy Cup vendor inquiry' };
      const interest=url.searchParams.get('interest');
      return contact(Object.prototype.hasOwnProperty.call(cupInterests,interest)?cupInterests[interest]:'General club inquiry');
    }
    if(p==='/invitational/schedule')return info('Championship schedule','June 21, 2027 · Metro Atlanta · Tentative tournament-day schedule',['8:00–9:30 AM · Arrival, registration and practice','9:30 AM · Player meeting','9:45 AM · Report to starting holes','10:00 AM · Shotgun start','2:30–3:00 PM · Expected finish','Approximately 3:15 PM · Playoff if required','3:30–4:30 PM · Reception, scoring and awards']);
    if(p==='/invitational/rules')return info('Competition format','Summary · final tournament instructions will be provided by the committee.',['72 players · 18-hole individual stroke play','Gross championship: lowest actual score wins.','Net championship: eligible players with a recognized handicap; separate standings.','Gross tie: sudden-death playoff. Net tie: committee scorecard playoff.']);
    if(p==='/invitational/faq')return info('Championship FAQ','June 21, 2027 · Metro Atlanta',['Format: 18-hole individual stroke play.','Host course and final event information will be announced when confirmed.','For other questions, use the club inquiry form.']);
    if(p==='/my-gallaspy/benefits'){window.showNativeScreen?.('my-gallaspy');window.gallaspyMyDashboard?.showView('membership');return;}
    if(p==='/membership'||p==='/membership/checkout'){
      open('Standard Membership','Choose your membership plan. Official membership requires verified payment.');
      for(const [plan,label,detail] of [['monthly','Monthly · $350 initial payment','$250 initiation fee plus $100 first month; $100 monthly thereafter.'],['annual','Annual · $1,000','$1,000 annual prepaid; initiation fee waived.']]){
        content.append(el('p',detail));
        const button=el('button',label);button.type='button';
        button.onclick=async()=>{if(busy)return;busy=true;button.disabled=true;status.textContent='Opening secure membership checkout…';try{
          const destination='https://thegallaspy.com/membership/checkout?plan='+plan;
          if(window.Capacitor?.isNativePlatform?.()){
            const browser=window.Capacitor?.Plugins?.Browser;if(!browser?.open)throw Error('Secure checkout could not be opened.');
            await browser.open({url:destination});
          }else window.location.assign(destination);
          status.textContent='Complete enrollment in the secure checkout. Sign in using your My Gallaspy account if requested.';
        }catch(e){status.textContent=e.message||'Unable to open checkout.';}finally{busy=false;button.disabled=false;}};
        content.append(button);
      }
      return;
    }
    if (
      p === '/invitational/register' ||
      p === '/invitational/checkout'
    ) return championshipRegistration();
    if(p.startsWith('/apparel/')){window.showNativeScreen?.('shop');return;}
    info('Club assistance','For assistance with this destination, contact The Gallaspy Golf Club.',[]);
    const help=el('button','CONTACT THE CLUB');help.type='button';help.onclick=()=>contact('General club inquiry');content.append(help);
  };
})();
