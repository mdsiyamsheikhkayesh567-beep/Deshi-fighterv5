/* node difficulty.js — a scripted "player" fights each CPU level many times. */
const {serve,launch,open}=require('./helpers');
(async()=>{const srv=await serve(process.argv[2]),b=await launch(),p=await open(b,srv.url);
 const r=await p.evaluate(()=>{const out={};let seed=1;Math.random=()=>(seed=seed*16807%2147483647)/2147483647;
  FX.update=FX.impact=()=>{};audioInit=()=>false;say=()=>{};
  for(const lv of ['normal','hard']){let wins=0,taken=0,dealt=0,N=40;
   for(let m=0;m<N;m++){level=lv;chosen=m%5;begin([m%5,(m+1+m%3)%5]);cancelAnimationFrame(raf);timers.forEach(clearTimeout);timers=[];running=true;let cool=0,guard=0;
    for(let s=0;s<60*100&&!over;s++){const [a,e]=fighters,d=Math.abs(a.x-e.x),fwd=a.dir>0?'right':'left';held.clear();cool-=STEP;guard-=STEP;
     /* a fairly aggressive human: walks in, mixes attacks, sometimes blocks an incoming move */
     if(e.move&&d<190&&Math.random()<.04)guard=.3;
     if(guard>0)held.add('block');else if(d>135)held.add(fwd);else if(cool<=0){cool=.22+Math.random()*.2;const x=Math.random();if(x>.75)held.add(fwd);tapped.add(x<.08&&a.specialCd<=0?'special':x<.55?'punch':'kick')}
     update(STEP);animate(a,STEP);animate(e,STEP)}
    if(fighters[0].hp>fighters[1].hp)wins++;dealt+=100-fighters[1].hp;taken+=100-fighters[0].hp}
   out[lv]={playerWinRate:Math.round(wins/N*100)+'%',avgDamageYouTake:Math.round(taken/N),avgDamageCpuTakes:Math.round(dealt/N)}}
  return out});
 console.log(JSON.stringify(r));await b.close();srv.close()})();
