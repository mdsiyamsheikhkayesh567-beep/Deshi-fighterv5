/* node audio.test.js — custom recordings. Uses temporary beep files in a throw-away copy of the game. */
const {serve,check,summary,launch,open,PeerServer,ROOT}=require('./helpers');
const fs=require('fs'),os=require('os'),path=require('path');
function beep(file,seconds){const n=8000*seconds|0,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.sin(i/3)*9000|0,44+i*2);fs.writeFileSync(file,b)}
(async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'df-audio-'));fs.cpSync(ROOT,tmp,{recursive:true,filter:s=>!s.includes(path.sep+'tests')});
 beep(tmp+'/assets/custom/my-voice-1.wav',1.5);beep(tmp+'/assets/custom/my-voice-2.wav',1);beep(tmp+'/assets/voice/male-punch.wav',.2);
 const browser=await launch(),srv=await serve(tmp);
 for(const [label,url] of [['web server',srv.url],['opened from disk','file://'+tmp+'/index.html']]){
  const errors=[],p=await open(browser,url,{errors});
  const ready=await p.waitForFunction(()=>customSlots.every(s=>s.status==='ready'),null,{timeout:8000}).then(()=>true,()=>false);
  check(label+': both recordings load',ready,await p.evaluate(()=>customSlots.map(s=>s.status).join()));
  check(label+': recorded fighter shout loads',await p.waitForFunction(()=>!!samples['male-punch'],null,{timeout:5000}).then(()=>true,()=>false));
  await p.mouse.click(5,5);
  const r=await p.evaluate(()=>{const [a,b]=customSlots,o={};o.first=cue('punch','shadow')&&!!a.playing;const h=a.playing;cue('punch','shadow');o.noRestart=a.playing===h;cue('hurt','shadow');o.noOverlap=!b.playing;return o});
  check(label+': assigned event plays the recording',r.first);check(label+': no repeat while it is playing',r.noRestart);check(label+': the two never overlap',r.noOverlap);
  await p.waitForTimeout(1700);await p.evaluate(()=>customSlots[0].cooldown=4);
  check(label+': cooldown blocks rapid replays',await p.evaluate(()=>{const h=customSlots[0].playing;cue('punch','shadow');return customSlots[0].playing===h}));
  check(label+': no script errors',!errors.length,errors.join(' | '));
  if(label==='web server'){
   await p.click('#menuOptions');await p.selectOption('.slot:nth-of-type(1) label:nth-of-type(1) select','kick');await p.selectOption('.slot:nth-of-type(1) label:nth-of-type(2) select','blaze');
   await p.$eval('.slot:nth-of-type(1) input[type=range]',e=>{e.value=30;e.dispatchEvent(new Event('input'))});await p.$eval('[data-volume=music]',e=>{e.value=20;e.dispatchEvent(new Event('input'))});
   await p.reload();await p.waitForFunction(()=>window.DF_NET&&customSlots.every(s=>s.status==='ready'));
   check('assignment and volumes are remembered',await p.evaluate(()=>{const s=customSlots[0];return s.event==='kick'&&s.fighter==='blaze'&&s.volume===.3&&volumes.music===.2}));
   check('a fighter-specific recording ignores other fighters',await p.evaluate(()=>{customSlots[0].last=-1e9;return !cue('kick','titan')&&cue('kick','blaze')}));
   check('voice off silences the recordings',await p.evaluate(()=>{stopCustom();voiceOn=false;const r=cue('kick','blaze');voiceOn=true;return !r}))}
  await p.context().close()}
 /* online: the friend's device plays the recording when the host's event arrives */
 const signal=PeerServer({port:9124,host:'127.0.0.1',path:'/'});
 const host=await open(browser,srv.url,{peerPort:9124}),guest=await open(browser,srv.url,{peerPort:9124});
 await host.click('#menuRoom:visible, #roomBtn:visible');await host.click('#createRoom');await host.waitForFunction(()=>$('#roomCode').textContent.length===5);
 await guest.click('#menuRoom:visible, #roomBtn:visible');await guest.fill('#joinCode',await host.textContent('#roomCode'));await guest.click('#joinRoom');
 await guest.waitForFunction(()=>!$('#rbWait').classList.contains('hidden'));await host.waitForFunction(()=>!$('#readyBtn').disabled);
 await host.click('#readyBtn');await guest.click('#readyBtn');await guest.waitForFunction(()=>running);await host.waitForFunction(()=>running);
 await host.keyboard.press('j');
 check('online: the friend hears the host\'s punch recording',await guest.waitForFunction(()=>!!customSlots[0].playing,null,{timeout:4000}).then(()=>true,()=>false));
 /* friend refreshes the page mid-fight and joins again */
 await guest.reload();await guest.waitForFunction(()=>window.DF_NET);
 check('host pauses when the friend reloads',await host.waitForFunction(()=>frozen,null,{timeout:12000}).then(()=>true,()=>false));
 await guest.click('#menuRoom:visible, #roomBtn:visible');await guest.fill('#joinCode',await host.textContent('#roomCode'));await guest.click('#joinRoom');
 check('friend rejoins the same fight after a reload',await guest.waitForFunction(()=>inMatch&&running&&!frozen,null,{timeout:12000}).then(()=>true,()=>false)&&await host.waitForFunction(()=>!frozen,null,{timeout:5000}).then(()=>true,()=>false));
 await browser.close();srv.close();fs.rmSync(tmp,{recursive:true,force:true});process.exit(summary()?1:0)})();
