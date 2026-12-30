'use strict';
/* Everything drawn on the fight canvas: camera, arena, shadows, lit fighters, effects, plus the HTML HUD. */
const canvas=$('#fight'),ctx=canvas.getContext('2d',{alpha:false});
const settings=Object.assign({quality:'auto',shake:true},readJSON('df-settings',{}));
const saveSettings=()=>store.set('df-settings',JSON.stringify(settings));
/* auto quality: start high, step down if the phone cannot keep up */
let autoLow=false,frameAvg=16,slowFrames=0;
const quality=()=>settings.quality==='low'||(settings.quality==='auto'&&autoLow)?0:1;
let res=1,bres=1;
const upright=matchMedia('(orientation:portrait) and (max-width:760px)');
function fitCanvas(){
 const w=upright.matches?720:1100;
 res=quality()?Math.min(1.25,Math.max(1,(window.devicePixelRatio||1))):.7;
 bres=Math.min(1,res); /* fighter pictures: lighting cost grows with their pixel count */
 if(canvas.width!==Math.round(w*res)||canvas.height!==Math.round(540*res)){canvas.width=Math.round(w*res);canvas.height=Math.round(540*res)}
 FX.max=quality()?240:90}
upright.addEventListener('change',fitCanvas);addEventListener('resize',fitCanvas);

/* one offscreen picture per fighter, so lighting can be applied to the character only */
const BW=540,BH=430,OX=270,OY=380;
const makeBuffer=()=>{const c=document.createElement('canvas');return{c,x:c.getContext('2d')}};
const bufs=[makeBuffer(),makeBuffer()],scratch=makeBuffer(),flat=makeBuffer();
function size(b,k=bres){const w=Math.round(BW*k),h=Math.round(BH*k);if(b.c.width!==w){b.c.width=w;b.c.height=h}b.x.setTransform(1,0,0,1,0,0);b.x.globalCompositeOperation='source-over';b.x.globalAlpha=1;b.x.clearRect(0,0,w,h)}
/* a flat coloured copy of a fighter picture */
function silhouette(src,color){size(flat,bres*.5);const c=flat.x;c.drawImage(src,0,0,flat.c.width,flat.c.height);c.globalCompositeOperation='source-in';c.fillStyle=color;c.fillRect(0,0,flat.c.width,flat.c.height);return flat.c}

function paintFighter(a,buf){
 size(buf);useMaterials=!!quality();const c=buf.x,s=a.f.size,time=performance.now()/1000;
 c.setTransform(bres,0,0,bres,OX*bres,OY*bres);c.scale(a.dir*s,s);
 const pose=a.pose,lying=a.state==='down'||a.state==='fall';
 if(lying){const k=Math.min(1,-pose.rot/88);c.translate(96*k,-28*k);c.translate(0,a.state==='fall'?-60*(1-k):0);c.rotate(pose.rot*Math.PI/180)}
 else if(a.flip>0){c.translate(0,-125);c.rotate((1-a.flip/.42)*Math.PI*2);c.translate(0,125)}
 const tips=drawRig(c,a.f.id,pose,{grounded:a.jump<=0&&!lying,time:time+a.id,sway:a.sway,expr:a.expr,alt:a.alt,breath:a.breath||0});
 /* where hands and feet are in the arena, for motion trails */
 const m=c.getTransform(),world=p=>{const q=m.transformPoint({x:p[0],y:p[1]});return[a.x+q.x/bres-OX,FLOOR-a.jump+q.y/bres-OY]};
 a.tip=null;if(a.move){const n=a.move.name;a.tip=world(n==='cross'?tips.handB:/jab|upper|hook|air$|rush/.test(n)?tips.handF:tips.footF)}
 return buf}
function light(a,buf,info){
 const c=buf.x,w=buf.c.width,h=buf.c.height;
 c.setTransform(1,0,0,1,0,0);
 if(quality()){
  /* rim light: keep only the edge that faces the arena's key light */
  size(scratch);const s=scratch.x;s.drawImage(buf.c,0,0);s.globalCompositeOperation='source-in';s.fillStyle=info.rim;s.fillRect(0,0,w,h);s.globalCompositeOperation='destination-out';s.drawImage(buf.c,-3.5*bres*(a.x<550?1:-1),3*bres);
  c.globalCompositeOperation='source-atop';c.globalAlpha=.8;c.drawImage(scratch.c,0,0);c.globalAlpha=1;
  /* key light from above, ambient shade near the floor */
  const g=c.createLinearGradient(0,(OY-280)*bres,0,OY*bres);g.addColorStop(0,'rgba(255,244,220,.12)');g.addColorStop(.5,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(10,6,30,.3)');c.fillStyle=g;c.fillRect(0,0,w,h)}
 c.globalCompositeOperation='source-atop';
 c.fillStyle=info.amb;c.fillRect(0,0,w,h);
 if(FX.light>0){c.globalAlpha=FX.light*.28;c.fillStyle=FX.lightColor;c.fillRect(0,0,w,h)}
 if(a.flash>0){c.globalAlpha=Math.min(.5,a.flash*4);c.fillStyle='#fff';c.fillRect(0,0,w,h)}
 c.globalAlpha=1;c.globalCompositeOperation='source-over'}
/* shadows stay on the floor; the higher the jump, the smaller and fainter they get */
function shadowStrength(a){return Math.max(.18,1-a.jump/330)}
function drawShadow(a,buf){
 const k=shadowStrength(a),s=a.f.size,lying=a.state==='down';
 ctx.save();
 if(quality()){ /* cast shadow: the fighter's own shape laid on the floor, leaning away from the light */
  ctx.globalAlpha=.3*k;ctx.translate(a.x,FLOOR+4);ctx.transform(k,0,(a.x<550?.55:-.55),-.2*k,0,0);
  ctx.drawImage(silhouette(buf.c,'#05020c'),-OX,-OY+(lying?20:0),BW,BH)}
 ctx.restore();ctx.save();
 const soft=(x,w,h,alpha)=>{ctx.save();ctx.translate(x,FLOOR+4);ctx.scale(w,h);const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,`rgba(0,0,0,${alpha})`);g.addColorStop(.65,`rgba(0,0,0,${alpha*.6})`);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,1,0,7);ctx.fill();ctx.restore()};
 soft(a.x+(lying?-a.dir*50:0),(lying?165:74)*s*(.55+.45*k),15*s*k,.6*k);
 /* contact shadows right under the feet */
 if(a.jump<=0&&!lying){const hip=a.pose;for(const [th,kn] of [hip.lF,hip.lB]){const dx=Math.sin(th*Math.PI/180)*70+Math.sin((th+kn)*Math.PI/180)*68;soft(a.x+a.dir*(dx+hip.x+10)*s,24*s,6*s,.55)}}
 ctx.restore()}
/* the fighter mirrored in the floor, broken into strips so water can ripple it */
const mirrored=makeBuffer();
function drawReflection(a,buf,time){
 const r=Stages.reflect(stage);if(!r.body||!quality())return;
 size(mirrored,bres*.5);const c=mirrored.x,w=mirrored.c.width,h=mirrored.c.height;
 c.translate(0,h);c.scale(1,-1);c.drawImage(buf.c,0,0,w,h);
 /* after flipping, the feet sit at row BH-OY; squash a little so more of the body shows on the floor */
 const feet=(BH-OY),squash=.62,k=bres*.5,top=FLOOR+5+a.jump*squash;
 for(let y=0;y<130&&top+y<540;y+=4){
  ctx.globalAlpha=r.body*Math.max(0,1-y/150)*shadowStrength(a);
  ctx.drawImage(mirrored.c,0,(feet+y/squash)*k,w,4/squash*k,a.x-OX+Math.sin(y*.3+time*4)*r.ripple*(1+y/28),top+y,BW,4)}
 ctx.globalAlpha=1}
function drawTrails(a,dt){
 /* afterimages during specials and dodges */
 const ghosting=(a.move?.type==='special'&&a.move.t>.2&&a.move.t<.62)||a.dodge>0;
 if(ghosting&&quality()){a.ghostT=(a.ghostT||0)-dt;if(a.ghostT<=0){a.ghosts.push({x:a.x,y:FLOOR-a.jump,life:.22});a.ghostT=.04}}
 a.ghosts=a.ghosts.filter(g=>(g.life-=dt)>0);
 if(a.ghosts.length){const sil=silhouette(bufs[a.id].c,a.move?.type==='special'?a.f.special.color:'#7fdcff');ctx.save();ctx.globalCompositeOperation='lighter';
  for(const g of a.ghosts){if(Math.abs(g.x-a.x)<8)continue;ctx.globalAlpha=g.life*1.6;ctx.drawImage(sil,g.x-OX,g.y-OY,BW,BH)}ctx.restore()}
 /* a tapered streak following the striking fist or foot */
 const mv=a.move;
 if(a.tip&&mv.t>MOVES[mv.type].hit-.09&&mv.t<MOVES[mv.type].hit+.08)a.trail.push({p:a.tip,life:.13});
 a.trail=a.trail.filter(t=>(t.life-=dt)>0);
 if(a.trail.length>1){ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';const color=mv?.type==='special'?a.f.special.color:'#ffffff';
  for(let i=1;i<a.trail.length;i++){const u=a.trail[i].life/.13;ctx.globalAlpha=u*.55;ctx.strokeStyle=color;ctx.lineWidth=(mv?.type==='special'?30:18)*u*(i/a.trail.length);ctx.beginPath();ctx.moveTo(...a.trail[i-1].p);ctx.lineTo(...a.trail[i].p);ctx.stroke()}ctx.restore()}}

let camZoom=0;
function render(dt){
 if(fighters.length<2)return;
 frameAvg+=(dt*1000-frameAvg)*.05;
 if(settings.quality==='auto'&&!autoLow&&running){slowFrames=frameAvg>27?slowFrames+dt:0;if(slowFrames>3){autoLow=true;fitCanvas()}}
 const [a,b]=fighters,V=canvas.width/res,info=Stages.info(stage),time=performance.now()/1000;
 ctx.setTransform(res,0,0,res,0,0);ctx.fillStyle='#08060c';ctx.fillRect(0,0,V,540);
 ctx.save();
 /* upright phones get a narrower canvas with a camera that follows the fight */
 let k=1,left=0,top=0;
 if(V<1100){const view=Math.max(V,Math.min(1100,Math.abs(a.x-b.x)+270));k=V/view;left=Math.max(0,Math.min(1100-view,(a.x+b.x-view)/2));top=FLOOR*(1-k)}
 ctx.translate(-left*k,top);ctx.scale(k,k);
 camZoom+=((FX.zoom?.22:0)-camZoom)*Math.min(1,dt*5);
 if(camZoom>.002){const fx=Math.max(200,Math.min(900,FX.focus[0]));ctx.translate(fx,FLOOR);ctx.scale(1+camZoom,1+camZoom);ctx.translate(-fx,-FLOOR)}
 if(settings.shake&&FX.shake){ctx.translate(Math.sin(time*91)*FX.shake*.7,Math.cos(time*117)*FX.shake*.5);ctx.translate(550,270);ctx.scale(1+FX.shake*.0016,1+FX.shake*.0016);ctx.translate(-550,-270)}
 Stages.draw(ctx,stage,{cam:((a.x+b.x)/2-550)*.22,time,excite:Math.min(1,FX.light+(over?1:0)),quality:quality()});
 for(const f of fighters)paintFighter(f,bufs[f.id]);
 for(const f of fighters)light(f,bufs[f.id],info);
 for(const f of fighters)drawReflection(f,bufs[f.id],time);
 for(const f of fighters)drawShadow(f,bufs[f.id]);
 /* the attacker is drawn in front */
 const order=b.move&&!a.move?[a,b]:a.move?[b,a]:[a,b];
 for(const f of order){
  drawTrails(f,dt);
  if(f.move?.type==='special'&&quality()){ctx.save();ctx.shadowColor=f.f.special.color;ctx.shadowBlur=22;ctx.drawImage(bufs[f.id].c,f.x-OX,FLOOR-f.jump-OY,BW,BH);ctx.restore()}
  else ctx.drawImage(bufs[f.id].c,f.x-OX,FLOOR-f.jump-OY,BW,BH);
  if(f.block){ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle='#4be2ff';ctx.translate(f.x+f.dir*12,FLOOR-160*f.f.size);ctx.scale(f.dir,1);
   for(const [w,al] of [[16,.18],[5,.75]]){ctx.lineWidth=w;ctx.globalAlpha=al+Math.sin(time*14)*.05;ctx.beginPath();ctx.ellipse(10,0,56,104,0,-1.15,1.15);ctx.stroke()}ctx.restore()}}
 FX.draw(ctx);
 Stages.front(ctx,stage,{time,quality:quality()});
 for(const f of fighters){if(f.state!=='idle'&&f.state!=='getup'||over)continue;
  const y=Math.max(16,FLOOR-f.jump-292*f.f.size),mine=f.id===me;
  ctx.fillStyle=mine?'#4be2ff':'#ff5364';ctx.beginPath();ctx.moveTo(f.x-7,y+4);ctx.lineTo(f.x+7,y+4);ctx.lineTo(f.x,y+13);ctx.fill();
  ctx.font="800 15px 'Barlow Condensed',Arial";ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#000a';const t=mine?'YOU':room?'FRIEND':'CPU';ctx.strokeText(t,f.x,y);ctx.fillText(t,f.x,y)}
 ctx.restore();
 /* screen-space: flash and cinematic bars (the vignette is CSS) */
 if(FX.flash>0){ctx.globalAlpha=Math.min(.7,FX.flash*.6);ctx.fillStyle=FX.flashColor;ctx.fillRect(0,0,V,540);ctx.globalAlpha=1}
 if(camZoom>.01){ctx.fillStyle='#000';const h=camZoom*210;ctx.fillRect(0,0,V,h);ctx.fillRect(0,540-h,V,h)}
 updateHud()}

/* ---------- HUD ---------- */
function headshot(cv,id,alt){const c=cv.getContext('2d'),f=chars.find(x=>x.id===id),k=cv.width/84;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);
 c.translate(cv.width/2-12*k*f.size,cv.height/2+246*k*f.size);c.scale(k*f.size,k*f.size);drawRig(c,id,POSE.guard,{alt,time:1})}
let hud={};
function setupHud(){
 const [a,b]=fighters;hud={};
 $('#pname').textContent=a.f.name;$('#ename').textContent=b.f.name;
 $('#ptag').textContent=me===0?'YOU':'FRIEND';$('#etag').textContent=room?(me===1?'YOU':'FRIEND'):'CPU';
 $('#pauseBtn').classList.toggle('hidden',!!room);
 headshot($('#pface'),a.f.id,a.alt);headshot($('#eface'),b.f.id,b.alt);
 for(const id of ['#combo0','#combo1'])$(id).className='combo '+(id==='#combo0'?'left':'right')}
const set=(key,value,apply)=>{if(hud[key]!==value){hud[key]=value;apply(value)}};
function updateHud(){
 fighters.forEach((a,i)=>{const p=i?'e':'p';
  set(p+'hp',a.hp,v=>{$('#'+p+'hp').style.width=v+'%';$('#'+p+'lag').style.width=v+'%';$('#'+p+'hp').parentElement.classList.toggle('low',v<=25)});
  set(p+'sp',Math.round((1-Math.max(0,a.specialCd)/MOVES.special.cd)*50)*2,v=>{$('#'+p+'sp').style.width=v+'%';$('#'+p+'sp').parentElement.classList.toggle('full',v>=100)})});
 set('t',Math.ceil(seconds),v=>{$('#timer').textContent=v;$('#timer').classList.toggle('urgent',v<=10)})}
const comboTimers=[];
function showCombo(i,n){const el=$('#combo'+i);el.innerHTML='';const b=document.createElement('b'),s=document.createElement('span');b.textContent=n;s.textContent='HIT COMBO';el.append(b,s);
 el.classList.remove('show');void el.offsetWidth;el.classList.add('show');clearTimeout(comboTimers[i]);comboTimers[i]=setTimeout(()=>el.classList.remove('show'),1100)}
function showResult(mine,winner){
 $('#end').className='end '+mine.toLowerCase();
 $('#endTitle').textContent=mine;
 $('#endSub').textContent=mine==='VICTORY'?'THE ARENA BELONGS TO YOU':mine==='DEFEAT'?'GET UP AND TRY AGAIN':'NOBODY TAKES THE ARENA';
 const cv=$('#endFace');cv.classList.toggle('hidden',!winner);if(winner){headshot(cv,winner.f.id,winner.alt);$('#endName').textContent=winner.f.name+' WINS'}else $('#endName').textContent=''}
function setNotice(text){const n=$('#notice');n.textContent=text;n.classList.toggle('hidden',!text)}
