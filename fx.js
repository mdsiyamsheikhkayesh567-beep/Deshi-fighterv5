'use strict';
/* Particles, impact flashes, floating text and camera shake. Purely visual, so each device runs its own. */
const FX={parts:[],texts:[],shake:0,flash:0,flashColor:'#fff',light:0,lightColor:'#fff',letterbox:0,zoom:0,focus:[550,300],max:240,
 reset(){this.parts=[];this.texts=[];this.shake=this.flash=this.light=this.letterbox=this.zoom=0},
 add(p){if(this.parts.length>=this.max)this.parts.shift();p.max=p.life;p.g??=0;p.drag??=0;this.parts.push(p)},
 spray(n,x,y,o){for(let i=0;i<n*(this.max/240);i++){const a=(o.angle??0)+(Math.random()-.5)*(o.spread??Math.PI*2),v=o.speed*(.35+Math.random()*.9);
  this.add({type:o.type,x:x+(Math.random()-.5)*(o.jx??0),y:y+(Math.random()-.5)*(o.jy??0),vx:Math.cos(a)*v,vy:Math.sin(a)*v+(o.lift??0),life:o.life*(.6+Math.random()*.7),size:o.size*(.6+Math.random()*.8),color:Array.isArray(o.color)?o.color[i%o.color.length]:o.color,g:o.g,drag:o.drag,rot:Math.random()*7})}},
 text(x,y,text,color='#ffe36b',size=30){this.texts.push({x,y,text,color,size,life:.9});if(this.texts.length>10)this.texts.shift()},
 dust(x,y,strength=1){this.spray(7*strength,x,y,{type:'dust',speed:110*strength,angle:-Math.PI/2,spread:2.8,life:.45,size:7*strength,color:'#d8ccb8',jx:50,drag:4})},
 /* kind: punch, kick, heavy, special, block ; style = special effect of the attacker */
 impact(x,y,dir,kind,style,color){
  if(kind==='block'){this.add({type:'ring',x,y,vx:0,vy:0,life:.22,size:46,color:'#7fe9ff'});this.spray(10,x,y,{type:'streak',speed:280,angle:dir>0?Math.PI:0,spread:2,life:.2,size:2.4,color:['#bff6ff','#4be2ff']});this.shake=Math.max(this.shake,3);return}
  const big=kind==='heavy'||kind==='special';
  this.add({type:'burst',x,y,vx:0,vy:0,life:big?.2:.13,size:big?70:42,color:kind==='kick'?'#ffd0a0':'#fff6d0',rot:Math.random()*7});
  this.add({type:'ring',x,y,vx:0,vy:0,life:big?.3:.2,size:big?100:55,color:kind==='special'?color:'#ffffff'});
  this.spray(big?18:9,x,y,{type:'streak',speed:big?520:340,angle:dir>0?0:Math.PI,spread:kind==='kick'?1.6:2.6,life:.24,size:big?3.6:2.6,color:['#fff','#ffd45e','#ff5b4a']});
  if(big)this.spray(8,x,y,{type:'shard',speed:260,life:.45,size:5,color:['#ffe9a8','#ff8a4a'],g:900});
  this.shake=Math.max(this.shake,kind==='special'?15:big?10:4.5);this.light=1;this.lightColor=kind==='special'?color:'#ffe9c0';
  if(kind==='special'){this.flash=.55;this.flashColor=color;this.special(style,x,y,dir,color)}},
 special(style,x,y,dir,color){
  if(style==='shadow'){this.spray(26,x,y,{type:'slash',speed:240,life:.4,size:26,color:['#7df9ee','#6a4cff','#14102a'],drag:3})}
  else if(style==='dragon'){this.spray(44,x,y,{type:'flame',speed:330,angle:dir>0?-.25:Math.PI+.25,spread:1.5,life:.55,size:13,color:['#ffe680','#ffb12e','#e8301e'],g:-160,drag:2})}
  else if(style==='venom'){this.spray(30,x,y,{type:'blob',speed:320,life:.6,size:8,color:['#c8ff5a','#6fd61f','#8a2be2'],g:700})}
  else if(style==='blaze'){this.spray(48,x,y,{type:'flame',speed:360,life:.5,size:15,color:['#fff0a0','#ff8a1f','#d8260f'],g:-260,drag:3})}
  else{this.add({type:'wave',x,y:470,vx:0,vy:0,life:.55,size:240,color});this.spray(22,x,466,{type:'rock',speed:420,angle:-Math.PI/2,spread:2.2,life:.8,size:9,color:['#8a7663','#5d4d40','#b59c7c'],g:1500});this.dust(x,468,2.4);this.shake=22}},
 /* energy that gathers around a fighter while a special is charging */
 charge(x,y,style,color){
  if(Math.random()<.75){const a=Math.random()*7,r=55+Math.random()*35;this.add({type:style==='venom'?'blob':style==='quake'?'rock':style==='shadow'?'slash':'flame',x:x+Math.cos(a)*r,y:y+Math.sin(a)*r,vx:-Math.cos(a)*r*3,vy:-Math.sin(a)*r*3,life:.26,size:style==='shadow'?10:6,color,rot:a})}},
 update(dt){
  for(const p of this.parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=p.g*dt;const k=Math.exp(-p.drag*dt);p.vx*=k;p.vy*=k;p.life-=dt;if(p.type==='rock'&&p.y>484&&p.vy>0){p.y=484;p.vy*=-.3;p.vx*=.6}}
  this.parts=this.parts.filter(p=>p.life>0);
  for(const t of this.texts){t.y-=42*dt;t.life-=dt}this.texts=this.texts.filter(t=>t.life>0);
  this.shake*=Math.exp(-9*dt);if(this.shake<.3)this.shake=0;this.flash=Math.max(0,this.flash-dt*3.2);this.light=Math.max(0,this.light-dt*5)},
 draw(c){
  for(const p of this.parts){const a=Math.max(0,Math.min(1,p.life/p.max)),u=1-a;c.save();c.globalAlpha=a;c.fillStyle=c.strokeStyle=p.color;
   if(p.type==='streak'){c.globalCompositeOperation='lighter';c.lineWidth=p.size*a+.5;c.lineCap='round';c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.vx*.045,p.y-p.vy*.045);c.stroke()}
   else if(p.type==='dust'){c.globalAlpha=a*.4;c.beginPath();c.arc(p.x,p.y,p.size*(1+u*1.6),0,7);c.fill()}
   else if(p.type==='ring'){c.globalCompositeOperation='lighter';c.lineWidth=7*a;c.beginPath();c.arc(p.x,p.y,8+p.size*u,0,7);c.stroke()}
   else if(p.type==='wave'){c.lineWidth=10*a;c.beginPath();c.ellipse(p.x,p.y,20+p.size*u,5+p.size*u*.18,0,0,7);c.stroke()}
   else if(p.type==='burst'){c.globalCompositeOperation='lighter';c.translate(p.x,p.y);c.rotate(p.rot);c.beginPath();const r=p.size*(.55+u*.7);for(let i=0;i<20;i++){const q=i/20*Math.PI*2,rr=i%2?r*.2:r*(i%4?.6:1);c.lineTo(Math.cos(q)*rr,Math.sin(q)*rr)}c.fill()}
   else if(p.type==='flame'){c.globalCompositeOperation='lighter';c.globalAlpha=a*.8;c.beginPath();c.arc(p.x,p.y,p.size*(.3+a*.8),0,7);c.fill()}
   else if(p.type==='blob'){c.beginPath();c.ellipse(p.x,p.y,p.size*(.4+a*.6),p.size*(.4+a*.6)*.8,Math.atan2(p.vy,p.vx),0,7);c.fill()}
   else if(p.type==='slash'){c.translate(p.x,p.y);c.rotate(p.rot+u*3);c.beginPath();c.moveTo(-p.size,0);c.quadraticCurveTo(0,-p.size*.45,p.size,0);c.quadraticCurveTo(0,-p.size*.1,-p.size,0);c.fill()}
   else{c.translate(p.x,p.y);c.rotate(p.rot+u*9);c.fillRect(-p.size/2,-p.size/2,p.size,p.size*(p.type==='shard'?.4:1))}
   c.restore()}
  c.textAlign='center';c.lineJoin='round';
  for(const t of this.texts){c.globalAlpha=Math.min(1,t.life*2.2);const pop=1+Math.max(0,t.life-.75)*3;c.font=`italic 900 ${t.size*pop|0}px 'Barlow Condensed',Arial`;c.lineWidth=6;c.strokeStyle='#160a12';c.strokeText(t.text,t.x,t.y);c.fillStyle=t.color;c.fillText(t.text,t.x,t.y)}
  c.globalAlpha=1}};
