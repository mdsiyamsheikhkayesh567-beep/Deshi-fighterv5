/* node game.test.js  — startup, fighters, attacks, physics, stages, controls. */
const {serve,check,summary,launch,open,devices}=require('./helpers');
(async()=>{
 const srv=await serve(),browser=await launch(),errors=[];
 const page=await open(browser,srv.url,{errors});
 check('game starts without script errors',errors.length===0,errors.join(' | '));
 check('opens on the main menu',await page.evaluate(()=>$('#lobby').dataset.screen==='menu'&&getComputedStyle($('.setup')).display==='none'));
 await page.click('#playCpu');check('FIGHT CPU opens fighter select',await page.isVisible('#launch'));
 await page.click('#toMenu');check('back returns to the main menu',await page.isVisible('#playCpu'));await page.click('#playCpu');
 check('5 fighters and 9 arenas listed',await page.evaluate(()=>$$('.fighter').length===5&&$$('.stage').length===9));

 /* manual stepping: stop the animation loop and drive the simulation ourselves */
 const setup=(i=0,j=1)=>page.evaluate(([i,j])=>{chosen=i;begin([i,j]);cancelAnimationFrame(raf);timers.forEach(clearTimeout);timers=[];running=true;level='normal';
  window.step=(n,hold=[],tap=[])=>{held.clear();hold.forEach(k=>held.add(k));tap.forEach(k=>tapped.add(k));for(let s=0;s<n;s++){fighters[1].think=1e9;fighters[1].plan='wait';if(running)update(STEP);else if(over)settle(STEP);for(const a of fighters)animate(a,STEP);FX.update(STEP)}held.clear()};
  window.place=(x1,x2)=>{const [a,b]=fighters;a.x=x1;b.x=x2;a.dir=1;b.dir=-1}},[i,j]);

 const moves=[['punch combo: jab',[],['punch']],['heavy punch',['right'],['punch']],['uppercut',['block'],['punch']],['kick combo: side kick',[],['kick']],['high kick',['right'],['kick']],['low kick',['block'],['kick']],['special',[],['special']]];
 for(let i=0;i<5;i++){
  const name=await page.evaluate(i=>chars[i].name,i);const results=[];
  for(const [label,hold,tap] of moves){
   await setup(i,(i+1)%5);
   const r=await page.evaluate(([hold,tap])=>{place(400,510);step(1,hold,tap);const type=fighters[0].move?.type;step(70);render(1/60);return{type,dmg:100-fighters[1].hp}},[hold,tap]);
   results.push(`${label}=${r.dmg}`);if(!(r.dmg>0))check(name+' '+label+' deals damage',false,JSON.stringify(r))}
  for(const [label,key] of [['air punch','punch'],['dive kick','kick']]){
   await setup(i,(i+1)%5);
   const dmg=await page.evaluate(key=>{place(400,520);step(1,['up'],['up']);step(14,['up']);step(1,[],[key]);step(60);return 100-fighters[1].hp},key);
   results.push(`${label}=${dmg}`);if(!(dmg>0))check(name+' '+label+' deals damage',false)}
  check(name+': all 9 attacks land',results.every(r=>!r.endsWith('=0')),results.join(', '))}

 await setup();
 check('punch and kick cycle through their variants',await page.evaluate(()=>{const seen=[];for(const k of ['punch','punch','punch','kick','kick','kick']){place(200,900);step(1,[],[k]);seen.push(fighters[0].move?.name);step(60)}return seen.join()==='jab,cross,upper,side,high,low'}));
 await setup();
 const block=await page.evaluate(()=>{place(400,510);fighters[1].plan='block';held.clear();tapped.add('kick');for(let s=0;s<60;s++){fighters[1].think=1e9;fighters[1].plan='block';update(STEP)}return 100-fighters[1].hp});
 check('blocking reduces damage',block>=1&&block<=2,'damage '+block);
 await setup();
 const jumpOver=await page.evaluate(()=>{place(400,520);const b=fighters[1];b.jump=1;b.vy=600;step(6);step(1,['block'],['kick']);step(20);return 100-b.hp});
 check('low kick misses a jumping opponent',jumpOver===0,'damage '+jumpOver);
 await setup();
 check('attack out of range does no damage',await page.evaluate(()=>{place(150,800);step(1,[],['punch']);step(40);return fighters[1].hp===100}));
 await setup();
 const phys=await page.evaluate(()=>{place(300,800);step(1,['up'],['up']);let peak=0,t=0;const shadows=[];while(fighters[0].jump>0&&t<200){step(1,['up']);peak=Math.max(peak,fighters[0].jump);shadows.push(shadowStrength(fighters[0]));t++}return{peak,air:t/60,min:Math.min(...shadows),end:shadowStrength(fighters[0]),land:fighters[0].jump}});
 check('jump rises, falls and lands',phys.peak>90&&phys.air>.5&&phys.air<1&&phys.land===0,`height ${phys.peak|0}px, ${phys.air.toFixed(2)}s`);
 check('shadow shrinks with height and returns on landing',phys.min<.7&&phys.end===1,`${phys.min.toFixed(2)} to ${phys.end}`);
 await setup();
 const flip=await page.evaluate(()=>{place(300,800);step(1,['up'],['up']);step(12,['up']);step(1,['up'],['up']);return fighters[0].flip>0&&fighters[0].airJumps===1});
 check('second jump does a flip',flip);
 await setup();
 const walls=await page.evaluate(()=>{place(100,900);step(200,['left']);const a=fighters[0].x;place(900,1000);step(200,['right']);return[a,fighters[0].x,fighters[1].x]});
 check('walls keep fighters inside the arena',walls[0]===70&&walls[2]<=1030&&walls[1]<walls[2],walls.map(v=>v|0).join(', '));
 await setup();
 const gap=await page.evaluate(()=>{place(400,600);let min=999;for(let s=0;s<120;s++){step(1,['right']);min=Math.min(min,fighters[1].x-fighters[0].x)}return min});
 check('fighters cannot walk through each other',gap>=95.9,'closest '+gap.toFixed(1));
 await setup();
 const run=await page.evaluate(()=>{place(100,1000);step(30,['right']);const walk=fighters[0].x-100;place(100,1000);step(30,['right','run']);return[walk,fighters[0].x-100]});
 check('running is faster than walking',run[1]>run[0]*1.5,run.map(v=>v|0).join(' vs '));
 await setup();
 const dodge=await page.evaluate(()=>{place(400,520);const b=fighters[1];const x=fighters[0].x;step(1,[],['dodge']);step(20);return x-fighters[0].x});
 check('dodge steps backward',dodge>60,(dodge|0)+'px');
 await setup();
 const kd=await page.evaluate(()=>{place(400,510);const b=fighters[1],seen=new Set();step(1,[],['special']);for(let s=0;s<200;s++){step(1);seen.add(b.state)}return[...seen]});
 check('special knocks down, then the fighter gets up',['fall','down','getup','idle'].every(s=>kd.includes(s)),kd.join(' > '));
 await setup();
 const combo=await page.evaluate(()=>{place(400,500);let best=0,crit=false;for(let s=0;s<90;s++){step(1,['punch']);best=Math.max(best,fighters[0].combo)}return best});
 check('consecutive hits count as a combo',combo>=2,'best '+combo);
 await setup();
 const counter=await page.evaluate(()=>{place(400,510);const b=fighters[1];strike(b,'special');step(1,[],['punch']);step(10);return{txt:FX.texts.map(t=>t.text),hp:b.hp}});
 check('counter hit is detected',counter.txt.includes('COUNTER!'),counter.txt.join(','));
 await setup();
 const ko=await page.evaluate(async()=>{place(400,510);fighters[1].hp=3;step(1,[],['kick']);step(200);return{over,hp:fighters[1].hp,state:fighters[1].state}});
 check('KO ends the match with the loser down',ko.over&&ko.hp===0&&ko.state==='down',JSON.stringify(ko));
 await page.waitForTimeout(2600);
 check('victory screen appears',await page.evaluate(()=>!$('#end').classList.contains('hidden')&&$('#endTitle').textContent==='VICTORY'));
 await setup();
 check('time up gives the win to the healthier fighter',await page.evaluate(()=>{place(200,900);fighters[1].hp=50;seconds=.05;step(10);return over&&$('#message').textContent==='TIME UP!'}));

 /* real-time loop: every arena, menu to fight to menu */
 await page.evaluate(()=>toLobby());
 for(const id of await page.evaluate(()=>Stages.list)){
  await page.click(`.stage[data-stage="${id}"]`);await page.click('#launch');await page.waitForTimeout(500);
  const ok=await page.evaluate(id=>inMatch&&stage===id&&$('#stageName').textContent===Stages.name(id),id);if(!ok)check('arena '+id,false);
  await page.click('#back')}
 check('all 9 arenas load from the menu',errors.length===0,errors.join(' | '));
 await page.click('#launch');await page.waitForFunction(()=>running,null,{timeout:6000});
 const before=await page.evaluate(()=>fighters[0].x);await page.keyboard.down('d');await page.waitForTimeout(250);await page.keyboard.up('d');
 check('keyboard moves the fighter',await page.evaluate(b=>fighters[0].x>b+30,before));
 await page.keyboard.press('d');await page.keyboard.down('d');await page.waitForTimeout(120);
 check('double-tap forward runs',await page.evaluate(()=>held.has('run')));await page.keyboard.up('d');
 await page.keyboard.press('p');const t0=await page.evaluate(()=>[paused,seconds]);await page.waitForTimeout(500);
 check('pause freezes the fight',t0[0]&&await page.evaluate(t=>seconds===t,t0[1]));
 await page.click('#pauseOptions');check('settings open from the pause menu',await page.evaluate(()=>$('#options').open&&$$('.slot').length===2));
 await page.click('#options [data-close]');await page.click('#restart');check('restart starts a fresh round',await page.evaluate(()=>!paused&&seconds===99&&fighters[0].hp===100));
 check('CPU fights back',await page.waitForFunction(()=>fighters[0].hp<100,null,{timeout:30000}).then(()=>true,()=>false));
 check('no script errors during play',errors.length===0,errors.join(' | '));

 check('fighter names',await page.evaluate(()=>chars.map(c=>c.name).join()==='NADIM,NADIA,BILKIS,KAYESH,MAHIM'));
 await page.evaluate(()=>toLobby());await page.click('.setup .label');
 check('lobby music plays in the lobby',await page.evaluate(()=>musicTrack==='lobby'&&musicTimer!==null));
 await page.click('#launch');
 check('lobby music stops in the arena',await page.evaluate(()=>musicTrack==='arena'));
 await page.click('#back');
 check('lobby music returns with the lobby',await page.evaluate(()=>musicTrack==='lobby'));
 await page.click('#musicBtn');check('music button silences the lobby',await page.evaluate(()=>musicTimer===null));await page.click('#musicBtn');

 /* phone: touch controls in portrait and landscape */
 for(const [label,viewport] of [['portrait',{width:393,height:851}],['landscape',{width:851,height:393}],['small phone landscape',{width:640,height:340}]]){
  const e=[],m=await open(browser,srv.url,{errors:e,context:{viewport,hasTouch:true,isMobile:true,deviceScaleFactor:2.75}});
  await m.screenshot({path:`/tmp/df-menu-${label.replace(/ /g,'-')}.png`});await m.tap('#playCpu');await m.tap('#launch');await m.waitForFunction(()=>running,null,{timeout:6000});
  const inside=await m.evaluate(()=>[...$$('.mobile-controls button'),$('#stick'),$('#pauseBtn')].every(el=>{const r=el.getBoundingClientRect();return r.width>=30&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1}));
  check(label+': all controls are on screen',inside);
  const cdp=await m.context().newCDPSession(m);
  const at=async sel=>m.evaluate(s=>{const r=$(s).getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,w:r.width}},sel);
  const s=await at('#stick'),p=await at('[data-key="punch"]');const x0=await m.evaluate(()=>fighters[0].x);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:s.x,y:s.y,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:s.x+s.w*.4,y:s.y,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:s.x+s.w*.4,y:s.y,id:1},{x:p.x,y:p.y,id:2}]});
  const both=await m.evaluate(()=>held.has('right')&&held.has('punch'));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await m.waitForTimeout(100);
  check(label+': joystick and button work together and release',both&&await m.evaluate(()=>held.size===0));
  await m.screenshot({path:`/tmp/df-${label.replace(/ /g,'-')}.png`});
  check(label+': no script errors',e.length===0,e.join(' | '));await m.context().close()}
 await browser.close();srv.close();process.exit(summary()?1:0)})();
