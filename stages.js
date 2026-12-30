'use strict';
/* Arenas. Each stage paints three cached layers (far, mid, ground) once, then adds live animation,
   weather and light every frame. Far and mid slide against the camera for parallax. */
const Stages=(()=>{
const W=1100,H=540,PAD=90,FY=470,HORIZON=392;
const rnd=(i,n=0)=>{const x=Math.sin(i*127.1+n*311.7)*43758.5453;return x-Math.floor(x)};
const layer=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};

/* small painting helpers bound to a context */
function kit(c){
 const k={
  c,
  rect:(col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(x,y,w,h)},
  grad:(x0,y0,x1,y1,stops)=>{const g=c.createLinearGradient(x0,y0,x1,y1);stops.forEach((s,i)=>g.addColorStop(Array.isArray(s)?s[0]:i/(stops.length-1),Array.isArray(s)?s[1]:s));return g},
  sky:stops=>k.rect(k.grad(0,0,0,HORIZON+20,stops),-PAD,0,W+PAD*2,H),
  glow:(x,y,r,col)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.replace(/[\d.]+\)$/,'0)'));c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)},
  disc:(col,x,y,r)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()},
  poly:(col,pts)=>{c.fillStyle=col;c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.fill()},
  line:(col,w,pts)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke()},
  stars:(n,max)=>{for(let i=0;i<n;i++){c.globalAlpha=.25+rnd(i,3)*.75;k.rect('#fff',-PAD+rnd(i,1)*(W+PAD*2),rnd(i,2)*max,i%9?1.4:2.4,i%9?1.4:2.4)}c.globalAlpha=1},
  clouds:(col,n,y,spread,seed)=>{for(let i=0;i<n;i++){const x=-PAD+rnd(i,seed)*(W+PAD*2),cy=y+rnd(i,seed+1)*spread;for(let j=0;j<7;j++){c.fillStyle=col;c.beginPath();c.ellipse(x+j*26-78+rnd(j,i)*20,cy+rnd(j,i+4)*9,36+rnd(j,i+1)*26,8+rnd(j,i+2)*9,0,0,7);c.fill()}}},
  /* jagged mountain range with shaded faces */
  range:(base,amp,col,dark,seed,snow)=>{const pts=[[-PAD,HORIZON+10]];let i=0;
   for(let x=-PAD;x<=W+PAD+80;x+=78){const y=base-(i%2?amp*(.55+rnd(i,seed)*.45):amp*rnd(i,seed+2)*.3);pts.push([x+rnd(i,seed+1)*30,y]);i++}
   pts.push([W+PAD,HORIZON+10]);k.poly(col,pts);
   for(let j=1;j<pts.length-2;j++){const [x,y]=pts[j];if(y<pts[j-1][1]&&y<pts[j+1][1]){k.poly(dark,[[x,y],[pts[j+1][0],pts[j+1][1]],[x+14,HORIZON+10]]);
     if(snow)k.poly('#eef4ff',[[x,y],[x+24,y+(pts[j+1][1]-y)*.3],[x+9,y+(pts[j+1][1]-y)*.22],[x+2,y+30],[x-12,y+(pts[j-1][1]-y)*.2],[x-22,y+(pts[j-1][1]-y)*.3]])}}},
  /* floor seen in perspective: plank or slab seams converge toward a vanishing point */
  floor:(stops,seam,cols,rows,hi)=>{k.rect(k.grad(0,HORIZON,0,H,stops),-PAD,HORIZON,W+PAD*2,H-HORIZON);
   const vx=W/2,vy=HORIZON-190;
   for(let i=-cols;i<=cols;i++){const x=vx+i*(W/cols)*.82,t=(HORIZON-vy)/(H-vy);k.line(seam,1.6,[[vx+(x-vx)*t,HORIZON],[x,H]])}
   let y=HORIZON;for(let i=0;i<rows;i++){y+=9+i*6.5;if(y>H)break;k.line(seam,1.4,[[-PAD,y],[W+PAD,y]]);if(hi)k.line(hi,1,[[-PAD,y+2],[W+PAD,y+2]])}
   k.rect(hi||'#ffffff30',-PAD,HORIZON,W+PAD*2,2)},
  /* tiled east-asian roof */
  roof:(cx,y,w,h,col,edge)=>{c.fillStyle=col;c.beginPath();c.moveTo(cx-w/2,y);c.quadraticCurveTo(cx-w*.3,y-h*.25,cx-w*.24,y-h);c.lineTo(cx+w*.24,y-h);c.quadraticCurveTo(cx+w*.3,y-h*.25,cx+w/2,y);c.quadraticCurveTo(cx,y-h*.12,cx-w/2,y);c.fill();
   for(let i=-8;i<=8;i++)k.line('#0003',2,[[cx+i*w*.028,y-h+2],[cx+i*w*.052,y-4]]);k.line(edge,3,[[cx-w*.25,y-h],[cx+w*.25,y-h]]);k.line(edge,2,[[cx-w/2,y],[cx-w*.53,y-9]]);k.line(edge,2,[[cx+w/2,y],[cx+w*.53,y-9]])},
  tree:(x,y,s,leaf,leaf2,seed)=>{c.strokeStyle='#33201c';c.lineCap='round';k.line('#33201c',13*s,[[x,y],[x+5*s,y-60*s],[x-4*s,y-108*s]]);k.line('#33201c',6*s,[[x+4*s,y-58*s],[x+40*s,y-104*s]]);k.line('#33201c',5*s,[[x,y-84*s],[x-38*s,y-112*s]]);c.lineCap='butt';
   for(let i=0;i<130;i++){const a=rnd(i,seed)*7,r=Math.sqrt(rnd(i,seed+1))*66*s;k.disc(i%4?leaf:leaf2,x+Math.cos(a)*r*1.25,y-122*s+Math.sin(a)*r*.6,(5+rnd(i,seed+2)*7)*s)}},
  person:(x,y,s,col)=>{k.disc(col,x,y-30*s,8*s);c.fillStyle=col;c.beginPath();c.moveTo(x-13*s,y+8*s);c.quadraticCurveTo(x-14*s,y-22*s,x,y-23*s);c.quadraticCurveTo(x+14*s,y-22*s,x+13*s,y+8*s);c.fill()}};
 return k}

/* ---------- stage definitions ---------- */
const lantern=(k,x,y,t,s=1)=>{const sw=Math.sin(t*1.4+x)*4*s;k.line('#2a1a14',1.5,[[x,y-22*s],[x+sw,y]]);k.glow(x+sw,y+10*s,44*s,'rgba(255,150,60,.35)');
 k.c.fillStyle='#d8362c';k.c.beginPath();k.c.ellipse(x+sw,y+10*s,10*s,13*s,0,0,7);k.c.fill();k.rect('#ffd27a',x+sw-4*s,y+4*s,8*s,12*s);k.rect('#3a1a14',x+sw-7*s,y-4*s,14*s,4*s);k.rect('#3a1a14',x+sw-7*s,y+21*s,14*s,4*s)};
const banner=(k,x,y,h,col,t)=>{const c=k.c;c.fillStyle=col;c.beginPath();c.moveTo(x,y);c.lineTo(x+28,y);for(let i=1;i<=5;i++)c.lineTo(x+28+Math.sin(t*2.2+i*.8+x)*i*1.3,y+h*i/5);for(let i=5;i>=1;i--)c.lineTo(x+Math.sin(t*2.2+i*.8+x)*i*1.3,y+h*i/5);c.fill();
 k.rect('#ffffff40',x+11,y+12,6,h*.45);k.rect('#2a1a14',x-4,y-4,36,5)};
const crowd=(k,t,y,n,cols,excite,s=1)=>{for(let i=0;i<n;i++){const x=(i+.5)*(W/n)+rnd(i,5)*16-8,bob=Math.sin(t*(3+rnd(i,6)*3)+i*2)*(1.5+excite*7);
 k.person(x,y+rnd(i,7)*10-bob,s,cols[i%cols.length]);if(excite>.3&&i%3===0)k.line(cols[i%cols.length],4*s,[[x+8*s,y-14*s-bob],[x+17*s,y-44*s-bob*1.6]])}};

const DEFS={
dhaka:{name:'DHAKA ROOFTOP',key:'#ffb37a',rim:'#ff6f91',amb:'rgba(40,20,80,.13)',weather:'rain',
 far(k){k.sky(['#0d0b24','#1f1640','#4a2154','#8d3558','#d4695a']);k.stars(120,190);k.glow(905,86,110,'rgba(255,240,200,.28)');k.disc('#f8edc8',905,86,34);k.disc('#241845',922,76,29);
  for(let i=0;i<34;i++){const x=-PAD+i*39,h=60+rnd(i,3)*110;k.rect('#3a2250',x,HORIZON-h,34,h+10);for(let y=HORIZON-h+8;y<HORIZON;y+=13)for(let wx=x+5;wx<x+30;wx+=10)if(rnd(wx,y)>.8)k.rect('#ffcc8890',wx,y,3,5)}
  /* parliament and minaret silhouettes */
  k.rect('#2a1840',330,292,150,100);for(let i=0;i<4;i++)k.disc('#3a2250',352+i*36,322,11);k.disc('#2a1840',405,292,34);k.rect('#2a1840',404,240,2,22);
  k.rect('#2a1840',724,228,13,165);k.disc('#2a1840',730,226,10);k.rect('#2a1840',729,200,2,22)},
 mid(k){for(let i=0;i<13;i++){const x=-PAD+i*102+rnd(i,4)*18,w=62+rnd(i,5)*34,h=88+rnd(i,6)*128,y=HORIZON+14-h;if(i>4&&i<8)continue;
   k.rect(['#171030','#1f1238','#130e2a'][i%3],x,y,w,h);k.rect('#4d3470',x,y,w,3);
   for(let wy=y+12;wy<HORIZON-6;wy+=17)for(let wx=x+9;wx<x+w-10;wx+=15){const on=rnd(wx,wy)>.6;k.rect(on?(rnd(wy,wx)>.8?'#7fd6ff':'#ffc766'):'#2a2048',wx,wy,7,10);if(on)k.rect('#0004',wx+3,wy,1,10)}
   if(i%3===1){k.rect('#0b0818',x+10,y-24,30,20);k.rect('#0b0818',x+12,y-6,3,8);k.rect('#0b0818',x+35,y-6,3,8);k.rect('#4d3470',x+10,y-24,30,2)}
   if(i%4===2){k.line('#0b0818',2,[[x+w/2,y],[x+w/2,y-44]]);k.line('#0b0818',1,[[x+w/2-12,y-30],[x+w/2+12,y-30]])}}},
 ground(k){k.floor(['#4a3350','#2a2234','#15111d'],'#0d0a14',12,9,'#8a78a866');
  k.rect('#5a3444',-PAD,HORIZON-20,W+PAD*2,22);k.rect('#9a6470',-PAD,HORIZON-22,W+PAD*2,4);for(let x=-PAD;x<W+PAD;x+=46)k.rect('#3a2030',x,HORIZON-16,3,18);
  for(const [x,y,w] of [[210,505,90],[720,520,130],[930,452,60]]){k.c.fillStyle=k.grad(x,y-8,x,y+10,['#ff8a7a40','#4a6aff30']);k.c.beginPath();k.c.ellipse(x,y,w,8,0,0,7);k.c.fill()}},
 live(k,t){for(let i=0;i<9;i++)if(Math.sin(t*2+i*9)>.4)k.disc('#fff',60+i*121,28+(i*47)%110,1.8);
  if(Math.sin(t*3.2)>0)k.disc('#ff4560',730,199,3);
  k.line('#0b0818',2,[[-10,238],[330,268],[560,240]]);k.line('#0b0818',2,[[560,240],[830,272],[1110,232]]);
  for(let i=0;i<9;i++){const x=80+i*26,y=247+Math.sin(i/8*Math.PI)*17,sw=Math.sin(t*2+i)*3;k.poly(['#c23b52','#2f8f8a','#e0a23a'][i%3],[[x,y],[x+19,y+2],[x+17+sw,y+28],[x+2+sw,y+26]])}}},

dojo:{name:'ANCIENT DOJO',key:'#fff0c8',rim:'#ffd27a',amb:'rgba(120,80,40,.07)',weather:'petals',
 far(k){k.sky(['#6fa9d0','#9ac8da','#c9ded4','#f6dcae','#f4c592']);k.glow(190,100,140,'rgba(255,245,210,.7)');k.disc('#fff6dc',190,100,36);k.clouds('#ffffff55',5,70,80,11);
  k.range(330,150,'#8aa6b8','#7b95a8',21);k.range(365,105,'#6c8f80','#5e8072',31)},
 mid(k){for(let i=0;i<60;i++){const x=-PAD+rnd(i,41)*(W+PAD*2);k.disc(i%2?'#4f7256':'#5d825f',x,370+rnd(i,42)*22,18+rnd(i,43)*18)}
  k.rect('#5a3a2c',370,235,360,160);for(let x=382;x<730;x+=68)k.rect('#8c3b2a',x,235,15,160);
  k.rect('#f0d396',492,276,118,118);k.line('#6a4a34',3,[[551,276],[551,394]]);for(let y=292;y<394;y+=24)k.line('#8a6c4a',1.5,[[492,y],[610,y]]);for(let x=512;x<610;x+=20)k.line('#8a6c4a',1.5,[[x,276],[x,394]]);
  k.roof(550,240,460,54,'#8c3426','#e6b04a');k.rect('#7a2c20',450,160,200,34);k.roof(550,165,300,42,'#9c3c2a','#e6b04a');k.rect('#e6b04a',543,106,14,18);
  for(const [x,s] of [[120,1.35],[975,1.45]])k.tree(x,398,s,'#e88aa8','#f9bfd0',x)},
 ground(k){k.floor(['#b98a5c','#8a6241','#4e3524'],'#5a3c28',14,10,'#e8bd8a55');k.rect('#7d7564',-PAD,HORIZON-6,W+PAD*2,10);k.rect('#c4b89c',-PAD,HORIZON-8,W+PAD*2,3);
  k.c.strokeStyle='#8c2f2255';k.c.lineWidth=7;k.c.beginPath();k.c.ellipse(550,482,250,44,0,0,7);k.c.stroke()},
 live(k,t){lantern(k,400,250,t);lantern(k,700,250,t);banner(k,262,210,150,'#a8302a',t);banner(k,810,210,150,'#a8302a',t+1)}},

harbor:{name:'CRIMSON HARBOR',key:'#ffc27a',rim:'#ff7a3d',amb:'rgba(120,30,40,.1)',weather:'embers',
 far(k){k.sky(['#3b2650','#6e3157','#a8434f','#d96a45','#f29a4a','#ffc55c']);k.glow(550,320,210,'rgba(255,230,140,.75)');k.disc('#fff2b4',550,325,58);k.clouds('#5a244a88',6,90,120,13);
  k.rect(k.grad(0,330,0,400,['#8a3a58','#3c2244']),-PAD,330,W+PAD*2,72);
  for(let i=0;i<150;i++){const y=335+rnd(i,7)*56,x=-PAD+rnd(i,8)*(W+PAD*2);k.rect(Math.abs(x-550)<120?'#ffd06a':'#c4586a88',x,y,8+rnd(i,9)*24,2)}},
 mid(k){k.poly('#241a30',[[660,322],[960,322],[928,362],[692,362]]);k.rect('#241a30',690,286,98,38);k.rect('#241a30',800,270,26,54);k.rect('#d96a45',800,274,26,8);for(let x=702;x<780;x+=22)k.rect('#ffcc66',x,298,9,9);
  for(const x of [96,268,1010]){k.rect('#1d1428',x,126,15,268);k.rect('#1d1428',x-52,126,185,11);k.line('#1d1428',2,[[x+7,100],[x-50,126]]);k.line('#1d1428',2,[[x+7,100],[x+130,126]]);k.rect('#1d1428',x+4,100,6,30);
   for(let y=150;y<392;y+=34){k.line('#1d1428',3,[[x,y],[x+15,y+34]]);k.line('#1d1428',3,[[x+15,y],[x,y+34]])}}
  [['#b8433a',-30,348],['#2f6f78',78,348],['#c98a32',78,298],['#4c4a7a',872,348],['#b8433a',980,348],['#2f6f78',926,298]].forEach(([col,x,y])=>{k.rect(col,x,y,104,50);for(let i=10;i<104;i+=13)k.rect('#0004',x+i,y+6,4,38);k.rect('#fff3',x,y,104,4);k.rect('#0005',x,y+46,104,4)})},
 ground(k){k.floor(['#6a5058','#3a2e3c','#1c1822'],'#15111a',9,8,'#b08a9044');for(let x=-PAD;x<W+PAD;x+=52)k.poly('#e8b33c',[[x,HORIZON+3],[x+24,HORIZON+3],[x+14,HORIZON+13],[x-10,HORIZON+13]]);
  for(const x of [40,1050]){k.rect('#1c1620',x,414,30,30);k.rect('#4a3c48',x-6,410,42,8)}},
 live(k,t){k.line('#1d1428',2,[[212,136],[212,220+Math.sin(t*.7)*14]]);k.rect('#d96a45',196,220+Math.sin(t*.7)*14,32,22);
  for(let i=0;i<34;i++)k.rect('#ffe08a',440+((i*53+t*22)%220),336+(i*17)%52,9+(i%4)*4,1.6);
  for(let i=0;i<4;i++){const x=(t*(30+i*9)+i*300)%1300-100,y=80+i*34+Math.sin(t+i)*10,f=Math.sin(t*7+i)*6;k.line('#2a1530',2,[[x-9,y-f],[x,y],[x+9,y-f]])}}},

temple:{name:'SUNSET TEMPLE',key:'#ffc08a',rim:'#ff8a5a',amb:'rgba(140,50,30,.1)',weather:'leaves',
 far(k){k.sky(['#2e2052','#7a3466','#d0565a','#f68e4e','#ffce7a']);k.glow(760,300,230,'rgba(255,210,120,.8)');k.disc('#ffe9b0',760,300,74);k.clouds('#ff9a6a66',6,80,140,51);k.clouds('#5a2a6066',4,40,90,61);
  k.range(350,120,'#7a3a5e','#6c3254',71);
  /* distant pagoda */
  for(let i=0;i<5;i++){k.rect('#4a2248',208,352-i*36,56-i*6,24);k.roof(236,354-i*36,104-i*13,18,'#4a2248','#4a2248')}k.rect('#4a2248',233,150,4,32)},
 mid(k){for(let i=0;i<46;i++){const x=-PAD+rnd(i,81)*(W+PAD*2);k.disc('#3a1c38',x,382+rnd(i,82)*14,20+rnd(i,83)*16)}
  /* torii gate */
  for(const x of [410,676])k.rect(k.grad(x,0,x+26,0,['#7a1a18','#d0382c','#8a1c1a']),x,170,26,226);k.rect('#c0302a',386,204,340,18);
  c0(k);k.rect('#1c0c10',532,184,44,30);k.rect('#e8b04a',538,189,32,20);
  for(const x of [70,1000]){k.rect('#4a3a46',x,330,30,66);k.rect('#5a4856',x-12,318,54,14);k.rect('#ffcc77',x+3,292,24,26);k.roof(x+15,294,66,22,'#4a3a46','#6a5866')}
  k.tree(990,396,1.5,'#d83c28','#ff7a30',91);k.tree(105,396,1.25,'#c22c2c','#f4662a',97)},
 ground(k){k.floor(['#9a6a62','#5e3e48','#2a1c2a'],'#3a2430',10,8,'#f0a88055');k.poly('#c8907a2a',[[500,HORIZON],[600,HORIZON],[800,H],[300,H]])},
 live(k,t){k.glow(85,305,48,'rgba(255,190,90,'+(.45+Math.sin(t*9)*.08)+')');k.glow(1015,305,48,'rgba(255,190,90,'+(.45+Math.sin(t*8+2)*.08)+')');
  for(let i=0;i<7;i++){const x=(i*190+t*24)%1300-100,y=92+(i*29)%90+Math.sin(t*1.3+i)*6,f=Math.sin(t*6+i)*5;k.line('#3a1430',2,[[x-10,y-f],[x,y],[x+10,y-f]])}}},

neon:{name:'NEON CITY 2088',key:'#8fe8ff',rim:'#ff3fd0',amb:'rgba(30,10,90,.16)',weather:'rain',
 far(k){k.sky(['#04030f','#0c0a2c','#1d0f46','#3b145e','#6a1c6a']);k.glow(550,390,480,'rgba(255,40,190,.22)');k.stars(50,100);
  for(let i=0;i<28;i++){const x=-PAD+i*47,h=110+rnd(i,101)*200,y=HORIZON-h;k.rect('#150f36',x,y,40,h+10);k.rect(i%3?'#38e8ff55':'#ff3fd055',x,y,40,2);for(let wy=y+10;wy<HORIZON;wy+=11)if(rnd(i,wy)>.55)k.rect(rnd(wy,i)>.5?'#38e8ff66':'#ff7ae066',x+6,wy,28,2)}},
 mid(k){for(let i=0;i<8;i++){const x=-PAD+i*170+rnd(i,111)*30,w=92+rnd(i,112)*30,h=150+rnd(i,113)*150,y=HORIZON+12-h;if(i===3||i===4)continue;
   k.rect('#0a0820',x,y,w,h);k.rect(i%2?'#ff3fd0':'#38e8ff',x+w-4,y,4,h);for(let wy=y+14;wy<HORIZON-10;wy+=20)for(let wx=x+10;wx<x+w-18;wx+=22)k.rect(rnd(wx,wy)>.7?'#ffe98a':'#1c1844',wx,wy,12,9)}
  /* elevated rail */
  k.rect('#120e2c',-PAD,306,W+PAD*2,14);k.rect('#38e8ff66',-PAD,304,W+PAD*2,2);for(let x=-60;x<W+PAD;x+=190)k.rect('#120e2c',x,318,16,80)},
 ground(k){k.floor(['#2a1c52','#140f2e','#080716'],'#38e8ff33',12,9,null);k.rect('#ff3fd0',-PAD,HORIZON,W+PAD*2,3);
  for(const [x,col] of [[150,'#ff3fd0'],[420,'#38e8ff'],[760,'#ff3fd0'],[970,'#ffe98a']])k.rect(k.grad(0,HORIZON,0,H,[col+'44',col+'00']),x,HORIZON+4,34,H-HORIZON)},
 live(k,t){const sign=(x,y,w,h,col,txt,on)=>{k.c.globalAlpha=on?1:.35;k.glow(x+w/2,y+h/2,w,col==='#ff3fd0'?'rgba(255,63,208,.33)':col==='#38e8ff'?'rgba(56,232,255,.33)':'rgba(255,233,138,.33)');k.c.strokeStyle=col;k.c.lineWidth=3;k.c.strokeRect(x,y,w,h);k.c.fillStyle='#fff';k.c.font='800 '+Math.min(26,h-10)+'px Arial';k.c.textAlign='center';k.c.fillText(txt,x+w/2,y+h/2+9);k.c.globalAlpha=1};
  sign(470,146,160,46,'#ff3fd0','DESHI',Math.sin(t*11)>-.93);sign(188,206,104,36,'#38e8ff','ঢাকা',true);sign(820,178,120,40,'#ffe98a','FIGHT',Math.sin(t*5+1)>-.8);
  const tx=(t*230)%2400-700;for(let i=0;i<4;i++){k.rect('#2a2560',tx+i*124,280,118,26);for(let j=0;j<5;j++)k.rect('#8ff4ff',tx+i*124+10+j*21,285,14,9)}
  for(let i=0;i<5;i++){const x=(t*(70+i*18)+i*260)%1340-120,y=60+i*30;k.rect(i%2?'#ff3fd0':'#38e8ff',x,y,22,3);k.rect('#ffffff66',x+(i%2?-30:22),y+1,30,1)}
  crowd(k,t,398,20,['#0c0a1e','#141030'],k.excite,.8)}},

underground:{name:'UNDERGROUND PIT',key:'#fff2d0',rim:'#ffb03a',amb:'rgba(20,10,0,.2)',weather:'dust',
 far(k){k.sky(['#0b0807','#17100d','#2a1a12']);for(let y=40;y<HORIZON;y+=22)for(let x=-PAD-(y%44?26:0);x<W+PAD;x+=52){k.rect(rnd(x,y)>.5?'#2c1a15':'#351f18',x,y,49,19)}
  k.rect(k.grad(0,0,0,HORIZON,['#000d','#0002','#0006']),-PAD,0,W+PAD*2,HORIZON);k.c.font='900 74px Arial';k.c.textAlign='center';k.c.fillStyle='#c9262f55';k.c.fillText('NO MERCY',550,196)},
 mid(k){for(const x of [20,250,850,1080]){k.rect('#241a16',x-14,0,28,HORIZON);k.rect('#4a362a',x-14,0,4,HORIZON)}
  k.line('#0a0706',9,[[-PAD,58],[W+PAD,58]]);k.line('#4a3a30',2,[[-PAD,54],[W+PAD,54]]);
  for(const x of [330,550,770]){k.line('#0a0706',3,[[x,0],[x,82]]);k.poly('#1a1310',[[x-28,104],[x+28,104],[x+10,80],[x-10,80]])}},
 ground(k){k.floor(['#6a4e38','#43301f','#1c130d'],'#24180f',8,7,'#c89a6a33');k.glow(550,480,330,'rgba(255,220,160,.2)');
  k.c.strokeStyle='#d8c29a55';k.c.lineWidth=5;k.c.beginPath();k.c.ellipse(550,488,360,52,0,0,7);k.c.stroke();
  for(let i=0;i<14;i++){k.c.fillStyle='#7a101533';k.c.beginPath();k.c.ellipse(180+rnd(i,121)*740,440+rnd(i,122)*80,6+rnd(i,123)*14,3,0,0,7);k.c.fill()}},
 live(k,t){const c=k.c;c.globalCompositeOperation='lighter';for(const x of [330,550,770]){const sw=Math.sin(t*.8+x)*20;c.fillStyle=k.grad(0,100,0,470,['rgba(255,220,150,.17)','rgba(255,220,150,0)']);c.beginPath();c.moveTo(x-16,104);c.lineTo(x+16,104);c.lineTo(x+120+sw,470);c.lineTo(x-120+sw,470);c.fill();k.glow(x,104,34,'rgba(255,230,180,.8)')}c.globalCompositeOperation='source-over';
  crowd(k,t,330,24,['#3a241c','#2c1c18','#44302a'],k.excite,.95);k.line('#120c09',6,[[-20,344],[1120,344]]);
  crowd(k,t+9,382,19,['#170f0c','#221612','#1c1a20'],k.excite,1.3);
  k.line('#8a7a6a',4,[[-20,392],[1120,392]]);for(let x=40;x<W;x+=120)k.rect('#6a5a4c',x,388,7,22)}},

training:{name:'TRAINING GROUND',key:'#fff4d8',rim:'#b8e08a',amb:'rgba(60,90,30,.07)',weather:'leaves',leaf:['#8ab84a','#b9c95a','#6a9a3a'],
 far(k){k.sky(['#7fbce0','#b0d8e4','#e4ecd2','#f2e6c0']);k.glow(900,90,130,'rgba(255,250,215,.7)');k.clouds('#ffffff66',6,60,90,131);k.range(320,140,'#93b0b4','#84a2a8',141);k.range(372,92,'#759a72','#688c66',151)},
 mid(k){for(let i=0;i<46;i++){const x=-PAD+rnd(i,161)*(W+PAD*2),h=150+rnd(i,162)*180;if(x>300&&x<800&&i%4)continue;k.line(i%2?'#4f7a3a':'#638c42',6+rnd(i,163)*5,[[x,396],[x+rnd(i,164)*24-12,396-h]]);
   for(let y=396-h;y<380;y+=34){k.line('#2f4a22',2,[[x-5,y],[x+6,y]]);if(y<396-h+90)k.poly('#6a9a40cc',[[x,y],[x+32,y-10],[x+10,y+4]])}}
  k.rect('#b9a684',-PAD,330,W+PAD*2,68);k.rect('#8a7860',-PAD,394,W+PAD*2,4);for(let x=-PAD;x<W+PAD;x+=58)k.line('#8a786088',2,[[x,332],[x,394]]);k.roof(550,336,W+360,20,'#4a4440','#6a625c');
  /* wooden training posts and weapon rack */
  for(const x of [170,212,900,946]){k.rect(k.grad(x,0,x+20,0,['#5a3a22','#a8784a','#6a4428']),x,296,20,104);for(const y of [316,344])k.rect('#7a5232',x-18,y,56,8)}
  k.rect('#5a3a22',460,320,180,8);k.rect('#5a3a22',460,372,180,8);for(let i=0;i<7;i++){const x=474+i*26;k.line('#3a2a1c',5,[[x,392],[x+3,292]]);k.poly('#c8d0d8',[[x+3,268],[x+10,292],[x-3,292]])}},
 ground(k){k.floor(['#d4b684','#a8865a','#6a5034'],'#8a6a4433',5,5,null);for(let i=0;i<420;i++){k.c.fillStyle=i%2?'#ffffff20':'#00000022';k.c.fillRect(-PAD+rnd(i,171)*(W+PAD*2),HORIZON+6+rnd(i,172)*140,3,2)}
  for(let i=0;i<60;i++){const x=rnd(i,181)*W,y=HORIZON+rnd(i,182)*10;k.line('#5a7a34',2,[[x-5,y],[x,y-11],[x+4,y]])}},
 live(k,t){banner(k,330,224,138,'#2f5f7a',t);banner(k,742,224,138,'#7a2f3a',t+2);
  for(let i=0;i<6;i++){const x=360+i*74+(i>2?30:0),b=Math.sin(t*2+i)*1.5;k.person(x,404-b,1,i%2?'#f4efe4':'#c9bda8');k.rect('#2a2a30',x-11,396-b,22,4)}}},

mountain:{name:'MOUNTAIN SUMMIT',key:'#eaf4ff',rim:'#8fd0ff',amb:'rgba(40,80,150,.1)',weather:'snow',
 far(k){k.sky(['#1c3560','#3a679a','#7aa6cc','#c4dcea','#f2e4d8']);k.glow(240,120,120,'rgba(255,255,255,.55)');k.disc('#fffaf0',240,120,28);k.clouds('#ffffff55',7,80,130,191);
  k.range(320,215,'#8aa4c4','#6f8aae',201,true);k.range(372,150,'#566c92','#465a7e',211,true)},
 mid(k){k.clouds('#eef4fccc',11,356,26,221);for(const [x,s] of [[60,1],[150,.7],[980,1.1],[1070,.75]]){k.rect('#2a2420',x-5,336,10,62);for(let i=0;i<5;i++){const w=(62-i*10)*s,y=372-i*30*s;k.poly('#24424a',[[x-w,y],[x,y-48*s],[x+w,y]]);k.line('#eef4ff',3,[[x-w*.5,y-24*s],[x,y-48*s],[x+w*.5,y-24*s]])}}
  for(const x of [330,744]){k.rect('#4a3a30',x,268,12,130);k.rect('#6a5244',x,268,4,130)}},
 ground(k){k.floor(['#aab4c4','#6e7890','#353c52'],'#454e66',7,6,'#e8f0ff55');k.rect('#e8f0fa',-PAD,HORIZON-4,W+PAD*2,9);
  for(let i=0;i<40;i++){k.c.fillStyle='#eef4ff'+(i%2?'88':'55');k.c.beginPath();k.c.ellipse(-PAD+rnd(i,231)*(W+PAD*2),HORIZON+5+rnd(i,232)*140,10+rnd(i,233)*34,2+rnd(i,234)*4,0,0,7);k.c.fill()}},
 live(k,t){/* prayer flags between the posts */
  for(let r=0;r<2;r++){const y0=272+r*30;k.line('#3a2c24',1.5,[[336,y0],[550,y0+34],[750,y0]]);for(let i=1;i<15;i++){const u=i/15,x=336+414*u,y=y0+Math.sin(u*Math.PI)*34*.98,sw=Math.sin(t*4+i+r)*5;k.poly(['#2f6fd0','#f4f4f4','#d8333f','#2f9a4a','#f2b72c'][i%5],[[x-8,y],[x+9,y],[x+7+sw,y+19],[x-6+sw,y+17]])}}
  const x=(t*30)%1500-200;k.line('#1c2438',2,[[x-12,148-Math.sin(t*3)*5],[x,154],[x+12,148-Math.sin(t*3)*5]])}},

industrial:{name:'IRON FOUNDRY',key:'#ffd0a0',rim:'#ff7a1a',amb:'rgba(10,30,40,.18)',weather:'sparks',
 far(k){k.sky(['#05080b','#0f171c','#1c262c']);for(let x=-PAD;x<W+PAD;x+=110){k.rect('#141d23',x,0,104,HORIZON);k.rect('#24323a',x+104,0,4,HORIZON)}
  for(const x of [150,470,790]){k.glow(x+80,140,150,'rgba(120,190,255,.16)');k.rect('#2c4658',x,70,160,120);for(let i=1;i<4;i++)k.line('#0c1418',4,[[x+i*40,70],[x+i*40,190]]);k.line('#0c1418',4,[[x,130],[x+160,130]])}},
 mid(k){for(const y of [46,232]){k.rect('#2a2420',-PAD,y,W+PAD*2,14);k.rect('#5a4636',-PAD,y,W+PAD*2,3);for(let x=-PAD;x<W+PAD;x+=44){k.line('#2a2420',3,[[x,y+14],[x+22,y+34]]);k.line('#2a2420',3,[[x+22,y+34],[x+44,y+14]])}}
  for(const [x,w] of [[60,46],[986,62]]){k.rect(k.grad(x,0,x+w,0,['#1c1f22','#6a6e74','#22262a']),x,0,w,HORIZON+8);for(let y=40;y<HORIZON;y+=90)k.rect('#3a3e44',x-6,y,w+12,14)}
  /* furnace */
  k.rect('#2a1c16',426,268,248,130);k.rect('#4a3226',414,254,272,18);k.rect('#0c0604',476,300,148,98);
  for(const x of [200,240,830,866]){k.rect('#5a3a24',x,344,34,52);k.rect('#8a5a34',x,354,34,4);k.rect('#8a5a34',x,380,34,4)}},
 ground(k){k.floor(['#4a4e56','#2a2e36','#111318'],'#0a0c10',11,9,'#9aa4b433');for(let x=-PAD;x<W+PAD;x+=60){k.poly('#d8a62a',[[x,HORIZON+2],[x+28,HORIZON+2],[x+14,HORIZON+16],[x-14,HORIZON+16]])}
  k.glow(550,440,210,'rgba(255,110,30,.3)')},
 live(k,t){const f=.75+Math.sin(t*11)*.12+Math.sin(t*23)*.08;k.glow(550,366,150*f,'rgba(255,130,30,.75)');
  for(let i=0;i<9;i++){const x=486+i*15.5,h=30+Math.abs(Math.sin(t*5+i*1.7))*50;k.poly(i%2?'#ff9a20':'#ffd23a',[[x-9,398],[x,398-h],[x+9,398]])}
  for(let x=482;x<624;x+=28)k.line('#1a100c',5,[[x,300],[x,398]]);
  for(const [x,y,s] of [[300,150,46],[356,184,30],[800,160,54]]){const c=k.c;c.save();c.translate(x,y);c.rotate(t*(s>40?.4:-.62));for(let i=0;i<10;i++){c.rotate(Math.PI/5);k.rect('#333a42',-s*.13,-s*1.18,s*.26,s*.3)}k.disc('#333a42',0,0,s);k.disc('#141a20',0,0,s*.4);c.restore()}
  if(Math.sin(t*4)>.2)k.glow(92,100,30,'rgba(255,40,40,.8)')}}
};
function c0(k){const c=k.c;c.fillStyle='#8a1c1a';c.beginPath();c.moveTo(354,156);c.quadraticCurveTo(556,192,758,156);c.lineTo(752,180);c.quadraticCurveTo(556,208,360,180);c.fill();
 k.c.strokeStyle='#1c0c10';k.c.lineWidth=7;k.c.beginPath();k.c.moveTo(352,154);k.c.quadraticCurveTo(556,190,760,154);k.c.stroke()}

/* How reflective each floor is: scene = mirrored scenery, body = mirrored fighters, ripple = water movement,
   puddles = [x, y, halfWidth, halfHeight] of standing water. */
const REFLECT={
 dhaka:{scene:.24,body:.34,ripple:1.6,puddles:[[215,500,105,13],[725,522,140,14],[935,446,66,7],[520,428,80,6]]},
 harbor:{scene:.24,body:.32,ripple:2,puddles:[[150,492,110,13],[640,520,150,15],[905,450,90,9]],sea:[330,HORIZON]},
 neon:{scene:.42,body:.46,ripple:1.3,puddles:[[260,505,150,17],[800,488,130,14],[560,430,110,8]]},
 temple:{scene:.22,body:.3,ripple:.8,puddles:[[180,505,120,15],[900,512,130,16]]},
 dojo:{scene:.1,body:.2,ripple:0},industrial:{scene:.18,body:.3,ripple:.5,puddles:[[240,506,100,12],[860,492,90,11]]},
 mountain:{scene:.2,body:.3,ripple:0},underground:{scene:.08,body:.17,ripple:0},training:{scene:0,body:0,ripple:0}};
const DEPTH=H-HORIZON,mirror={c:layer(W,DEPTH),key:''};
/* the scenery just above the floor line, flipped and fading with distance */
function buildMirror(key){
 if(mirror.key===key)return;mirror.key=key;const m=mirror.c.getContext('2d');m.setTransform(1,0,0,1,0,0);m.globalCompositeOperation='source-over';m.clearRect(0,0,W,DEPTH);
 m.save();m.scale(1,-1);m.drawImage(back.c,0,HORIZON-DEPTH,W,DEPTH,0,-DEPTH,W,DEPTH);m.restore();
 m.globalCompositeOperation='destination-in';const g=m.createLinearGradient(0,0,0,DEPTH);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(1,'rgba(0,0,0,.25)');m.fillStyle=g;m.fillRect(0,0,W,DEPTH)}
function rippled(c,ripple,t){
 if(!ripple){c.drawImage(mirror.c,0,HORIZON);return}
 for(let y=0;y<DEPTH;y+=7)c.drawImage(mirror.c,0,y,W,7,Math.sin(y*.21+t*2.6)*ripple*(1+y/45),HORIZON+y,W,7)}
function reflections(c,id,t){
 const r=REFLECT[id];if(!r.scene)return;
 c.save();
 if(r.sea){const [top,bottom]=r.sea;for(let y=0;y<bottom-top;y+=3){c.globalAlpha=.5*(1-y/(bottom-top));c.drawImage(back.c,0,top-y-3,W,3,Math.sin(y*.5+t*2.2)*(1.5+y*.08),top+y,W,3)}}
 c.globalAlpha=r.scene;rippled(c,0,t);
 if(r.puddles){
  c.globalAlpha=1;c.save();c.beginPath();for(const [x,y,w,h] of r.puddles){c.moveTo(x+w,y);c.ellipse(x,y,w,h,0,0,7)}c.clip();
  c.fillStyle='rgba(10,14,30,.45)';c.fillRect(0,HORIZON,W,DEPTH);c.globalAlpha=.85;rippled(c,r.ripple*2,t*1.3);c.restore();
  r.puddles.forEach(([x,y,w,h],i)=>{c.globalAlpha=1;c.strokeStyle='rgba(215,230,255,.28)';c.lineWidth=1;c.beginPath();c.ellipse(x,y,w,h,0,3.5,5.9);c.stroke();
   /* rain or drip rings spreading on the water */
   for(let k=0;k<3;k++){const u=(t*.8+rnd(i,k+401))%1,n=Math.floor(t*.8+rnd(i,k+401));c.strokeStyle=`rgba(220,235,255,${.4*(1-u)})`;c.beginPath();c.ellipse(x+(rnd(n,k)-.5)*w*1.2,y+(rnd(k,n)-.5)*h,2+u*17,.5+u*3.2,0,0,7);c.stroke()}})}
 c.restore()}

const cache={};
const BACK=HORIZON+12,GTOP=326,back={c:layer(W,BACK),key:''};
function build(id){
 if(cache[id])return cache[id];const d=DEFS[id],out={};
 for(const name of ['far','mid','ground']){const cv=layer(W+PAD*2,H),c=cv.getContext('2d');c.translate(PAD,0);d[name](kit(c));out[name]=cv}
 return cache[id]=out}

/* weather particles are computed from time, so they need no state */
function weather(c,d,t,density){
 const w=d.weather,n=Math.round(({rain:90,petals:34,leaves:22,embers:36,dust:46,snow:80,sparks:40}[w])*density);
 for(let i=0;i<n;i++){const a=rnd(i,301),b=rnd(i,302),s=.6+rnd(i,303)*.8;
  if(w==='rain'){const y=(b*560+t*760*s)%560-10,x=((a*1400-t*120*s)%1300+1300)%1300-100;c.strokeStyle='rgba(190,210,255,.26)';c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x-4,y+17*s);c.stroke()}
  else if(w==='petals'||w==='leaves'){const y=(b*520+t*42*s)%520-10,x=((a*1300+t*38+Math.sin(t*1.4+i)*30)%1300+1300)%1300-100,cols=w==='petals'?['#f9bfd0','#f29ab4']:d.leaf||['#e8501f','#f4962a','#b82c20'];
   c.fillStyle=cols[i%cols.length];c.beginPath();c.ellipse(x,y,5.5*s,2.6*s*Math.abs(Math.sin(t*3+i))+.6,t*1.6+i,0,7);c.fill()}
  else if(w==='snow'){const y=(b*540+t*48*s)%540,x=((a*1300-t*55+Math.sin(t+i)*18)%1300+1300)%1300-100;c.fillStyle='rgba(255,255,255,.75)';c.beginPath();c.arc(x,y,1.1+s,0,7);c.fill()}
  else if(w==='dust'){const x=((a*1200+t*9*s)%1200)-50,y=80+b*400+Math.sin(t*.6+i)*16;c.fillStyle=`rgba(255,225,175,${.1+.18*Math.abs(Math.sin(t+i))})`;c.fillRect(x,y,2.2*s,2.2*s)}
  else{const up=w==='embers',life=(b+t*.16*s)%1,x=(a*1200-50)+Math.sin(t*2+i)*14+(up?0:life*40),y=up?500-life*430:40+life*life*440;
   c.fillStyle=`rgba(255,${up?150:200},60,${(1-life)*.9})`;c.fillRect(x,y,2.4*s,up?2.4*s:7*s)}}}
/* drifting ground fog */
function fog(c,t,color){for(let i=0;i<6;i++){const x=((i*260+t*(12+i*3))%1500)-200;const g=c.createRadialGradient(0,0,0,0,0,190);g.addColorStop(0,color);g.addColorStop(1,color.replace(/[\d.]+\)$/,'0)'));c.save();c.translate(x,430+(i%3)*26);c.scale(1,.22);c.fillStyle=g;c.fillRect(-190,-190,380,380);c.restore()}}

return{
 list:Object.keys(DEFS),reflect:id=>REFLECT[id],name:id=>DEFS[id].name,info:id=>DEFS[id],has:id=>Object.prototype.hasOwnProperty.call(DEFS,id),
 /* cam = camera offset from the arena centre; quality 0 = low */
 draw(c,id,{cam=0,time=performance.now()/1000,excite=0,quality=1}={}){
  const d=DEFS[id],l=build(id),k=kit(c);k.excite=excite;
  /* far and mid are combined once per camera position; everything below the floor line is hidden anyway */
  const cq=Math.round(cam/4)*4,key=id+':'+cq;
  if(back.key!==key){back.key=key;const b=back.c.getContext('2d');b.clearRect(0,0,W,BACK);b.drawImage(l.far,-PAD-cq*.25,0);b.drawImage(l.mid,-PAD-cq*.55,0)}
  c.drawImage(back.c,0,0);
  if(quality>0)buildMirror(key);
  c.save();c.translate(-cam*.55,0);if(quality>0||id==='underground')d.live(k,time);c.restore();
  c.drawImage(l.ground,0,GTOP,W+PAD*2,H-GTOP,-PAD,GTOP,W+PAD*2,H-GTOP);
  if(quality>0)reflections(c,id,time);
  if(id==='mountain'||id==='underground'||id==='harbor')if(quality>0)fog(c,time,id==='underground'?'rgba(180,150,120,.12)':'rgba(225,230,245,.2)')},
 /* drawn over the fighters */
 front(c,id,{time=performance.now()/1000,quality=1}={}){const d=DEFS[id];weather(c,d,time,quality>0?1:.35)}}
})();
