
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
function ripple(x,y,age,r,power,stretch=1){
 if(age<0||age>=1)return;
 const strength=power*(1-.48*age)*clamp((1-age)*5)*min(1,age*12),reach=r+4;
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
// A união usa a frente mais externa de cada toque, com junções arredondadas.
const pigments=[[255,148,54],[250,250,218],[255,100,167]];
function joinedWave(cluster,color){
 const lobes=cluster.map(w=>{
  w.merged=true;
  return {x:w.x,y:w.y,r:w.r}
 });
 const left=floor(min(...lobes.map(p=>p.x-p.r)))-22;
 const top=floor(min(...lobes.map(p=>p.y-p.r)))-22;
 const width=round(max(...lobes.map(p=>p.x+p.r))-left)+23;
 const height=round(max(...lobes.map(p=>p.y+p.r))-top)+23;
 const n=width*height,field=new Float32Array(n);
 for(let i=0;i<n;i++){
  const x=left+i%width,y=top+floor(i/width);
  let d=Infinity;
  for(const p of lobes){
   const v=hypot(x-p.x,y-p.y)-p.r;
   const h=max(0,6-abs(d-v));
   d=min(d,v)-h*h/24
  }
  field[i]=d
 }
 return {left,top,width,height,field,seen:new Uint8Array(n),queue:new Int32Array(n),color,start:clock}
}
function diffuse(data,o){
 const {left,top,width,height,field,seen,queue}=o;
 const t=clamp((clock-o.start)/1.65),growth=13*(1-(1-t)**1.65);
 const fade=(.48+.52*clamp(t*9))*(1-t*t)**2;
 const [r,g,b]=pigments[o.color];
 // Só o lado em contato com o exterior reflete luz. Exclui vazios centrais.
 seen.fill(0);seen[0]=1;queue[0]=0;
 let end=1;
 function visit(k){
  if(!seen[k]&&field[k]>growth){seen[k]=1;queue[end++]=k}
 }
 for(let j=0;j<end;j++){
  const k=queue[j],x=k%width;
  if(x)visit(k-1);
  if(x<width-1)visit(k+1);
  if(k>=width)visit(k-width);
  if(k+width<field.length)visit(k+width)
 }
 for(let y=max(0,top);y<min(H,top+height);y++){
  for(let x=max(0,left);x<min(W,left+width);x++){
   const k=(y-top)*width+x-left;
   if(field[k]-growth>6)continue;
   const i=y*W+x,j=i*4,z=values[i];
   const light=clamp((data[j+1]-36)/88+.18*shimmer[i]);
   const glint=light*light;
   const d=field[k]-growth+.33*z+.29*sin(y*.54+clock*2+x*.1);
   const rim=seen[k]?(.72*exp(-.95*(d-.68)**2)+.21*exp(-.14*d*d))*(.56+.6*light):0;
   const tint=!seen[k]?.085*glint:0;
   const alpha=fade*clamp(rim+tint);
   data[j]+=alpha*r*(1-data[j]/255);
   data[j+1]+=alpha*g*(1-data[j+1]/255);
   data[j+2]+=alpha*b*(1-data[j+2]/255)
  }
 }
}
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
 for(const o of fx)diffuse(data,o);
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
function koi(f){
 const id=f.color;
 const {spine:S,L,phase,alarm}=f,k=L/39;
 function pt(i,v=0){const p=S[i];return [p.x-v*k*p.dy,p.y+v*k*p.dx]}
 const edge=id===2?'#a51b5d':id?'#739799':'#ad6039',light=id===2?'#ffc1ef':id?'#fffde1':'#ffe1aa';
 const widths=[1.4,2.7,3.3,3.8,4,4.25,4.35,4.5,4.5,4.4,4.25,4,3.8,3.6,3.3,3,2.7,2.5,2.3,2,1.8,1.6,1.35,1.3,1.25,1.2];
 const outline=widths.map((r,i)=>pt(i,r)).concat(widths.map((r,i)=>pt(i,-r)).reverse());
 c.save();c.translate(2.4,3.2);shape('#021b2585',outline);stroke('#001f2766',2.5,S.slice(19).map((_,i)=>pt(19+i)));c.restore();
 for(const s of [-1,1]){
  const fin=8.9+sin(phase*.5+s)*1.1-alarm*2.2;
  shape(id===2?'#ff68a8df':id?'#bfd7c9bf':'#ffae5bc9',[pt(5,s*3),pt(7,s*6.8),pt(10,s*fin),pt(14,s*7.7),pt(11,s*3)]);
  stroke(light,.78,[pt(6,s*3),pt(8,s*6.8),pt(10,s*fin)]);
  shape('#e6cd97b0',[pt(15,s*2),pt(20,s*4.7),pt(19,s)]);
  const tail=5.5+.65*sin(phase-2);
  shape(id===2?'#ff68a8df':id?'#afc7bcd9':'#f3bc7eda',[pt(22),pt(26,s*2.9),pt(30,s*tail),pt(32,s*(tail+.4)),pt(30,s*1.9),pt(28,s*.45),pt(24,-s)]);
  stroke(light,1,[pt(24),pt(28,s*2.4),pt(32,s*tail)])
 }
 shape(edge,outline);
 for(let i=0;i<25;i++){
  const r=widths[i];
  for(let j=-4;j<4;j++){
   let f=j/4,z=sin(2*i+3*j)*.09;
   let orange=!id&&((i<5&&j<3)||(i>5&&i<13+sin(j)*2&&j>-3)||(i>=14&&i<20&&j<2)||i===23);
   let paint=id===2?['#a92166','#ea3886','#ff70b0','#ff9ace']:orange?['#b4401d','#ef641d','#ff8929','#ffb347']:id?['#85a5a1','#b5c9bc','#e1e6ce','#fff9dd']:['#bc9071','#efd2a8','#fff1cf','#fffcdc'];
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
 const oldW=W,oldH=H;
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
 screen.imageSmoothingEnabled=false;buildWater();pads=garden();willow=branches();
 reposition(oldW,oldH); render(clock)
}

const $=id=>document.getElementById(id);
const LIMIT=15,random=Math.random;
let mode='start',school=[],fx=[],bag=[],clock=0,prev=0,score=0,best=0,elapsed=0,next=4,grace=4,sound=true,audio,serial=0;
try{best=Number(localStorage.koiTrioBest)||0}catch{}
// Paisagem sonora estéreo. Correnteza de fundo, borbulhas e aves esparsas.
let master, nextBird=0, nextDrop=0;
function stream(){
 const rate=22050,n=rate*11,buf=audio.createBuffer(2,n,rate);
 for(let ch=0;ch<2;ch++){
  const a=buf.getChannelData(ch);
  let low=0,mid=0,deep=0,air=0;
  for(let i=0;i<n;i++){
   const x=random()*2-1,t=TAU*i/n;
   air+=.47*(x-air);mid+=.14*(air-mid);low+=.051*(mid-low);deep+=.014*(low-deep);
   const swell=.84+.1*sin(t*2+ch)+.06*sin(t*5);
   a[i]=(.115*(low-deep)+.038*(mid-low)+.012*(air-mid))*swell*min(1,i/90,(n-i-1)/90)
  }
  // Microgotas com alturas distintas formam o som contínuo de um riacho.
  for(let k=0;k<1150;k++){
   const at=floor(random()*n),f=310+random()**2*1550,amp=.001+random()**3*.009;
   let phase=0;
   for(let j=0;j<1550;j++){
    phase+=TAU*f/rate*(1+j*.00027);
    a[(at+j)%n]+=amp*sin(phase)*min(1,j/35)*exp(-j/265)
   }
  }
 }
 const src=audio.createBufferSource();src.buffer=buf;src.loop=true;
 src.connect(master);src.start()
}
function mixSound(){
 if(!master)return;
 const t=audio.currentTime;
 master.gain.cancelScheduledValues(t);
 master.gain.setTargetAtTime(sound&&!document.hidden?(mode==='pause'?.35:1):0,t,.045)
}
function unlock(){
 if(!sound)return;
 try{
  if(!audio){
   audio=new AudioContext();master=audio.createGain();master.gain.value=0;
   master.connect(audio.destination);stream();nextBird=audio.currentTime+3;nextDrop=audio.currentTime+1
  }
  audio.resume();mixSound()
 }catch{}
}
function voice(start,peak,end,len,volume,delay=0,pan=0,attack=.01){
 if(!sound||!master||document.hidden)return;
 const osc=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay;
 osc.frequency.setValueAtTime(start,t);
 osc.frequency.exponentialRampToValueAtTime(peak,t+len*.42);
 osc.frequency.exponentialRampToValueAtTime(end,t+len);
 g.gain.setValueAtTime(.00001,t);g.gain.linearRampToValueAtTime(volume,t+attack);
 g.gain.exponentialRampToValueAtTime(.00001,t+len);
 osc.connect(g);
 if(audio.createStereoPanner){const p=audio.createStereoPanner();p.pan.value=pan;g.connect(p).connect(master)}
 else g.connect(master);
 osc.start(t);osc.stop(t+len+.01)
}
function drop(f,pan,vol){
 voice(f,f*1.62,f*1.78,.19,vol,0,pan,.004);
 voice(f*1.6,f*2.3,f*2.45,.12,vol*.29,.038,pan,.003)
}
function nature(){
 if(!sound||!master||document.hidden||mode==='pause')return;
 const t=audio.currentTime;
 if(t>nextDrop){
  drop(390+random()*380,random()*1.6-.8,.009+random()*.007);
  nextDrop=t+1.4+random()*3.7
 }
 if(t>nextBird){
  const f=1700+random()*640,p=random()*1.5-.75;
  voice(f,f*1.35,f*1.13,.32,.005,0,p,.069);
  voice(f*1.26,f*1.08,f*.95,.24,.004,.27,p,.04);
  if(random()<.55)voice(f*1.06,f*1.39,f*1.2,.24,.003,.63,p,.052);
  nextBird=t+9+random()*16
 }
}
function note(f,len=.3,vol=.024){voice(f,f*1.01,f,len,vol,0,0,.022)}
function chime(){
 [392,587.33,784].forEach((f,i)=>voice(f,f*1.002,f,1.25,.031-i*.006,i*.105,(i-1)*.22,.035))
}
// A água permanece na origem do toque. A ligação só dura enquanto o corpo estiver na área.
const difficulty=()=>clamp(elapsed/125);
let matches=0,saved=0,peak=0,oldBest=0,level=1;
const tones=['#ff9b4d','#fffad9','#ff72ae'];
function splashSound(){
 if(!sound||!master)return;
 const rate=audio.sampleRate||22050,buf=audio.createBuffer(1,round(rate*.48),rate);
 const data=buf.getChannelData(0);let v=0;
 for(let i=0;i<data.length;i++){
  const t=i/data.length;v+=(random()*2-1-v)*(.35-.27*t);
  data[i]=v*.16*min(1,t*26)*exp(-t*4)
 }
 const src=audio.createBufferSource();src.buffer=buf;src.connect(master);src.start();
 for(let j=0;j<5;j++)voice(280+j*74,540+j*103,760+j*130,.19,.029,j*.052,(j-2)*.21,.005)
}
function burst(o){
 const age=clock-o.start;
 const tint=tones[o.color],tx=W/2,ty=H*min(50/innerHeight,.13);
 for(const [n,f] of o.fish.entries()){
  const a=age-min(n,4)*.045;
  if(a<0){koi(f);continue}
  const dx=cos(f.a)*9,dy=sin(f.a)*5;
  const h=min(17,f.y-5);
  // Salto: arco parabólico, sombra e corpo curvado no ar.
  if(a<.52){
   const p=a/.52,lift=4*p*(1-p),x=f.x+dx*p,y=f.y+dy*p;
   c.save();c.globalAlpha=.38*(1-p);c.fillStyle='#01191e';c.beginPath();c.ellipse(x,y,6-2*p,2.6,0,0,TAU);c.fill();c.restore();
   const fish={...f,x,y:y-h*lift,spine:[],turn:sin(p*TAU)*1.3,phase:f.phase+p*8,L:f.L*(1+.21*lift),a:f.a-.48*sin(f.a+PI/2)*lift};
   pose(fish);c.save();c.globalAlpha=clamp((.52-a)/.19);koi(fish);c.restore()
  }
  // As gotas caem no lago, enquanto os pontos sobem em espirais.
  if(a<.65){
   for(let k=0;k<25;k++){
    const u=k*2.4+f.id,p=a/(.32+.32*abs(sin(u*5)));
    if(p>1)continue;
    const x=f.x+cos(u)*p*(10+6*sin(k*11)),y=f.y+sin(u)*p*6-4*p*(1-p)*(4+8*abs(cos(k*8)));
    if(k%4===0&&p<.64)pixel(x,y+1,'#51c8c9');
    pixel(x,y,k%3===0?'#fffee4':k%2?'#79e3de':'#baf6eb')
   }
  }
  if(a<.3)continue;
  for(let k=0;k<35;k++){
   const q=k*2.4+f.id,t=(a-.30-.13*(k%9)/8)/(.69+.16*abs(sin(q)));
   if(t<0||t>=1)continue;
   const p=t*t*(3-2*t),w=sin(t*PI);
   const x=mix(f.x+dx*.71,tx,p)+cos(q+t*5)*(1-t)*(3+k%6)+w*(sin(f.id*3)*13+sin(9*t+n)*5);
   const y=mix(f.y+dy*.71-h*.78,ty,p)+sin(q+t*6)*(1-t)*(4+k%4)-w*7;
   c.globalAlpha=(.35+.65*(k%4)/3)*clamp((1-t)*7);
   const size=k%5===0&&t<.65?2:1;
   c.fillStyle=k%4?tint:'#fffee4';c.fillRect(round(x),round(y),size,size)
  }
  c.globalAlpha=1
 }
}
function update(){
 charges();
 $('record').textContent=best;$('points').textContent=score-fx.reduce((n,o)=>n+(o.awarded?0:o.points),0);
 $('level').textContent='Nível '+level;
 $('count').textContent=school.length+' / '+LIMIT;
 $('meter').style.setProperty('--bar',school.length>=13?'#ff7967':school.length>=10?'#ffd176':'#94e6b1');
 $('meter').innerHTML=Array.from({length:LIMIT},(_,i)=>'<i class="'+(i<school.length?'lit':'')+'"></i>').join('');
 $('warning').hidden=mode!=='play'||school.length<LIMIT
}
function state(nextMode){
 mode=nextMode;mixSound();document.body.dataset.state=mode;
 $('intro').hidden=mode!=='start';$('panel').hidden=['play','start'].includes(mode);
 document.querySelector('footer').hidden=mode!=='play';
 $('instructions').hidden=mode!=='help';$('result').hidden=mode==='help';
 $('resume').textContent=mode==='over'?'Jogar de novo':mode==='help'?'Jogar':'Continuar';
 document.querySelector('h2').textContent=({help:'Como jogar',pause:'Pausa',over:'Lago cheio!'})[mode]||'';
 $('result').textContent=score+' pontos · Nível '+level;
 $('stats').hidden=mode!=='over';
 $('stats').textContent=saved+' carpas  •  '+matches+(matches===1?' combinação':' combinações')+(peak>3?'  •  Maior grupo '+peak:'');
 $('newbest').hidden=mode!=='over'||score<=oldBest;
 $('home').hidden=mode==='over';update()
}
function reposition(a,b){
 if(!a)return;
 for(const f of school){f.lastHit=-Infinity;f.cover=null;f.x*=W/a;f.y*=H/b}
 fx=[];taps.length=0;update()
}
function bounds(){
 const up=max(14,H*min(.24,78/innerHeight)),low=max(14,H*min(.23,73/innerHeight));
 return [up,H-low]
}
function spawn(color,spot){
 let [lo,hi]=bounds(),x,y,bestGap=-Infinity;
 // Reserve espaço para o corpo inteiro e para o deslocamento enquanto surge.
 // A primeira busca considera o raio máximo. A segunda prevê 0,5 s de expansão.
 const peers=school.filter(f=>f.color===color);
 function consider(a,b,strict){
  for(const w of taps){
   const margin=(strict?w.limit:radiusAt(w,clock-w.start+.5))+23;
   if(hypot(w.x-a,w.y-b)<margin)return
  }
  const gap=min(...school.map(f=>hypot(f.x-a,f.y-b)),...pads.map(p=>hypot(p.x-a,p.y-b)-p.r*.6));
  const dist=min(...peers.map(f=>hypot(f.x-a,f.y-b)));
  const weight=min(gap,48)+min(dist,63)*.32;
  if(weight>bestGap){bestGap=weight;x=a;y=b}
 }
 if(spot){x=spot[0]*W;y=spot[1]*H}
 else{
  for(let i=0;i<60;i++)consider(13+random()*(W-26),lo+random()*(hi-lo),true);
  if(x===undefined){
   for(let i=0;i<=16;i++)for(let j=0;j<=16;j++)
    consider(13+i*(W-26)/16,lo+j*(hi-lo)/16,false)
  }
  if(x===undefined)return false
 }
 const angle=spot?spot[2]:atan2(H/2-y,W/2-x)+(random()-.5)*1.8;
 const f={color,x,y,a:angle,phase:random()*TAU,L:spot?33:21,turn:0,alarm:0,id:++serial,born:spot?clock-1:clock,lastHit:-Infinity,nextDart:clock+2.5+random()*4,spine:[]};
 school.push(f);pose(f);return true;
}
function demo(){
 school=[];taps.length=0;fx=[];state('start');
 const tall=H>W;
 const places=tall?[[.34,.235,2.2],[.68,.765,-.99],[.87,.38,1.8],[.13,.59,-1.5]]:[[.31,.25,.15],[.71,.75,-2.65],[.84,.42,1.3],[.17,.62,-1.3]];
 places.forEach((v,i)=>spawn([0,1,2,0][i],v))
}
function begin(){
 unlock();school=[];taps.length=0;bag=[];fx=[];score=elapsed=matches=saved=peak=0;oldBest=best;level=1;grace=4;next=4.3;
 const first=floor(random()*3);
 for(let i=0;i<7;i++)spawn((i+first)%3);
 state('play');note(440)
}
function pose(f){
 const S=f.spine,L=f.L;
 for(let i=0;i<=32;i++){
  const u=i/32,a=f.a-clamp(f.turn,-3,3)*u*.56+(.035+(.64+.27*f.alarm)*u*u)*sin(f.phase-u*6.4);
  S[i]={dx:cos(a),dy:sin(a)}
 }
 Object.assign(S[11],{x:f.x,y:f.y});
 for(let i=10;i>=0;i--){let v=S[i],q=S[i+1];v.x=q.x+v.dx*L/32;v.y=q.y+v.dy*L/32}
 for(let i=12;i<=32;i++){let v=S[i],q=S[i-1];v.x=q.x-v.dx*L/32;v.y=q.y-v.dy*L/32}
}
// Arrancadas curtas intercaladas com nado regular, com tempo de recuperação.
function dart(f,angle,power){
 f.flee=angle;f.alarm=power;
 f.nextDart=clock+(3.4+random()*4.6)*(1-.56*difficulty())
}
function move(f,dt,lo,hi){
 const pace=difficulty();
 if(mode==='play'&&clock>=f.nextDart){
  dart(f,f.a+(random()<.5?-1:1)*(.85+random()*1.15),.62+.12*pace)
 }
 let ax=0,ay=0;
 function avoid(x,y,r,force){
  const dx=f.x-x,dy=f.y-y,d=hypot(dx,dy)||.01;
  if(d<r){const k=force*(1-d/r)/d;ax+=dx*k;ay+=dy*k}
 }
 for(const other of school)if(f!==other){
  avoid(other.x,other.y,22,3.8);
  if(mode==='play'&&other.color===f.color){
   const d=hypot(other.x-f.x,other.y-f.y);
   if(d>32){ax+=(other.x-f.x)/d*.34;ay+=(other.y-f.y)/d*.34}
  }
 }
 if(f.alarm>0){
  f.alarm=max(0,f.alarm-dt*2.75);
  ax+=cos(f.flee)*f.alarm*2.8;ay+=sin(f.flee)*f.alarm*2.8
 }
 for(let pad of pads)avoid(pad.x,pad.y,pad.r+15,2.9);
 if(mode==='start')avoid(W/2,H/2,52,4);
 ax+=clamp((24-f.x)/14)*3-clamp((f.x-W+24)/14)*3;
 ay+=clamp((lo+13-f.y)/13)*3-clamp((f.y-hi+13)/13)*3;
 let delta=atan2(ay+sin(f.a)*.65,ax+cos(f.a)*.65)-f.a;
 const limit=2.65+f.alarm*(3.5+pace);
 const steer=atan2(sin(delta),cos(delta))*(1.6+f.alarm*3.8);
 f.turn=mix(f.turn,clamp(steer,-limit,limit)+.37*sin(clock*1.24+f.id),1-exp(-dt*(4+f.alarm*21)));
 f.a+=dt*f.turn;
 const speed=(mode==='start'?5:6.7+9.1*pace)*(1+.22*sin(clock*1.6+f.id))+f.alarm*(28+12*pace);
 f.x=clamp(f.x+cos(f.a)*dt*speed,10,W-10);f.y=clamp(f.y+sin(f.a)*dt*speed,lo,hi);
 f.phase+=dt*(2.6+speed*.21+f.alarm*6);pose(f)
}
function step(dt){
 if(!['start','play'].includes(mode))return;
 clock+=dt;const [lo,hi]=bounds();
 for(const f of school)move(f,dt,lo,hi);
 for(const o of fx)if(!o.awarded&&clock-o.start>=1.1){
  o.awarded=true;update();chime();
  $('points').animate?.([{transform:'scale(1)'},{transform:'scale(1.45)',color:tones[o.color],offset:.28},{transform:'scale(1)'}],{duration:390})
 }
 fx=fx.filter(o=>clock-o.start<1.8);
 if(mode!=='play')return;
 elapsed+=dt;propagate();
 const stage=1+floor(difficulty()*5);
 if(stage!==level){level=stage;update();$('level').animate?.([{color:'#fff',transform:'scale(1.4)'},{transform:'scale(1)'}],700)}
 if(school.length===LIMIT){
  grace-=dt;$('warning').textContent='Lago cheio!  '+Math.max(0,Math.ceil(grace))+' s';
  if(grace<=0){state('over');[392,294,196,147].forEach((n,i)=>voice(n,n*.98,n*.83,1,.039,i*.14));}
 }else if((next-=dt)<=0){
  if(!bag.length){bag=[0,0,1,1,2,2];for(let i=5;i>0;i--){let j=floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}}
  // Se o lago estiver coberto, mantenha a próxima cor na fila.
  if(!spawn(bag.at(-1))){next=.15;return}
  bag.pop();next=3.65-1.85*difficulty();update();drop(260,0,.015)
 }
}
// Três ondas simultâneas. Uma onda só afeta a geração presente no toque.
const life=2.1,maxWaves=3;
function radiusAt(w,age){
 const t=clamp(age/life);
 return w.limit*(1-(1-t)**2.2)
}
function charges(){
 const n=maxWaves-taps.length;
 $('charges').textContent='Ondas '+n+'/3';
 $('charges').style.color=n?'#ace5d8':'#fba387'
}
function tap(x,y){
 if(mode!=='play')return;
 if(taps.length>=maxWaves){
  $('charges').animate?.([{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'none'}],150);
  return
 }
 taps.push({x,y,start:clock,r:0,limit:25-4*difficulty(),generation:serial,hits:new Set(),alerted:new Set()});
 charges();drop(310,clamp(2*x/W-1,-1,1)*.7,.045)
}
function contact(w,f){
 if(f.id>w.generation||hypot(f.x-w.x,f.y-w.y)>w.r+8)return null;
 for(const i of [11,9,13,7,15,5,17,3,19]){
  const p=f.spine[i];
  if(inside(p.x,p.y,w))return {x:p.x,y:p.y}
 }
 return null
}
function propagate(){
 const before=taps.length;
 while(taps.length&&clock-taps[0].start>=life)taps.shift();
 for(const f of school)f.cover=null;
 for(const w of taps){
  w.r=radiusAt(w,clock-w.start);
  for(const f of school){
   if(f.id>w.generation)continue;
   const d=hypot(f.x-w.x,f.y-w.y);
   const entry=contact(w,f);
   if(!entry){
    if(!w.alerted.has(f)&&!w.hits.has(f)&&d<w.r+9){
     w.alerted.add(f);
     if(f.alarm===0&&random()<.12+.32*difficulty())dart(f,atan2(f.y-w.y,f.x-w.x)+(random()-.5)*.7,.75)
    }
    continue
   }
   if(!f.cover||w.r-d>f.cover.r-hypot(f.x-f.cover.x,f.y-f.cover.y)){f.cover=w;f.entry=entry}
   if(w.hits.has(f))continue;
   w.hits.add(f);
   if(clock-f.lastHit<.38)continue;
   f.lastHit=clock;
   const away=d<1?f.a+(random()<.5?-1:1)*1.45:atan2(f.y-w.y,f.x-w.x);
   dart(f,away,.69+.14*difficulty());
   drop([340,450,545][f.color],clamp(2*f.x/W-1,-1,1)*.7,.021)
  }
 }
 // Somente ondas que se tocam formam uma área contínua.
 const seen=new Set();
 for(const first of taps){
  if(seen.has(first))continue;
  const cluster=[first];seen.add(first);
  for(const w of cluster)for(const other of taps){
   if(!seen.has(other)&&touching(w,other)){cluster.push(other);seen.add(other)}
  }
  for(let color=0;color<3;color++){
   const group=school.filter(f=>f.color===color&&cluster.includes(f.cover));
   if(group.length<3)continue;
   const event=joinedWave(cluster,color);
   event.fish=group;event.points=100+50*(group.length-3);
   event.trails=group.slice(1).map((f,i)=>riverPath(group[i],f,cluster));
   event.area=cluster;
   fx.push(event);matches++;saved+=group.length;peak=max(peak,group.length);
   school=school.filter(g=>!group.includes(g));score+=event.points;grace=4;
   if(score>best){best=score;try{localStorage.koiTrioBest=best}catch{}}
   update();splashSound()
  }
 }
 for(let i=taps.length-1;i>=0;i--)if(taps[i].merged)taps.splice(i,1);
 for(const f of school)if(f.cover?.merged)f.cover=null;
 if(taps.length!==before)charges()
}
function touching(a,b){return hypot(a.x-b.x,a.y-b.y)<=a.r+b.r}
function inside(x,y,w){return (x-w.x)**2+(y-w.y)**2<=w.r*w.r}
// Cada trecho fica dentro de um disco. O ponto de passagem é comum aos dois.
function riverPath(a,b,area){
 const u=a.cover,v=b.cover;
 if(!u||!v)return null;
 const path=[a.entry];
 if(u!==v){
  const route=[u];
  if(!touching(u,v)){
   const bridge=area.find(w=>w!==u&&w!==v&&touching(u,w)&&touching(w,v));
   if(!bridge)return null;
   route.push(bridge)
  }
  route.push(v);
  for(let i=1;i<route.length;i++){
   const p=route[i-1],q=route[i],t=p.r/(p.r+q.r||1);
   path.push({x:mix(p.x,q.x,t),y:mix(p.y,q.y,t)})
  }
 }
 path.push(b.entry);
 return path
}
// Reflexos curtos em movimento, recortados pela superfície ondulada.
function wake(path,area,color,alpha){
 if(!path)return;
 let distance=0;
 function shine(x,y,opacity,paint){
  x=round(x);y=round(y);
  if(!area.some(w=>inside(x,y,w)))return;
  c.globalAlpha=opacity*alpha;pixel(x,y,paint)
 }
 for(let j=1;j<path.length;j++){
  const a=path[j-1],b=path[j],dx=b.x-a.x,dy=b.y-a.y;
  const len=hypot(dx,dy),n=max(1,Math.ceil(len*1.4));
  for(let i=0;i<=n;i++){
   const t=i/n,d=distance+len*t;
   let x=a.x+dx*t,y=a.y+dy*t;
   const s=sin(PI*t)*sin(d*.37-clock*6)*min(1.25,len*.06);
   const xx=x-dy*s/(len||1),yy=y+dx*s/(len||1);
   if(area.some(w=>inside(xx,yy,w))){x=xx;y=yy}
   const glint=wrap(d/13-clock*1.45);
   shine(x,y,.45+.5*(1-glint)**2,glint<.16?'#fffada':tones[color]);
   shine(x,y+1,.16*(1-glint),'#bcf9e8');
   shine(x,y-1,.18*(1-glint),tones[color])
  }
  distance+=len
 }
 c.globalAlpha=1
}
function links(){
 for(let color=0;color<3;color++){
  const pair=school.filter(f=>f.cover&&f.color===color);
  for(let i=1;i<pair.length;i++)for(let j=0;j<i;j++)
   wake(riverPath(pair[j],pair[i],taps),taps,color,1)
 }
 for(const o of fx){
  const fade=clamp(1-(clock-o.start)/.42);
  if(fade)for(const path of o.trails)wake(path,o.area,o.color,fade)
 }
}
function ripples(){
 for(const w of taps)ripple(w.x,w.y,(clock-w.start)/life,w.r,w.merged?2.4:5.4)
}
function render(seconds){
 const t=TAU*seconds/period;
 drawWater(t);glimmer(t);links();
 for(const pad of pads)lily(pad,t);drawWillow(t);
 for(const f of school){
  c.globalAlpha=clamp((clock-f.born)*4);koi(f);c.globalAlpha=1;
  if(f.cover){
   const y=f.y-6+sin(clock*6)*.6;
   pixel(f.x,y,tones[f.color]);pixel(f.x-1,y,tones[f.color]);pixel(f.x+1,y,tones[f.color]);
   pixel(f.x,y-1,tones[f.color]);pixel(f.x,y+1,'#fff3d1')
  }
  const p=(clock-f.lastHit)/.44;
  if(p<1){
   c.globalAlpha=1-p;
   for(let i=0;i<6;i++)pixel(f.x+cos(i*2.4)*(3+5*p),f.y+sin(i*2.4)*(3+5*p)-p*5,'#f4ffef');
   c.globalAlpha=1
  }
 }
 for(const o of fx)burst(o);
 screen.setTransform(view.width/(W*tile),0,0,view.height/(H*tile),0,0);
 screen.drawImage(layer,0,0,W*tile,H*tile);
 screen.fillStyle=stitches;screen.fillRect(0,0,W*tile,H*tile);
 // O bônus aparece no placar para deixar a água livre.
 if(mode==='play'&&fx.length){
  const last=fx[fx.length-1],a=clamp((clock-last.start-1.04)/.7);
  screen.setTransform(view.width/innerWidth,0,0,view.height/innerHeight,0,0);
  screen.globalAlpha=clamp(a*9)*(1-a*a);
  screen.textAlign='left';screen.font='26px Arcade';
  screen.fillStyle=['#ffbd71','#ffffef','#ffa4cb'][last.color];
  screen.fillText('+'+last.points,innerWidth/2+40,(innerHeight<550?58:83)-a*19);
  screen.globalAlpha=1
 }
}
function frame(now){
 requestAnimationFrame(frame);nature();if(now-prev<16)return;
 const dt=min(.1,(now-prev)/1000);prev=now;
 if(mode==='start'||mode==='play'){step(dt);render(clock)}
}
$('start').onclick=begin;$('help').onclick=()=>state('help');$('home').onclick=demo;
$('pause').onclick=()=>state('pause');$('resume').onclick=()=>mode==='pause'?state('play'):begin();
$('audio').onclick=()=>{sound=!sound;$('audio').ariaPressed=String(sound);$('audio').ariaLabel=sound?'Desativar som':'Ativar som';if(sound)unlock();else mixSound()};
view.addEventListener('pointerdown',e=>{if(e.button===0)tap(e.clientX*W/innerWidth,e.clientY*H/innerHeight)});
addEventListener('keydown',e=>{if(e.repeat)return;if(e.key==='Escape'||e.code==='Space'&&document.activeElement.tagName!=='BUTTON'){e.preventDefault();if(mode==='play')state('pause');else if(mode==='pause')state('play');else if(mode==='help')demo()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')state('pause');mixSound()});
addEventListener('resize',resize);resize();demo();requestAnimationFrame(frame)
// Marca desenhada em uma grade de 148 x 70 células.
function logo(){
 const g=$('logo').getContext('2d');
 const gold='#ffc669',ivory='#fff2cf',deep='#041f24';
 function box(x,y,w,h,col){g.fillStyle=col;g.fillRect(round(x),round(y),w,h)}
 function stamp(x,y,rows,col){
  rows.forEach((line,j)=>[...line].forEach((ch,i)=>{if(ch==='1')box(x+i,y+j,1,1,col)}))
 }
 for(let y=-22;y<=22;y++){
  const w=round(sqrt(22*22-y*y));
  box(74-w,25+y,2*w+1,1,y<-12?'#ff995c':y<-5?'#fa7542':y<5?'#eb4d2e':'#ba301f')
 }
 for(let i=0;i<300;i++){
  const a=i*TAU/300;
  if(sin(a)<.06)box(74+25*cos(a),25+25*sin(a),1,1,'#e8b16c')
 }
 for(const [x,y,s] of [[13,18,1],[113,12,-1]]){
  for(const [l,r,v] of [[14,36,-3],[6,26,0],[22,45,3],[0,13,3],[9,29,6]]){
   box(x+s*(s>0?l:round(r*.65)),y+v,round((r-l)*(s>0?1:.65)),1,gold)
  }
 }
 stamp(62,12,['1100000000111','0011000011000','0000111100000','0000011000000'],deep);
 stamp(77,8,['11000011','00111100','00011000'],deep);
 stamp(75,17,['11000011','00111100','00011000'],deep);
 box(119,5,19,20,'#ad3023');box(120,6,17,18,'#ffd999');box(121,7,15,16,'#b83b26');
 stamp(122,8,['0100000000000','0111101111111','1001001001001','1111101001001','1010101111111','1111101001001','1010101001001','1111101111111','0000000001000','1010101111111','1010100001000','1010100001000','0000001111111'],ivory);
 const letters={
  K:['111100111','011000110','011001100','011011000','011110000','011111000','011001100','011000110','111100111'],
  O:['0111110','1100011','1100011','1100011','1100011','1100011','1100011','1100011','0111110'],
  I:['111111','001100','001100','001100','001100','001100','001100','001100','111111'],
  T:['11111111','11011011','10011001','00011000','00011000','00011000','00011000','00011000','01111110'],
  R:['11111110','01100011','01100011','01100011','01111110','01101100','01100110','01100011','11110011']
 };
 let cells=[],x=7;
 for(const ch of 'KOI TRIO'){
  if(ch===' '){x+=5;continue}
  const rows=letters[ch];
  rows.forEach((row,j)=>[...row].forEach((v,i)=>{
   if(v==='1')cells.push([x+i*2,28+j*3,j,ch])
  }));
  x+=rows[0].length*2+3
 }
 const offset=round((148-x-4)/2);
 for(const [u,y] of cells)box(u+offset-1,y-1,4,8,deep);
 for(const [u,y] of cells)box(u+offset,y+3,2,3,'#883c24');
 for(const [u,y,j] of cells)box(u+offset,y,2,3,j===8?'#ffbd63':j>5?'#ffda91':ivory);
 for(const [u,y,j,ch] of cells)if(!j&&ch!=='O')box(u+offset,y-1,2,1,'#fffbe8');
 for(const s of [-1,1]){
  for(let i=0;i<32;i++)box(74+s*(6+i),62-floor((i/15)**3*.4),1,1,'#e3a254');
  box(74+s*39-1,58,3,1,gold);box(74+s*39,57,1,3,gold)
 }
 stamp(70,58,['000010000','010111010','011111110','111111111','011111110','000111000'],gold);
 stamp(70,58,['000000000','000010000','000111000','011111110','001111100','000000000'],'#ff8359')
}
logo()
$('exit').onclick=e=>{
 if(document.referrer&&new URL(document.referrer).origin===location.origin&&history.length>1){
  e.preventDefault();history.back()
 }
};
$('exit').href='./?voltar';
