(async()=>{
const [fish,flower]=await Promise.all(['koi','lotus'].map(async name=>{let im=new Image;im.src=name+'.webp';await im.decode();return im}));
const canvas=$('canvas'),ctx=canvas.getContext('2d'),create=()=>document.createElement('canvas'),fog=create(),trail=create(),a=fog.getContext('2d'),b=trail.getContext('2d',{willReadFrequently:true}),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const {sin,cos,min,max,PI,hypot}=Math,lerp=(a,b,p)=>a+(b-a)*p,ease=x=>{x=max(0,min(x,1));return x*x*(3-2*x)};
let w,h,mob,d,n,m,old,next,img,stops,last=0,t=0,cam=scrollY,prev=scrollY,boost=0,mouse=[-999,-999,-100],rings=[];
function resize(){
 w=innerWidth;h=innerHeight;mob=w<=h||w<741;d=min(devicePixelRatio,2,2200/max(w,h));canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0);
 n=trail.width=fog.width=Math.round(w*400/max(w,h));m=trail.height=fog.height=Math.round(h*400/max(w,h));old=new Float32Array(n*m);next=old.slice();img=a.createImageData(n,m);
 stops=[...document.querySelectorAll('section')].map(q=>q.offsetTop+max(0,q.offsetHeight-h)/2);stops[3]=document.documentElement.scrollHeight-h;
}
resize();addEventListener('resize',resize);new ResizeObserver(resize).observe($('main'));
function ripple(e){mouse=[e.clientX,e.clientY,t];rings.push(mouse);if(rings.length>10)rings.shift()}
addEventListener('pointerdown',ripple);addEventListener('pointermove',e=>{if(hypot(mouse[0]-e.clientX,mouse[1]-e.clientY)>75)ripple(e)});
function blot(x,y,r,strength){
 let g=b.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(0,0,0,'+strength+')');g.addColorStop(1,'transparent');b.fillStyle=g;b.fillRect(x-r,y-r,2*r,2*r)
}
function diffuse(dt,scroll){
 const data=img.data,src=b.getImageData(0,0,n,m).data,step=dt*33,fade=Math.exp(-dt*1.23);
 for(let j=1;j<m-1;j++){
 let v=sin(j*.108+t*.67),c=cos(j*.069-t*.56);
 for(let i=1;i<n-1;i++){
 let k=i+j*n,x=i-step*(.64*v+.46*cos(i*.119+t)*c+.26*sin(j*.21+i*.15-t)),y=j+scroll+step*(.35+.6*sin(i*.09-t*.77)+.57*sin(i*.119+t)*sin(j*.069-t*.56));
 if(x<0||x>=n-1||y<0||y>=m-1){next[k]=data[4*k+3]=0;continue}
 let u=x|0,r=y|0,l=u+r*n,f=x-u;
 let q=lerp(lerp(old[l],old[l+1],f),lerp(old[l+n],old[l+n+1],f),y-r)*fade;
 next[k]=min(1,q+src[k*4+3]*.00088*step);
 data[k*4]=46;data[k*4+1]=36;data[k*4+2]=26;data[k*4+3]=min(100,q*155);
 }}
 ;[old,next]=[next,old];a.putImageData(img,0,0)
}
const mainFish=new Koi(),smallFish=new Koi(2),painter=koiPainter(canvas,fish,ctx);
function paint(koi){
 painter.paint(koi);
 for(let j=36;j<=96;j+=5){
  const q=koi.path[j],f=j/96;
  blot(q.x,q.y,koi.L*(.025+.058*f),koi.alpha*(.055+.06*f+.14*koi.activity))
 }
}
let facing=0,target=0,scrollTime=-10,scrollSpeed=0;
addEventListener('pointerdown',e=>{
 if(e.target.closest('button,a,dialog,input,select')||$('dialog').open||reduced.matches)return;
 for(const koi of [smallFish,mainFish]){
  if(koi.flee(e.clientX,e.clientY,w,h)){
   rings.push([e.clientX,e.clientY,t+.11]);break
  }
 }
},{passive:true});
const petal=create();petal.width=petal.height=1050;const art=petal.getContext("2d");art.drawImage(flower,0,0,1050,1050);art.globalCompositeOperation="destination-in";for(let axis of [0,1]){const feather=art.createLinearGradient(0,0,axis*1050,(1-axis)*1050);feather.addColorStop(0,"transparent");feather.addColorStop(.06,"black");feather.addColorStop(.93,"black");feather.addColorStop(1,"transparent");art.fillStyle=feather;art.fillRect(0,0,1050,1050)}
function flowerAt(x,y,L,alpha,angle){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle+.038*sin(t*.76));ctx.globalAlpha=alpha;ctx.globalCompositeOperation='multiply';
 ctx.drawImage(petal,-L*.5,-L*.5,L,L);ctx.restore();
 blot(x,y,L*.24,.052*alpha)
}
let inkDt=0,inkShift=0;
function frame(now){
 requestAnimationFrame(frame);if(now-last<10||document.hidden||$('dialog').open)return;
 let dt=min(.085,(now-last)*.001);last=now;
 let dy=scrollY-prev;prev=scrollY;
 if(!reduced.matches)t+=dt;else dy=0;
 if(Math.abs(dy)>.25){
  target=Math.sign(dy);scrollTime=t;scrollSpeed=min(1,Math.abs(dy)/max(1,dt*h*.95))
 }
 const active=1-ease((t-scrollTime-.23)/.85);
 boost=lerp(boost,target*active*(.63+.37*scrollSpeed),1-Math.exp(-dt*8));
 cam=lerp(cam,scrollY,reduced.matches?1:1-Math.exp(-dt*8));
 let k=cam<stops[1]?0:cam<stops[2]?1:2,z=ease((cam-stops[k])/(stops[k+1]-stops[k])),p=k+z;
 const at=values=>lerp(values[k],values[k+1],z);
 $('#lake').style.opacity=1-.83*ease(p*1.15);
 $('#lake').style.transform='scale('+(1+.045*p)+')';
 ctx.clearRect(0,0,w,h);ctx.drawImage(fog,0,0,w,h);
 b.setTransform(n/w,0,0,m/h,0,0);b.clearRect(0,0,w,h);
 const size=mob?min(w*.94,h*.49):min(w*.46,h*.74);
 let cx=w*at(mob?[.51,.47,.81,.54]:[.762,.253,.84,.787]),cy=h*at(mob?[.68,.835,.145,.762]:[.53,.42,.82,.45]);
 let L=size*at(mob?[.84,.65,.27,.68]:[.93,.68,.34,.84]);
 const base=at(mob?[-.44,-2.74,-.5,-2.95]:[-1.08,-2.21,-.56,-1.96])+PI;
 const sway=sin(t*.53)*.27+.098*sin(t*1.16);
 const direction=boost<0?-1:1,effort=Math.abs(boost);
 // The travel tangent has a screen-space vertical component in both directions.
 const vx=(mob?-.24:k===0?-.92:k===1?.92:-.18)*direction;
 const vertical=Math.atan2(direction,vx);
 if(target)facing=target;
 const relaxed=facing<0?base+PI:base;
 const baseHeading=relaxed+sway;
 const mixTurn=Math.atan2(sin(vertical-baseHeading),cos(vertical-baseHeading));
 const heading=baseHeading+mixTurn*ease(effort*1.48);
 if(mob){
  cx+=w*.135*ease(1-Math.abs(p-1));
  cy-=h*.10*ease(1-Math.abs(p-1));
 }
 if(facing<0)cy-=h*(mob?.084:.05)*(1-effort);
 cx+=L*(.084*sin(t*.49)+.026*sin(t*1.16));
 cy+=L*.073*sin(t*.69-.8);
 cy=lerp(cy,h*(.5+.19*direction),effort*.70)+boost*.09*h;
 cy=max(L*.38+16,min(h-L*.38-16,cy));
 const alpha=(1-.62*sin(p*PI)**6)*(mob?1-.55*ease(1-Math.abs(2-p)):1);
 mainFish.move(dt,{cx,cy,L,heading,alpha},w,h,boost,reduced.matches);
 let bloom=ease(1-Math.abs(p-1)*1.2),end=ease(p-2);
 if(bloom>.01)flowerAt(w*(mob?.105:.185),h*(mob?.75:.684),size*(mob?.71:.91)*(.77+.23*bloom),bloom,-.24);
 if(end>.01)flowerAt(w*.9,h*.81,size*.65,end,.49);
 painter.begin();
 paint(mainFish);
 if(!mob&&p>1.4&&p<2.65){
  smallFish.move(dt,{cx:w*.687+L*.09*cos(t),cy:h*.855+L*.044*sin(t),L:L*.63,heading:heading-.27,alpha:.76*ease((p-1.4)*2)*ease((2.65-p)*2)},w,h,boost,reduced.matches);
  paint(smallFish)
 }else smallFish.alpha=0;
 if(!reduced.matches){
 for(let [x,y,start] of rings){
 let age=t-start;if(age<0||age>2.8)continue;
 if(age<.3)blot(x,y,29,.18);
 for(let j=0;j<3;j++){
 ctx.beginPath();ctx.strokeStyle='rgba(72,49,30,'+(.31*(1-age/2.8)**2)+')';ctx.lineWidth=.85;ctx.ellipse(x,y,2+age*(55+j*6),1+age*(39+j*4),0,0,PI*2);ctx.stroke()
 }}
 inkDt+=dt;inkShift+=dy*m/h*.34;if(inkDt>=.032){diffuse(min(.06,inkDt),inkShift);inkDt=inkShift=0}
 }
}
requestAnimationFrame(frame)
})();
