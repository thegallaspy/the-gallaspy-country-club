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

  // V3.42 D1 — Native Championship registration preparation.
  // No payment or registration request is submitted in this stage.

  function championshipRegistration() {
    open(
      'CHAMPIONSHIP I.',
      'June 21, 2027 · Greater Atlanta, Georgia'
    );

    const current = generation;

    dialog.classList.add('gg342-championship-registration');

    const summary = el('section');
    summary.className = 'gg342-entry-summary';

    for (const [label,value] of [
      ['INDIVIDUAL ENTRY','$200'],
      ['PLAYER FIELD','72'],
      ['FORMAT','18 Holes']
    ]) {
      const item=el('div');
      item.append(el('small',label),el('strong',value));
      summary.append(item);
    }

    content.append(summary);

    const playerForm=el('form');
    playerForm.className='gg342-player-form';

    playerForm.append(
      el('h3','01 / Player information'),
      el('p','Individual stroke play · Gross & Net')
    );

    const definitions=[
      ['firstName','First name','text','given-name',80],
      ['lastName','Last name','text','family-name',80],
      ['email','Email address','email','email',254],
      ['phone','Phone number','tel','tel',32],
      ['city','City','text','address-level2',100],
      ['state','State','text','address-level1',80]
    ];

    for(const [name,label,type,autocomplete,max] of definitions){
      const wrapper=el('label',label);
      const input=el('input');

      input.name=name;
      input.type=type;
      input.autocomplete=autocomplete;
      input.maxLength=max;
      input.required=true;

      wrapper.append(input);
      playerForm.append(wrapper);
    }

    const sizeLabel=el('label','Polo size');
    const size=el('select');
    size.name='shirtSize';
    size.required=true;

    for(const value of ["", "Small", "Medium", "Large", "XL", "2XL", "3XL"]){
      const option=el('option',value||'Select your size');
      option.value=value;
      size.append(option);
    }

    sizeLabel.append(size);
    playerForm.append(sizeLabel);

    const next=el('button','REVIEW YOUR ENTRY →');
    next.type='submit';

    playerForm.append(next);
    content.append(playerForm);

    const review=el('section');
    review.className='gg342-entry-review';
    review.hidden=true;
    content.append(review);

    playerForm.onsubmit=event=>{
      event.preventDefault();

      if(current!==generation||busy)return;

      const player=Object.fromEntries(new FormData(playerForm));

      for(const key of Object.keys(player)){
        player[key]=String(player[key]).trim();
      }

      if(Object.values(player).some(value=>!value)){
        status.textContent='Complete all required player information.';
        return;
      }

      status.textContent='';
      playerForm.hidden=true;
      review.hidden=false;
      review.replaceChildren();

      review.append(el('h3','02 / Review your entry'));

      const fields=[
        ['PLAYER',player.firstName+' '+player.lastName],
        ['EMAIL',player.email],
        ['PHONE',player.phone],
        ['LOCATION',player.city+', '+player.state],
        ['POLO SIZE',player.shirtSize],
        ['REGISTRATION','Individual player'],
        ['ENTRY FEE','$200.00']
      ];

      for(const [label,value] of fields){
        const row=el('div');
        row.className='gg342-entry-row';
        row.append(el('small',label),el('strong',value));
        review.append(row);
      }

      const agreements=el('section');
      agreements.className='gg342-registration-agreements';

      agreements.append(
        el('h3','03 / Tournament agreements'),
        el('p','The following official documents must be reviewed and accepted before payment.')
      );

      const agreementStatus=el('p','Loading official tournament documents…');
      agreementStatus.setAttribute('role','status');
      agreements.append(agreementStatus);

      const acceptance=new Map();
      const acknowledgmentText={"acceptedTerms": "I have read and agree to the Participant Terms & Conditions.", "acceptedRefund": "I have read and agree to the Refund & Cancellation Policy, including the April 22, 2027 refund deadline.", "acceptedWaiver": "I have read and voluntarily agree to the Liability Waiver & Assumption of Risk.", "acceptedRules": "I have read and agree to comply with the Official Tournament Rules."};
      const agreementFields=[
        'acceptedTerms',
        'acceptedRefund',
        'acceptedWaiver',
        'acceptedRules'
      ];

      let reviewedDocuments=[];
      let sandboxReady=false;
      let sandboxAttempt=null;
      let sandboxOwner=null;
      let sandboxLocked=false;
      let resetAllowed=false;
      let sandboxKey=null;

      function updateAgreementStatus(){
        const accepted=agreementFields.filter(
          key=>acceptance.get(key)===true
        ).length;

        agreementStatus.textContent=
          accepted+' of 4 required agreements acknowledged. '+
          'Payment is not enabled in this build.';
        sandboxPrepare.disabled=!sandboxReady||sandboxLocked||accepted!==4||busy;
        sandboxReset.disabled=!resetAllowed||busy;
      }

      async function loadAgreements(){
        try{
          const response=await fetch(
            './data/championship-agreements.json',
            {cache:'no-store'}
          );

          if(!response.ok)throw Error('Documents unavailable.');

          const data=await response.json();

          if(current!==generation||
             !dialog.open||
             !agreements.isConnected)return;

          if(!Array.isArray(data.documents)||
             data.documents.length!==4||
             agreementFields.some(key=>
               data.documents.filter(
                 doc=>doc.acceptanceField===key
               ).length!==1
             )){
            throw Error('Invalid tournament agreement configuration.');
          }

          for(const doc of data.documents){
            if(!Array.isArray(doc.sections)||
               !doc.sections.length||
               !/^[a-f0-9]{64}$/.test(doc.contentHash||'')){
              throw Error('Incomplete tournament agreement.');
            }
          }

          reviewedDocuments=data.documents;

          for(const doc of reviewedDocuments){
            const panel=el('section');
            panel.className='gg342-agreement-panel';

            const details=el('details');
            const heading=el('summary',doc.title);

            details.append(heading);

            details.append(el(
              'p',
              doc.lastUpdated
                ? 'Last updated: '+doc.lastUpdated
                : 'Tournament rules · Current bundled revision'
            ));

            for(const section of doc.sections){
              details.append(
                el('h4',
                  (section.number?section.number+' / ':'')+
                  section.title
                ),
                el('p',section.text)
              );
            }

            for(const notice of doc.notices||[]){
              const note=el('p',notice);
              note.className='gg342-payment-notice';
              details.append(note);
            }

            const label=el('label');
            label.className='gg342-agreement-consent';

            const checkbox=el('input');
            checkbox.type='checkbox';
            checkbox.disabled=true;

            label.append(
              checkbox,
              el('span',acknowledgmentText[doc.acceptanceField])
            );

            details.addEventListener('toggle',()=>{
              if(details.open&&!sandboxLocked)checkbox.disabled=false;
            });

            checkbox.onchange=()=>{
              if(current!==generation||sandboxLocked||
                 !agreements.isConnected)return;

              acceptance.set(
                doc.acceptanceField,
                checkbox.checked
              );

              updateAgreementStatus();
            };

            panel.append(details,label);
            agreements.append(panel);
          }

          const mediaPanel=el('section');
          mediaPanel.className='gg342-agreement-panel';

          mediaPanel.append(
            el('h4','Photography & video'),
            el('p','Optional authorization. Not required to register.')
          );

          const mediaLabel=el('label');
          mediaLabel.className='gg342-agreement-consent';

          const mediaCheckbox=el('input');
          mediaCheckbox.type='checkbox';
          mediaCheckbox.name='mediaConsent';
          mediaCheckbox.checked=false;
          mediaCheckbox.required=false;

          mediaLabel.append(
            mediaCheckbox,
            el('span',"I authorize The Gallaspy Development Group, LLC to use photographs or video of me from the event for reasonable promotional and archival purposes.")
          );

          mediaCheckbox.onchange=()=>{
            if(current!==generation||sandboxLocked||
               !agreements.isConnected)return;

            acceptance.set(
              'mediaConsent',
              mediaCheckbox.checked
            );
          };

          mediaPanel.append(mediaLabel);
          agreements.append(mediaPanel);

          if(sandboxLocked)for(const input of agreements.querySelectorAll('input'))input.disabled=true;
          updateAgreementStatus();

          agreements.append(el(
            'p',
            'These acknowledgments are for interface testing only. '+
            'No acceptance or registration has been submitted.'
          ));

        }catch(error){
          if(current!==generation||
             !agreements.isConnected)return;

          acceptance.clear();
          reviewedDocuments=[];
          agreementStatus.textContent=
            error.message||'Unable to load tournament documents.';
        }
      }

      // Load documents after the sandbox controls have been constructed.

      review.append(agreements);

      const notice=el(
        'p',
        'Native payment is not yet enabled. This entry has not been submitted, paid or reserved.'
      );
      notice.className='gg342-payment-notice';

      const edit=el('button','← EDIT PLAYER INFORMATION');
      edit.type='button';

      edit.onclick=()=>{
        if(current!==generation||busy||sandboxLocked)return;
        acceptance.clear();
        reviewedDocuments=[];
        review.replaceChildren();
        review.hidden=true;
        playerForm.hidden=false;
        status.textContent='';
        playerForm.querySelector('input')?.focus();
      };

      const pay=el('button','NATIVE PAYMENT NOT YET AVAILABLE');
      pay.type='button';
      pay.disabled=true;

      // Founder-only sandbox reservation; never sends card data.
      const sandboxPanel=el('section');
      sandboxPanel.className='gg342-agreement-panel';
      sandboxPanel.hidden=true;
      sandboxPanel.append(el('h4','FOUNDER · SANDBOX CHECKOUT'));
      const sandboxNote=el('p','Test reservation only. No charge or official entry.');
      const sandboxPrepare=el('button','RESERVE TEST ENTRY');
      sandboxPrepare.type='button';
      sandboxPrepare.disabled=true;
      const sandboxRecover=el('button','RECOVER TEST ENTRY');
      sandboxRecover.type='button';
      sandboxRecover.disabled=true;
      const sandboxReset=el('button','START NEW TEST ENTRY');
      sandboxReset.type='button';sandboxReset.disabled=true;
      sandboxPanel.append(sandboxNote,sandboxPrepare,sandboxRecover,sandboxReset);
      const endpoint='https://thegallaspy.com/api/mobile/championship/sandbox';
      const active=()=>current===generation&&dialog.open&&sandboxPanel.isConnected&&!review.hidden;
      async function sandboxRequest(method,data){
        const verified=await window.gallaspyAuth?.getUser();
        const user=verified?.data?.user;
        if(!user||verified.error||user.is_anonymous||!user.email_confirmed_at)throw Error('Verified account required.');
        if(sandboxOwner&&sandboxOwner!==user.id)throw Error('Account changed.');
        const token=await window.gallaspyAuth.getCheckoutAccessToken();
        if(!token||!active())throw Error('Session unavailable.');
        const again=await window.gallaspyAuth.getUser();
        if(again.error||again.data?.user?.id!==user.id||!active())throw Error('Account changed.');
        const response=await fetch(endpoint,{method,headers:{Authorization:'Bearer '+token,...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{}),cache:'no-store',credentials:'omit'});
        const result=await response.json();
        if(!active())throw Error('Registration closed.');
        if(result.environment!=='sandbox'||result.paymentEnabled!==false)throw Error('Sandbox response could not be verified.');
        if(!response.ok&&method==='GET')throw Error('Sandbox unavailable.');
        return {result,userId:user.id,ok:response.ok};
      }
      function showSandboxStatus(result){
        const state=result.status;
        if(result.attemptId!==sandboxAttempt)throw Error('Unexpected checkout reference.');
        resetAllowed=result.resetAllowed===true&&['expired','failed_verified'].includes(state);
        const messages={not_found:'No test entry found. Review agreements to prepare this reference.',reserved:'Test entry reserved. No payment submitted.',processing:'Test payment processing. Recover status before retrying.',payment_verified:'Test payment verified. Confirmation pending.',reconciliation_required:'Test payment requires reconciliation.',expired:'Test reservation expired.',full:'Sandbox field is full.',prepared:'Test entry prepared.',failed_verified:'Test payment failed.'};
        if(state==='not_found'){
          sandboxLocked=false;edit.disabled=false;
          for(const input of agreements.querySelectorAll('input'))input.disabled=input.name!=='mediaConsent'&&!input.closest('section')?.querySelector('details')?.open;
        }else{
          sandboxLocked=true;edit.disabled=true;
          for(const input of agreements.querySelectorAll('input'))input.disabled=true;
        }
        notice.textContent='Native payment is disabled. Sandbox activity is not an official entry.';
        sandboxNote.textContent=state==='sandbox_confirmed'&&typeof result.confirmationNumber==='string'&&result.confirmationNumber.startsWith('TEST-GI-')?'Sandbox confirmation: '+result.confirmationNumber:(messages[state]||'Test status unavailable. Recover the original attempt.');
      }
      async function runSandbox(action){
        if(!active()||busy||!sandboxReady)return;
        if(action==='prepare'&&agreementFields.some(key=>acceptance.get(key)!==true))return;
        if(!sandboxAttempt)return;
        busy=true;
        sandboxLocked=true;
        resetAllowed=false;
        edit.disabled=true;
        sandboxPrepare.disabled=true;
        sandboxRecover.disabled=true;
        for(const input of agreements.querySelectorAll('input'))input.disabled=true;
        sandboxNote.textContent='Checking sandbox transaction…';
        try{
          const data=action==='status'?{action,attemptId:sandboxAttempt}:{action,attemptId:sandboxAttempt,shirtSize:player.shirtSize,acceptances:Object.fromEntries(acceptance),documentHashes:Object.fromEntries(reviewedDocuments.map(doc=>[doc.id,doc.contentHash])),mediaConsent:acceptance.get('mediaConsent')===true};
          const {result}=await sandboxRequest('POST',data);
          if(active())showSandboxStatus(result);
        }catch{
          if(active())sandboxNote.textContent='Test outcome unavailable. Recover the original reference before retrying.';
        }finally{
          if(active()){busy=false;sandboxRecover.disabled=false;updateAgreementStatus();}
        }
      }
      sandboxPrepare.onclick=()=>void runSandbox('prepare');
      sandboxRecover.onclick=()=>void runSandbox('status');
      sandboxReset.onclick=async()=>{
        if(!active()||busy||!resetAllowed||!sandboxKey)return;
        busy=true;sandboxReset.disabled=true;sandboxRecover.disabled=true;
        try{
          const {result}=await sandboxRequest('POST',{action:'status',attemptId:sandboxAttempt});
          if(!active()||result.attemptId!==sandboxAttempt||result.resetAllowed!==true||!['expired','failed_verified'].includes(result.status))throw Error('Reset not authorized.');
          const nextId=globalThis.crypto.randomUUID();
          await window.Capacitor.Plugins.Preferences.set({key:sandboxKey,value:nextId});
          if(!active())return;
          sandboxAttempt=nextId;resetAllowed=false;sandboxLocked=false;edit.disabled=false;
          acceptance.clear();
          for(const input of agreements.querySelectorAll('input')){input.checked=false;input.disabled=input.name!=='mediaConsent'&&!input.closest('section')?.querySelector('details')?.open;}
          sandboxNote.textContent='New test reference created. Review and accept the agreements again.';
        }catch{if(active()){resetAllowed=false;sandboxNote.textContent='Unable to reset safely. Recover the original test entry.';}}
        finally{if(active()){busy=false;sandboxRecover.disabled=false;updateAgreementStatus();}}
      };
      async function checkSandbox(){
        try{
          const {result,userId}=await sandboxRequest('GET');
          if(!active()||result.readiness!=='database_reachable'||result.amountCents!==20000||result.currency!=='USD')return;
          sandboxOwner=userId;
          const preferences=window.Capacitor?.Plugins?.Preferences;
          if(!preferences||!globalThis.crypto?.randomUUID)return;
          const key='gallaspy-championship-sandbox-attempt-v1:'+userId;
          sandboxKey=key;
          const saved=await preferences.get({key});
          if(!active())return;
          const valid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
          if(saved.value&&!valid.test(saved.value))return;
          sandboxAttempt=saved.value||globalThis.crypto.randomUUID();
          if(!saved.value)await preferences.set({key,value:sandboxAttempt});
          if(!active())return;
          sandboxReady=true;
          sandboxPanel.hidden=false;
          sandboxRecover.disabled=false;
          if(saved.value)await runSandbox('status');
          if(active())updateAgreementStatus();
        }catch{/* Public registration remains available. */}
      }

      // Preserve the existing working registration option
      // until native transaction processing is verified.
      const existing=el('button','USE EXISTING SECURE REGISTRATION');
      existing.type='button';

      existing.onclick=async()=>{
        if(busy||current!==generation)return;

        busy=true;
        existing.disabled=true;

        try{
          const url='https://thegallaspy.com/invitational/checkout';

          if(window.Capacitor?.isNativePlatform?.()){
            const browser=window.Capacitor?.Plugins?.Browser;

            if(!browser?.open)throw Error('Secure checkout unavailable.');

            await browser.open({url});
          }else{
            window.location.assign(url);
          }

          if(current===generation)status.textContent='Complete your registration in the existing secure checkout.';
        }catch{
          if(current===generation)status.textContent='Unable to open secure registration.';
        }finally{
          if(current===generation){busy=false;existing.disabled=false;}
        }
      };

      review.append(notice,sandboxPanel,edit,pay,existing);
      void loadAgreements();
      void checkSandbox();
      dialog.scrollTop=0;
    };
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
    info('Not yet available in the app','This feature requires an in-app connection before it can be opened.',[]);
  };
})();
