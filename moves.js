'use strict';
/* Fighter data, poses, attack timelines and hitboxes. No drawing or game logic here.
   Angles are degrees from "hanging straight down"; positive points the way the fighter faces. */

const chars=[
 {id:'shadow',name:'NADIM',style:'BALANCED STRIKER',bio:'Silent night-runner. Waits, reads, then strikes.',gender:'male',pitch:1,power:8,speed:7,def:7,size:1,
  accent:'#22d3c5',special:{name:'PHANTOM KICK',anim:'fly',fx:'shadow',color:'#7df9ee'}},
 {id:'dragon-queen',name:'NADIA',style:'PRECISION MARTIAL ARTIST',bio:'Temple-trained. Every strike is placed, never thrown.',gender:'female',pitch:1,power:7,speed:9,def:6,size:.97,
  accent:'#f5b942',special:{name:'DRAGON DIVE',anim:'fly',fx:'dragon',color:'#ffb12e'}},
 {id:'venom-queen',name:'BILKIS',style:'AGILE TRICKSTER',bio:'Laughs while she fights. Never where you expect.',gender:'female',pitch:.9,power:8,speed:9,def:5,size:.97,
  accent:'#9cf04c',special:{name:'TOXIC FANG',anim:'rush',fx:'venom',color:'#a8ff4d'}},
 {id:'blaze',name:'KAYESH',style:'RUSH-DOWN BRAWLER',bio:'All heart, all forward. Defense is for later.',gender:'male',pitch:1.15,power:9,speed:8,def:6,size:1,
  accent:'#ff8a1f',special:{name:'INFERNO KICK',anim:'fly',fx:'blaze',color:'#ff7a1a'}},
 {id:'titan',name:'MAHIM',style:'HEAVY GRAPPLER',bio:'A wrestling champion who does not move for anyone.',gender:'male',pitch:.72,power:10,speed:4,def:10,size:1.1,
  accent:'#e8404c',special:{name:'QUAKE HAMMER',anim:'rush',fx:'quake',color:'#ffd58a'}}];

/* pose: lean, head, aF/aB = [upper arm, elbow bend], lF/lB = [thigh, knee bend], x/y = body shift, rot = whole body */
const P=(lean,aF,aB,lF,lB,o={})=>({lean,aF,aB,lF,lB,head:o.head||0,x:o.x||0,y:o.y||0,rot:o.rot||0});
const POSE={
 guard:P(8,[38,112],[18,126],[22,-24],[-20,-18]),
 block:P(-4,[72,112],[62,118],[34,-52],[-16,-46],{head:10}),
 hit:P(-24,[-18,48],[-42,42],[30,-32],[-8,-14],{head:-22,x:-10}),
 hitLow:P(28,[20,60],[-20,70],[34,-56],[-20,-30],{head:16,x:-8}),
 jabWind:P(2,[18,132],[30,118],[26,-24],[-22,-18],{x:-6}),
 jab:P(17,[92,0],[8,130],[34,-30],[-28,-8],{x:20}),
 crossWind:P(-7,[52,104],[-32,128],[22,-22],[-20,-24],{x:-10}),
 cross:P(27,[18,128],[95,0],[40,-40],[-34,-4],{x:30,head:4}),
 upperWind:P(30,[-28,72],[30,122],[46,-72],[-14,-62]),
 upper:P(-8,[138,42],[8,122],[22,-12],[-26,-6],{x:24,head:-6}),
 hookWind:P(-14,[-70,95],[45,118],[30,-36],[-28,-24],{x:-18,head:6}),
 hook:P(30,[98,34],[-35,108],[46,-46],[-40,-6],{x:42,head:8}),
 kickChamber:P(-8,[45,104],[5,98],[88,-118],[-6,-12]),
 sideKick:P(-30,[20,82],[-35,62],[95,-2],[-8,-8],{x:14,head:14}),
 highChamber:P(-12,[40,102],[-10,92],[108,-126],[-4,-10]),
 highKick:P(-40,[0,72],[-55,46],[134,-4],[-6,-6],{x:10,head:22}),
 lowWind:P(20,[50,92],[-10,112],[-30,-62],[20,-42]),
 sweep:P(24,[60,62],[-50,52],[64,-4],[-22,-106],{x:16}),
 airTuck:P(10,[60,92],[-20,102],[72,-108],[20,-96]),
 airRise:P(2,[140,40],[-30,72],[48,-74],[-12,-32]),
 airFall:P(6,[78,54],[-60,62],[30,-30],[-22,-50]),
 airPunch:P(30,[68,0],[-40,102],[30,-80],[-40,-72]),
 diveKick:P(-24,[-30,62],[108,62],[56,-2],[20,-118],{head:14}),
 specialWind:P(20,[-55,88],[-40,98],[52,-86],[-24,-62],{x:-16}),
 flyKick:P(-42,[-45,36],[70,72],[92,0],[18,-112],{head:24,x:34,y:-44}),
 spWindP:P(-8,[-62,102],[40,122],[40,-50],[-30,-30],{x:-20}),
 spPunch:P(30,[94,0],[-55,72],[58,-62],[-48,0],{x:55}),
 land:P(24,[30,82],[-10,92],[50,-92],[-6,-86]),
 dodge:P(-20,[55,105],[40,120],[42,-60],[-42,-22],{head:6}),
 runA:P(22,[-38,88],[62,88],[58,-38],[-34,-26]),
 runPass:P(20,[10,96],[14,96],[14,-20],[8,-108],{y:-7}),
 runB:P(22,[62,88],[-38,88],[-34,-26],[58,-38]),
 fall:P(-30,[120,30],[80,40],[52,-50],[26,-30],{head:-18,rot:-42}),
 down:P(-6,[140,28],[112,32],[34,-44],[6,-12],{rot:-88}),
 getup:P(42,[30,60],[-20,40],[80,-120],[-20,-100],{head:-10}),
 lose:P(34,[14,12],[-6,14],[86,-92],[-6,-118],{head:30}),
 /* victory poses, one per fighter */
 win:P(-6,[172,8],[-18,30],[14,-4],[-14,-4],{head:-6}),
 'win-shadow':P(4,[34,128],[28,134],[12,-6],[-14,-6],{head:14}),
 'win-dragon-queen':P(2,[78,96],[62,112],[76,-112],[-6,-6],{head:4}),
 'win-venom-queen':P(-9,[152,112],[-30,78],[22,-8],[-24,-4],{head:-8}),
 'win-blaze':P(-10,[170,6],[55,118],[28,-24],[-28,-10],{head:-12}),
 'win-titan':P(-3,[96,86],[-96,-86],[24,-18],[-24,-14],{head:-6})};

/* dur/hit in seconds. box = [x0,x1,y0,y1]: x forward from the attacker, y height above the attacker's feet. */
const MOVES={
 punch:{variants:['jab','cross','upper'],dur:.34,hit:.12,dmg:5,push:20,cd:.3},
 kick:{variants:['side','high','low'],dur:.5,hit:.2,dmg:7.5,push:30,cd:.46},
 heavy:{variants:['hook'],dur:.52,hit:.23,dmg:8.5,push:44,cd:.5},
 uppercut:{variants:['upper'],dur:.46,hit:.17,dmg:7,push:24,cd:.46},
 highkick:{variants:['high'],dur:.6,hit:.25,dmg:9.5,push:40,cd:.56},
 lowkick:{variants:['low'],dur:.46,hit:.18,dmg:6.5,push:22,cd:.42},
 airpunch:{variants:['air'],dur:.34,hit:.1,dmg:6,push:26,cd:.3},
 airkick:{variants:['dive'],dur:.55,hit:.12,dmg:9,push:36,cd:.3},
 special:{variants:['fly'],dur:.8,hit:.34,dmg:15,push:70,cd:2.6}};
const BOXES={
 jab:[20,100,170,232],cross:[20,110,165,230],upper:[10,92,140,280],hook:[20,116,150,238],
 side:[20,130,100,180],high:[10,122,165,280],low:[20,136,0,62],
 air:[0,102,60,225],dive:[0,114,-10,150],fly:[-10,158,50,235],rush:[0,150,85,228]};
const TRACKS={
 jab:[[0,'jabWind'],[.05,'jabWind'],[.12,'jab'],[.2,'jab'],[.34,'guard']],
 cross:[[0,'crossWind'],[.05,'crossWind'],[.12,'cross'],[.21,'cross'],[.34,'guard']],
 upper:[[0,'upperWind'],[.08,'upperWind'],[.17,'upper'],[.27,'upper'],[.46,'guard']],
 hook:[[0,'guard'],[.14,'hookWind'],[.23,'hook'],[.33,'hook'],[.52,'guard']],
 side:[[0,'kickChamber'],[.11,'kickChamber'],[.2,'sideKick'],[.31,'sideKick'],[.4,'kickChamber'],[.5,'guard']],
 high:[[0,'guard'],[.14,'highChamber'],[.25,'highKick'],[.37,'highKick'],[.48,'highChamber'],[.6,'guard']],
 low:[[0,'lowWind'],[.1,'lowWind'],[.18,'sweep'],[.3,'sweep'],[.46,'guard']],
 air:[[0,'airTuck'],[.1,'airPunch'],[.25,'airPunch'],[.34,'airFall']],
 dive:[[0,'airTuck'],[.11,'diveKick'],[.55,'diveKick']],
 fly:[[0,'specialWind'],[.22,'specialWind'],[.34,'flyKick'],[.56,'flyKick'],[.66,'airTuck'],[.8,'guard']],
 rush:[[0,'spWindP'],[.24,'spWindP'],[.34,'spPunch'],[.58,'spPunch'],[.8,'guard']]};

const mix=(a,b,t)=>Array.isArray(a)?[mix(a[0],b[0],t),mix(a[1],b[1],t)]:a+(b-a)*t;
function blend(a,b,t){const o={};for(const k in a)o[k]=mix(a[k],b[k],t);return o}
const smooth=u=>u*u*(3-2*u);
/* strikes snap out quickly and settle; recoveries ease both ways */
const SNAP={jab:1,cross:1,upper:1,hook:1,sideKick:1,highKick:1,sweep:1,flyKick:1,spPunch:1,diveKick:1,airPunch:1};
function track(name,time){
 const k=TRACKS[name];let i=0;while(i<k.length-2&&time>k[i+1][0])i++;
 const [t0,a]=k[i],[t1,b]=k[i+1];let u=Math.max(0,Math.min(1,(time-t0)/(t1-t0||1)));
 u=SNAP[b]&&a!==b?1-Math.pow(1-u,2.6):smooth(u);
 return blend(POSE[a],POSE[b],u)}
function walkPose(phase){
 const s=Math.sin(phase),c=Math.cos(phase),g=POSE.guard;
 return{...g,lF:[4+28*s,-18-36*Math.max(0,c)],lB:[-2-28*s,-18-36*Math.max(0,-c)],aF:[38-9*s,112],aB:[18+9*s,126],lean:9+2*Math.abs(c),y:-Math.abs(c)*3}}
function runPose(phase){
 const cycle=((phase/(Math.PI*2))%1+1)%1*4,keys=[POSE.runA,POSE.runPass,POSE.runB,POSE.runPass],i=cycle|0;
 const p=blend(keys[i],keys[(i+1)%4],cycle-i);
 /* the second passing step swaps which leg is planted */
 if(i>=2){const q=i===3?cycle-i:1;const a=POSE.runPass.lF,b=POSE.runPass.lB;if(i===2){p.lF=mix(POSE.runB.lF,b,cycle-i);p.lB=mix(POSE.runB.lB,a,cycle-i)}else{p.lF=mix(b,POSE.runA.lF,q);p.lB=mix(a,POSE.runA.lB,q)}}
 return p}
