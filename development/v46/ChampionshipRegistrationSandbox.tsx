import React,{useRef,useState} from 'react';
import {Platform,Pressable,Text,TextInput,View,StyleSheet} from 'react-native';
import {useTheme} from '../../theme/ThemeContext';
import {typography} from '../../theme/tokens';
import {callBridge,parseConnection,verifyQuote,verifySession,verifyState,verifyPasses,
  type Connection,type TestSession,type PurchaseState,type TestPass,type Division} from './championshipSandboxClient';

export const championshipSandboxEnabled=__DEV__&&Platform.OS==='ios'&&
  process.env.EXPO_PUBLIC_GALLASPY_V46_ENABLED==='true';

const empty:PurchaseState={purchase:null,pendingReservation:false};
const dollars=(cents:number)=>'$'+(cents/100).toFixed(2);

export function ChampionshipRegistrationSandbox(){
  const {colors:c}=useTheme();
  const [origin,setOrigin]=useState('');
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
      const config=parseConnection(origin,pair);
      const connected=verifySession(await callBridge(config,'bootstrap',1));
      setChecked(false);
      await loadIdentity(config,1);
      setSession(connected);setConnection(config);setPair('');setSlot(1);setAccepted(false);
      setMessage('Connected to the isolated championship test environment.');
    });
  }
  function selectIdentity(identity:number){
    if(!connection||identity===slot)return;
    void run(async()=>{
      setChecked(false);setPasses(null);setPurchase(empty);setSlot(identity);setQuantity(1);setAccepted(false);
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
      setPurchase(state);setChecked(true);setMessage('Reservation checked. Payment has not been submitted.');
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
  return <View style={styles.root}>
    {rule}
    <Text style={eyebrow}>DEVELOPMENT · CHAMPIONSHIP SANDBOX</Text>
    <Text style={title}>Championship entry</Text>
    <Text style={muted}>Test identities and synthetic policies only. No live registration, real personal information or payments.</Text>
    {!connection||!session ? <>
      <Text style={text}>Connect to your Mac</Text>
      <TextInput accessibilityLabel="Private test URL" placeholder="http://192.168.x.x:8091"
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
        <Text style={muted}>Native Square payment will be enabled only after this device connection passes verification.</Text>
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
      {passes?.map(p=><View key={p.credentialId}>
        <Text style={text}>{p.firstName} {p.lastName}</Text>
        <Text style={muted}>{p.claimed?'Claimed':'Available to claim'} · {p.credentialId}</Text>
      </View>)}
      {button('Disconnect test session',()=>{setConnection(null);setSession(null);setPurchase(empty);setPasses(null);setChecked(false);setAccepted(false);setPair('');setMessage('');})}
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
