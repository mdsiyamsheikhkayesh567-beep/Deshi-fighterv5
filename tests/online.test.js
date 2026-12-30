/* node online.test.js — two real browser contexts connected by WebRTC through a local PeerJS server. */
const {serve,check,summary,launch,open,PeerServer}=require('./helpers');
(async()=>{
 const peerPort=9123,signal=PeerServer({port:peerPort,host:'127.0.0.1',path:'/'});
 const srv=await serve(),browser=await launch(),he=[],ge=[];
 const host=await open(browser,srv.url,{peerPort,errors:he}),guest=await open(browser,srv.url,{peerPort,errors:ge});
 const wait=(p,fn,arg,ms=12000)=>p.waitForFunction(fn,arg,{timeout:ms}).then(()=>true,()=>false);
 const sleep=ms=>host.waitForTimeout(ms);

 await host.click('#menuRoom:visible, #roomBtn:visible');await host.click('#createRoom');
 check('create room shows a 5-letter code',await wait(host,()=>/^[A-Z2-9]{5}$/.test($('#roomCode').textContent)));
 const code=await host.textContent('#roomCode');

 await guest.click('#menuRoom:visible, #roomBtn:visible');await guest.fill('#joinCode','ZZZZZ');await guest.click('#joinRoom');
 check('wrong code gives a clear message',await wait(guest,()=>/No room/.test($('#roomStatus').textContent)));

 await guest.goto(srv.url+'?room='+code);await guest.waitForFunction(()=>window.DF_NET);
 check('invite link fills in the code',await guest.inputValue('#joinCode')===code);
 await guest.click('#joinRoom');
 check('both see the waiting room',await wait(guest,()=>!$('#rbWait').classList.contains('hidden'))&&await wait(host,()=>$('#slot1 b').textContent!=='WAITING…'));

 const third=await open(browser,srv.url,{peerPort});await third.click('#menuRoom:visible, #roomBtn:visible');await third.fill('#joinCode',code);await third.click('#joinRoom');
 check('a third player is turned away',await wait(third,()=>/already has two/.test($('#roomStatus').textContent)));await third.context().close();

 await host.click('#roomPick button:nth-child(2)');await guest.click('#roomPick button:nth-child(5)');await host.selectOption('#roomStage','neon');
 check('fighters and arena sync to both players',await wait(guest,()=>stage==='neon'&&$('#slot0 b').textContent==='NADIA'&&$('#slot1 b').textContent==='MAHIM')&&await wait(host,()=>$('#slot1 b').textContent==='MAHIM'));
 await host.screenshot({path:'/tmp/df-room.png'});
 await host.click('#readyBtn');
 check('ready status reaches the friend',await wait(guest,()=>$('#slot0 em').textContent.startsWith('READY')));
 await sleep(1200);check('match waits until both are ready',await host.evaluate(()=>!inMatch));
 await guest.click('#readyBtn');
 check('countdown starts for both',await wait(host,()=>inMatch)&&await wait(guest,()=>inMatch));
 await wait(host,()=>running);const t1=Date.now();await wait(guest,()=>running);
 check('fight starts together',Math.abs(Date.now()-t1)<400,(Date.now()-t1)+'ms apart');
 const setup=p=>p.evaluate(()=>[stage,fighters[0].f.id,fighters[1].f.id].join());
 check('same arena and fighters on both',await setup(host)===await setup(guest),await setup(guest));

 const state=p=>p.evaluate(()=>({x:fighters.map(a=>Math.round(a.x)),hp:fighters.map(a=>a.hp),t:Math.ceil(seconds)}));
 const gx=(await state(host)).x[1];
 await guest.keyboard.down('a');await sleep(500);await guest.keyboard.up('a');await sleep(400);
 let h=await state(host),g=await state(guest);
 check('friend\'s input moves their fighter on the host',h.x[1]<gx-60,gx+' -> '+h.x[1]);
 check('positions match on both screens',Math.abs(h.x[0]-g.x[0])<=3&&Math.abs(h.x[1]-g.x[1])<=3,JSON.stringify([h.x,g.x]));

 /* walk into range, then trade hits */
 await host.evaluate(()=>{fighters[0].x=480;fighters[1].x=600});await sleep(400);
 await guest.evaluate(()=>{window.heard={hit:0,thud:0};const o=EVENTS_OUT.hit;EVENTS_OUT.hit=(...a)=>{heard.hit++;o(...a)};const th=thud;thud=(x)=>{heard.thud++;th(x)}});
 await guest.keyboard.press('k');await sleep(900);
 h=await state(host);g=await state(guest);
 check('friend\'s attack damages the host once',h.hp[0]<100&&h.hp[0]>85,'hp '+h.hp[0]);
 check('health is identical on both',h.hp.join()===g.hp.join(),JSON.stringify([h.hp,g.hp]));
 check('friend gets the same hit effect and sound',await guest.evaluate(()=>heard.hit===1&&heard.thud===1),JSON.stringify(await guest.evaluate(()=>heard)));
 await host.evaluate(()=>{fighters[0].x=480;fighters[1].x=600});await sleep(500);
 await host.keyboard.press('j');await sleep(800);
 h=await state(host);g=await state(guest);
 check('host attack syncs to the friend',h.hp[1]<100&&h.hp.join()===g.hp.join(),JSON.stringify([h.hp,g.hp]));
 check('timer matches',Math.abs(h.t-g.t)<=1,h.t+' / '+g.t);

 /* dropped connection */
 await guest.evaluate(()=>DF_NET.drop());
 const paused=await wait(host,()=>frozen,null,12000);
 check('disconnect is detected and the fight freezes',paused,await host.textContent('#notice'));
 check('friend reconnects automatically',await wait(host,()=>!frozen,null,18000)&&await wait(guest,()=>!frozen&&running,null,18000));
 await sleep(700);h=await state(host);g=await state(guest);
 check('health survives the reconnect',h.hp.join()===g.hp.join()&&h.hp[0]<100,JSON.stringify([h.hp,g.hp]));

 /* knockout, result, rematch */
 await host.evaluate(()=>{fighters[0].x=480;fighters[1].x=600;fighters[1].hp=1});await sleep(500);
 await host.keyboard.press('k');
 check('both see the result screen',await wait(host,()=>!$('#end').classList.contains('hidden'))&&await wait(guest,()=>!$('#end').classList.contains('hidden')));
 check('winner and loser are told correctly',await host.textContent('#endTitle')==='VICTORY'&&await guest.textContent('#endTitle')==='DEFEAT');
 await guest.click('#again');
 check('host is told a rematch is wanted',await wait(host,()=>/REMATCH/.test($('#endSub').textContent)));
 await host.click('#again');
 check('rematch starts with full health on both',await wait(host,()=>inMatch&&!over&&fighters[1].hp===100)&&await wait(guest,()=>inMatch&&!over&&fighters[1].hp===100));
 await wait(host,()=>running);await wait(guest,()=>running);

 /* second result, then back to the waiting room */
 await host.evaluate(()=>{fighters[1].x=600;fighters[0].x=480;fighters[0].hp=1});await sleep(500);await guest.keyboard.press('k');
 await wait(host,()=>!$('#end').classList.contains('hidden'));await wait(guest,()=>!$('#end').classList.contains('hidden'));
 check('friend can win too',await guest.textContent('#endTitle')==='VICTORY'&&await host.textContent('#endTitle')==='DEFEAT');
 await guest.click('#change');
 check('change fighter returns both to the waiting room',await wait(host,()=>$('#roomBox').open&&!inMatch)&&await wait(guest,()=>$('#roomBox').open&&!inMatch));
 await guest.click('#roomPick button:nth-child(2)');await wait(host,()=>$('#slot1 b').textContent==='NADIA');
 await host.click('#readyBtn');await guest.click('#readyBtn');
 check('mirror match starts, second fighter recoloured',await wait(guest,()=>inMatch&&fighters[0].f.id===fighters[1].f.id&&fighters[1].alt));

 await guest.click('#back');
 check('leaving tells the other player',await wait(host,()=>!inMatch&&/left the room/.test($('#roomStatus').textContent)));
 check('no script errors on either side',!he.length&&!ge.length,[...he,...ge].join(' | '));
 await browser.close();srv.close();process.exit(summary()?1:0)})();
