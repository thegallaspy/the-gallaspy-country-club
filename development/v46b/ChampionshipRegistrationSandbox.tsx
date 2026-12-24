import React,{useEffect,useRef,useState} from 'react';
import {Alert,Platform,Pressable,Text,TextInput,View,StyleSheet} from 'react-native';
import {useTheme} from '../../theme/ThemeContext';
import {typography} from '../../theme/tokens';
import {callBridge as requestBridge,parseConnection,verifyQuote,verifySession,verifyState,verifyPasses,
  type Connection,type TestSession,type PurchaseState,type TestPass,type Division} from './championshipSandboxClient';

import {createCheckoutCollector} from './nativeCheckoutCore';

const expectedOrigin=process.env.EXPO_PUBLIC_GALLASPY_V46B_HTTPS_ORIGIN;
const sandboxApplicationId=process.env.EXPO_PUBLIC_SQUARE_SANDBOX_APPLICATION_ID;
const checkoutFlag=process.env.EXPO_PUBLIC_GALLASPY_V46B_CHECKOUT==='true';
const sdkReady=typeof sandboxApplicationId==='string'&&/^sandbox-sq0idb-[A-Za-z0-9_-]+$/.test(sandboxApplicationId);
const collectCard=createCheckoutCollector();
const callBridge=(connection:Connection,action:Parameters<typeof requestBridge>[1],slot:number,body:object={})=>
  requestBridge(connection,action,slot,body,expectedOrigin);

export const championshipSandboxEnabled=__DEV__&&Platform.OS==='ios'&&
  process.env.EXPO_PUBLIC_GALLASPY_V46_ENABLED==='true';

const empty:PurchaseState={purchase:null,pendingReservation:false};
const dollars=(cents:number)=>'$'+(cents/100).toFixed(2);

export function ChampionshipRegistrationSandbox(){
  const {colors:c}=useTheme();
  const [origin,setOrigin]=useState(expectedOrigin??'');
  const [pair,setPair]=useState('');
  const [connection,setConnection]=useState<Connection|null>(null);
  const [session,setSession]=useState<TestSession|null>(null);
  const [slot,setSlot]=useState(1);
  const [quantity,setQuantity]=useState(1);
  const [divisions,setDivisions]=useState<Record<number,Division>>({});
  const [accepted,setAccepted]=useState(false);
  const [purchase,setPurchase]=useState<PurchaseState>(empty);
  const [passes,setPasses]=useState<TestPass[]|null>(null);
  const [checked,setChecked]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const inFlight=useRef(false);
  const mounted=useRef(true);
  const attempted=useRef(new Set<string>());
  const [claimId,setClaimId]=useState<string|null>(null);
  const [claimAccepted,setClaimAccepted]=useState(false);
  const [mediaConsent,setMediaConsent]=useState(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const secureCheckout=!!(checkoutFlag&&connection?.secure&&session?.checkout&&sdkReady&&session.applicationId===sandboxApplicationId);
  if(!championshipSandboxEnabled)return null;

  const title=[typography.display,{color:c.text,fontSize:25,lineHeight:32}];
  const text={color:c.text,fontSize:15,lineHeight:22};
  const muted={color:c.muted,fontSize:13,lineHeight:20};
  const eyebrow=[typography.micro,{color:c.accentText,fontSize:10,letterSpacing:1}];
  const rule=<View style={{height:StyleSheet.hairlineWidth,backgroundColor:c.rim}}/>;

  function button(label:string,action:()=>void,disabled=false,primary=false){
    const off=busy||disabled;
    return <Pressable accessibilityRole="button" accessibilityState={{disabled:off,busy}}
      disabled={off} onPress={action} style={[styles.button,{borderColor:c.rim,
        backgroundColor:primary?c.accentText:'transparent',opacity:off?0.45:1}]}>
      <Text style={{fontWeight:'700',color:primary?'#102219':c.text,fontSize:15}}>{label}</Text>
    </Pressable>;
  }
  async function run(action:()=>Promise<void>){
    if(inFlight.current)return;
    inFlight.current=true;setBusy(true);setMessage('');
    try{await action();}
    catch(error){setMessage(error instanceof Error?error.message:'The local test request failed.');}
    finally{inFlight.current=false;setBusy(false);}
  }
  async function loadIdentity(config:Connection,identity:number){
    const state=verifyState(await callBridge(config,'state',identity));
    const claimable=verifyPasses(await callBridge(config,'claimable',identity));
    setPurchase(state);setPasses(claimable);setChecked(true);
  }
  function connect(){
    void run(async()=>{
      const config=parseConnection(origin,pair,expectedOrigin);
      const connected=verifySession(await callBridge(config,'bootstrap',1));
      if(config.secure!==true&&connected.checkout)throw new Error('Checkout is prohibited on the HTTP bridge.');
      setChecked(false);
      await loadIdentity(config,1);
      setSession(connected);setConnection(config);setPair('');setSlot(1);setAccepted(false);
      setMessage('Connected to the isolated championship test environment.');
    });
  }
  function selectIdentity(identity:number){
    if(!connection||identity===slot)return;
    void run(async()=>{
      setChecked(false);setPasses(null);setPurchase(empty);setSlot(identity);setQuantity(1);setAccepted(false);setClaimId(null);setClaimAccepted(false);setMediaConsent(false);
      await loadIdentity(connection,identity);
    });
  }
  function refresh(){
    if(!connection||!session)return;
    void run(async()=>{
      setChecked(false);
      const quote=verifyQuote(await callBridge(connection,'quote',slot));
      setSession({...session,quote});
      await loadIdentity(connection,slot);
      setMessage('Server quote and reservation status refreshed.');
    });
  }
  const roster=session?[...session.profiles.filter(p=>p.slot===slot),...session.profiles.filter(p=>p.slot!==slot)].slice(0,quantity):[];
  function reserve(){
    if(!connection||!session||!checked||!accepted||purchase.purchase||purchase.pendingReservation)return;
    void run(async()=>{
      setChecked(false); // never allow a second fresh reservation after an ambiguous result
      const state=verifyState(await callBridge(connection,'reserve',slot,{
        players:roster.map(p=>({slot:p.slot,division:divisions[p.slot]??'mens'})),
        expectedPricePerPlayerCents:session.quote.pricePerPlayerCents,
        acceptedPurchasePolicies:true
      }));
      setPurchase(state);
      // Refresh after holding seats so the display does not advertise stale availability.
      const refreshed=verifyQuote(await callBridge(connection,'quote',slot));
      setSession({...session,quote:refreshed});
      setChecked(true);setMessage('Reservation checked. Payment has not been submitted.');
    });
  }
  function resume(){
    if(!connection||!purchase.pendingReservation||!checked)return;
    void run(async()=>{
      setChecked(false);
      setPurchase(verifyState(await callBridge(connection,'resume',slot)));
      setChecked(true);
    });
  }

  async function loadSdk(){
    const {SQIPCore,SQIPCardEntry}=await import('react-native-square-in-app-payments');
    return {
      initialize:async (id:string)=>SQIPCore.setSquareApplicationId(id),
      start:async (onNonce:(details:unknown)=>void,onCancel:()=>void)=>
        SQIPCardEntry.startCardEntryFlow({collectPostalCode:true},onNonce,onCancel),
      complete:async (onClosed:()=>void)=>SQIPCardEntry.completeCardEntry(onClosed),
    };
  }
  function openCard(submitPayment:boolean){
    const op=purchase.purchase;
    if(!connection||!sdkReady||!checkoutFlag||!checked||!op||op.state!=='reserved'||Date.parse(op.expiresAt)<=Date.now())return;
    if(submitPayment&&(!secureCheckout||purchase.paymentAttempted||attempted.current.has(op.operationId)))return;
    Alert.alert(submitPayment?'Confirm sandbox checkout':'Test Square card entry',
      submitPayment?dollars(op.totalAmountCents)+' USD · '+op.quantity+' test golfers. Use only a Square sandbox test card. No real money.':
      'Use only a Square sandbox test card. The generated token will be discarded, not submitted.',[
      {text:'Cancel',style:'cancel'},
      {text:submitPayment?'Continue to test card':'Open card entry',onPress:()=>{
        if(!mounted.current)return;
        void run(async()=>{
          const current=verifyState(await callBridge(connection,'state',slot));
          setPurchase(current);
          if(current.purchase?.operationId!==op.operationId||current.purchase.state!=='reserved'||
             current.purchase.totalAmountCents!==op.totalAmountCents||Date.parse(current.purchase.expiresAt)<=Date.now()||
             (submitPayment&&(current.paymentAttempted||attempted.current.has(op.operationId))))throw new Error('Check the reservation before opening card entry.');
          const outcome=await collectCard({dev:__DEV__,platform:Platform.OS,applicationId:sandboxApplicationId,flag:checkoutFlag,loadSdk,
            ...(submitPayment?{submit:async (nonce:string)=>{
              if(!mounted.current)throw new Error('Checkout closed');
              attempted.current.add(op.operationId);
              setChecked(false);
              // Pay only against the same secure origin, owner and server-confirmed amount.
              const result=verifyState(await callBridge(connection,'pay',slot,{operationId:op.operationId,
                expectedAmountCents:op.totalAmountCents,sourceId:nonce}));
              if(result.purchase?.operationId!==op.operationId||result.purchase.totalAmountCents!==op.totalAmountCents)
                throw new Error('Payment result not confirmed');
              setPurchase(result);
              await loadIdentity(connection,slot);
            }}:{})});
          if(outcome==='submitted')setMessage('Server payment status checked. Only a confirmed purchase issues passes.');
          else if(outcome==='tokenized')setMessage('Sandbox token generated and discarded. No payment was submitted.');
          else if(outcome==='canceled')setMessage('Card entry canceled. No payment was submitted.');
          else {
            setChecked(false);
            setMessage('Card entry or payment could not be confirmed. Refresh status. Do not submit another payment for an unresolved purchase.');
          }
        });
      }}
    ]);
  }
  function claim(){
    if(!secureCheckout||!connection||!checked||!claimId||!claimAccepted||!passes?.some(p=>p.credentialId===claimId&&!p.claimed))return;
    void run(async()=>{
      setChecked(false);setPasses(null);
      const next=verifyPasses(await callBridge(connection,'claim',slot,{credentialId:claimId,acceptedPlayerPolicies:true,mediaConsent}));
      if(!next.some(p=>p.credentialId===claimId&&p.claimed))throw new Error('Pass claim not confirmed. Refresh server status.');
      setPasses(next);setChecked(true);setClaimId(null);setClaimAccepted(false);setMediaConsent(false);
      setMessage('Your individual championship test pass was claimed.');
    });
  }
  return <View style={styles.root}>
    {rule}
    <Text style={eyebrow}>DEVELOPMENT · CHAMPIONSHIP SANDBOX</Text>
    <Text style={title}>Championship entry</Text>
    <Text style={muted}>Test identities and synthetic policies only. No real cards, personal information or live payments.</Text>
    {!connection||!session ? <>
      <Text style={text}>Connect to your Mac</Text>
      <TextInput accessibilityLabel="Private test URL" placeholder={expectedOrigin??"http://192.168.x.x:8091"}
        placeholderTextColor={c.muted} autoCapitalize="none" autoCorrect={false} keyboardType="url"
        editable={!busy} value={origin} onChangeText={setOrigin} style={[styles.input,{color:c.text,borderColor:c.rim}]}/>
      <TextInput accessibilityLabel="Private pairing code" placeholder="Pairing code" placeholderTextColor={c.muted}
        secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!busy} value={pair} onChangeText={setPair}
        style={[styles.input,{color:c.text,borderColor:c.rim}]}/>
      {button('Connect test session',connect,!origin||!pair,true)}
    </>:<>
      <Text style={eyebrow}>TEST IDENTITY</Text>
      <View style={styles.row}>
      {session.profiles.map(p=><Pressable key={p.slot} accessibilityRole="button"
        accessibilityState={{selected:slot===p.slot,disabled:busy}} disabled={busy}
        onPress={()=>selectIdentity(p.slot)} style={[styles.pill,{borderColor:slot===p.slot?c.accentText:c.rim}]}>
        <Text style={{color:slot===p.slot?c.accentText:c.text,fontWeight:'700'}}>Golfer {p.slot}</Text>
      </Pressable>)}
      </View>
      <Text style={muted}>{session.profiles.find(p=>p.slot===slot)?.email}</Text>
      {rule}
      <Text style={eyebrow}>SERVER QUOTE · PER GOLFER</Text>
      <Text style={[typography.display,{color:c.accentText,fontSize:42}]}>{dollars(session.quote.pricePerPlayerCents)}</Text>
      <Text style={muted}>{session.quote.remainingSeats} test seats remaining · 18-hole individual stroke play</Text>
      {button('Refresh server status',refresh)}
      {!checked ? <Text style={muted}>Check server status before another reservation.</Text>
      :purchase.purchase ? <>
        {rule}
        <Text style={title}>{purchase.purchase.state==='reserved'?'Reserved — unpaid':purchase.purchase.state==='confirmed'?'Confirmed test purchase':purchase.purchase.state.toUpperCase()}</Text>
        <Text style={text}>{purchase.purchase.quantity} golfer{purchase.purchase.quantity===1?'':'s'} · {dollars(purchase.purchase.totalAmountCents)} USD</Text>
        <Text style={muted}>Reservation: {purchase.purchase.operationId}</Text>
        {purchase.purchase.state==='reserved'&&<Text style={muted}>Expires at {new Date(purchase.purchase.expiresAt).toLocaleTimeString()}. No payment has been submitted.</Text>}
        {purchase.purchase.state==='reserved'&&<>
          {secureCheckout&&!purchase.paymentAttempted&&!attempted.current.has(purchase.purchase.operationId)?
          button('Pay '+dollars(purchase.purchase.totalAmountCents)+' · Sandbox',()=>openCard(true),Date.parse(purchase.purchase.expiresAt)<=Date.now(),true):
          <Text style={muted}>{purchase.paymentAttempted||attempted.current.has(purchase.purchase.operationId)?
            'Payment attempt recorded. Refresh status; do not pay again.':
            'Payment requires an explicitly approved private HTTPS test connection.'}</Text>}
          {!secureCheckout&&checkoutFlag&&sdkReady&&button('Test card entry only',()=>openCard(false),Date.parse(purchase.purchase.expiresAt)<=Date.now())}
        </>}
        {purchase.purchase.state==='processing'&&<Text style={muted}>Payment outcome is unresolved. Do not pay again. Refresh status; operator reconciliation may be required.</Text>}
        {purchase.purchase.state==='confirmed'&&<Text style={text}>Sandbox payment confirmed. {purchase.purchase.registrationNumber?'Registration '+purchase.purchase.registrationNumber+'. ':''}Each golfer claims their own individual pass.</Text>}
        {['expired','failed'].includes(purchase.purchase.state)&&<Text style={muted}>This reservation is closed. No confirmed passes are issued.</Text>}
      </>:purchase.pendingReservation ? <>
        <Text style={text}>A reservation request is pending.</Text>
        {button('Resume existing reservation',resume,false,true)}
      </>:<>
        <Text style={eyebrow}>GOLFERS IN THIS PURCHASE</Text>
        <View style={styles.row}>
        {[1,2,3,4].map(n=><Pressable key={n} accessibilityRole="button"
          accessibilityState={{selected:quantity===n,disabled:busy}} disabled={busy}
          onPress={()=>{setQuantity(n);setAccepted(false);}} style={[styles.quantity,{borderColor:quantity===n?c.accentText:c.rim}]}>
          <Text style={[typography.display,{color:quantity===n?c.accentText:c.text,fontSize:25}]}>{n}</Text>
        </Pressable>)}
        </View>
        {roster.map((p,i)=><View key={p.slot} style={[styles.player,{borderTopColor:c.rim}]}>
          <Text style={eyebrow}>{i===0?'PURCHASER / GOLFER':'GOLFER '+(i+1)}</Text>
          <Text style={[text,{fontWeight:'700'}]}>{p.firstName} {p.lastName}</Text>
          <Text style={muted}>{p.email}</Text>
          <View style={styles.row}>
          {(['mens','womens'] as const).map(d=><Pressable key={d} accessibilityRole="button"
            accessibilityState={{selected:(divisions[p.slot]??'mens')===d,disabled:busy}} disabled={busy}
            onPress={()=>{setDivisions(prev=>({...prev,[p.slot]:d}));setAccepted(false);}}
            style={[styles.pill,{borderColor:(divisions[p.slot]??'mens')===d?c.accentText:c.rim}]}>
            <Text style={{color:(divisions[p.slot]??'mens')===d?c.accentText:c.text}}>{d==='mens'?'Men’s division':'Women’s division'}</Text>
          </Pressable>)}
          </View>
        </View>)}
        {rule}
        <Text style={eyebrow}>ESTIMATED TEST TOTAL</Text>
        <Text style={[typography.display,{fontSize:35,color:c.accentText}]}>{dollars(quantity*session.quote.pricePerPlayerCents)}</Text>
        <Pressable accessibilityRole="checkbox" accessibilityState={{checked:accepted,disabled:busy}} disabled={busy}
          onPress={()=>setAccepted(v=>!v)} style={styles.row}>
          <Text style={{fontSize:22,color:c.accentText}}>{accepted?'☑':'☐'}</Text>
          <Text style={[muted,{flex:1}]}>Accept the synthetic test terms, refund policy, waiver and competition rules. Not a real agreement.</Text>
        </Pressable>
        {button('Reserve test golfers',reserve,!accepted||quantity>session.quote.remainingSeats,true)}
      </>}
      {rule}
      <Text style={eyebrow}>MY CHAMPIONSHIP PASS</Text>
      {passes!==null&&passes.length===0&&<Text style={muted}>No confirmed player credential for this test identity.</Text>}
      {checked&&passes?.map(p=><View key={p.credentialId} style={[styles.player,{borderTopColor:c.rim}]}>
        <Text style={[text,{fontWeight:'700'}]}>{p.firstName} {p.lastName}</Text>
        <Text style={muted}>{p.division==='mens'?'Men’s division':'Women’s division'} · Individual stroke play</Text>
        <Text style={text}>{p.claimed?'Claimed · Test pass':'Available to claim'}</Text>
        {p.claimed?<Text style={muted}>Credential: {p.credentialId}</Text>:
         secureCheckout&&button('Review individual test pass',()=>{setClaimId(p.credentialId);setClaimAccepted(false);setMediaConsent(false);})}
      </View>)}
      {checked&&secureCheckout&&claimId&&<>
        <Pressable accessibilityRole="checkbox" accessibilityState={{checked:claimAccepted,disabled:busy}} disabled={busy}
          onPress={()=>setClaimAccepted(v=>!v)} style={styles.row}>
          <Text style={{fontSize:22,color:c.accentText}}>{claimAccepted?'☑':'☐'}</Text>
          <Text style={[muted,{flex:1}]}>I personally accept the synthetic player terms, refund policy, waiver and competition rules. Not a real agreement.</Text>
        </Pressable>
        <Pressable accessibilityRole="checkbox" accessibilityState={{checked:mediaConsent,disabled:busy}} disabled={busy}
          onPress={()=>setMediaConsent(v=>!v)} style={styles.row}>
          <Text style={{fontSize:22,color:c.accentText}}>{mediaConsent?'☑':'☐'}</Text>
          <Text style={[muted,{flex:1}]}>Optional synthetic media consent</Text>
        </Pressable>
        {button('Claim my test pass',claim,!claimAccepted,true)}
      </>}
      {button('Disconnect test session',()=>{setConnection(null);setSession(null);setPurchase(empty);setPasses(null);setChecked(false);setAccepted(false);setPair('');setMessage('');setClaimId(null);setClaimAccepted(false);setMediaConsent(false);})}
    </>}
    {!!message&&<Text accessibilityLiveRegion="polite" style={muted}>{message}</Text>}
    {busy&&<Text accessibilityLiveRegion="polite" style={muted}>Checking the local server…</Text>}
  </View>;
}
const styles=StyleSheet.create({
  root:{gap:14,paddingVertical:18},
  row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
  input:{borderBottomWidth:StyleSheet.hairlineWidth,paddingVertical:12,fontSize:15},
  player:{borderTopWidth:StyleSheet.hairlineWidth,paddingTop:13,gap:6},
  pill:{borderWidth:StyleSheet.hairlineWidth,borderRadius:6,paddingHorizontal:12,paddingVertical:10},
  quantity:{flex:1,alignItems:'center',minWidth:52,paddingVertical:15,borderBottomWidth:2},
  button:{paddingVertical:14,paddingHorizontal:12,borderRadius:7,borderWidth:StyleSheet.hairlineWidth,alignItems:'center'},
});
