// Deterministic local timeline. Coordinates are relative to a 140 x 190 seat.
const TAU = Math.PI * 2, {sin,cos,pow} = Math;
const palettes = {
 fox:['#470e47','#ec2467','#ff942f','#fff5ac'],
 sky:['#301259','#8635e5','#ff5485','#ffedbb'],
 cut:['#052046','#087fc2','#67faff','#fffbe2'],
 qin:['#610321','#ff282b','#ff8739','#fff6b0'],
 liu:['#072573','#007cff','#40faff','#eaffff'],
 feng:['#50260e','#ea861b','#ffe393','#fffde7'],
 dong:['#211049','#7749ba','#cdbaff','#fff9e6']
};
const seals={qin:'qinlue',liu:'feiliu',feng:'fengji',dong:'budong'};
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>1-(1-clamp(x))**3;
const rand=i=>{const n=sin(i*78.233+12.9898)*43758.5453;return n-Math.floor(n)};
const glowCache=new Map();
function halo(color){
 if(glowCache.has(color))return glowCache.get(color);
 const tile=document.createElement('canvas');tile.width=tile.height=192;
 const g=tile.getContext('2d'),grad=g.createRadialGradient(96,96,0,96,96,96);
 for(const [p,a] of [[0,'ff'],[.15,'bc'],[.4,'55'],[.72,'14'],[1,'00']])grad.addColorStop(p,color+a);
 g.fillStyle=grad;g.fillRect(0,0,192,192);glowCache.set(color,tile);return tile;
}
export function paint(c,key,t,icon){
 const [ink,mid,light,gold]=palettes[key],white='#fffef3';
 const fire=key==='fox'||key==='sky',group=key==='sky',slash=key==='cut';
 const hit=fire?.46:slash?.26:.34, d=t-hit,u=ease(d/.56),charge=clamp(t/hit);
 const pulse=Math.exp(-Math.abs(d)*10),fade=clamp((1.54-t)/.58);
 function at(x,y,r,sx,sy,fn){
  c.save();c.translate(x,y);c.rotate(r);c.scale(sx,sy);fn();c.restore();
 }
 function glow(x,y,w,h,col,a=1){
  c.save();c.globalAlpha*=clamp(a);c.drawImage(halo(col),x-w,y-h,w*2,h*2);c.restore();
 }
 function line(color,w,a=1){
  c.save();c.globalAlpha*=clamp(a);c.lineWidth=w;c.strokeStyle=color;c.stroke();c.restore();
 }
 function fill(col){c.fillStyle=col;c.fill()}
 function arc(r,col,w,start=0,len=TAU,a=1){
  c.beginPath();c.arc(0,0,r,start,start+len);line(col,w,a);
 }
 function star(x,y,r,size,col){
  at(x,y,r,size,size,()=>{
   c.beginPath();c.moveTo(1,0);
   c.quadraticCurveTo(.07,.04,0,.4);c.quadraticCurveTo(-.07,.04,-1,0);
   c.quadraticCurveTo(-.07,-.04,0,-.4);c.quadraticCurveTo(.07,-.04,1,0);
   fill(col);
  });
 }
 // Taper both edges of a curved stroke along its local normal.
 function brush(fn,width,col,a=1,n=32){
  const edge=[];
  c.beginPath();
  for(let i=0;i<=n;i++){
   const f=i/n,[x,y]=fn(f),[xx,yy]=fn(f+.001),r=Math.atan2(yy-y,xx-x);
   const w=width*pow(sin(Math.PI*f),.72)*(.5+f*.8),dx=w*sin(r),dy=w*cos(r);
   c.lineTo(x-dx,y+dy);edge.push([x+dx,y-dy]);
  }
  while(edge.length)c.lineTo(...edge.pop());
  c.save();c.globalAlpha*=clamp(a);fill(col);c.restore();
 }
 function blade(fn,w){
  brush(fn,w*1.6,ink,.74);brush(fn,w*1.23,mid);brush(fn,w*.77,light);brush(fn,w*.38,white);
 }
 function ring(r,rot,count){
  at(0,0,rot,1,1,()=>{
   arc(r,gold,1.3);arc(Math.max(0,r-5),light,.7);arc(r+4,light,.6);
   for(let j=0;j<count;j++){
    c.rotate(TAU/count);arc(r+8,gold,2,.04,TAU/count*.66);
    star(r,0,0,10,gold);
    for(let k=1;k<5;k++){const a=k*TAU/(count*5);star(r*cos(a),r*sin(a),a,3,light)}
   }
  });
 }
 function flame(x,y,rot,size,phase){
  at(x,y,rot,size,size,()=>{
   glow(0,-10,46,67,mid);
   for(let j=0;j<5;j++){
    const k=j===0?0:(j%2?1:-1)*Math.ceil(j/2);
    const path=f=>[k*(4+6*sin(f*3))+f*(9*sin(5*f+phase)+3*sin(f*9-t*9)),9-f*(85-15*Math.abs(k))];
    brush(path,k?4:13,mid,.9,18);brush(path,k?1.7:7,light,.95,18);
   }
   glow(0,-7,20,32,gold);star(0,-5,1.57,16,white);
  });
 }
 c.save();c.globalAlpha*=fade*clamp(t*12);c.lineCap='round';
 glow(0,0,178,193,ink,.85);glow(0,0,130,145,mid,.42+pulse);
 if(fire){
  const r=charge*78+u*55;
  at(0,46-u*8,0,1,.42,()=>ring(r,t,9));
  // Nine trails fold into a single core, then fan out on impact.
  if(!group)for(let j=-4;j<=4;j++){
   const angle=j*.345+sin(t*6+j)*.05;
   at(0,18,-angle,1,1,()=>{
    const h=(86+25*cos(j*2))*(1-charge)+u*(149+21*cos(j*4));
    const path=f=>[(12+u*9)*sin(f*5+t*7+j)*f,-h*f];
    brush(path,12+u*5,mid,.72);brush(path,7,light);brush(path,2,gold);
    const [x,y]=path(.93);flame(x,y,0,.36+u*.26,j+t*8);
   });
  }
  if(group){
   for(let j=-1;j<=1;j++){
    const y=-177+clamp((t-.04*Math.abs(j))/.46)**2*228+u*19;
    at(j*(45+u*33),y,.13*j,1,1,()=>{
     blade(f=>[6*sin(f*4),-f*153*(1-u)],10*(1-u));flame(0,0,0,.88,j+t*9);
    });
   }
  }else{
   const s=1+charge*.7-u*.7;
   at(0,-34*(1-charge),t*4,s,s,()=>{
    for(let j=0;j<3;j++){
     c.rotate(TAU/3);
     blade(f=>[(12+19*f)*cos(2.8*f),(12+19*f)*sin(2.8*f)],6);
    }
   });
  }
  if(d>0&&group){
   for(let j=-5;j<=5;j++){
    const h=112+45*cos(j*2.55),x=j*31*u;
    const jet=f=>[x*(.45+f*.55)+sin(f*6+j+t*6)*12*f,64-h*f*u];
    brush(jet,17,mid);brush(jet,9,light);brush(jet,3,gold);
    flame(...jet(.89),j*.13,.59,j+t*7);
   }
   at(0,44,0,1,.37,()=>ring(162*u,t*2,16));
  }
  if(!group){
   const scale=charge*(.48+u*.58);
   at(0,5-u*9,0,scale,scale,()=>{
    glow(0,0,105,104,ink);
    for(const side of [-1,1])at(0,0,0,side,1,()=>{
     c.beginPath();c.moveTo(-.6,-35);c.lineTo(19,-32);c.quadraticCurveTo(34,-54,56,-66);
     c.quadraticCurveTo(57,-35,42,-8);c.quadraticCurveTo(48,12,28,20);
     c.quadraticCurveTo(15,25,0,43);c.closePath();
     const grad=c.createLinearGradient(0,-23,38,21);grad.addColorStop(0,white);grad.addColorStop(.7,'#ffedcd');grad.addColorStop(1,'#ee907f');
     fill(grad);
     c.beginPath();c.moveTo(27,-29);c.lineTo(51,-57);c.lineTo(38,-17);fill('#a92640');
     c.beginPath();c.moveTo(6,7);c.quadraticCurveTo(21,4,34,-12);c.quadraticCurveTo(28,9,6,7);fill(ink);
     for(let i=0;i<2;i++)brush(f=>[12+27*f,13+i*6-9*f*f-3*f],2.4,'#cf233b');
     brush(f=>[9+21*f,-7-13*f],3,'#cf233b');
     star(19,3,0,6,gold);
    });
    star(0,-19,1.57,14,'#ba2035');star(0,-19,1.57,6,gold);
    star(0,29,0,7,ink);
   });
  }
 }else if(slash){
  at(0,0,-.66,1,1,()=>{
   const p=clamp((t-.11)/.26);
   c.translate(26*u*u,0);
   for(let j=-1;j<=1;j++){
    const path=f=>{const x=-190+380*(clamp(p-j*.06)*f);return [x,j*23+(x*x*.00073-12)*(j===0?1:.7)+j*u*19]};
    blade(path,j?4:11);
    for(let k=0;k<6;k++)brush(f=>{const [x,y]=path(f);return [x,y+sin(f*4+k)*7+k*3-9]},.75,k%2?gold:light,.8);
    const [x,y]=path(1);glow(x,y,47,24,light);
   }
   glow(0,0,225,18,white,pulse);
  });
  // A vermilion cord trails the passing blade.
  at(0,0,-.66,1,1,()=>{
   const cord=f=>[290*f-145,46*sin(5*f+t*6)-31+18*f];
   brush(cord,2.9,'#a60c2f');brush(cord,.9,'#ff8363');
   at(...cord(.65),t*5,charge,charge,()=>{
    glow(0,0,32,32,gold);c.beginPath();c.arc(0,0,12,0,TAU);fill('#e49b36');line(gold,1.6);
    c.beginPath();c.arc(0,-4,8,0,Math.PI);line(ink,2);
    c.beginPath();c.moveTo(0,4);c.lineTo(0,12);line(ink,2);
    star(-5,-6,.4,8,white);
   });
  });
  for(let j=0;j<2;j++)at(0,0,2.85-t*3+j*Math.PI,1,.78,()=>{
   const r=charge*96+u*57;
   blade(f=>[r*cos(f*2.52),r*sin(f*2.52)],5);
  });
 }else{
  const r=charge*82+u*19;
  glow(0,-8,r*1.6,r*1.6,ink);
  at(0,-8,t*.42,1,1,()=>{
   c.beginPath();c.arc(0,0,r*.76,0,TAU);c.fillStyle=ink+'ce';c.fill();
   brush(f=>[r*.76*cos(5*f),r*.76*sin(5*f)],8,gold);
   ring(r,-t,12);
  });
  if(key==='qin'){
   for(let j=0;j<6;j++)at(0,0,j*TAU/6+t*.72,1,1,()=>{
    flame(0,-r,.32,.48+u*.54,j+t*11);
    blade(f=>[r*cos(f*1.4),r*sin(f*1.4)],5);
   });
  }else if(key==='liu'){
   for(let j=0;j<3;j++)at(0,0,j*TAU/3-t*3,1,1,()=>{
    const wave=f=>{const h=r*(.44+f*.99);return [h*cos(3*f),h*sin(3*f)]};
    blade(wave,12);
    for(let k=0;k<7;k++){
     const [x,y]=wave(.71+k*.041);
     brush(f=>[x+36*sin(3*f),y+f*(28+k*4)],3,white,.9);
     glow(x+34,y+24+k*3,5,5,white);
    }
   });
  }else if(key==='feng'){
   for(let j=0;j<5;j++)at(0,0,j*TAU/5+t*3.6,1,1,()=>{
    const h=r*(1.53-.55*u);
    blade(f=>[h*(1-f*.46)*cos(f*1.94),h*(1-f*.46)*sin(f*1.94)],6);
    for(let k=0;k<5;k++)brush(f=>[(h+k*4)*(1-f*.46)*cos(f*1.94),(h+k*4)*(1-f*.46)*sin(f*1.94)],.75,gold);
   });
  }else{
   for(let j=0;j<8;j++)at(0,0,j*TAU/8,1,1,()=>{
    const h=r*(1.66-.28*u);
    c.beginPath();c.moveTo(0,-h);c.quadraticCurveTo(58,-r,0,-r*.54);c.quadraticCurveTo(-58,-r,0,-h);
    fill(ink+'db');line(light,2);star(0,-r,Math.PI/2,19,white);
    arc(r*1.31,gold,3,.11,.55);
   });
  }
  const w=charge*(39+12*pulse);
  glow(0,-7,w*1.6,w*1.6,mid);
  if(icon?.naturalWidth)c.drawImage(icon,-w,-7-w,w*2,w*2);
 }

 if(d>0){
  const radius=40+u*136;
  at(0,0,0,1,.8,()=>arc(radius,gold,4-3*u,0,TAU,1-u));
  glow(0,0,160,158,light,pulse);
  glow(0,0,107,105,white,pulse);
  star(0,0,slash?-.66:.13,158*pulse,white);
  for(let j=1;j<=76;j++){
   const angle=rand(j)*TAU,speed=rand(j+107),x=(24+165*speed)*ease(d/(.34+speed*.6)),y=d*d*48;
   at(x*cos(angle),x*sin(angle)+y,angle,1,1,()=>{
    if(j%4===0 && (fire||slash)){
     c.rotate(j+t*5);c.scale(1,.3+.7*Math.abs(sin(j+t*7)));
     c.beginPath();c.moveTo(-7,0);c.bezierCurveTo(1,-7,10,-4,6,0);c.bezierCurveTo(10,4,1,7,-7,0);fill(slash?white:'#ffc4cc');
    }else{
     star(0,0,0,1.4+speed*4+pulse*28,j%2?white:light);
     glow(0,0,9,6,light,.72);
    }
   });
  }
 }
 c.restore();
}
const icons={},active=new WeakMap();
export function installFx(lib,game){
 for(const [key,file] of Object.entries(seals)){
  const img=new Image();img.src=lib.assetURL+'extension/阴阳师杀/fenbao/yys/tubiao/'+file+'.png';icons[key]=img;
 }
 lib.yysDrawFx=function(key,targets){
  if(lib.config.animation===false)return;
  targets.forEach((seat,index)=>{
   if(!seat?.isConnected)return;
   active.get(seat)?.();
   const canvas=document.createElement('canvas');
   canvas.style.cssText='position:fixed;pointer-events:none;z-index:99990;background:none;transform:none;border:0;width:1px;height:1px';
   document.body.appendChild(canvas);
   const c=canvas.getContext('2d');
   let id,start;
   function stop(){cancelAnimationFrame(id);canvas.remove();active.delete(seat)}
   active.set(seat,stop);
   function tick(now){
    try{
     start??=now;
     const t=(now-start-index*88)/1000;
     if(t>=1.54||!seat.isConnected)return stop();
     if(t>=0){
      const b=seat.getBoundingClientRect(),size=Math.max(1,Math.min(620,Math.max(b.width*2.9,b.height*2.1)));
      const px=Math.round(Math.min(900,size*(devicePixelRatio||1)));
      if(canvas.width!==px||canvas.height!==px)canvas.width=canvas.height=px;
      const zoom=canvas.getBoundingClientRect().width/parseFloat(canvas.style.width)||1;
      Object.assign(canvas.style,{width:size/zoom+'px',height:size/zoom+'px',left:(b.left+(b.width-size)/2)/zoom+'px',top:(b.top+(b.height-size)/2)/zoom+'px'});
      c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,px,px);
      c.setTransform(px/460,0,0,px/460,px/2,px/2);
      paint(c,key,t,icons[key]);
     }
     id=requestAnimationFrame(tick);
    }catch(e){stop();console.warn('阴阳师杀',e)}
   }
   id=requestAnimationFrame(tick);
  });
 };
 lib.yysPlayFx=function(key,targets){
  try{game.broadcastAll(function(name,seats){
   try{lib.yysDrawFx?.(name,seats)}catch(e){console.warn('阴阳师杀',e)}
  },key,targets)}catch(e){console.warn('阴阳师杀',e)}
 };
}
