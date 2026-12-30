'use strict';
/* Main menu, fighter and arena selection, settings, pause menu and the win record.
   Change the credit line in index.html. */
const openDialog=d=>{if(!d.open)d.showModal?d.showModal():d.setAttribute('open','')};
const closeDialog=d=>{if(d.open)d.close?d.close():d.removeAttribute('open')};
function recordResult(mine){const k=mine==='VICTORY'?'df-wins':mine==='DEFEAT'?'df-losses':null;if(k){store.set(k,(+store.get(k)||0)+1);showRecord()}}
function showRecord(){for(const [id,k] of [['wins','df-wins'],['losses','df-losses']]){const v=+store.get(k)||0;$('#'+id).textContent=v;$('#menu'+id[0].toUpperCase()+id.slice(1)).textContent=v}}
function showScreenName(name){$('#lobby').dataset.screen=name;window.scrollTo(0,0)}
function selectFighter(i,announce=true){
 chosen=i;$$('.fighter').forEach((x,j)=>x.classList.toggle('selected',j===i));
 const f=chars[i];
 $('#heroName').textContent=f.name;$('#heroStyle').textContent=f.style;$('#heroBio').textContent=f.bio;$('#heroSpecial').textContent=f.special.name;
 $('.card').style.setProperty('--accent',f.accent);
 for(const k of ['power','speed','def']){$('#st-'+k).style.width=f[k]*10+'%';$('#sv-'+k).textContent=f[k]}
 if(announce){audioInit();stopCustom();if(!cue('select',f.id)){voice.win(f);say(spoken(f.name),f.gender)}}
 dispatchEvent(new Event('df-pick'))}
function selectStage(id){stage=id;$$('.stage').forEach(x=>x.classList.toggle('active',x.dataset.stage===id));$('#arenaName').textContent=Stages.name(id);store.set('df-stage',id)}

(()=>{
/* roster and arena tiles */
chars.forEach((f,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',f.name);b.className='fighter';b.style.setProperty('--accent',f.accent);
 b.innerHTML=`<canvas class="face" width="180" height="220" aria-hidden="true"></canvas><span class="tag">${f.gender==='female'?'♀':'♂'}</span><b>${f.name.split(' ')[0]}</b>`;
 b.onclick=()=>selectFighter(i);$('#roster').append(b);
 const c=b.querySelector('canvas').getContext('2d'),k=1.75*f.size;c.translate(90-14*k,86+246*k);c.scale(k,k);drawRig(c,f.id,POSE.guard,{time:1})});
for(const id of Stages.list){const b=document.createElement('button');b.type='button';b.className='stage';b.dataset.stage=id;
 b.innerHTML='<canvas width="220" height="108" aria-hidden="true"></canvas><b></b>';b.querySelector('b').textContent=Stages.name(id);
 b.onclick=()=>{selectStage(id);drawBackdrop()};$('.stages').append(b);
 const c=b.querySelector('canvas').getContext('2d');c.scale(.2,.2);Stages.draw(c,id,{time:2})}

/* the big animated preview over a live arena */
const cv=$('#preview'),c=cv.getContext('2d'),bg=$('#backdrop').getContext('2d');
const SHOW=['jab','cross','side','hook','high','upper','low','fly'];
let pose=POSE.guard,move=null,wait=1.2,n=0,prev=performance.now(),bgAt=0;
function drawBackdrop(){Stages.draw(bg,stage,{quality:quality()});Stages.front(bg,stage,{quality:quality()})}
function frame(now){
 requestAnimationFrame(frame);const dt=Math.min(.05,(now-prev)/1000);
 if(inMatch||document.hidden){prev=now;return}
 if(now-prev<30)return;prev=now; /* about 30 fps is plenty for the menu */
 const f=chars[chosen],t=now/1000;
 if(now-bgAt>66){bgAt=now;drawBackdrop()}
 if(move){move.t+=dt;if(move.t>=move.dur)move=null}
 else if((wait-=dt)<=0){const name=move===null?SHOW[n++%SHOW.length]:'jab';move={name,t:0,dur:TRACKS[name].at(-1)[0]};wait=1.7}
 const b=Math.sin(t*3.6),target=move?track(move.name,move.t):{...POSE.guard,lean:8+b*2,head:-b*2,aF:[38+b*4,112-b*3],aB:[18+b*3,126],lF:[22+b*1.6,-24-b*3.5],lB:[-20,-18-b*3.5]};
 pose=blend(pose,target,1-Math.exp(-(move?38:12)*dt));
 c.clearRect(0,0,cv.width,cv.height);
 c.save();c.translate(cv.width/2-20,cv.height-30);
 const g=c.createRadialGradient(8,4,0,8,4,130);g.addColorStop(0,'rgba(0,0,0,.65)');g.addColorStop(1,'rgba(0,0,0,0)');c.save();c.translate(8,4);c.scale(1,.16);c.translate(-8,-4);c.fillStyle=g;c.fillRect(-130,-130,280,280);c.restore();
 c.scale(1.5*f.size,1.5*f.size);drawRig(c,f.id,pose,{time:t,breath:Math.sin(t*3.6+1)*1.3,expr:move?'shout':'idle',sway:{x:Math.sin(t*1.3)*.12,y:0}});c.restore()}
requestAnimationFrame(frame);
cv.onclick=()=>{wait=0;move=null;audioInit();voice.punch(chars[chosen])};
addEventListener('df-pick',()=>{move=null;wait=.2});
addEventListener('df-lobby',()=>{showRecord();drawBackdrop()});

/* buttons */
$$('.level').forEach(b=>b.onclick=()=>{$$('.level').forEach(x=>x.classList.toggle('active',x===b));level=b.dataset.level});
$('#launch').onclick=start;
$('#back').onclick=$('#toLobby').onclick=$('#quit').onclick=toLobby;
$('#again').onclick=start;
$('#pauseBtn').onclick=()=>setPause(!paused);$('#resume').onclick=()=>setPause(false);$('#restart').onclick=()=>{paused=false;start()};
if(!document.documentElement.requestFullscreen)$('#fsBtn').classList.add('hidden');
$('#fsBtn').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else{await document.documentElement.requestFullscreen();await screen.orientation.lock('landscape')}}catch(e){}};

function labels(){$('#musicBtn').textContent='♫ MUSIC: '+(musicOn?'ON':'OFF');$('#voiceBtn').textContent='🗣 VOICE: '+(voiceOn?'ON':'OFF')}
$('#musicBtn').onclick=()=>{musicOn=!musicOn;store.set('df-music',musicOn?'on':'off');labels();if(!musicOn)stopMusic();else if(!inMatch)startMusic('lobby');else if(!over)startMusic()};
$('#voiceBtn').onclick=()=>{voiceOn=!voiceOn;store.set('df-voice',voiceOn?'on':'off');labels();if(!voiceOn){stopCustom();if(synth)synth.cancel()}};

const help=$('#help'),options=$('#options');
$('#helpBtn').onclick=()=>openDialog(help);
for(const d of [help,options])d.onclick=e=>{if(e.target===d||e.target.closest('[data-close]'))closeDialog(d)};
$('#optionsBtn').onclick=$('#pauseOptions').onclick=()=>{renderSlots();openDialog(options)};

/* volume sliders, graphics settings and the two custom recordings */
for(const input of $$('[data-volume]')){const k=input.dataset.volume;input.value=volumes[k]*100;input.oninput=()=>setVolume(k,input.value/100)}
$('#quality').value=settings.quality;$('#quality').onchange=e=>{settings.quality=e.target.value;autoLow=false;saveSettings();fitCanvas()};
$('#shake').checked=settings.shake;$('#shake').onchange=e=>{settings.shake=e.target.checked;saveSettings()};
function choice(label,entries,value,change){const l=document.createElement('label'),s=document.createElement('select');l.append(label,s);
 for(const [v,t] of entries){const o=document.createElement('option');o.value=v;o.textContent=t;s.append(o)}s.value=value;s.onchange=()=>{change(s.value);saveSlots()};return l}
function renderSlots(){
 const box=$('#slots');box.textContent='';
 customSlots.forEach((slot,i)=>{const d=document.createElement('fieldset');d.className='slot';
  const head=document.createElement('legend');head.textContent='MY RECORDING '+(i+1);
  const state=document.createElement('p');state.className='slot-state '+slot.status;
  state.textContent=slot.status==='ready'?'✓ File loaded':slot.status==='loading'?'Looking for the file…':'No file yet. Add '+slot.file+'.mp3';
  const vol=document.createElement('label');vol.textContent='Volume';const range=document.createElement('input');range.type='range';range.min=0;range.max=100;range.value=slot.volume*100;range.oninput=()=>{slot.volume=range.value/100;saveSlots()};vol.append(range);
  const test=document.createElement('button');test.type='button';test.textContent='▶ TEST';test.disabled=slot.status!=='ready';test.onclick=()=>previewSlot(i);
  d.append(head,state,choice('Plays on',Object.entries(EVENTS),slot.event,v=>slot.event=v),
   choice('Fighter',[['any','Any fighter'],...chars.map(f=>[f.id,f.name])],slot.fighter,v=>slot.fighter=v),vol,test);
  box.append(d)})}
addEventListener('df-clips',()=>{if($('#options').open)renderSlots()});

/* main menu */
$('#playCpu').onclick=()=>{showScreenName('select');$('#launch').focus({preventScroll:true})};
$('#toMenu').onclick=()=>showScreenName('menu');
$('#menuRoom').onclick=()=>$('#roomBtn').click();$('#menuHelp').onclick=()=>$('#helpBtn').click();$('#menuOptions').onclick=()=>$('#optionsBtn').click();
addEventListener('keydown',e=>{if(inMatch||document.querySelector('dialog[open]'))return;
 if(e.code==='Escape'&&$('#lobby').dataset.screen==='select'){uiSound('back');showScreenName('menu')}
 else if($('#lobby').dataset.screen==='select'&&(e.code==='ArrowLeft'||e.code==='ArrowRight'))selectFighter((chosen+(e.code==='ArrowRight'?1:chars.length-1))%chars.length)
 else if($('#lobby').dataset.screen==='menu'&&(e.code==='ArrowUp'||e.code==='ArrowDown')){e.preventDefault();const items=[...$$('#mainMenu button')],i=items.indexOf(document.activeElement);items[(i+(e.code==='ArrowDown'?1:-1)+items.length)%items.length].focus();uiSound('hover')}});
/* every menu button answers with a sound */
document.addEventListener('click',e=>{const b=e.target.closest('#lobby button,dialog button,#pause button,#end button');if(!b)return;
 uiSound(b.matches('#launch,#playCpu,#readyBtn,#createRoom,#joinRoom,#again')?'go':b.matches('#toMenu,#toLobby,#quit,#roomClose,#roomLeave,[data-close]')?'back':'ok')});
for(const b of $$('#mainMenu button'))b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')uiSound('hover')});
labels();showRecord();
const saved=store.get('df-stage');selectStage(Stages.has(saved)?saved:'dhaka');
selectFighter(0,false);drawBackdrop()})();
