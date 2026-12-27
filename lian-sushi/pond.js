
// Todas as posições usam células de bordado. Um ciclo inteiro dura 36 segundos.
const view=document.querySelector('canvas'),screen=view.getContext('2d',{alpha:false});
const layer=document.createElement('canvas'),c=layer.getContext('2d',{alpha:false});
const {sin,cos,PI,exp,min,max,abs,round,floor,hypot,atan2,sqrt}=Math,TAU=2*PI;
const clamp=(v,a=0,b=1)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
const wrap=x=>x-floor(x);
let seed=93;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function pixel(x,y,color){c.fillStyle=color;c.fillRect(round(x),round(y),1,1)}
function dot(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
function shape(color,pts){
 c.beginPath();c.moveTo(...pts[0]);
 for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
 c.closePath();c.fillStyle=color;c.fill()
}
function stroke(color,width,pts){
 c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
 c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
let W,H,tile,stitches,waves,pads,paths,texture,water,values,shimmer,willow;
const period=36;
const sparks=Array.from({length:44},()=>({x:rnd(),y:rnd(),start:rnd(),count:3+floor(rnd()*7),phase:rnd()*TAU}));
const palette=['#031c25','#062e33','#0b4140','#115752','#1b6b60','#358873','#69ad87','#b9cd8e','#f3d37d','#fff2ac'];
function ramp(p){
 const q=clamp(p,0,palette.length-1.001),i=floor(q),a=parseInt(palette[i].slice(1),16),b=parseInt(palette[i+1].slice(1),16);
 return [16,8,0].map(s=>mix((a>>s)&255,(b>>s)&255,q-i))
}
const colors=Array.from({length:900},(_,i)=>ramp(i/100));

// WATER — 40 sinusoides viajantes. A fase temporal é sempre inteira em voltas.
// A tabela espacial separa seno e cosseno para evitar 40 chamadas trigonométricas por pixel.
function buildWater(){
 seed=2124;
 const n=W*H;
 water=c.createImageData(W,H);values=new Float32Array(n);texture=new Float32Array(n);shimmer=new Float32Array(n);
 waves=Array.from({length:40},(_,i)=>{
  const scale=i/39,len=66*Math.pow(.073,scale),angle=rnd()*TAU;
  const kx=cos(angle)*TAU/len,ky=sin(angle)*TAU/len*1.7;
  const phase=rnd()*TAU,amp=.38*Math.pow(.26,scale);
  const a=new Float32Array(n),b=new Float32Array(n);
  for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k++){
   let v=x*kx+y*ky+phase;a[k]=amp*sin(v);b[k]=amp*cos(v)
  }
  return {a,b,cycles:1+round(17*scale*scale)}
 });
 for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k++){
  const u=x/W,v=y/H;
  const shaft=exp(-(((u-.28-.21*v)/.27)**2+(v/.39)**2));
  texture[k]=2.17+.41*(rnd()-.5)+.27*sin(x*.08+y*.09)+1.22*shaft-1.53*((u-.5)**2+(v-.49)**2);
  shimmer[k]=shaft*(.58+.42*cos(1.33*y+.09*x));
 }
}
// Ondas localizadas. Cada frente clareia a crista e escurece o vale seguinte.
const taps=[];
function ripple(x,y,age,radius,power,stretch=1){
 if(age<0||age>=1)return;
 const r=age*radius,strength=power*(1-age)**1.5*min(1,age*9),reach=r+4;
 for(let j=max(0,floor(y-reach));j<min(H,y+reach);j++){
  for(let i=max(0,floor(x-reach));i<min(W,x+reach);i++){
   let distance=sqrt((i-x)**2+((j-y)/stretch)**2),offset=distance-r;
   if(offset>3||offset< -13)continue;
   const crest=exp(-offset*offset*.43)+.62*exp(-((offset+5)**2)*.56)+.3*exp(-((offset+10)**2)*.66);
   const trough=.66*exp(-((offset+2.3)**2)*.52)+.38*exp(-((offset+7.4)**2)*.55);
   values[i+j*W]+=(crest-trough)*strength
  }
 }
}
function ripples(t){
 for(const f of spray)ripple(f.x,f.y,(clock-f.start)/1.55,18,4*f.power,.83);
 for(let id=0;id<2;id++){
  const cycle=t/TAU*18+.45*id;
  for(let j=0;j<2;j++){
   const f=wrap(cycle)+j;
   const point=pose(id,t-f*TAU/18).spine[23];
   ripple(point.x,point.y,f/2,23,1.8,.87)
  }
 }
 for(let i=0;i<6;i++){
  const f=wrap(t/TAU*3+i/6);
  ripple(W*(.12+.77*wrap(i*.381+.22)),H*(.18+.66*wrap(i*.607+.33)),f*3.2,27,3.2,.84)
 }
 for(const a of taps)ripple(a.x*W,a.y*H,wrap((clock-a.start)/period)*period/2.9,40,6.5,.92)
}
function disturb(e){
 if(e.target.closest('a,button,dialog,select,input'))return;
 taps.push({x:e.clientX/innerWidth,y:e.clientY/innerHeight,start:clock});
 if(taps.length>8)taps.shift()
}
addEventListener('pointerdown',disturb,{passive:true});

function drawWater(t){
 values.fill(0);
 for(const {a,b,cycles} of waves){
  const s=sin(t*cycles),q=cos(t*cycles);
  for(let i=0;i<values.length;i++)values[i]+=a[i]*q+b[i]*s
 }
 ripples(t);
 const data=water.data;
 for(let i=0,j=0;i<values.length;i++,j+=4){
  const z=values[i],glint=shimmer[i],crest=max(0,1-abs(z-1.03)*1.55);
  const light=texture[i]+.81*z+crest*crest*(.9+4*glint);
  const rgb=colors[clamp(floor(light*100),0,899)];
  data[j]=rgb[0]+glint*53;data[j+1]=rgb[1]+glint*19;data[j+2]=rgb[2];data[j+3]=255
 }
 c.putImageData(water,0,0)
}

// LILY PADS — sete folhas com nervuras, sombras e um corte radial.
function garden(){
 const wide=W>=H*1.4;
 const layout=wide?[
 [.775,.16,12,1,.5],[.865,.26,10,0,2],[.94,.13,9,0,-1],
 [.905,.66,10,2,-2],[.84,.81,8,0,1],[.12,.79,11,0,2],[.19,.89,7,0,-1]
 ]:[
 [.77,.13,12,1,.2],[.915,.19,10,0,2],[.865,.29,9,2,-1],
 [.91,.70,11,0,2],[.80,.85,8,0,1],[.105,.765,11,0,2],[.23,.87,7,0,-1]
 ];
 return layout.map(([x,y,r,flower,cut],i)=>({x:x*W,y:y*H,r,flower,cut,phase:i*2.31}))
}
function lotus(x,y,t,r){
 c.save();c.translate(x,y);c.scale(r,r);
 dot(0,1,7.1,'#1b38319a');
 for(let ring=0;ring<3;ring++){
  const count=[10,8,6][ring],len=[8.7,6.8,4.9][ring];
  for(let i=0;i<count;i++){
   c.save();c.rotate(TAU*i/count+.34*ring+.045*sin(t));
   const l=len*(.95+.08*sin(i*3+ring)),b=2.9-.33*ring;
   c.beginPath();c.moveTo(0,.3);c.bezierCurveTo(-b,-1,-b,-l*.67,0,-l);c.bezierCurveTo(b,-l*.68,b,-1,0,.3);
   c.fillStyle=['#bf4773','#ed7796','#ffadb6'][ring];c.fill();
   c.lineWidth=.56;c.strokeStyle='#883256';c.stroke();
   shape(['#ff90aa','#ffbbbc','#ffe1cb'][ring],[[0,-l+.35],[b*.57,-l*.48],[.2,-1]]);
   c.restore()
  }
 }
 dot(0,0,2.4,'#b85e37');dot(0,0,1.8,'#ffcf55');pixel(-1,-1,'#fff7a9');pixel(1,0,'#fff398');c.restore()
}
function lily(p,t){
 const {x,y,r,flower,cut,phase}=p,X=x+1.06*cos(t*2+phase),Y=y+.86*sin(t*3+phase);
 c.save();c.translate(X,Y);c.scale(1,.89);c.rotate(.08*sin(t+phase));
 dot(1,2,r+.6,'#031e20a0');
 const shades=['#174534','#24603c','#327843','#539446','#74ae51','#99c95d','#c1dd77'];
 for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
  const a=atan2(j,i),rad=hypot(i,j)/r,edge=1+.026*sin(a*7+phase)+.022*cos(5*a);
  if(rad>edge||cos(a-cut)>.974)continue;
  let z=3.45-(i+j)*1.55/r-.95*rad+.31*sin(i*16+j*5+phase)+.41*cos(11*a);
  if(rad>edge-.1)z+=i+j<0?1:-1.5;
  if(cos(13*a+.28*sin(4*rad))>.94)z-=.75;
  pixel(i,j,shades[clamp(round(z),0,6)])
 }
 c.restore();
 if(flower)lotus(X-r*.45,Y-r*.28,t+phase,flower===1?1.14:.91)
}

// KOI FISH — duas curvas fechadas de Bézier cúbicas, com tangentes contínuas.
// Os pontos de controle deixam um corredor livre entre as folhas.
function track(points){
 const a=points.map(([x,y])=>[x*W,y*H]),n=a.length;
 return v=>{
  let s=wrap(v)*n,i=floor(s),u=s-i,f=1-u;
  const A=a[(i+n-1)%n],B=a[i],C=a[(i+1)%n],D=a[(i+2)%n];
  return [0,1].map(k=>f*f*f*B[k]+3*f*f*u*(B[k]+(C[k]-A[k])/6)+3*f*u*u*(C[k]-(D[k]-B[k])/6)+u*u*u*C[k])
 }
}
function routes(){
 const wide=W>=H*1.4;
 return [
 track(wide?[[.35,.25],[.54,.18],[.68,.33],[.73,.56],[.62,.76],[.43,.81],[.29,.62],[.24,.42]]:
 [[.31,.30],[.49,.22],[.63,.34],[.68,.52],[.58,.72],[.46,.79],[.32,.65],[.24,.48]]),
 track(wide?[[.33,.33],[.47,.27],[.64,.37],[.68,.56],[.56,.71],[.39,.73],[.28,.59],[.22,.45]]:
 [[.33,.30],[.49,.26],[.62,.39],[.67,.55],[.56,.70],[.41,.73],[.29,.60],[.23,.44]])
 ]
}
// STARTLE — contato com a frente da onda, não com toda a área interna.
const swimming=[[],[]],visible=[],spray=[];
const soft=x=>clamp(x)**2*(3-2*clamp(x));
function routeAt(id,s){
 const t=TAU*s/period;
 return s/period+(id?.475:-.024)+.027*sin(2*t+id*1.4)+.014*sin(3*t-id)
}
function position(id,s){
 const path=paths[id];
 let lead=0,side=0;
 for(const f of swimming[id]){
  const age=s-f.start;if(age<=0||age>f.duration)continue;
  const dash=1-(1+age*6)*exp(-age*6);
  lead+=f.lead*dash*(1-soft((age-.8)/(f.duration-.8)));
  side+=f.side*soft(age/.55)*(1-soft((age-.55)/2.45));
 }
 const v=routeAt(id,s+lead),p=path(v);
 if(side){
  const q=path(v+.001),a=atan2(q[1]-p[1],q[0]-p[0]);
  p[0]-=side*sin(a);p[1]+=side*cos(a)
 }
 return p
}
function react(id,wave,strength,s){
 const list=swimming[id],last=list.at(-1);
 if(last&&s-last.start<.34&&strength<last.strength+.2)return;
 const origin=visible[id].spine[9],x=wave.x*W,y=wave.y*H;
 const mood=id?.88:1,force=strength*mood;
 // Evita que toques rápidos somem impulsos sem limite.
 if(last&&s-last.start<.31&&last.strength>.3)return;
 const residual=list.reduce((sum,f)=>sum+f.strength*exp(-(s-f.start)/1.1),0);
 // Compare os dois lados da rota, privilegiando água livre e longe do impacto.
 let best=-Infinity,chosen;
 for(const offset of [-1,1,-.55,.55,0]){
  const f={start:s,strength,lead:force*2.35/(1+residual),side:offset*force*20/(1+residual),duration:5+force*3};
  list.push(f);
  let score=0;
  for(let i=1;i<=18;i++){
   const [u,v]=position(id,s+i/6);
   let gap=min(u,W-u,v,H-v)-15;
   for(const pad of pads)gap=min(gap,hypot(u-pad.x,v-pad.y)-pad.r-11);
   const other=position(1-id,s+i/6);
   gap=min(gap,hypot(u-other[0],v-other[1])-18);
   score-=max(0,-gap)**2;
   if(i<=5)score+=.22*(hypot(u-x,v-y)-hypot(origin.x-x,origin.y-y));
  }
  list.pop();
  if(score>best){best=score;chosen=f}
 }
 list.push(chosen);
 if(force>.3){
  const tail=visible[id].spine[24];
  spray.push({x:tail.x,y:tail.y,start:s,power:force})
 }
}
function sense(s){
 const hits=taps.slice();
 // As gotas ambientais são mais suaves do que um toque direto.
 for(let i=0;i<6;i++){
  const n=floor(s/12+i/6),start=(n-i/6)*12;
  if(s-start>3.75)continue;
  if(!rain[i]||rain[i].start!==start)rain[i]={x:.12+.77*wrap(i*.381+.22),y:.18+.66*wrap(i*.607+.33),start,rain:true};
  hits.push(rain[i])
 }
 for(let id=0;id<2;id++){
  swimming[id]=swimming[id].filter(f=>s-f.start<=f.duration+.9);
  const fish=pose(id,s*TAU/period);
  visible[id]=fish;
  for(const a of hits){
   const bit=1<<id;if(a.seen&bit)continue;
   const age=s-a.start,stretch=a.rain?.84:.92,r=age*(a.rain?27/3.75:40/2.9);
   let distance=Infinity;
   for(let j=0;j<=32;j++){
    const q=fish.spine[j],width=j<4?3:j<=13?6:j<26?3:4;
    distance=min(distance,hypot(q.x-W*a.x,(q.y-H*a.y)/stretch)-width)
   }
   if(distance>r+.9)continue;
   a.seen=(a.seen||0)|bit;
   if(distance<r-6&&age>.18)continue;
   const strength=a.rain?.19*(1-r/32):clamp(1.06-r/42,.12,1);
   if(strength>.065)react(id,a,strength,s)
  }
 }
 while(spray.length&&s-spray[0].start>1.55)spray.shift()
}
const rain=[];
function pose(id,t){
 const s=t*period/TAU,L=id?33:39;
 const [x,y]=position(id,s);
 let extra=0,alarm=0,curl=0;
 for(const f of swimming[id]){
  const age=s-f.start;
  if(age<=0)continue;
  extra+=TAU*1.6*f.strength*(1-exp(-age*3.3))*(1-soft((age-1)/(f.duration-1)));
  alarm=max(alarm,f.strength*exp(-age*1.75));
  curl+=Math.sign(f.side)*f.strength*sin(PI*clamp(age/.34))
 }
 const phase=(id?20:22)*t+1.2*sin(3*t+id)+id*3+extra;
 const spine=[],pivot=9;
 let lastAngle;
 for(let i=0;i<=32;i++){
  const u=i/32,delay=max(0,i-pivot)*.039/(1+alarm*1.9);
  const q=position(id,s-delay-.025),b=position(id,s-delay+.025);
  let a=atan2(b[1]-q[1],b[0]-q[0]);
  if(i)a=lastAngle+clamp(atan2(sin(a-lastAngle),cos(a-lastAngle)),-.115,.115);
  lastAngle=a;
  a+=(.052+.71*u*u)*(1+.5*alarm)*sin(phase-6.7*u)+curl*.85*sin(u*PI);
  spine.push({dx:cos(a),dy:sin(a)})
 }
 Object.assign(spine[pivot],{x,y});
 for(let i=pivot-1;i>=0;i--){const q=spine[i],p=spine[i+1];q.x=p.x+q.dx*L/32;q.y=p.y+q.dy*L/32}
 for(let i=pivot+1;i<=32;i++){const q=spine[i],p=spine[i-1];q.x=p.x-q.dx*L/32;q.y=p.y-q.dy*L/32}
 // A nadadeira mais próxima da margem limita a aproximação de todo o corpo.
 let left=W,right=0,top=H,bottom=0;
 for(let i=0;i<spine.length;i++){
  const q=spine[i],r=i>=6&&i<=14?10:6;
  left=min(left,q.x-r);right=max(right,q.x+r);top=min(top,q.y-r);bottom=max(bottom,q.y+r)
 }
 const shiftX=max(0,-left)-max(0,right-W),shiftY=max(0,-top)-max(0,bottom-H);
 for(const q of spine){q.x+=shiftX;q.y+=shiftY}
 return {spine,L,phase,alarm}
}
function koi(id,t){
 const {spine:S,L,phase,alarm}=visible[id],k=L/39;
 function pt(i,v=0){const p=S[i];return [p.x-v*k*p.dy,p.y+v*k*p.dx]}
 const edge=id?'#739799':'#ad6039',light=id?'#fffde1':'#ffe1aa';
 const widths=[1.4,2.7,3.3,3.8,4,4.25,4.35,4.5,4.5,4.4,4.25,4,3.8,3.6,3.3,3,2.7,2.5,2.3,2,1.8,1.6,1.35,1.3,1.25,1.2];
 const outline=widths.map((r,i)=>pt(i,r)).concat(widths.map((r,i)=>pt(i,-r)).reverse());
 c.save();c.translate(2.4,3.2);shape('#021b2585',outline);stroke('#001f2766',2.5,S.slice(19).map((_,i)=>pt(19+i)));c.restore();
 for(const s of [-1,1]){
  const fin=8.9+sin(phase*.5+s)*1.1-alarm*2.2;
  shape(id?'#bfd7c9bf':'#ffae5bc9',[pt(5,s*3),pt(7,s*6.8),pt(10,s*fin),pt(14,s*7.7),pt(11,s*3)]);
  stroke(light,.78,[pt(6,s*3),pt(8,s*6.8),pt(10,s*fin)]);
  shape('#e6cd97b0',[pt(15,s*2),pt(20,s*4.7),pt(19,s)]);
  const tail=5.5+.65*sin(phase-2);
  shape(id?'#afc7bcd9':'#f3bc7eda',[pt(22),pt(26,s*2.9),pt(30,s*tail),pt(32,s*(tail+.4)),pt(30,s*1.9),pt(28,s*.45),pt(24,-s)]);
  stroke(light,1,[pt(24),pt(28,s*2.4),pt(32,s*tail)])
 }
 shape(edge,outline);
 for(let i=0;i<25;i++){
  const r=widths[i];
  for(let j=-4;j<4;j++){
   let f=j/4,z=sin(2*i+3*j)*.09;
   let orange=!id&&((i<5&&j<3)||(i>5&&i<13+sin(j)*2&&j>-3)||(i>=14&&i<20&&j<2)||i===23);
   let paint=orange?['#b4401d','#ef641d','#ff8929','#ffb347']:id?['#85a5a1','#b5c9bc','#e1e6ce','#fff9dd']:['#bc9071','#efd2a8','#fff1cf','#fffcdc'];
   let shade=clamp(floor(3.8-2.45*abs(f+.14)+z+.28*sin(i*7+j)),0,3);
   c.fillStyle=paint[shade];
   const [x,y]=pt(i,r*f);c.fillRect(x-.81,y-.81,1.64,1.64)
  }
 }
 for(let s of [-1,1]){
  dot(...pt(3,s*3.03),.95,'#1a292b');
  stroke('#fbe4b4b0',.62,[pt(1,s*2),pt(0,s*3.9)])
 }
 stroke('#fff9dbb0',.85,[pt(1,-.7),pt(3,-1.2),pt(5,-.9)]);
 for(let i=7;i<21;i+=3)pixel(...pt(i,-.8),'#fff6d890')
}

// WILLOW — ramos suspensos, com atraso crescente nas pontas.
function branches(){
 seed=555;
 return Array.from({length:32},(_,i)=>{
  const left=i<25,x=left?rnd()*W*.44:W*(.865+rnd()*.16);
  const L=left?H*(.10+.29*(1-x/(W*.47)))*(.38+.68*rnd()):H*(.04+.15*rnd());
  return {x,L,a:rnd()*TAU,tint:rnd(),gap:2.2+rnd()*1.1}
 })
}
function drawWillow(t){
 for(const {x,L,a,tint,gap} of willow){
  const pos=y=>[x+.15*y*sin(a)+2.7*(y/L)*sin(2*t+a*.3+y*.06)+.6*sin(y*.17+a),y];
  let line=[];
  for(let y=-2;y<L;y+=1.3)line.push(pos(y));
  stroke(tint<.4?'#415532':'#7c8d3d',.73,line);
  for(let y=0,i=0;y<L-1;y+=gap,i++){
   let s=i%2?1:-1,[X,Y]=pos(y),v=.52+.48*sin(y*.32+a),l=2.9+v*2.8;
   let hue=tint+v*.23+.11*sin(3*t+a+y*.08);
   shape(hue>.99?'#e4d26d':hue>.76?'#aebe54':hue>.53?'#759d44':hue>.3?'#447235':'#275937',[[X,Y],[X+s*1.68,Y+1.3],[X+s*(2.2+sin(2*t+a)),Y+l],[X+s*.32,Y+2.4]])
  }
 }
}

// SURFACE LIGHT — 44 brilhos com fases pseudoaleatórias e periódicas.
function glimmer(t){
 for(const p of sparks){
  const f=wrap(p.start+p.count*t/TAU);
  if(f>.57)continue;
  let a=sin(PI*f/.57)**2,x=round(p.x*W+3*sin(2*t+p.phase)),y=round(p.y*H+1.75*cos(3*t+p.phase));
  c.globalAlpha=a;dot(x+.5,y+.5,2.7,'#e2e97d31');pixel(x,y,'#fffbc1');
  if(a>.61){pixel(x-1,y,'#dfefb3');pixel(x+1,y,'#fff7ce');pixel(x,y-1,'#f7d17e');pixel(x,y+1,'#f7d17e')}
 }
 c.globalAlpha=1;
 // Faixa de luz quente entre os galhos.
 for(let i=0;i<29;i++){
  let x=W*.32+sin(i*41.12+t)*W*.166,y=H*.117+6*cos(31*i+t*2)+sin(4*t+i);
  c.fillStyle='rgba(255,221,128,'+(.38+.29*sin(t*5+i))+')';
  c.fillRect(round(x),round(y),1+round(4*(1+cos(i*73))),1)
 }
}

// RENDERING — grade-base 128 × 128. Em telas retangulares, o lago se
// estende no eixo maior para que os pontos continuem quadrados em tela cheia.
function resize(){
 const ratio=min(devicePixelRatio||1,2.5),width=round(innerWidth*ratio),height=round(innerHeight*ratio);
 view.width=width;view.height=height;
 const unit=min(width,height)/128;
 W=layer.width=min(384,round(width/unit));H=layer.height=min(384,round(height/unit));
 tile=max(4,round(unit));
 // Máscara de fio: a mesma trama em X cobre todos os elementos do desenho.
 const fabric=document.createElement('canvas');fabric.width=fabric.height=tile;
 const f=fabric.getContext('2d');
 f.fillStyle='#021719df';f.fillRect(0,0,tile,tile);
 f.lineCap='round';f.globalCompositeOperation='destination-out';
 for(const side of [1,-1]){
  f.lineWidth=tile*.35;f.beginPath();f.moveTo(.17*tile,(.5-side*.33)*tile);f.lineTo(.83*tile,(.5+side*.33)*tile);f.stroke()
 }
 f.globalCompositeOperation='source-over';f.lineWidth=tile*.10;f.strokeStyle='#fffbd524';
 f.beginPath();f.moveTo(tile*.14,tile*.74);f.lineTo(tile*.73,tile*.15);f.stroke();
 stitches=screen.createPattern(fabric,'repeat');
 screen.imageSmoothingEnabled=false;buildWater();pads=garden();paths=routes();willow=branches();
 render(clock)
}
function render(seconds){
 const t=TAU*seconds/period;
 sense(seconds);
 drawWater(t);koi(1,t);koi(0,t);glimmer(t);
 for(const pad of pads)lily(pad,t);
 drawWillow(t);
 screen.setTransform(view.width/(W*tile),0,0,view.height/(H*tile),0,0);
 screen.drawImage(layer,0,0,W*tile,H*tile);
 screen.fillStyle=stitches;screen.fillRect(0,0,W*tile,H*tile)
}
let clock=0,previous=0,painted=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function frame(now){
 requestAnimationFrame(frame);
 const dt=previous?min(.12,(now-previous)/1000):0;previous=now;
 if(document.hidden||document.querySelector("dialog").open||reduced.matches)return;
 clock+=dt;while(taps.length&&clock-taps[0].start>3)taps.shift();
 if(now-painted>=16){render(clock);painted=now}
}
addEventListener('resize',resize);resize();requestAnimationFrame(frame);
