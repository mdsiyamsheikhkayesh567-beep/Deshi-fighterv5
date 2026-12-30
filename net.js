'use strict';
/* Online 1 vs 1 rooms over WebRTC (PeerJS). The room creator's device runs the fight (the "host");
   the friend's device sends button presses and draws what it receives, so both always see one result. */
(()=>{
const LIBS=['vendor/peerjs.min.js','https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js','https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'];
const PREFIX='deshifighter-v1-',VERSION=5,KEYS=['left','right','up','block','punch','kick','special','run','dodge'];
const GRACE=20000,SILENCE=8000;
const box=$('#roomBox'),status=(text,kind='')=>{const s=$('#roomStatus');s.textContent=text;s.className=kind};
let peer=null,conn=null,code='',token='',heard=0,rtt=80,pingTimer=null,joinTimer=null,graceTimer=null,retryTimer=null,startTimer=null;
let inRoom=false,matchId=0,pair=null,ready=[false,false],picks=[0,0],again=[false,false],friendHere=false,friendToken='';
let seqOut=0,seqIn=0,sinceSend=0,sinceInput=0,sinceOver=0,lastSent='',inputAt=0,target=null;

const myToken=()=>{let t;try{t=sessionStorage.getItem('df-token')}catch(e){}if(!t){t=Math.random().toString(36).slice(2,12);try{sessionStorage.setItem('df-token',t)}catch(e){}}return t};
function loadLib(){
 if(window.Peer)return Promise.resolve();
 return LIBS.reduce((p,src)=>p.catch(()=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no()};document.head.append(s)})),Promise.reject())}
const peerOptions=()=>{const o={},c=window.DF_CONFIG||{};if(c.peerServer)Object.assign(o,c.peerServer);if(c.iceServers)o.config={iceServers:c.iceServers};return o};
const send=m=>{if(conn&&conn.open){try{conn.send(m)}catch(e){}}};
const validFighter=i=>Number.isInteger(i)&&i>=0&&i<chars.length;

/* ---------- waiting room screen ---------- */
function showScreen(waiting){$('#rbStart').classList.toggle('hidden',waiting);$('#rbWait').classList.toggle('hidden',!waiting)}
const painted=[null,null];
function drawSlot(i,fighter){const cv=$('#slot'+i+' canvas'),key=fighter===null?'none':fighter;if(painted[i]===key)return;painted[i]=key;
 const c=cv.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);
 if(fighter===null)return;const f=chars[fighter],k=.82*f.size;c.translate(cv.width/2-8,cv.height-8);c.scale(i?-k:k,k);drawRig(c,f.id,POSE.guard,{time:1,alt:i===1&&picks[0]===picks[1]})}
function renderRoom(){
 if(!inRoom)return;
 const present=[true,me===1||friendHere];
 for(const i of [0,1]){const el=$('#slot'+i),f=present[i]?chars[picks[i]]:null;
  drawSlot(i,f?picks[i]:null);el.querySelector('b').textContent=f?f.name:'WAITING…';
  el.querySelector('small').textContent=(i===0?'HOST':'FRIEND')+(i===me?' · YOU':'');
  const badge=el.querySelector('em');badge.textContent=!f?'NOT CONNECTED':ready[i]?'READY ✓':'NOT READY';badge.className=ready[i]&&f?'on':''}
 $('#roomCode').textContent=code;
 $('#readyBtn').textContent=ready[me]?'CANCEL READY':'READY';$('#readyBtn').disabled=!present[1];
 const ac=$('#roomArena').getContext('2d');ac.setTransform(.4,0,0,.4,0,-60);Stages.draw(ac,stage,{time:2,quality:0});
 $('#roomStage').value=stage;$('#roomStage').disabled=me===1;
 $$('#roomPick button').forEach((b,j)=>b.classList.toggle('selected',j===picks[me]))}
const lobbyState=()=>({t:'lobby',stage,picks,ready,host:true});
function pushLobby(){if(me===0)send(lobbyState());renderRoom();checkReady()}
function checkReady(){
 if(me!==0)return;clearTimeout(startTimer);
 if(friendHere&&ready[0]&&ready[1]&&!inMatch){status('Both ready. Starting…','good');startTimer=setTimeout(hostStart,600)}}
function setReady(v){ready[me]=v;if(me===1)send({t:'ready',v});pushLobby()}
function pick(i){if(picks[me]===i)return;picks[me]=i;ready[me]=false;selectFighter(i,false);if(me===1)send({t:'pick',fighter:i});pushLobby()}

/* ---------- match ---------- */
const FIELDS=['x','dir','jump','vy','vx','hp','state','stun','hurtLow','flash','flip','block','dodge','land','specialCd','moving','running','move'];
const snapshot=()=>({t:'s',m:matchId,n:++seqOut,sec:seconds,run:running,f:fighters.map(a=>Object.fromEntries(FIELDS.map(k=>[k,a[k]]))),ev:outbox.splice(0)});
const session={
 frame(dt){
  if(me===0){
   if(!inMatch){return}
   if(performance.now()-inputAt>900)remote.held.clear(); /* never keep walking on a lost button-up */
   if(over&&(sinceOver+=dt)>5&&!outbox.length)return;
   if((sinceSend+=dt)<1/30&&!outbox.length)return;sinceSend=0;send(snapshot());
  }else{
   if(!inMatch)return;sinceInput+=dt;const msg={t:'i',held:[...held].sort(),tap:[...tapped]},key=msg.held.join();
   if(msg.tap.length||key!==lastSent||sinceInput>.2){msg.n=++seqOut;send(msg);lastSent=key;sinceInput=0}
   tapped.clear()}},
 /* guest only: keep animating smoothly between messages */
 predict(dt){
  if(!target)return;
  fighters.forEach((a,i)=>{
   if(a.move)a.move.t=Math.min(a.move.dur,a.move.t+dt);
   a.stun-=dt;a.land-=dt;a.flash-=dt;a.dodge=Math.max(0,a.dodge-dt);a.flip=Math.max(0,a.flip-dt);a.specialCd-=dt;
   let x=target[i].x,jumpTo=target[i].jump;
   /* show my own walking straight away instead of a round trip later */
   if(i===1&&a.state==='idle'&&!a.move&&a.stun<=0&&running&&!held.has('block')){const dir=(held.has('right')?1:0)-(held.has('left')?1:0);
    x=Math.max(LEFT,Math.min(RIGHT,x+dir*(110+a.f.speed*22)*Math.min(.12,rtt/2000+.03)));if(dir&&a.jump<=0)a.moving=dir}
   const k=Math.abs(x-a.x)>160?1:1-Math.exp(-24*dt);a.x+=(x-a.x)*k;a.jump+=(jumpTo-a.jump)*(1-Math.exp(-30*dt));if(jumpTo===0&&a.jump<2)a.jump=0})},
 ended(result){send(snapshot());send({t:'end',m:matchId,result,sec:seconds})}};

function applyFrame(d){
 if(!inMatch||d.m!==matchId||!Array.isArray(d.f)||d.f.length!==2||d.n<=seqIn)return;seqIn=d.n;
 const first=!target;target=d.f.map(s=>({x:s.x,jump:s.jump}));
 seconds=d.sec;
 d.f.forEach((s,i)=>{const a=fighters[i];for(const k of FIELDS){
   if((k==='x'||k==='jump')&&!first)continue;
   if(over&&k==='state'&&(a.state==='win'||a.state==='lose')&&s[k]!=='win'&&s[k]!=='lose')continue;
   if(k==='move'&&s.move&&a.move&&a.move.name===s.move.name&&Math.abs(a.move.t-s.move.t)<.09&&s.move.t<a.move.t){a.move.done=s.move.done;continue}
   a[k]=s[k]}});
 for(const [name,...args] of d.ev||[])if(EVENTS_OUT[name])EVENTS_OUT[name](...args)}

function launch(place,chosenPair,id){
 stage=Stages.has(place)?place:stage;pair=chosenPair;matchId=id;seqIn=0;seqOut=0;sinceOver=0;lastSent='';target=null;again=[false,false];ready=[false,false];
 closeDialog(box);room=session;$('#again').textContent='REMATCH';$('#change').classList.remove('hidden');$('#restart').classList.add('hidden');begin(pair)}
function hostStart(){
 if(me!==0||!friendHere)return;const p=[picks[0],picks[1]],id=matchId+1;matchId=id;
 send({t:'start',v:VERSION,stage,pair:p,m:id});
 /* wait half a round trip so both countdowns run together */
 clearTimeout(startTimer);startTimer=setTimeout(()=>launch(stage,p,id),Math.min(300,rtt/2))}
function backToRoom(){
 if(!inRoom)return;clearTimeout(startTimer);const keep=matchId;toLobby();room=session;matchId=keep;ready=[false,false];again=[false,false];picks[me]=chosen;showScreen(true);openDialog(box);status(friendHere||me===1?'Choose your fighter and press READY.':'Waiting for your friend to join…');pushLobby()}
function rematchLabel(){const mine=again[me],theirs=again[1-me];
 $('#again').textContent=mine?'WAITING FOR FRIEND…':'REMATCH';if(theirs&&!mine)$('#endSub').textContent='YOUR FRIEND WANTS A REMATCH'}
function askRematch(){
 again[me]=true;rematchLabel();
 if(me===1)send({t:'again'});else{send({t:'rematch'});if(again[1])hostStart()}}

/* ---------- messages ---------- */
function receive(d,c){
 if(!d||typeof d!=='object')return;heard=Date.now();
 if(d.t==='ping'){send({t:'pong',ts:d.ts});return}
 if(d.t==='pong'){rtt=rtt*.6+(Date.now()-d.ts)*.4;$('#ping').textContent='PING '+Math.round(rtt)+' ms';$('#netPing').textContent=Math.round(rtt)+' ms';return}
 if(d.t==='bye'){leave();toLobby();openDialog(box);status('Your friend left the room.','bad');return}
 if(d.t==='away'){setNotice(d.v?'Your friend switched to another app…':'');return}
 if(me===0){
  if(d.t==='i'&&Array.isArray(d.held)&&Array.isArray(d.tap)&&d.n>seqIn){seqIn=d.n;inputAt=performance.now();
   remote.held.clear();d.held.filter(k=>KEYS.includes(k)).forEach(k=>remote.held.add(k));d.tap.filter(k=>KEYS.includes(k)).forEach(k=>remote.tapped.add(k))}
  else if(d.t==='pick'&&validFighter(d.fighter)&&!inMatch){picks[1]=d.fighter;ready[1]=false;pushLobby()}
  else if(d.t==='ready'&&!inMatch){ready[1]=!!d.v;pushLobby()}
  else if(d.t==='again'&&inMatch&&over){again[1]=true;rematchLabel();if(again[0])hostStart()}
  else if(d.t==='towait'&&inMatch&&over)backToRoom();
 }else{
  if(d.t==='old'){leave();showScreen(false);status('The host has a different game version. Both players should refresh the page.','bad')}
  else if(d.t==='full'){leave();showScreen(false);status('That room already has two players.','bad')}
  else if(d.t==='lobby'){clearTimeout(joinTimer);endReconnect();
   if(Array.isArray(d.picks)&&d.picks.every(validFighter))picks=d.picks;if(Array.isArray(d.ready))ready=d.ready;
   if(Stages.has(d.stage))selectStage(d.stage);
   if(!inMatch){const first=$('#rbWait').classList.contains('hidden');showScreen(true);openDialog(box);if(first)status('Joined. Choose your fighter and press READY.','good')}
   renderRoom()}
  else if(d.t==='start'){
   if(d.v!==VERSION){leave();showScreen(false);status('The host has an older game version. Both players should refresh the page.','bad')}
   else if(Stages.has(d.stage)&&Array.isArray(d.pair)&&d.pair.every(validFighter)){clearTimeout(joinTimer);endReconnect();launch(d.stage,d.pair,d.m)}}
  else if(d.t==='resume'&&Stages.has(d.stage)&&Array.isArray(d.pair)&&d.pair.every(validFighter)){clearTimeout(joinTimer);
   if(!inMatch){launch(d.stage,d.pair,d.m);timers.forEach(clearTimeout);timers=[];hideBanner();running=true}
   endReconnect();matchId=d.m;seqIn=0;target=null;applyFrame(d.snap)}
  else if(d.t==='s')applyFrame(d);
  else if(d.t==='end'&&d.m===matchId&&['VICTORY','DEFEAT','DRAW'].includes(d.result)&&!over&&inMatch){seconds=d.sec;finish(d.result)}
  else if(d.t==='rematch'){again[0]=true;rematchLabel()}
  else if(d.t==='towait'&&inMatch)backToRoom()}}

/* ---------- connection life cycle ---------- */
function leave(){
 send({t:'bye'});
 clearInterval(pingTimer);clearTimeout(joinTimer);clearTimeout(graceTimer);clearTimeout(retryTimer);clearTimeout(startTimer);
 const p=peer;peer=conn=null;room=null;me=0;inRoom=false;friendHere=false;friendToken='';ready=[false,false];again=[false,false];frozen=false;target=null;painted[0]=painted[1]=null;setNotice('');
 if(p)setTimeout(()=>p.destroy(),200);
 $('#again').textContent='FIGHT AGAIN';$('#change').classList.add('hidden');$('#restart').classList.remove('hidden');$('#netPing').textContent='';
 showScreen(false);$('#createRoom').disabled=$('#joinRoom').disabled=false}
function endReconnect(){clearTimeout(graceTimer);clearTimeout(retryTimer);graceTimer=retryTimer=null;if(frozen){frozen=false;last=performance.now();setNotice('')}}
function lost(){
 if(!inRoom)return;const c=conn;conn=null;clearInterval(pingTimer);try{c?.close()}catch(e){}
 if(me===0){
  friendHere=false;remote.held.clear();remote.tapped.clear();clearTimeout(startTimer);
  if(!inMatch){friendToken='';ready=[false,false];again=[false,false];status('Your friend disconnected. The room stays open.','bad');renderRoom();return}
  frozen=true;setNotice('Friend disconnected. Waiting 20 seconds for them to return…');
  clearTimeout(graceTimer);graceTimer=setTimeout(()=>{leave();toLobby();openDialog(box);status('Your friend did not come back.','bad')},GRACE);
 }else{
  if(graceTimer)return;frozen=inMatch;setNotice('Connection lost. Reconnecting…');status('Connection lost. Reconnecting…','bad');
  graceTimer=setTimeout(()=>{const was=inMatch;leave();if(was){toLobby()}openDialog(box);status('Could not reconnect to the room.','bad')},GRACE);
  retryTimer=setTimeout(retry,800)}}
async function retry(){
 if(!graceTimer||conn?.open)return;
 const old=peer;peer=null;old?.destroy();
 const p=await open();if(!p)return;p.on('open',()=>{if(p===peer)dial()});retryTimer=setTimeout(retry,4000)}
function attach(c){
 conn=c;c.on('data',d=>{if(c===conn)receive(d,c)});c.on('close',()=>{if(c===conn)lost()});c.on('error',()=>{if(c===conn)lost()});
 heard=Date.now();clearInterval(pingTimer);
 /* a hidden phone tab stops drawing, so the heartbeat runs on its own timer */
 pingTimer=setInterval(()=>{send({t:'ping',ts:Date.now()});if(Date.now()-heard>SILENCE)lost()},1000);send({t:'ping',ts:Date.now()})}

async function open(id){
 try{await loadLib()}catch(e){leave();status('Could not load the online library. Check your internet.','bad');return null}
 const p=id?new Peer(id,peerOptions()):new Peer(peerOptions());peer=p;
 p.on('disconnected',()=>{if(p===peer&&!p.destroyed)setTimeout(()=>{if(p===peer&&!p.destroyed&&p.disconnected)p.reconnect()},1500)});
 p.on('error',e=>{if(p!==peer)return;
  if(graceTimer)return; /* reconnecting: keep trying until the grace time runs out */
  if(conn&&conn.open&&e.type!=='peer-unavailable')return;
  if(me===0&&inRoom&&code&&(e.type==='network'||e.type==='server-error'||e.type==='socket-error'||e.type==='socket-closed'))return;
  leave();status(e.type==='peer-unavailable'?'No room with that code.':e.type==='unavailable-id'?'Code already in use. Try again.':'Connection failed ('+e.type+'). Try another network.','bad')});
 return p}
async function create(){
 leave();audioInit();status('Creating room…');$('#createRoom').disabled=$('#joinRoom').disabled=true;
 const c5=Array.from({length:5},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random()*32|0]).join('');
 const p=await open(PREFIX+c5);if(!p)return;
 p.on('open',()=>{if(p!==peer||inRoom)return;code=c5;me=0;inRoom=true;room=session;picks=[chosen,0];showScreen(true);renderRoom();status('Share the code or link. Waiting for your friend…')});
 p.on('connection',c=>{if(p!==peer)return;
  const reject=t=>c.on('open',()=>{c.send({t});setTimeout(()=>c.close(),400)});
  c.on('data',d=>{
   if(c===conn||!d||d.t!=='hello')return;
   if(d.v!==VERSION){c.send({t:'old'});return}
   /* the same friend returning replaces their old, dead connection */
   if(conn&&conn.open&&d.token!==friendToken){c.send({t:'full'});setTimeout(()=>c.close(),400);return}
   if(inMatch&&friendToken&&d.token!==friendToken){c.send({t:'full'});return}
   const back=inMatch&&d.token===friendToken;if(conn&&conn!==c){const old=conn;conn=null;old.close()}
   friendToken=d.token;friendHere=true;attach(c);seqIn=0;
   if(back){endReconnect();inputAt=performance.now();send({t:'resume',stage,pair,m:matchId,snap:snapshot()});setNotice('Friend reconnected.');setTimeout(()=>setNotice(''),1500);return}
   if(validFighter(d.fighter))picks[1]=d.fighter;ready[1]=false;status('Friend connected. Press READY when you are set.','good');pushLobby()})})}
function dial(){const c=peer.connect(PREFIX+code,{reliable:true,serialization:'json'});
 conn=c;c.on('open',()=>{if(c!==conn)return;attach(c);send({t:'hello',v:VERSION,fighter:chosen,token})});}
async function join(){
 const entered=$('#joinCode').value.trim().toUpperCase();if(entered.length!==5){status('Enter the 5-letter room code.','bad');return}
 leave();audioInit();status('Connecting…');$('#createRoom').disabled=$('#joinRoom').disabled=true;
 const p=await open();if(!p)return;me=1;code=entered;token=myToken();inRoom=true;room=session;picks=[0,chosen];
 joinTimer=setTimeout(()=>{leave();status('Could not connect. Check the code, or try Wi-Fi.','bad')},20000);
 p.on('open',()=>{if(p===peer)dial()})}

/* ---------- buttons ---------- */
chars.forEach((f,i)=>{const b=document.createElement('button');b.type='button';b.textContent=f.name.split(' ')[0];b.style.setProperty('--accent',f.accent);b.onclick=()=>{audioInit();pick(i)};$('#roomPick').append(b)});
for(const id of Stages.list){const o=document.createElement('option');o.value=id;o.textContent=Stages.name(id);$('#roomStage').append(o)}
$('#roomStage').onchange=e=>{if(me!==0)return;selectStage(e.target.value);ready=[false,false];pushLobby()};
$('#roomBtn').onclick=()=>{if(!inRoom){status('');showScreen(false)}openDialog(box)};
$('#createRoom').onclick=create;$('#joinRoom').onclick=join;
$('#joinCode').addEventListener('keydown',e=>{if(e.key==='Enter')join()});
$('#readyBtn').onclick=()=>{audioInit();setReady(!ready[me])};
const quitRoom=()=>{leave();closeDialog(box)};
$('#roomClose').onclick=$('#roomLeave').onclick=quitRoom;box.addEventListener('cancel',leave);
$('#copyLink').onclick=async()=>{const link=location.href.split(/[?#]/)[0]+'?room='+code;
 try{if(navigator.share)await navigator.share({title:'Deshi Fighter',text:'Fight me in Deshi Fighter! Room '+code,url:link});else{await navigator.clipboard.writeText(link);status('Link copied. Send it to your friend.','good')}}catch(e){status(link)}};
$('#again').onclick=()=>{if(!room){start();return}askRematch()};
$('#change').onclick=()=>{if(!room)return;send({t:'towait'});backToRoom()};
for(const id of ['#back','#toLobby'])$(id).onclick=()=>{if(room)leave();toLobby()};
addEventListener('pagehide',()=>{if(inRoom&&me===0)send({t:'bye'})});
document.addEventListener('visibilitychange',()=>{if(!inRoom||!inMatch)return;
 if(document.hidden){releaseAll();if(me===1)send({t:'i',n:++seqOut,held:[],tap:[]})}send({t:'away',v:document.hidden});if(!document.hidden)last=performance.now()});
/* for checking the connection from outside */
window.DF_NET={drop:()=>conn&&conn.close(),get rtt(){return rtt}};

const invited=new URLSearchParams(location.search).get('room');
if(invited){$('#joinCode').value=invited.slice(0,5).toUpperCase();showScreen(false);openDialog(box);status('Invite received. Press JOIN to fight.','good')}
})();
