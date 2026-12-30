'use strict';
/* Match flow and combat simulation. In online rooms only the room creator's device runs the
   simulation; the friend's device receives the results (see net.js). */

const LEVELS={easy:{think:.85,block:.03,speed:.65,dmg:.4,jumps:.03,skill:.15},normal:{think:.55,block:.09,speed:.8,dmg:.55,jumps:.07,skill:.4},hard:{think:.09,block:.8,speed:1.15,dmg:1.15,jumps:.06,skill:1}};
const FLOOR=470,LEFT=70,RIGHT=1030,STEP=1/60,MATCH_TIME=99;
const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);

let chosen=0,stage='dhaka',level='normal';
let fighters=[],running=false,paused=false,frozen=false,over=false,inMatch=false,seconds=MATCH_TIME,hitstop=0,slowmo=0,acc=0,raf=0,last=0;
let timers=[];
const later=(fn,ms)=>timers.push(setTimeout(fn,ms));
/* net.js fills these in for online rooms: me is 0 for CPU games and the host, 1 for the guest */
let me=0,room=null;
const online=()=>!!room;
const held=new Set(),tapped=new Set(),remote={held:new Set(),tapped:new Set()};

/* ---------- events: every sound and hit effect goes through here, so both players get the same ones ---------- */
let outbox=[];
const EVENTS_OUT={
 vo(i,kind){const a=fighters[i];if(!a)return;
  if(kind==='heavy'){if(!(voiceOn&&cue('heavy',a.f.id)))voice[a.move&&/kick/.test(a.move.type)?'kick':'punch'](a.f)}
  else if(kind==='critical'||kind==='combo')cue(kind,a.f.id);
  else voice[kind]?.(a.f)},
 swing(kind){if(kind==='special')swish(.5,300,2600,.22);else swish(.16,700,kind==='kick'?1900:2600,.14)},
 jumpfx(x){FX.dust(x,FLOOR-2,.8);swish(.2,400,1400,.12)},
 land(x,s){FX.dust(x,FLOOR-2,s);swish(.12,500,120,.12*s,'lowpass')},
 dodge(x){FX.dust(x,FLOOR-2,.7);swish(.18,1800,500,.16)},
 slam(x){FX.dust(x,FLOOR-2,1.8);FX.shake=Math.max(FX.shake,7);thud(true)},
 hit(i,x,y,dir,kind,dmg,combo,crit){
  const a=fighters[i];if(!a)return;
  FX.impact(x,y,dir,kind,a.f.special.fx,a.f.special.color);
  if(kind==='block'){tone(520,.07,'square',.05,-200);swish(.08,2500,900,.2);FX.text(x,y-48,'BLOCK','#8ff0ff',26)}
  else{playImpactSample('strike');playImpactSample('hurt');thud(kind!=='punch'&&kind!=='kick');FX.text(x,y-48,'-'+dmg,crit?'#ff6a4d':'#ffe36b',crit?40:30);
   if(crit){FX.text(x,y-92,'COUNTER!','#ff4560',34);FX.flash=Math.max(FX.flash,.3);FX.flashColor='#fff';tone(1200,.12,'square',.05,-600)}}
  if(combo>1&&kind!=='block')showCombo(i,combo)},
 ko(x,y){FX.flash=.9;FX.flashColor='#fff';FX.shake=20;slowmo=1.3;FX.letterbox=1;FX.zoom=1;FX.focus=[x,y];thud(true);tone(70,.9,'sine',.3,-35)}};
function emit(name,...args){EVENTS_OUT[name](...args);if(room&&me===0)outbox.push([name,...args])}

/* ---------- fighters ---------- */
function make(f,id,x,dir){return{f,id,x,dir,hp:100,state:'idle',stateT:0,attackCd:0,specialCd:0,stun:0,hurtLow:false,flash:0,jump:0,vy:0,vx:0,kx:0,airJumps:0,airUsed:false,flip:0,land:0,dodge:0,dodgeCd:0,move:null,count:{},
 combo:0,comboT:0,block:false,moving:0,running:false,buffer:null,think:.5,plan:'approach',phase:0,pose:POSE.guard,sway:{x:0,y:0},prev:[x,0],expr:'idle',ghosts:[],trail:[],tip:null}}

function start(){if(!room)begin()}
function clearMatch(){running=false;paused=false;frozen=false;cancelAnimationFrame(raf);timers.forEach(clearTimeout);timers=[];releaseAll();FX.reset();outbox=[];hitstop=slowmo=acc=0;stopCustom();stopSfx();if(synth)synth.cancel()}
function begin(pair){
 clearMatch();remote.held.clear();remote.tapped.clear();audioInit();startMusic();over=false;inMatch=true;document.body.classList.add('playing');
 $('#lobby').classList.add('hidden');$('#game').classList.remove('hidden');$('#end').classList.add('hidden');$('#pause').classList.add('hidden');setNotice('');
 $('#stageName').textContent=Stages.name(stage);
 if(!pair){const others=chars.map((_,i)=>i).filter(i=>i!==chosen);pair=[chosen,others[Math.floor(Math.random()*others.length)]]}
 fighters=[make(chars[pair[0]],0,290,1),make(chars[pair[1]],1,810,-1)];
 if(pair[0]===pair[1])fighters[1].alt=true;
 setupHud();seconds=MATCH_TIME;updateHud();window.scrollTo(0,0);fitCanvas();
 countdown(3);last=performance.now();raf=requestAnimationFrame(loop)}
function banner(text,cls=''){const m=$('#message');m.className='message '+cls;m.textContent='';const s=document.createElement('span');s.textContent=text;m.append(s)}
function hideBanner(){$('#message').className='message hidden'}
function countdown(n){
 if(n>0){banner(n,'count');if(!playSfx('count',{length:.25}))tone(330,.13,'square',.05);say(String(n));later(()=>countdown(n-1),750)}
 else{banner('FIGHT!','go');if(!playSfx('bell'))tone(660,.25,'square',.06);if(!cue('fightStart',fighters[me].f.id))say('Fight!');running=true;later(hideBanner,650)}}
function toLobby(){clearMatch();inMatch=false;startMusic('lobby');document.body.classList.remove('playing');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});$('#game').classList.add('hidden');$('#lobby').classList.remove('hidden');dispatchEvent(new Event('df-lobby'))}
function setPause(p){
 if(room||!inMatch||over||p===paused)return;paused=p;releaseAll();$('#pause').classList.toggle('hidden',!p);
 if(p){stopMusic();stopCustom();timers.forEach(clearTimeout);timers=[];stopSfx();if(synth)synth.cancel()}
 else{startMusic();last=performance.now();if(!running)countdown(3);else hideBanner()}}

function loop(t){
 const dt=Math.min(.1,Math.max(0,(t-last)/1000));last=t;
 if(!paused&&!frozen){
  const slow=slowmo>0?.35:1;slowmo=Math.max(0,slowmo-dt);if(slowmo===0&&FX.zoom){FX.zoom=0;FX.letterbox=0}
  if(me===0){
   /* fixed time steps: the fight behaves the same on slow and fast devices */
   acc=Math.min(acc+dt*slow,STEP*6);
   while(acc>=STEP){acc-=STEP;if(running)update(STEP);else if(over)settle(STEP)}
  }else room.predict(dt*slow);
  for(const a of fighters)animate(a,dt*slow);
  FX.update(dt*slow)}
 if(room)room.frame(dt);
 if(!paused)render(dt);
 raf=requestAnimationFrame(loop)}

/* ---------- combat ---------- */
const RISE=1500,FALL=1900;
const busy=a=>a.stun>0||a.state!=='idle';
/* first press jumps, second press in the air does a flip jump */
function jump(a,dir){
 if(busy(a)||a.block||a.dodge>0)return;
 if(a.jump<=0){a.jump=.1;a.vy=600;a.airJumps=0;a.airUsed=false;a.move=null}
 else if(a.airJumps<1){a.airJumps=1;a.vy=470;a.airUsed=false;a.move=null;a.flip=.42}
 else return;
 a.vx=dir*(150+a.f.speed*20)*(a.running?1.3:1);emit('jumpfx',a.x);emit('vo',a.id,'jump')}
function strike(a,type){
 if(busy(a)||a.block||a.move||a.attackCd>0||a.dodge>0)return false;
 const air=a.jump>0;
 if(air){if(a.airUsed)return false;if(/punch|uppercut|heavy/.test(type))type='airpunch';else if(/kick/.test(type))type='airkick'}
 if(type==='special'&&(a.specialCd>0||air))return false;
 const m=MOVES[type],n=a.count[type]=(a.count[type]||0)+1;
 const name=type==='special'?a.f.special.anim:m.variants[(n-1)%m.variants.length];
 a.move={type,name,t:0,dur:m.dur,done:false};a.flip=0;a.attackCd=type==='special'?.8:m.cd;a.running=false;
 if(type==='special')a.specialCd=m.cd;
 emit('swing',type==='special'?'special':/kick/.test(type)?'kick':'punch');
 if(air){a.airUsed=true;if(type==='airkick'){a.vy=Math.min(a.vy,-120);a.vx=a.dir*330}}
 emit('vo',a.id,type==='special'?'special':/heavy|uppercut|highkick|lowkick/.test(type)?'heavy':/kick/.test(type)?'kick':'punch');
 return true}
function backstep(a){
 if(busy(a)||a.move||a.jump>0||a.dodgeCd>0)return;
 a.dodge=.3;a.dodgeCd=.7;a.block=false;emit('dodge',a.x)}

const hurtHalf=f=>(f.id==='titan'?44:32)*f.size;
/* does the attack box of a touch the body box of t? */
function overlaps(a,t,name){
 const b=BOXES[name],s=a.f.size,x0=a.x+a.dir*b[0]*s,x1=a.x+a.dir*b[1]*s,hw=hurtHalf(t.f);
 if(Math.max(x0,x1)<t.x-hw||Math.min(x0,x1)>t.x+hw)return false;
 if((t.x-a.x)*a.dir<-25)return false;
 const low=a.jump+b[2]*s,high=a.jump+b[3]*s,tLow=t.jump>0?t.jump+25:0,tHigh=t.jump+(t.jump>0?225:250)*t.f.size;
 return high>=tLow&&low<=tHigh}
function connect(a){
 const mv=a.move,m=MOVES[mv.type],t=fighters[1-a.id];
 if(t.hp<=0||t.state!=='idle'||(t.dodge>.08))return false;
 if(!overlaps(a,t,mv.name))return false;
 let dmg=m.dmg+(a.f.power-7)*1.1-(t.f.def-7)*.55;dmg*=.62;if(a.id===1&&!online())dmg*=LEVELS[level].dmg;
 const blocked=t.block&&t.dir!==a.dir;
 /* counter hit: you caught them while their own attack was still winding up */
 const crit=!blocked&&!!t.move&&!t.move.done&&t.move.t<MOVES[t.move.type].hit;
 const combo=blocked?0:t.comboT>0?a.combo+1:1;
 if(blocked)dmg*=.18;else{if(crit)dmg*=1.3;dmg*=Math.max(.55,1-.1*(combo-1))}
 dmg=Math.max(1,Math.round(dmg));
 const special=mv.type==='special',heavy=/heavy|uppercut|highkick|airkick/.test(mv.type);
 t.hp=Math.max(0,t.hp-dmg);t.flash=blocked?0:.14;
 t.stun=blocked?.08:special?.4:heavy?.34:.24;t.hurtLow=mv.name==='low'||mv.name==='side';
 t.kx=a.dir*(blocked?80:m.push*10);
 /* against the wall the attacker is pushed back instead */
 if(a.jump<=0&&((t.x>=RIGHT-4&&a.dir>0)||(t.x<=LEFT+4&&a.dir<0)))a.kx=-a.dir*m.push*(blocked?3:6);
 a.combo=combo;t.comboT=blocked?0:t.stun+.35;
 const boxY=(BOXES[mv.name][2]+BOXES[mv.name][3])/2;
 const hx=t.x-a.dir*hurtHalf(t.f)*.7,hy=FLOOR-t.jump-Math.max(35,Math.min(220,boxY+a.jump-t.jump))*t.f.size;
 const kind=blocked?'block':special?'special':heavy?'heavy':/kick/.test(mv.type)?'kick':'punch';
 hitstop=blocked?.03:special?.13:heavy||crit?.09:.055;
 if(!blocked){t.move=null;t.flip=0;t.dodge=0;t.block=false;
  if(t.hp<=0){knockdown(t,a.dir);emit('ko',t.x,FLOOR-160)}
  else if(special||(t.jump>0&&heavy))knockdown(t,a.dir);
  else if(t.jump>0){t.vy=Math.min(t.vy,120);t.vx=a.dir*160}}
 emit('hit',a.id,hx,hy,a.dir,kind,dmg,combo,crit);
 if(crit)emit('vo',a.id,'critical');if(combo===3)emit('vo',a.id,'combo');
 if(!blocked&&t.hp>0)emit('vo',t.id,'hurt');
 return true}
/* thrown into the air, lands on the back, then gets up (cannot be hit while down) */
function knockdown(t,dir){t.state='fall';t.stateT=0;t.jump=Math.max(t.jump,1);t.vy=t.hp<=0?430:320;t.vx=dir*(t.hp<=0?260:200);t.stun=0;t.kx=0;t.airUsed=true}

/* inputs -> actions. "down" is the block button; holding it or "forward" changes punch and kick. */
function control(a,held,tapped){
 const has=k=>held.has(k)||tapped.has(k);
 const fwd=a.dir>0?'right':'left';
 if(tapped.has('punch')||tapped.has('kick')||tapped.has('special'))
  a.buffer={k:tapped.has('special')?'special':tapped.has('kick')?'kick':'punch',t:.14,down:has('block'),fwd:held.has(fwd)};
 const want=a.buffer?.k||(held.has('special')?'special':held.has('kick')?'kick':held.has('punch')?'punch':null);
 const down=a.buffer?a.buffer.down||has('block'):has('block'),forward=a.buffer?a.buffer.fwd||held.has(fwd):held.has(fwd);
 a.block=!busy(a)&&a.jump<=0&&!a.move&&a.dodge<=0&&has('block')&&!want;
 let move=0;
 if(!busy(a)){
  if(tapped.has('dodge'))backstep(a);
  if(!a.block&&a.dodge<=0){
   move=(has('right')?1:0)-(has('left')?1:0);
   a.running=a.jump<=0&&!a.move&&held.has('run')&&move===a.dir;
   if(tapped.has('up'))jump(a,move);
   if(want){const type=want==='special'?'special':want==='punch'?(down?'uppercut':forward?'heavy':'punch'):(down?'lowkick':forward?'highkick':'kick');
    if(strike(a,type))a.buffer=null}}}
 /* letting go of jump early gives a short hop */
 if(a.jump>0&&a.state==='idle'&&a.airJumps===0&&!has('up')&&a.vy>390&&!a.move)a.vy=390;
 tapped.clear();return move}

/* Hard: reads your attacks after a short human-like delay, blocks, dodges or jumps them, punishes misses,
   hits you out of the air and keeps the pressure on. It only uses moves you also have. */
function hardCpu(a,dt){
 const L=LEVELS.hard,p=fighters[0],d=Math.abs(p.x-a.x),toward=a.dir;
 a.block=false;a.running=false;
 if(a.state!=='idle'||a.stun>0){a.seen=null;return 0}
 if(a.jump>0){if(d<175&&a.vy<220)strike(a,'kick');return 0}
 if(p.state!=='idle')return d>175?toward*L.speed:d<130?-toward*.6:0;
 a.think-=dt;
 const mv=p.move,reach=mv?BOXES[mv.name][1]*p.f.size+55:0;
 if(mv&&!mv.done&&d<reach+(mv.type==='special'?90:0)){
  if(a.seen!==mv){a.seen=mv;a.react=.05+Math.random()*.06;const r=Math.random();
   a.defend=mv.name==='low'&&r<.6?'jump':mv.type==='special'&&r<.45?'dodge':r<L.block?'block':'none'}
  /* a slow attack up close can be beaten with a quick jab before it lands */
  if(d<125&&MOVES[mv.type].hit-mv.t>.15&&strike(a,'punch'))return 0;
  if((a.react-=dt)<=0){
   if(a.defend==='block'&&!a.move){a.block=true;return 0}
   if(a.defend==='dodge'){backstep(a);return 0}
   if(a.defend==='jump'){jump(a,toward);return 0}}}
 if(a.move||a.dodge>0)return 0;
 /* anti-air */
 if(p.jump>25&&d<170){if(p.vy<300&&strike(a,'uppercut'))return 0;a.block=!!p.move;return 0}
 /* punish a miss or a blocked attack */
 const recovering=mv&&mv.done;
 if(recovering&&d<165){if(a.specialCd<=0&&strike(a,'special'))return 0;if(strike(a,d<135?'heavy':'kick'))return 0}
 if(d>128){
  if(a.specialCd<=0&&recovering&&d<240&&strike(a,'special'))return 0;
  if(d<300&&d>210&&Math.random()<L.jumps*dt*10){jump(a,toward);return 0}
  a.running=d>260;return toward*L.speed}
 if(a.think<=0&&a.attackCd<=0){
  const r=Math.random();let type;
  if(p.stun>0)type=a.specialCd<=0&&r<.35?'special':r<.75?'punch':'kick';        /* finish the combo */
  else if(p.block)type=r<.4?'heavy':r<.65?'lowkick':r<.85?'highkick':'punch';
  else type=r<.45?'punch':r<.62?'kick':r<.74?'lowkick':r<.87?'heavy':'uppercut';
  if(strike(a,type))a.think=p.stun>0?0:L.think+Math.random()*.1}
 return 0}

function cpu(a,dt){
 if(level==='hard')return hardCpu(a,dt);
 const L=LEVELS[level],p=fighters[0],d=Math.abs(p.x-a.x);
 a.block=false;a.running=false;
 if(a.state!=='idle')return 0;
 if(p.state!=='idle'){a.plan='approach';return d<220?-a.dir*.5:0}
 if(a.jump>0){if((a.plan==='jumpin'||a.plan==='leap')&&a.vy<150&&d<190){strike(a,Math.random()<.65?'kick':'punch');a.plan='approach'}return 0}
 a.think-=dt;
 if(a.think<=0){a.think=L.think+Math.random()*.2;
  const r=Math.random();
  if(p.move?.type==='special'&&Math.random()<L.skill*.6){backstep(a);a.plan='wait'}
  else if(d>150)a.plan=r<L.jumps?'jumpin':r<L.jumps+.06?'wait':d>360&&Math.random()<L.skill?'rush':'approach';
  else if(p.jump>40&&Math.random()<L.skill)a.plan='antiair';
  else if(p.move&&r<L.block*1.8)a.plan='block';
  else a.plan=r<L.block?'block':r<L.block+.06?'leap':r<.9?'attack':'retreat'}
 a.block=a.plan==='block'&&a.stun<=0&&d<210&&!a.move;
 if(a.stun>0||a.block||a.dodge>0)return 0;
 if(a.plan==='jumpin'&&d<330){jump(a,a.dir);return 0}
 if(a.plan==='leap'){jump(a,0);return 0}
 if(a.plan==='antiair'){if(d<150&&strike(a,'uppercut'))a.plan='wait';return 0}
 if(a.plan==='retreat')return -a.dir*L.speed;
 if(d>122){if(a.plan==='rush'){a.running=true;return a.dir}return a.plan==='wait'?0:a.dir*L.speed}
 if(a.plan==='attack'){const r=Math.random();
  const fancy=Math.random()<L.skill?['heavy','highkick','lowkick','uppercut'][Math.random()*4|0]:null;
  strike(a,r<.16&&a.specialCd<=0?'special':fancy||(r<.55?'kick':'punch'));a.plan='wait'}
 else if(a.plan==='approach'||a.plan==='rush')a.plan='attack';
 return 0}

function physics(a,dt){
 if(a.jump>0){a.jump+=a.vy*dt;a.vy-=(a.vy>0?RISE:FALL)*dt;a.x+=a.vx*dt;
  if(a.jump<=0){const speed=-a.vy;a.jump=0;a.vy=0;a.airJumps=0;a.airUsed=false;a.flip=0;a.land=.12;if(a.move&&a.move.type.startsWith('air'))a.move=null;
   if(a.state==='fall'){a.state='down';a.stateT=0;a.vx*=.5;emit('slam',a.x)}else{a.vx=0;emit('land',a.x,speed>650?1.2:.7)}}}
 else if(a.state==='down'&&a.vx){a.x+=a.vx*dt;a.vx*=Math.exp(-7*dt);if(Math.abs(a.vx)<4)a.vx=0}
 if(a.kx){a.x+=a.kx*dt;a.kx*=Math.exp(-10*dt);if(Math.abs(a.kx)<5)a.kx=0}
 if(a.dodge>0){a.dodge=Math.max(0,a.dodge-dt);a.x-=a.dir*470*dt*(a.dodge/.3+.3)}}

function update(dt){
 if(hitstop>0){hitstop-=dt;return}
 seconds=Math.max(0,seconds-dt);
 for(const a of fighters){a.attackCd-=dt;a.specialCd-=dt;a.stun-=dt;a.flash-=dt;a.land-=dt;a.dodgeCd-=dt;a.comboT-=dt;a.flip=Math.max(0,a.flip-dt);if(a.buffer&&(a.buffer.t-=dt)<=0)a.buffer=null;physics(a,dt);
  if(a.state==='down'&&a.hp>0){a.stateT+=dt;if(a.stateT>.6){a.state='getup';a.stateT=0}}
  else if(a.state==='getup'){a.stateT+=dt;if(a.stateT>.34){a.state='idle';a.stateT=0}}}
 for(const a of fighters){
  if(!busy(a)&&!a.move&&a.jump<=0&&a.dodge<=0)a.dir=fighters[1-a.id].x>=a.x?1:-1;
  const move=a.id===0?control(a,held,tapped):online()?control(a,remote.held,remote.tapped):cpu(a,dt);
  a.moving=a.jump<=0&&!a.move&&!busy(a)?move:0;
  if(a.jump<=0&&!a.move)a.x+=a.moving*(110+a.f.speed*22)*(a.running?1.75:1)*dt;
  else if(a.jump>0&&move&&!a.move&&a.state==='idle')a.vx+=(move*(150+a.f.speed*20)-a.vx)*Math.min(1,dt*5);
  if(a.move){const mv=a.move;mv.t+=dt;
   if(mv.type==='special'&&mv.t>.24&&mv.t<.52)a.x+=a.dir*340*dt;
   if((mv.type==='heavy'||mv.type==='highkick')&&mv.t>.12&&mv.t<MOVES[mv.type].hit)a.x+=a.dir*110*dt;
   if(!mv.done&&mv.t>=MOVES[mv.type].hit&&mv.t<MOVES[mv.type].hit+.14)mv.done=connect(a);
   if(a.move===mv&&mv.t>=mv.dur&&!(mv.type==='airkick'&&a.jump>0))a.move=null}
  if(fighters[1-a.id].hp<=0)break}
 separate();
 const [p,e]=fighters;
 if(p.hp<=0||e.hp<=0||seconds<=0)finish(p.hp===e.hp?'DRAW':p.hp>e.hp?'VICTORY':'DEFEAT')}
/* keep fighters on screen and stop them walking through each other */
function separate(){
 const [a,b]=fighters,clamp=f=>f.x=Math.max(LEFT,Math.min(RIGHT,f.x));clamp(a);clamp(b);
 const down=f=>f.state==='down'||f.state==='getup'||f.state==='fall';
 if(down(a)||down(b))return;
 const gap=a.f.id==='titan'||b.f.id==='titan'?108:96;
 if(Math.abs(a.jump-b.jump)<130&&Math.abs(a.x-b.x)<gap){
  const s=a.x<b.x?1:a.x>b.x?-1:a.dir,push=(gap-Math.abs(a.x-b.x))/2;a.x-=s*push;b.x+=s*push;clamp(a);clamp(b);
  const rest=gap-Math.abs(a.x-b.x);if(rest>0){if(a.x<=LEFT||a.x>=RIGHT)b.x+=a.x<=LEFT?rest:-rest;else a.x+=b.x<=LEFT?rest:-rest}}}
function settle(dt){for(const a of fighters){physics(a,dt);a.flash-=dt;a.stun-=dt;a.land-=dt;a.moving=0;a.x=Math.max(LEFT,Math.min(RIGHT,a.x))}}

/* choose the pose for what the fighter is doing and ease into it (runs on both devices) */
function animate(a,dt){
 let target,rate=18,expr='idle';
 const now=performance.now()/1000;
 if(a.state==='fall'){target=POSE.fall;rate=14;expr=a.hp<=0?'ko':'hurt'}
 else if(a.state==='down'){target=POSE.down;rate=16;expr=a.hp<=0?'ko':'hurt'}
 else if(a.state==='getup'){target=POSE.getup;rate=13;expr='hurt'}
 else if(a.state==='win'){target=POSE['win-'+a.f.id];rate=6;expr='win';target={...target,y:target.y-Math.abs(Math.sin(now*2.4))*2.5}}
 else if(a.state==='lose'){target=POSE.lose;rate=5;expr='hurt'}
 else if(a.stun>0&&!a.block){target=a.hurtLow?POSE.hitLow:POSE.hit;rate=28;expr='hurt'}
 else if(a.move){target=track(a.move.name,a.move.t);rate=42;expr='shout'}
 else if(a.dodge>0){target=POSE.dodge;rate=26}
 else if(a.jump>0){target=a.flip>0?POSE.airTuck:a.vy>0?POSE.airRise:POSE.airFall}
 else if(a.block){target=POSE.block;rate=28}
 else if(a.land>0){target=POSE.land;rate=30}
 else if(a.moving&&a.running){a.phase+=dt*(11+a.f.speed*.6);target=runPose(a.phase);rate=22}
 else if(a.moving){a.phase+=dt*(6+a.f.speed*.7)*a.moving*a.dir;target=walkPose(a.phase)}
 else{const b=Math.sin(now*(a.f.id==='titan'?2.6:3.6)+a.id*2),low=a.hp<30?1.8:1;
  target={...POSE.guard,lean:8+b*2*low,head:-b*2,aF:[38+b*4,112-b*3],aB:[18+b*3,126],lF:[22+b*1.6,-24-b*3.5],lB:[-20,-18-b*3.5]}}
 a.breath=Math.sin(now*3.6+a.id*2+1.2)*1.3*(a.hp<30?2:1);
 a.expr=expr;a.pose=blend(a.pose,target,1-Math.exp(-rate*dt));
 /* hair and cloth lag behind the body */
 if(dt>0){const vx=(a.x-a.prev[0])/dt*a.dir,vy=(a.jump-a.prev[1])/dt;a.prev=[a.x,a.jump];
  const k=1-Math.exp(-7*dt);a.sway.x+=(Math.max(-1,Math.min(1,vx/420))-a.sway.x)*k;a.sway.y+=(Math.max(-1,Math.min(1,-vy/700))-a.sway.y)*k}
 if(a.move?.type==='special'&&a.move.t<.24)FX.charge(a.x+a.dir*10,FLOOR-a.jump-150*a.f.size,a.f.special.fx,a.f.special.color);
 if(a.running&&a.moving&&Math.random()<dt*14)FX.dust(a.x-a.dir*30,FLOOR-2,.35)}

function finish(result){
 running=false;over=true;releaseAll();stopMusic();hitstop=0;
 const [p,e]=fighters,winner=result==='VICTORY'?p:result==='DEFEAT'?e:null,loser=winner&&(winner===p?e:p);
 const ko=!!loser&&loser.hp<=0,title=ko?'K.O.!':seconds<=0?'TIME UP!':result;
 for(const a of fighters){a.block=false;a.stun=0;a.move=null;a.flip=0;a.dodge=0;a.moving=0;a.running=false;a.buffer=null}
 banner(title,'ko');const mine=result==='DRAW'?result:(result==='VICTORY')===(me===0)?'VICTORY':'DEFEAT';if(room&&me===0)room.ended(result);
 later(()=>{if(winner){winner.state='win';winner.jump=0;if(loser.hp>0&&loser.state==='idle'){loser.state='lose'}}
  if(loser&&loser.state==='idle')loser.state=loser.hp<=0?'down':'lose';
  for(const a of fighters)if(a!==winner&&a.state==='getup')a.state='lose'},winner&&winner.jump>0?650:350);
 /* bell ends the round; the crowd cheers when you win */
 playSfx('bell');if(mine==='VICTORY')later(()=>playSfx('crowd',{volume:.7}),900);
 if(loser)later(()=>voice.ko(loser.f),120);
 later(()=>say(ko?'K. O.!':result==='DRAW'?'Draw!':'Time up!'),600);
 later(()=>{if(winner)voice.win(winner.f)},1500);
 later(()=>{if(winner)say(spoken(winner.f.name)+' wins!',winner.f.gender);hideBanner();showResult(mine,winner)},2200);
 recordResult(mine)}
