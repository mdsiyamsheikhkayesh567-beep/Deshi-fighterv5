'use strict';
/* All sound: synthesized effects and shouts, optional recorded voice files, the two custom recordings,
   announcer and music. Volumes are independent and remembered on the device. */

const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const readJSON=(k,fallback)=>{try{return JSON.parse(store.get(k))??fallback}catch(e){return fallback}};

let musicOn=store.get('df-music')!=='off',voiceOn=store.get('df-voice')!=='off';
const volumes=Object.assign({master:1,music:.7,sfx:.9,voice:.9},readJSON('df-volumes',{}));
let audio=null,noise=null,buses=null,musicTimer=null;

function audioInit(){
 if(!audio){const A=window.AudioContext||window.webkitAudioContext;if(!A)return false;
  try{audio=new A()}catch(e){return false}
  const master=audio.createDynamicsCompressor(),out=audio.createGain();master.connect(out);out.connect(audio.destination);
  buses={master:out};for(const k of ['music','sfx','voice','custom']){buses[k]=audio.createGain();buses[k].connect(master)}
  applyVolumes();
  noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
 if(audio.state!=='running')audio.resume().catch(()=>{});return true}
function applyVolumes(){if(!buses)return;for(const k of ['master','music','sfx','voice'])buses[k].gain.value=volumes[k];buses.custom.gain.value=1}
function setVolume(k,v){volumes[k]=v;store.set('df-volumes',JSON.stringify(volumes));applyVolumes()}
/* phones only allow sound after a touch: unlock on the first one */
['pointerdown','keydown','touchend'].forEach(ev=>addEventListener(ev,()=>{if(audioInit()&&typeof inMatch!=='undefined'&&!inMatch&&musicTrack!=='lobby')startMusic('lobby')},{passive:true,capture:true}));

function tone(freq,dur=.12,wave='square',vol=.035,slide=0,bus='sfx'){
 if(!audioInit())return;const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();o.type=wave;o.frequency.setValueAtTime(freq,t);
 if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(35,freq+slide),t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(buses[bus]);o.start(t);o.stop(t+dur)}
/* whoosh of a swinging limb and the thud of a landed blow */
function swish(dur,from,to,vol,type='bandpass',bus='sfx'){
 if(!audioInit())return;const t=audio.currentTime,n=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();
 n.buffer=noise;f.type=type;f.Q.value=1.4;f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+dur);
 g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(vol,t+dur*.2);g.gain.exponentialRampToValueAtTime(.001,t+dur);n.connect(f);f.connect(g);g.connect(buses[bus]);n.start(t,Math.random()*.5);n.stop(t+dur)}
function uiSound(kind){
 if(kind==='go'){tone(330,.09,'square',.035);setTimeout(()=>tone(660,.22,'square',.035,120),80);swish(.3,500,3000,.08)}
 else if(kind==='back')tone(420,.1,'triangle',.05,-180);
 else if(kind==='hover')tone(900,.035,'sine',.015);
 else{tone(620,.06,'triangle',.05,160);swish(.05,3000,4000,.02,'highpass')}}
function thud(heavy){swish(heavy?.22:.13,heavy?900:1500,120,heavy?.7:.4,'lowpass');tone(heavy?105:160,heavy?.24:.12,'sine',heavy?.3:.16,-85);if(heavy)tone(52,.3,'sine',.25,-10)}

/* ---------- audio files ---------- */
const webOnline=/^https?:$/.test(location.protocol);
/* Loads "name" trying each extension. Gives back {buffer} (web) or {element} (opened from disk), or null. */
async function loadClip(base,exts){
 for(const ext of exts){const url=base+'.'+ext;
  if(webOnline){try{const r=await fetch(url);if(!r.ok)continue;const data=await r.arrayBuffer();
     const Off=window.OfflineAudioContext||window.webkitOfflineAudioContext;const off=new Off(1,1,44100);
     const buffer=await new Promise((ok,no)=>off.decodeAudioData(data,ok,no));return{buffer,url}}catch(e){continue}}
  else{const element=await new Promise(ok=>{const a=new Audio();a.preload='auto';a.onloadedmetadata=()=>ok(a);a.onerror=()=>ok(null);a.src=url});if(element)return{element,url}}}
 return null}
/* plays a clip and returns a handle with .done (true when finished) */
function playClip(clip,{rate=1,volume=1,bus='voice',delay=0,trim=false,length}={}){
 const h={done:false,stop(){}};
 if(clip.buffer){if(!audioInit())return null;const s=audio.createBufferSource(),g=audio.createGain();s.buffer=clip.buffer;s.playbackRate.value=rate;g.gain.value=volume;s.connect(g);g.connect(buses[bus]);
  const part=trim?audible(clip.buffer):{start:0,length:Math.min(length||Infinity,clip.buffer.duration)},ms=(delay+part.length/rate)*1000;h.endsAt=performance.now()+ms;
  s.onended=()=>h.done=true;h.stop=()=>{try{s.stop()}catch(e){}h.done=true};s.start(audio.currentTime+delay,part.start,part.length);setTimeout(()=>h.done=true,ms+100)}
 else{const a=clip.element.cloneNode();a.preservesPitch=false;a.playbackRate=rate;a.volume=Math.max(0,Math.min(1,volume*volumes.master*(bus==='voice'?volumes.voice:bus==='sfx'?volumes.sfx:1)));
  const long=Math.min(length||Infinity,clip.element.duration||1);h.endsAt=performance.now()+(delay+long/rate)*1000;const cut=length&&setTimeout(()=>{a.pause();h.done=true},(delay+length)*1000);const go=setTimeout(()=>a.play().catch(()=>h.done=true),delay*1000);
  a.onended=a.onerror=()=>h.done=true;h.stop=()=>{clearTimeout(go);clearTimeout(cut);a.pause();h.done=true}}
 return h}

/* Real recordings of fighter shouts: assets/voice/ (see README). Anything missing uses the synth. */
const samples={};
['male','female'].flatMap(g=>['punch','kick','special','jump','hurt','ko','win'].map(k=>g+'-'+k)).concat('announcer-fight','announcer-ko')
 .forEach(key=>loadClip('assets/voice/'+key,['mp3','wav']).then(c=>{if(c)samples[key]=c}));

/* Match sounds in assets/sfx/. If a file is missing, the built-in beep is used instead. */
const matchSounds={},playingSfx=new Set();
for(const [name,file] of [['bell','round-bell'],['count','countdown'],['crowd','victory-crowd']])loadClip('assets/sfx/'+file,['mp3','wav']).then(c=>{if(c)matchSounds[name]=c});
function playSfx(name,opts){
 const clip=matchSounds[name];if(!clip)return false;
 const h=playClip(clip,{bus:'sfx',...opts});if(!h)return false;
 playingSfx.add(h);for(const o of playingSfx)if(o.done)playingSfx.delete(o);return true}
function stopSfx(){playingSfx.forEach(h=>h.stop());playingSfx.clear()}

/* Optional combat impact effects. Add the two .wav files to assets/custom/ to hear them;
   without them the built-in thud is used. */
const impactSamples={};
loadClip('assets/custom/mixkit-boxing-punch-2051',['wav']).then(c=>{if(c)impactSamples.strike=c});
loadClip('assets/custom/mixkit-boxer-getting-hit-2055',['wav']).then(c=>{if(c)impactSamples.hurt=c});
function playImpactSample(kind){
 const clip=impactSamples[kind];if(!clip)return false;
 return !!playClip(clip,{rate:.94+Math.random()*.12,volume:kind==='hurt'?.72:.66,bus:'sfx'})}

/* Recordings often have silence before and after the sound: find the audible part, leaving the file as it is. */
function audible(buffer){
 const d=buffer.getChannelData(0),rate=buffer.sampleRate;let a=0,b=d.length-1;
 while(a<b&&Math.abs(d[a])<.035)a++;while(b>a&&Math.abs(d[b])<.035)b--;
 const start=Math.max(0,a/rate-.01),end=Math.min(buffer.duration,b/rate+.08);
 return end-start>.05?{start,length:end-start}:{start:0,length:buffer.duration}}

/* ---------- the two custom recordings ---------- */
const EVENTS={special:'Special attack',punch:'Light punch',kick:'Light kick',heavy:'Heavy attack',hurt:'Getting hit',critical:'Counter hit',combo:'Combo (3+ hits)',ko:'Knocked out',win:'Winning',jump:'Jump',fightStart:'"FIGHT!"',select:'Picking a fighter',off:'Never'};
const savedSlots=readJSON('df-custom',[]);
const customSlots=(window.DF_CONFIG?.customAudio||[]).slice(0,2).map((cfg,i)=>({cooldown:4,volume:1,fighter:'any',event:'off',replaceShout:true,...cfg,...(savedSlots[i]||{}),file:cfg.file,clip:null,status:'loading',last:-1e9,playing:null}));
customSlots.forEach(s=>loadClip(s.file,['mp3','wav','m4a','ogg']).then(c=>{s.clip=c;s.status=c?'ready':'missing';dispatchEvent(new Event('df-clips'))}));
function saveSlots(){store.set('df-custom',JSON.stringify(customSlots.map(({event,fighter,volume,replaceShout})=>({event,fighter,volume,replaceShout}))))}
/* Returns true when a custom recording took the place of the normal sound.
   Only one custom recording plays at a time, and each has a cooldown, so they never pile up. */
function cue(event,fighterId){
 let replaced=false;const now=performance.now()/1000;
 for(const s of customSlots){
  if(s.event!==event||!s.clip||(s.fighter!=='any'&&s.fighter!==fighterId))continue;
  if(s.playing&&!s.playing.done){replaced=replaced||s.replaceShout;continue}
  if(now-s.last<s.cooldown)continue;
  /* never on top of the other recording: wait for it if it is nearly finished, otherwise skip */
  const other=customSlots.find(o=>o.playing&&!o.playing.done),wait=other?Math.max(0,(other.playing.endsAt-performance.now())/1000):0;
  if(wait>.55)continue;
  if(!voiceOn||s.volume<=0)continue;
  s.playing=playClip(s.clip,{volume:s.volume,bus:'custom',delay:wait,trim:true});if(s.playing){s.last=now;replaced=replaced||s.replaceShout}}
 return replaced}
function previewSlot(i){const s=customSlots[i];if(!s.clip)return false;audioInit();s.playing?.stop();s.playing=playClip(s.clip,{volume:s.volume,bus:'custom',trim:true});return true}
function stopCustom(){customSlots.forEach(s=>{s.playing?.stop();s.last=-1e9})}

/* Fighter shouts: a small formant voice synth, so male and female voices work offline on every device.
   A buzzing source (vocal cords) goes through three resonant filters (mouth shape). */
const VOWELS={a:[800,1200,2600],e:[500,1800,2500],o:[500,900,2500],u:[350,750,2300],i:[300,2300,3000]};
function shout(f,from,to,dur,start,end,vol=.5){
 if(!audioInit())return;
 vol*=2.4;const female=f.gender==='female',base=(female?285:135)*f.pitch,tract=female?1.18:(f.pitch<.8?.85:1);
 const t=audio.currentTime,out=audio.createGain();
 out.gain.setValueAtTime(.001,t);out.gain.exponentialRampToValueAtTime(vol,t+.025);out.gain.setValueAtTime(vol,t+dur*.55);out.gain.exponentialRampToValueAtTime(.001,t+dur);out.connect(buses.voice);
 const o=audio.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(base*start,t);o.frequency.linearRampToValueAtTime(base*(start+end)/2*1.12,t+dur*.3);o.frequency.linearRampToValueAtTime(base*end,t+dur);
 const breath=audio.createBufferSource(),bg=audio.createGain();breath.buffer=noise;bg.gain.value=female?.22:.14;breath.connect(bg);
 [0,1,2].forEach(i=>{const b=audio.createBiquadFilter(),g=audio.createGain();b.type='bandpass';b.Q.value=7;
  b.frequency.setValueAtTime(VOWELS[from][i]*tract,t);b.frequency.linearRampToValueAtTime(VOWELS[to][i]*tract,t+dur);
  g.gain.value=[1,.65,.28][i];o.connect(b);bg.connect(b);b.connect(g);g.connect(out)});
 const lfo=audio.createOscillator(),depth=audio.createGain();lfo.frequency.value=23+Math.random()*9;depth.gain.value=base*.035;lfo.connect(depth);depth.connect(o.frequency);lfo.start(t);lfo.stop(t+dur);
 o.start(t);breath.start(t);o.stop(t+dur);breath.stop(t+dur)}
const SHOUTS={punch:['e','a',.13,1.25,1.05,.4],kick:['i','a',.22,1.15,1.35,.5],special:['o','a',.55,1,1.55,.6],jump:['u','o',.14,1,1.3,.25],hurt:['a','u',.2,1.2,.8,.45],ko:['a','o',.9,1.45,.55,.6],win:['e','i',.45,1.1,1.45,.5]};
/* one voice per fighter at a time; hurt, ko and win may interrupt */
const speaking=new Map();
function shoutNow(f,kind){
 const now=performance.now(),cur=speaking.get(f.id),urgent=kind==='hurt'||kind==='ko'||kind==='win'||kind==='special';
 if(cur&&now<cur.until&&!urgent)return;
 if(cur&&now-cur.at<90)return;
 cur?.handle?.stop();
 const s=samples[f.gender+'-'+kind];let handle=null,dur=SHOUTS[kind][2];
 if(s){handle=playClip(s,{rate:f.pitch<.8?.82:f.pitch});if(s.buffer)dur=s.buffer.duration}else shout(f,...SHOUTS[kind]);
 speaking.set(f.id,{at:now,until:now+Math.min(dur,1.2)*800,handle})}
const voice={};
for(const k in SHOUTS)voice[k]=f=>{if(voiceOn&&!cue(k,f.id))shoutNow(f,k)};

const spoken=n=>n[0]+n.slice(1).toLowerCase();
/* Announcer uses the device's own speech voices, matched to the fighter's gender when one exists. */
let speechVoices=[];
const synth=window.speechSynthesis;
function loadVoices(){speechVoices=synth?synth.getVoices().filter(v=>/^en/i.test(v.lang)):[]}
if(synth){loadVoices();synth.onvoiceschanged=loadVoices}
function say(text,gender='male'){
 if(!voiceOn)return;
 const file=text==='Fight!'?samples['announcer-fight']:text==='K. O.!'?samples['announcer-ko']:null;
 if(file){playClip(file);return}
 if(!synth||volumes.voice*volumes.master<=0)return;
 const female=/female|zira|samantha|victoria|karen|moira|tessa|susan|aria|jenny|heera|veena/i,male=/\bmale|david|mark|daniel|alex|fred|george|guy|ravi|rishi|james/i;
 const fits=speechVoices.filter(v=>(gender==='female'?female:male).test(v.name)),pick=fits.find(v=>/natural|neural|enhanced|premium|google/i.test(v.name))||fits[0];
 const u=new SpeechSynthesisUtterance(text);u.lang='en-US';if(pick)u.voice=pick;u.volume=volumes.voice*volumes.master;
 u.pitch=pick?1:(gender==='female'?1.6:.7);u.rate=1.05;synth.cancel();synth.speak(u)}

/* Two tracks: a calm one for the lobby, a driving one for the arena. */
let musicTrack=null;
function startMusic(track='arena'){
 stopMusic();if(!musicOn||!audioInit())return;musicTrack=track;let i=0;
 const arena=[110,110,146.8,110,164.8,130.8,110,98,110,110,196,110,164.8,146.8,130.8,146.8];
 const chords=[[146.8,220,370],[123.5,185,293.7],[98,196,293.7],[110,220,277.2]],tune=[587,0,740,659,0,880,740,0,659,587,0,494,587,0,440,0];
 musicTimer=setInterval(()=>{
  if(document.hidden||!audio||audio.state!=='running')return; /* phones: wait for the first touch */
  const n=i%16;
  if(track==='lobby'){const bar=chords[(i>>4)%4];
   if(n===0)bar.forEach((f,j)=>tone(f,4.2,j?'sine':'triangle',j?.03:.05,0,'music'));
   if(n%4===0)tone(bar[0]/2,.5,'sine',.07,0,'music');
   if(tune[n])tone(tune[n],.55,'triangle',.028,0,'music');
   if(n%8===4)swish(.14,5000,3000,.014,'highpass','music')}
  else{const f=arena[n];tone(f,.22,'triangle',.05,0,'music');
   if(n%4===0)tone(120,.16,'sine',.11,-75,'music');if(n%4===2)swish(.1,3200,1400,.05,'highpass','music');swish(.03,8000,7000,.018,'highpass','music');
   if(n%2===1)tone(f*2,.09,'square',.012,0,'music');if(n===15)tone(f*3,.3,'sawtooth',.008,0,'music')}
  i++},track==='lobby'?280:215)}
function stopMusic(){clearInterval(musicTimer);musicTimer=null;musicTrack=null}
