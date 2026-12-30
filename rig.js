'use strict';
/* Jointed fighters drawn in code. Skeleton = the pose; on top of it: muscle-shaped limbs with
   form shading, clothing, face with expressions, hair and cloth with secondary motion. */

const LOOKS={
 'shadow':{skin:'#c48a62',top:'#28335a',trim:'#22c7c0',pants:'#20273f',sleeve:'#28335a',wrap:'#179f9c',glove:'#14777a',boot:'#171c30',sole:'#22c7c0',belt:'#1fbdb6',hair:'#151a2c',eye:'#3a2418',lip:'#8e4b3f',bulk:1.02},
 'dragon-queen':{female:true,skin:'#e0a57c',top:'#c01c36',trim:'#f4bd45',pants:'#2b1a22',sleeve:'#c01c36',wrap:'#e9ae3a',glove:'#8d1226',boot:'#a01530',sole:'#f4bd45',belt:'#f4bd45',hair:'#1d100d',eye:'#3b1d10',lip:'#b32a45',bulk:.9},
 'venom-queen':{female:true,skin:'#c78c66',top:'#7433bd',trim:'#93e84a',pants:'#2a2434',sleeve:'#c78c66',wrap:'#7bd13a',glove:'#4c9a22',boot:'#4f2390',sole:'#93e84a',belt:'#93e84a',hair:'#46197c',eye:'#4a7a18',lip:'#7a2a78',bulk:.9},
 'blaze':{skin:'#ad6f48',top:'#f37c17',trim:'#ffd23d',pants:'#2e2f39',sleeve:'#ad6f48',wrap:'#efe0bd',glove:'#d9c194',boot:'#e6e2d8',sole:'#f37c17',belt:'#ffcf33',hair:'#1c110c',eye:'#4a2710',lip:'#8a4436',bulk:1.1},
 'titan':{skin:'#915838',top:'#915838',trim:'#d9a441',pants:'#17764e',sleeve:'#915838',wrap:'#2a2226',glove:'#915838',boot:'#915838',sole:'#2a2226',belt:'#d8333f',hair:'#171210',eye:'#2a170c',lip:'#6f352a',bulk:1.45,big:true}};

const INK='#140d16';
const rgbCache={};
/* lighten (f>1) or darken (f<1) a hex colour */
function shade(hex,f){const key=hex+f;if(rgbCache[key])return rgbCache[key];const n=parseInt(hex.slice(1),16);
 return rgbCache[key]='rgb('+[n>>16,n>>8&255,n&255].map(v=>Math.round(f<=1?v*f:v+(255-v)*(f-1)))+')'}
const vec=(deg,len)=>[Math.sin(deg*Math.PI/180)*len,Math.cos(deg*Math.PI/180)*len];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const lerp2=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

/* smooth closed outline through points */
function spline(c,p){const n=p.length;c.beginPath();c.moveTo((p[n-1][0]+p[0][0])/2,(p[n-1][1]+p[0][1])/2);
 for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];if(a[2])c.lineTo(a[0],a[1]),c.lineTo((a[0]+b[0])/2,(a[1]+b[1])/2);else c.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2)}c.closePath()}
function shape(c,pts,fill,line=1.6){spline(c,pts);c.fillStyle=fill;c.fill();if(line){c.lineWidth=line;c.strokeStyle=INK;c.stroke()}}
function stroke(c,pts,color,width){c.beginPath();c.moveTo(pts[0][0],pts[0][1]);if(pts.length===3)c.quadraticCurveTo(pts[1][0],pts[1][1],pts[2][0],pts[2][1]);else for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke()}
/* shading across a shape: dark on the rear side, light on the side facing the key light */
function tone3(c,color,x0,y0,x1,y1){const g=c.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,shade(color,.62));g.addColorStop(.45,color);g.addColorStop(.8,color);g.addColorStop(1,shade(color,1.22));return g}

/* Materials: how each surface catches the light. matte cloth shows weave and no shine, leather and metal
   shine sharply, skin has a soft warm sheen, hair and satin a narrow band. */
const MATERIAL={skin:{soft:.13,sharp:0,tex:'pore',tint:'255,214,180'},cloth:{soft:.07,sharp:0,tex:'weave',tint:'230,235,255'},
 leather:{soft:.14,sharp:.5,tex:'pore',tint:'255,255,255'},satin:{soft:.18,sharp:.3,tex:'weave',tint:'255,245,215'},
 metal:{soft:.3,sharp:.85,tex:null,tint:'255,250,220'},latex:{soft:.16,sharp:.42,tex:null,tint:'225,225,255'}};
let materials=new Map(),useMaterials=true;
const materialOf=color=>MATERIAL[materials.get(color)||'cloth'];
const textures={},patterns=new WeakMap();
function texture(c,kind){
 let t=textures[kind];
 if(!t){t=textures[kind]=document.createElement('canvas');t.width=t.height=48;const x=t.getContext('2d');
  if(kind==='weave'){for(let y=0;y<48;y+=3)for(let i=(y%6?1:0);i<48;i+=3){x.fillStyle='rgba(0,0,0,.17)';x.fillRect(i,y,1.4,1.4);x.fillStyle='rgba(255,255,255,.09)';x.fillRect(i+1.4,y+1.4,1,1)}}
  else{let n=7;for(let i=0;i<260;i++){n=n*16807%2147483647;const px=n%48;n=n*16807%2147483647;x.fillStyle=i%2?'rgba(60,20,10,.13)':'rgba(255,235,220,.11)';x.fillRect(px,n%48,1.3,1.3)}}}
 let per=patterns.get(c);if(!per)patterns.set(c,per={});return per[kind]||(per[kind]=c.createPattern(t,'repeat'))}
/* adds grain and light inside the shape that is currently clipped; a-b runs along the lit side */
function sheen(c,m,a,b,width){
 const grain=m.tex&&width>8;
 const line=(alpha,w)=>{c.strokeStyle=`rgba(${m.tint},${alpha})`;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()};
 if(grain){c.fillStyle=texture(c,m.tex);c.fillRect(Math.min(a[0],b[0])-40,Math.min(a[1],b[1])-40,Math.abs(b[0]-a[0])+80,Math.abs(b[1]-a[1])+80)}
 line(m.soft,width*1.1);if(m.sharp){line(m.sharp*.5,width*.34);line(m.sharp,Math.max(1,width*.12))}}

/* A muscle segment from a to b. profile = [[t, frontWidth, backWidth], ...] along the bone. */
function muscle(c,a,b,profile,color,dim=1,line=1.6){
 const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,nx=uy,ny=-ux; /* n = front side when the limb hangs */
 const front=[],back=[];
 for(const [t,f,k] of profile){const px=a[0]+dx*t,py=a[1]+dy*t;front.push([px+nx*f,py+ny*f]);back.unshift([px-nx*k,py-ny*k])}
 const s=profile[0],e=profile[profile.length-1];
 const pts=[[a[0]-ux*Math.min(s[1],s[2])*.8,a[1]-uy*Math.min(s[1],s[2])*.8],...front,[b[0]+ux*Math.min(e[1],e[2])*.8,b[1]+uy*Math.min(e[1],e[2])*.8],...back];
 const w=Math.max(...profile.map(p=>p[1]));
 const fill=tone3(c,dim<1?shade(color,1).replace?color:color:color,a[0]-nx*w,a[1]-ny*w,a[0]+nx*w,a[1]+ny*w);
 shape(c,pts,fill,line);
 if(useMaterials&&w>7){c.save();spline(c,pts);c.clip();const o=w*.42;sheen(c,materialOf(color),[a[0]+nx*o+dx*.18,a[1]+ny*o+dy*.18],[a[0]+nx*o+dx*.72,a[1]+ny*o+dy*.72],w*.6);c.restore()}
 if(dim<1){spline(c,pts);c.fillStyle=`rgba(12,8,24,${(1-dim)*1.05})`;c.fill()}}
const scaleProfile=(p,k)=>p.map(([t,f,b])=>[t,f*k,b*k]);
const UPPER=[[0,8.5,9],[.22,11,9.5],[.55,11,9],[.82,7.5,7.5],[1,6.8,7]];
const FORE=[[0,7,7.4],[.24,10,8.5],[.55,7.6,6.8],[.85,5.4,5.2],[1,5,5]];
const THIGH=[[0,14,15],[.28,15.5,14],[.6,13,11.5],[.86,9,8.5],[1,8.5,8.5]];
const SHIN=[[0,8.5,8.8],[.22,8.8,13],[.45,7.6,10.5],[.75,5.8,6],[1,5.4,5.6]];

/* gloved / bare fist pointing along angle */
function fist(c,p,ang,color,r,dim){
 c.save();c.translate(p[0],p[1]);c.rotate(Math.atan2(Math.cos(ang*Math.PI/180),Math.sin(ang*Math.PI/180)));c.scale(r/10,r/10);
 const g=tone3(c,color,0,9,4,-9);
 shape(c,[[-4,-7],[4,-10],[12,-7],[14,0],[12,8],[4,9],[-4,7]],g);
 if(useMaterials){c.save();spline(c,[[-4,-7],[4,-10],[12,-7],[14,0],[12,8],[4,9],[-4,7]]);c.clip();sheen(c,materialOf(color),[-1,-5],[9,-6],7);c.restore()}
 for(const y of [-4.5,0,4.5])stroke(c,[[8,y],[13,y+.4]],'#0006',1.2);
 shape(c,[[0,2],[7,3],[10,7],[5,10],[0,8]],g,1.3); /* thumb */
 if(dim<1){spline(c,[[-4,-7],[4,-10],[12,-7],[14,0],[12,8],[4,10],[-4,7]]);c.fillStyle=`rgba(12,8,24,${1-dim})`;c.fill()}
 c.restore()}
/* shoe or bare foot; ang = direction the toe points (90 = forward along the floor) */
function footShape(c,ankle,ang,L,dim,big){
 c.save();c.translate(ankle[0],ankle[1]);c.rotate((90-ang)*Math.PI/180);const k=big?1.25:L.female?.92:1.05;c.scale(k,k);
 if(big){shape(c,[[-8,-6],[5,-7],[14,0],[23,3],[24,8],[8,9],[-8,8],[-10,1]],tone3(c,L.skin,0,8,0,-7));
  for(const x of [15,19])stroke(c,[[x,4],[x+1,8]],'#0005',1);
  shape(c,[[-9,-9],[6,-9],[8,-1],[-9,0]],L.wrap,1.2)}
 else{shape(c,[[-9,-9],[4,-10],[9,-2],[19,1],[23,6],[20,9,1],[-9,9,1],[-11,1]],tone3(c,L.boot,0,9,0,-9));
  shape(c,[[-10,6,1],[22,6,1],[21,10,1],[-10,10,1]],L.sole,1);
  for(const x of [3,7,11])stroke(c,[[x,-4],[x+3,0]],L.trim,1.3);
  stroke(c,[[-8,-6],[5,-7]],L.trim,2);
  if(useMaterials){stroke(c,[[-6,-6],[3,-5],[10,0]],'#ffffff55',2);stroke(c,[[9,1],[19,3]],'#ffffff88',1.6)}}
 if(dim<1){spline(c,[[-9,-9],[5,-9],[23,4],[22,9],[-9,9]]);c.fillStyle=`rgba(12,8,24,${1-dim})`;c.fill()}
 c.restore()}

/* hair / cloth tail that hangs from a point, trails behind movement and ripples in wind */
function chain(a,n,seg,angle,sway,time,phase=0){
 const pts=[a];let p=a;
 for(let i=1;i<=n;i++){const k=i/n;
  const ang=angle+sway.x*70*k+Math.sin(time*6-i*.9+phase)*7*k+sway.y*28*k;
  p=add(p,vec(-ang,seg));pts.push(p)}
 return pts}
function ribbon(c,pts,w0,w1,color,line=1.4){
 const L=[],R=[];
 pts.forEach((p,i)=>{const q=pts[Math.min(i+1,pts.length-1)],o=pts[Math.max(i-1,0)],dx=q[0]-o[0],dy=q[1]-o[1],l=Math.hypot(dx,dy)||1,w=w0+(w1-w0)*i/(pts.length-1);
  L.push([p[0]-dy/l*w,p[1]+dx/l*w]);R.unshift([p[0]+dy/l*w,p[1]-dx/l*w])});
 shape(c,[...L,...R],color,line)}

/* ---------- head ---------- */
function drawHead(c,id,L,head,tilt,expr,time,sway){
 const f=L.female,big=L.big;
 c.save();c.translate(head[0],head[1]);c.rotate(tilt*Math.PI/180);
 const k=big?1.08:f?.97:1;c.scale(k,k);
 const skin=c.createLinearGradient(-18,8,20,-8);skin.addColorStop(0,shade(L.skin,.66));skin.addColorStop(.5,L.skin);skin.addColorStop(1,shade(L.skin,1.18));
 /* hair behind the head */
 if(id==='dragon-queen'){const br=chain([-13,4],7,11,8,sway,time);ribbon(c,br,8,3.5,L.hair);
  for(let i=1;i<br.length-1;i++)stroke(c,[[br[i][0]-5,br[i][1]-2],[br[i][0]+5,br[i][1]+3]],'#ffffff30',1.2);
  shape(c,[[br[6][0]-5,br[6][1]-2],[br[6][0]+4,br[6][1]-3],[br[6][0]+4,br[6][1]+3],[br[6][0]-5,br[6][1]+3]],L.belt,1)}
 if(id==='venom-queen'){const s=sway.x*16+Math.sin(time*4)*1.5;shape(c,[[-2,-24],[-19,-17],[-22,0],[-24-s,19],[-12-s*.7,22],[-5,10],[4,-8]],tone3(c,L.hair,-24,10,4,-20))}
 if(id==='shadow'){shape(c,[[2,-27],[-16,-22],[-23,-6],[-22-sway.x*10,14],[-8,20],[8,18],[6,-6]],tone3(c,L.top,-22,8,10,-20))}
 if(id==='blaze'){const t=chain([-15,-8],4,9,64,sway,time,1);ribbon(c,t,3.5,2,L.belt,1);ribbon(c,chain([-15,-6],4,8,44,sway,time,2.4),3,1.5,shade(L.belt,.8),1)}
 /* skull and jaw in three-quarter profile: brow, nose, lips, chin */
 const jaw=big?3:f?-1:1.5;
 const face=[[-2,-21],[9,-18],[14,-10],[13.5,-5],[18.5,3],[13.5,5],[15,9],[13,12],[13+jaw*.4,17],[7+jaw,f?19:21],[-3,16+jaw],[-11,9],[-15,-3],[-12,-17]];
 shape(c,face,skin,1.5);
 /* cheek and jaw shading */
 stroke(c,[[-5,10],[0,15],[8,f?18:19]],shade(L.skin,.72),1.6);
 c.fillStyle=f?'rgba(220,70,90,.16)':'rgba(120,40,30,.1)';c.beginPath();c.ellipse(5,4,4.5,3,0,0,7);c.fill();
 /* ear */
 if(id!=='shadow'&&id!=='venom-queen'){shape(c,[[-8,-4],[-3,-3],[-3,4],[-6,7],[-9,2]],shade(L.skin,.94),1.1);stroke(c,[[-7,-1],[-5,1],[-6,4]],shade(L.skin,.68),1)}
 if(useMaterials){c.fillStyle='rgba(255,225,200,.22)';for(const [x,y,rx,ry] of [[5,-15,6,2.6],[6,1,3.6,2],[12.8,-1,1.3,3.4],[9,15,2.6,1.4]]){c.beginPath();c.ellipse(x,y,rx,ry,-.2,0,7);c.fill()}}
 /* nose */
 stroke(c,[[10,-6],[13.5,0],[17,3]],shade(L.skin,.74),1.4);stroke(c,[[12,4.5],[14.5,4]],'#5a2a20aa',1.2);
 /* eyes: near eye and foreshortened far eye */
 const eye=(x,w,near)=>{
  if(expr==='ko'){stroke(c,[[x-w,-6],[x+w,-3]],INK,1.5);stroke(c,[[x-w,-3],[x+w,-6]],INK,1.5);return}
  if(expr==='hurt'){stroke(c,[[x-w,-6],[x+w*.4,-4],[x-w,-2.5]],INK,1.6);return}
  if(expr==='win'&&id!=='shadow'){stroke(c,[[x-w,-3.5],[x,-7],[x+w,-3.5]],INK,1.8);return}
  const h=expr==='shout'?2.1:f?3:2.5;
  c.beginPath();c.moveTo(x-w,-4);c.quadraticCurveTo(x,-4-h*1.7,x+w,-4.6);c.quadraticCurveTo(x,-4+h*.8,x-w,-4);c.fillStyle='#f8f3ee';c.fill();
  c.save();c.clip();c.fillStyle=L.eye;c.beginPath();c.arc(x+w*.34,-4.6,2.3,0,7);c.fill();c.fillStyle=INK;c.beginPath();c.arc(x+w*.42,-4.6,1.15,0,7);c.fill();c.restore();
  c.fillStyle='#fff';c.fillRect(x+w*.1,-6,1.1,1.1);
  stroke(c,[[x-w-(f?1.5:0),f?-5:-4],[x,-4-h*1.75],[x+w,-4.6]],INK,f?1.9:1.4)};
 if(id==='venom-queen'){c.fillStyle='#5d1f8faa';c.beginPath();c.ellipse(6,-6.5,7,3.6,-.1,0,7);c.fill()}
 eye(5.5,4.6,true);eye(13,2,false);
 /* brows: angry when attacking */
 const angry=expr==='shout'?2.6:expr==='win'?-1:expr==='hurt'?-2.4:1;
 stroke(c,[[0,-10.5-(f?1:0)],[6,-12-(f?1:0)],[11,-10+angry]],shade(L.hair,1),f?1.5:2.8);stroke(c,[[12,-9.5+angry*.7],[15.5,-10]],L.hair,f?1.3:2.2);
 /* mouth */
 if(expr==='shout'){shape(c,[[7,8],[14,7],[13.5,13],[9,14]],'#4a0f17',1.2);stroke(c,[[8.5,9],[13.5,8.4]],'#f5efe8',1.8);stroke(c,[[9.5,13],[12.5,12.4]],'#c4555f',1.6)}
 else if(expr==='hurt'){shape(c,[[7,9],[14,8.5],[13,12],[8,12.5]],'#f1e9e2',1.3);stroke(c,[[7,10.6],[14,10.2]],INK,.8)}
 else if(expr==='ko'){shape(c,[[8,9],[13,9],[12.5,13],[9,13]],'#4a0f17',1.1)}
 else if(expr==='win'){stroke(c,[[6,9],[10,12.5],[14.5,8.5]],INK,1.4);stroke(c,[[8.5,10.4],[13,9.6]],'#f5efe8',1.6)}
 else{stroke(c,[[7,10],[11,9.6],[14,9]],shade(L.lip,.8),1.5);stroke(c,[[8,11.6],[12.6,11]],L.lip,f?2.4:1.6)}
 /* hair, headgear and face details per fighter */
 if(id==='shadow'){shape(c,[[5,-28],[-13,-25],[-20,-10],[-15,8],[-6,15],[-9,-2],[-6,-13],[4,-17],[15,-11],[19,-17],[14,-26]],tone3(c,L.top,-20,0,18,-24));
  stroke(c,[[18,-16],[5,-18],[-6,-13]],L.trim,1.8);
  shape(c,[[-2,-17],[10,-17],[6,-13],[3,-14]],L.hair,1)}
 if(id==='dragon-queen'){shape(c,[[-15,8],[-18,-9],[-9,-23],[6,-25],[15,-17],[17,-7],[11,-13],[5,-15],[-2,-14],[-7,-7],[-9,3]],tone3(c,L.hair,-18,0,14,-22));
  stroke(c,[[-10,-18],[0,-22],[10,-18]],'#ffffff38',1.6);stroke(c,[[11,-13],[8,-3],[10,6]],L.hair,2);
  stroke(c,[[-16,-12],[-4,-24]],L.belt,3);c.fillStyle='#e8304a';c.beginPath();c.arc(-12,-17,2.6,0,7);c.fill();
  c.fillStyle=L.trim;c.beginPath();c.arc(-5,8,2,0,7);c.fill()}
 if(id==='venom-queen'){shape(c,[[-14,8],[-20,-8],[-12,-23],[4,-27],[16,-19],[20,-6],[18,3],[13,-9],[3,-15],[-5,-9],[-7,6],[-10,14]],tone3(c,L.hair,-20,2,16,-24));
  stroke(c,[[-4,-24],[12,-22],[17,-7]],L.trim,3);stroke(c,[[-12,-16],[-6,-20],[2,-22]],'#ffffff3a',1.5);
  c.strokeStyle=L.trim;c.lineWidth=1.6;c.beginPath();c.arc(-7+sway.x*3,9,4,0,7);c.stroke();
  stroke(c,[[1,2],[4,5]],'#6d2aa0',1.6)}
 if(id==='blaze'){shape(c,[[-14,6,1],[-24,-7,1],[-16,-9,1],[-25,-24,1],[-11,-21,1],[-11,-36,1],[0,-25,1],[7,-38,1],[10,-24,1],[23,-30,1],[17,-17,1],[22,-11,1],[10,-14,1],[2,-13,1],[-6,-7,1]],tone3(c,L.hair,-22,0,18,-28));
  stroke(c,[[-6,-25],[2,-30]],'#c9662a99',2);stroke(c,[[8,-24],[15,-25]],'#c9662a99',1.8);
  shape(c,[[-16,-12,1],[14,-17,1],[15,-12,1],[-16,-6,1]],tone3(c,L.belt,-16,0,15,-14),1.2);
  stroke(c,[[1,3],[6,0]],'#f3d9c4',1.3)}
 if(id==='titan'){shape(c,[[-15,2],[-16,-10],[-7,-21],[6,-23],[13,-15],[4,-17],[-6,-13],[-9,-3]],shade(L.hair,1),1.2);
  shape(c,[[-9,5],[-2,13],[7,13],[13,16],[11,23],[2,25],[-7,18],[-11,10]],tone3(c,L.hair,-10,10,12,20),1.2);
  stroke(c,[[5,9],[11,6.5],[17,10]],L.hair,3.6);stroke(c,[[-2,-14],[2,-11]],'#c98a70',1.2)}
 c.restore()}

/* ---------- body ---------- */
/* Draws a fighter with feet at (0,0) facing right. opts: grounded, time, sway{x,y}, expr, alt, breath.
   Returns hand and foot points (local units) for effects. */
function drawRig(c,id,pose,{grounded=true,time=0,sway={x:0,y:0},expr='idle',alt=false,breath=0}={}){
 let L=LOOKS[id];
 if(alt)L={...L,top:L.big?L.top:'#5d6472',pants:'#3a3f4c',sleeve:L.sleeve===L.skin?L.skin:'#5d6472',belt:'#e9edf5',trim:'#e9edf5'}; /* second colour for mirror matches */
 const big=!!L.big,f=!!L.female,B=L.bulk;
 materials=new Map([[L.top,id==='venom-queen'?'latex':id==='dragon-queen'?'satin':'cloth'],[L.pants,id==='venom-queen'?'latex':id==='titan'?'satin':'cloth'],
  [L.boot,'leather'],[L.glove,'leather'],[L.belt,'satin'],[L.wrap,id==='dragon-queen'?'metal':id==='venom-queen'?'latex':'cloth'],[L.skin,'skin']]);
 const T=70,S=68,U=45,F=43,TORSO=76;
 const legs=[pose.lB,pose.lF].map(([th,kn])=>{const knee=vec(th,T),foot=add(knee,vec(th+kn,S));return{knee,foot,ang:th+kn}});
 const drop=grounded?Math.max(legs[0].foot[1],legs[1].foot[1])+9:142;
 const hip=[pose.x,-drop+pose.y];
 const lean=pose.lean*Math.PI/180,up=[Math.sin(lean),-Math.cos(lean)],side=[-up[1],up[0]];
 /* torso coordinates: h up the spine, s toward the chest */
 const at=(h,s)=>[hip[0]+up[0]*h+side[0]*s,hip[1]+up[1]*h+side[1]*s];
 const neck=at(TORSO+breath,1),headP=add(at(TORSO+29+breath,3),[Math.sin(pose.head*Math.PI/180)*7,0]);
 c.lineJoin='round';

 const shoulder=front=>at(TORSO-12+breath,front?(big?8:f?-1:1):(big?-18:-9));
 const arm=(angles,front)=>{const d=front?1:.7,sh=shoulder(front),el=add(sh,vec(angles[0],U)),a2=angles[0]+angles[1],hand=add(el,vec(a2,F));
  const bk=big?B*1.02:B;
  muscle(c,sh,el,scaleProfile(UPPER,bk),L.sleeve,d);
  muscle(c,el,hand,scaleProfile(FORE,big?bk:L.female?.95:1.02*B),L.skin,d);
  /* sleeves, wraps and bracers */
  const seg=(t0,t1,w0,w1,color)=>muscle(c,lerp2(el,hand,t0),lerp2(el,hand,t1),[[0,w0,w0],[1,w1,w1]],color,d,1.2);
  if(id==='shadow'){muscle(c,el,hand,scaleProfile(FORE,1.02),L.sleeve,d);seg(.35,.95,8,5.6,L.wrap);for(const t of [.5,.66,.82]){const p=lerp2(el,hand,t),n=vec(a2+90,6);stroke(c,[add(p,n),add(p,[-n[0],-n[1]])],'#0006',1.2)}}
  else if(id==='dragon-queen'){seg(.4,.96,8,6,L.wrap);seg(.5,.56,8,8,L.top);seg(.8,.86,7,7,L.top)}
  else if(id==='venom-queen'){seg(.22,.96,8.6,5.8,L.wrap);seg(.22,.34,9.2,8.8,L.pants)}
  else if(id==='blaze'){seg(.45,.98,8,6.2,L.wrap);for(const t of [.58,.72,.86]){const p=lerp2(el,hand,t),n=vec(a2+90,7);stroke(c,[add(p,n),add(p,[-n[0],-n[1]+2])],'#9b8763',1.2)}muscle(c,lerp2(sh,el,.5),lerp2(sh,el,.62),[[0,11.8,10],[1,11,9.6]],L.wrap,d,1)}
  else{seg(.62,.96,9.5,8,L.wrap);muscle(c,lerp2(sh,el,.55),lerp2(sh,el,.68),[[0,16,13.4],[1,14,12]],L.belt,d,1.2)}
  fist(c,hand,a2,L.glove,big?13.5:f?9.2:10.6,d);
  /* deltoid cap */
  const cap=big?15.5:f?8.6:11.5;
  muscle(c,add(sh,[0,0]),lerp2(sh,el,.34),[[0,cap,cap],[.45,cap*1.04,cap*.95],[1,cap*.5,cap*.55]],id==='shadow'||id==='dragon-queen'?L.sleeve:L.skin,d,1.3);
  return hand};

 const leg=(l,front)=>{const d=front?1:.7,h=at(1,front?(big?8:f?4:4):(big?-10:-6)),k=add(h,l.knee),a=add(h,l.foot),w=big?1.34:f?.98:1.02*Math.min(1.06,B);
  muscle(c,h,k,scaleProfile(THIGH,w),L.pants,d);
  if(big){muscle(c,k,a,scaleProfile(SHIN,1.34),L.skin,d);muscle(c,lerp2(h,k,.84),lerp2(k,a,.16),[[0,12.5,11.5],[1,11.5,12.5]],L.wrap,d,1.2)}
  else{muscle(c,k,a,scaleProfile(SHIN,f?.98:1.06),L.pants,d);
   muscle(c,lerp2(k,a,id==='venom-queen'?.1:.5),a,id==='venom-queen'?[[0,9.6,12],[.5,7.6,9],[1,6.4,6.4]]:[[0,8,10.5],[1,6.6,6.6]],L.boot,d,1.3);
   if(id==='shadow')for(const t of [.62,.74,.86])stroke(c,[add(lerp2(k,a,t),[-8,0]),add(lerp2(k,a,t),[8,2])],L.trim,1.4);
   if(id==='venom-queen')stroke(c,[add(h,[6,4]),add(k,[7,0]),add(lerp2(k,a,.1),[7,0])],L.trim,2.4)}
  /* knee crease */
  stroke(c,[add(k,[-4,3]),add(k,[1,5]),add(k,[5,2])],'#0004',1.2);
  /* a foot on the floor lies flat; a raised foot follows the shin */
  const flat=grounded&&a[1]>-20,fa=flat?90:l.ang+(Math.abs(l.ang)>70?62:84);
  footShape(c,a,fa,L,d,big);return add(a,vec(fa,20))};

 const handB=arm(pose.aB,false),footB=leg(legs[0],false);

 /* cloth behind the torso */
 if(id==='shadow'){const t=chain(at(8,-14),5,13,34,sway,time);ribbon(c,t,6,3,shade(L.belt,.75));ribbon(c,chain(at(6,-12),5,12,16,sway,time,2),5,2.5,L.belt)}
 if(id==='dragon-queen'){const p=chain(at(4,-10),5,15,14,sway,time,1);ribbon(c,p,12,9,shade(L.top,.75));}
 if(big){ribbon(c,chain(at(4,-24),4,12,20,sway,time),7,4,shade(L.belt,.75))}

 /* torso: [h, front s, back s] outline */
 const br=breath*.9;
 const body=big?[[-6,26,27],[12,27,24],[32,28,27],[50,35+br,35],[64,34+br,40],[TORSO-1,20,30],[TORSO+8,8,12]]
  :f?[[-7,15,21],[8,15,17],[24,11,11.5],[38,13,13],[52,23+br,15],[62,19+br,18],[TORSO-2,9,17],[TORSO+4,4,7]]
  :[[-6,17,18],[12,16,16],[28,17,17],[46,22+br,21],[60,25+br,25],[TORSO-2,15,23],[TORSO+6,5,9]].map(([h,a,b])=>[h,a*(B>1.05?1.07:1),b*(B>1.05?1.09:1)]);
 const outline=[...body.map(([h,a])=>at(h+(h>40?breath:0),a)),...body.slice().reverse().map(([h,,b])=>at(h+(h>40?breath:0),-b))];
 const torsoColor=id==='venom-queen'||id==='blaze'||big?L.skin:L.top;
 const g0=at(40,-28),g1=at(48,28);
 /* neck first so the collar sits on it */
 muscle(c,at(TORSO-8+breath,-1),add(headP,[-3,8]),big?[[0,15,17],[1,11,12]]:f?[[0,6.4,7],[1,5.8,6]]:[[0,9,10],[1,7.6,8.4]],L.skin,.9,1.3);
 shape(c,outline,tone3(c,torsoColor,g0[0],g0[1],g1[0],g1[1]));
 const poly=(pts,color,line=1.3)=>shape(c,pts.map(([h,s,sharp])=>{const p=at(h,s);return sharp?[p[0],p[1],1]:p}),color,line);
 const line=(pts,color,w)=>stroke(c,pts.map(([h,s])=>at(h,s)),color,w);
 c.save();spline(c,outline);c.clip();
 if(useMaterials)sheen(c,materialOf(torsoColor),at(60,big?18:11),at(22,big?14:8),big?22:13);
 if(big){line([[62,26],[46,28],[46,4]],'#0007',2);line([[50,-4],[46,4],[50,-22]],'#0005',1.6);line([[44,8],[8,8]],'#0005',1.8);
  for(const h of [34,24,14])line([[h,-4],[h-2,8],[h,20]],'#0004',1.4);
  line([[70,20],[66,4],[74,-10]],'#ffffff22',3);line([[58,22],[52,27]],'#ffffff38',3.5)}
 if(id==='blaze'){
  /* open sleeveless vest over a defined chest */
  line([[60,24],[48,21],[46,8]],'#0006',1.6);for(const h of [34,25,16])line([[h,4],[h,16]],'#0004',1.3);line([[42,11],[10,11]],'#0004',1.3);
  poly([[TORSO+8,-30],[TORSO+2,4],[46,7],[8,4],[6,-32]],tone3(c,L.top,...at(40,-26),...at(50,8)));
  poly([[TORSO+4,14],[62,30],[40,26],[8,24],[10,18],[46,17]],shade(L.top,.9));
  line([[TORSO+2,4],[46,7],[8,4]],L.trim,2.6);
  line([[62,-18],[50,-10],[56,-4],[40,-8]],shade(L.trim,.95),3)}
 if(id==='shadow'){line([[TORSO+6,-4],[48,8],[14,16]],'#0008',5);line([[TORSO+6,-4],[48,8],[14,16]],L.trim,2.4);line([[TORSO+2,12],[54,7]],L.trim,2.4);
  line([[TORSO-6,-20],[30,14]],shade(L.boot,1.15),5);line([[46,-18],[34,-12]],'#0007',1.4)}
 if(id==='dragon-queen'){line([[TORSO+3,2],[58,10],[52,22]],L.trim,2.4);line([[TORSO,-2],[TORSO+2,8]],L.trim,4);
  for(const h of [64,56]){const p=at(h,h>60?7:12);c.fillStyle=L.trim;c.beginPath();c.arc(p[0],p[1],2.2,0,7);c.fill()}
  /* coiled dragon embroidery */
  line([[44,-10],[36,6],[28,-8],[20,4],[14,-2]],L.trim,2.6);line([[44,-10],[49,-4],[45,0]],L.trim,2);line([[30,-5],[34,-12]],L.trim,1.4);line([[22,1],[18,9]],L.trim,1.4)}
 if(id==='venom-queen'){poly([[TORSO+2,-20],[TORSO-4,0],[62,12],[58,30],[40,20],[40,-20]],tone3(c,L.top,...at(50,-18),...at(52,26)));
  line([[40,-18],[40,16]],L.trim,2.6);line([[TORSO-6,-2],[62,10],[58,24]],L.trim,2);
  line([[30,6],[16,6]],'#0004',1.3);line([[25,0],[25,11]],'#0003',1.1);
  poly([[14,-24],[13,18],[-10,20],[-12,-24]],tone3(c,L.pants,...at(0,-20),...at(4,18)));line([[14,-16],[13,16]],L.trim,2.2);line([[56,-18],[48,-4]],L.pants,4)}
 c.restore();
 /* hips / trunks and belt */
 const hw=big?27:f?19:17.5;
 poly([[13,hw-(f?5:1)],[2,hw],[-10,hw-3],[-17,2],[-12,-hw+2],[2,-hw-(f?2:1)],[13,-hw+(f?6:1)]],tone3(c,L.pants,...at(0,-hw),...at(0,hw)),1.4);
 const wa=big?28:f?12.6:17.5;
 if(id!=='venom-queen'){poly([[17,wa,1],[17,-wa-(f?0:0),1],[8,-wa-1,1],[8,wa+1,1]],tone3(c,L.belt,...at(12,-wa),...at(12,wa)));
  const bk=at(12,wa-4);c.fillStyle=shade(L.belt,.6);c.fillRect(bk[0]-4,bk[1]-4,8,8);c.fillStyle=shade(L.belt,1.4);c.fillRect(bk[0]-2,bk[1]-2,4,4)}
 else line([[12,-17],[9,16]],L.belt,4);
 if(id==='shadow'){ribbon(c,chain(at(10,12),3,11,-4,sway,time,3),4.5,3,L.belt)}

 const footF=leg(legs[1],true);
 /* front cloth panels */
 if(id==='dragon-queen'){const p=chain(at(8,9),4,13,-6,sway,time,2);ribbon(c,p,8,11,tone3(c,L.top,p[0][0]-10,p[0][1],p[0][0]+12,p[0][1]));stroke(c,p.map(q=>[q[0]+4,q[1]]),L.trim,1.8)}
 if(big){ribbon(c,chain(at(8,18),3,12,-8,sway,time,1),8,6,L.belt)}

 drawHead(c,id,L,headP,pose.head*.5+pose.lean*.25,expr,time,sway);
 /* scarf / collar in front of the neck */
 if(id==='shadow'){shape(c,[add(neck,[-12,0]),add(neck,[2,7]),add(neck,[13,-1]),add(neck,[9,10]),add(neck,[-2,15]),add(neck,[-11,9])],tone3(c,L.belt,neck[0]-12,neck[1],neck[0]+13,neck[1]),1.3)}
 const handF=arm(pose.aF,true);
 return{handF,handB,footF,footB,head:headP,chest:at(52,0)}}
