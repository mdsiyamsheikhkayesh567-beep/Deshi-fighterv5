'use strict';
/* Keyboard, joystick and touch buttons. Double-tap forward = run, double-tap back = dodge. */
/* e.code is the physical key, so controls still work with a Bangla keyboard layout or Caps Lock. */
const KEYMAP={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'up',ArrowUp:'up',Space:'up',KeyS:'block',ArrowDown:'block',KeyJ:'punch',KeyK:'kick',KeyL:'special'};
let lastTap={key:null,at:0},runKey=null;
function press(k){
 held.add(k);tapped.add(k);
 if(k!=='left'&&k!=='right')return;
 const now=performance.now(),mine=fighters[me];
 if(mine&&lastTap.key===k&&now-lastTap.at<280){
  if((mine.dir>0?'right':'left')===k){held.add('run');runKey=k}else tapped.add('dodge');
  lastTap.key=null}
 else lastTap={key:k,at:now}}
function release(k){held.delete(k);if(k===runKey){held.delete('run');runKey=null}}
function releaseAll(){held.clear();tapped.clear();runKey=null;stickReset();$$('.mobile-controls .down').forEach(b=>b.classList.remove('down'))}
addEventListener('keydown',e=>{if(!inMatch||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
 if((e.code==='KeyP'||e.code==='Escape')&&!e.repeat){e.preventDefault();setPause(!paused);return}
 const k=KEYMAP[e.code];if(!k||over||paused)return;e.preventDefault();if(!e.repeat)press(k)});
addEventListener('keyup',e=>{const k=KEYMAP[e.code];if(k)release(k)});

/* Each finger is tracked separately, so you can hold the stick and hit KICK, or slide between buttons. */
const fingers=new Map(),pad=$('.mobile-controls');
function buttonAt(e){const el=document.elementFromPoint(e.clientX,e.clientY);return el&&el.closest('.mobile-controls button')}
function assign(id,b){const old=fingers.get(id);if(old===b)return;fingers.set(id,b);
 if(old&&![...fingers.values()].includes(old)){old.classList.remove('down');release(old.dataset.key)}
 if(b){b.classList.add('down');press(b.dataset.key);if(navigator.vibrate)navigator.vibrate(12)}}
pad.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();audioInit();if(b.hasPointerCapture(e.pointerId))b.releasePointerCapture(e.pointerId);assign(e.pointerId,b)});
addEventListener('pointermove',e=>{if(fingers.has(e.pointerId))assign(e.pointerId,buttonAt(e))});
['pointerup','pointercancel'].forEach(ev=>addEventListener(ev,e=>{if(fingers.has(e.pointerId)){assign(e.pointerId,null);fingers.delete(e.pointerId)}}));
pad.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('blur',()=>{releaseAll();fingers.clear()});

/* thumb joystick: left/right to walk, push up to jump, pull down to block */
const stick=$('#stick'),knob=$('#knob');let stickId=null;
const dirs={left:false,right:false,up:false,block:false};
function setDir(k,on){if(dirs[k]===on)return;dirs[k]=on;if(on)press(k);else release(k)}
function stickReset(){stickId=null;knob.style.transform='';for(const k in dirs){dirs[k]=false;release(k)}}
function stickMove(e){
 const r=stick.getBoundingClientRect(),R=r.width/2;let x=(e.clientX-r.left-R)/R,y=(e.clientY-r.top-R)/R;
 const len=Math.hypot(x,y);if(len>1){x/=len;y/=len}
 knob.style.transform=`translate(${x*R*.55}px,${y*R*.55}px)`;
 setDir('left',x<-.28);setDir('right',x>.28);setDir('up',y<-.6);setDir('block',y>.62)}
stick.addEventListener('pointerdown',e=>{e.preventDefault();audioInit();stickId=e.pointerId;stickMove(e)});
addEventListener('pointermove',e=>{if(e.pointerId===stickId)stickMove(e)});
['pointerup','pointercancel'].forEach(ev=>addEventListener(ev,e=>{if(e.pointerId===stickId)stickReset()}));
stick.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('visibilitychange',()=>{if(document.hidden)setPause(true)});
