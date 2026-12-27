// Coordinates run from the nose (0) to the tip of the tail (1).
const Koi=(()=>{
 const {sin,cos,atan2,hypot,PI,exp,abs,min,max}=Math;
 const clamp=(x,a,b)=>max(a,min(b,x)),smooth=x=>clamp(x,0,1)**2*(3-2*clamp(x,0,1));
 const turn=a=>atan2(sin(a),cos(a)),follow=(a,b,k,dt)=>a+(b-a)*(1-exp(-dt*k));
 const N=96,G=21;
 class Koi {
  constructor(seed=0){
   this.seed=seed;this.phase=seed;this.age=50;this.activity=0;this.vx=this.vy=this.yaw=0;
   this.joints=new Float64Array(N+1);this.path=Array.from(this.joints,()=>({}));
  }
  hit(x,y){
   if(!this.L||this.alpha<.18)return false;
   return this.path.some(({x:px,y:py},i)=>{
    const u=i/N,r=u<.07?.036:u<.18?.07:u<.35?.11:u<.55?.075:u<.78?.037:.06+(u-.78)*.46;
    return hypot(px-x,py-y)<this.L*r+10
   })||this.fins?.some(([a,b])=>hypot(a-x,b-y)<this.L*.045+9)
  }
  flee(x,y,w,h){
   if(!this.hit(x,y))return false;
   const away=atan2(this.y-y,this.x-x);
   // Choose open water, penalizing both a head-on reversal and a run into the bank.
   let best=-Infinity;
   for(let i=0;i<32;i++){
    let a=i*PI/16,dx=cos(a),dy=sin(a),r=this.L*.69;
    let bx=this.x+dx*r,by=this.y+dy*r;
    let room=min(bx,w-bx,by,h-by)/this.L;
    let score=1.3*cos(a-away)+.75*cos(a-this.a)+2.6*min(.22,room)-.6*abs(cos(a-this.a));
    if(score>best){this.escape=a;best=score}
   }
   this.age=0;this.sign=turn(this.escape-this.a)>0?1:-1;
   return true
  }
  move(dt,goal,w,h,scroll,still){
   const {cx,cy,L,heading,alpha}=goal;
   this.alpha=alpha;
   if(!this.L||still||abs(this.L-L)>L*.65){
    this.L=L;this.a=heading;this.x=cx+.22*L*cos(heading);this.y=cy+.22*L*sin(heading);
    this.joints.fill(heading);this.vx=this.vy=this.yaw=0;this.age=50
   }
   if(still){this.pose();return}
   this.L=follow(this.L,L,8,dt);
   const steps=Math.ceil(dt*120);
   for(let i=0;i<steps;i++)this.advance(dt/steps,goal,w,h,scroll);
   this.pose()
  }
  advance(dt,{cx,cy,heading},w,h,scroll){
   const L=this.L,age=this.age+=dt;
   const start=smooth(age/.105),flight=1-smooth((age-.32)/.72),burst=start*exp(-max(0,age-.23)*3.5);
   let ax=cx+.22*L*cos(heading),ay=cy+.22*L*sin(heading);
   const ex=ax-this.x,ey=ay-this.y,dist=hypot(ex,ey)/L;
   let aim=heading,tracking=smooth((dist-.2)/.48)*(1-abs(scroll));
   const returning=smooth((age-.43)/.36)*(1-smooth((age-2.4)/1.3))*(1-abs(scroll));
   tracking=max(tracking,returning*smooth((dist-.09)/.16));
   aim+=turn(atan2(ey,ex)-aim)*tracking;
   if(flight>0)aim+=turn(this.escape-aim)*flight;
   const maxRate=3.15+1.65*returning;
   let rate=clamp(turn(aim-this.a)*5.2,-maxRate,maxRate);
   if(flight>0)rate=rate*(1-flight)+flight*clamp(turn(this.escape-this.a)*10,-6,6);
   this.yaw=follow(this.yaw,rate,flight>.5?15:8,dt);
   this.a+=this.yaw*dt;
   const dash=1.72*burst,catchup=3.8*(1-flight)*smooth((age-.32)/1.05);
   let gliding=.053+.031*cos(this.phase*2);
   let tx=ex*catchup+cos(this.a)*L*(dash+gliding),ty=ey*catchup+sin(this.a)*L*(dash+gliding);
   // Brake before a U-turn. Carry a small forward glide until the body lines up.
   const co=cos(this.a),si=sin(this.a),along=tx*co+ty*si;
   const aligning=returning*(1-smooth((along/L+.12)/.55));
   tx=tx*(1-aligning)+co*L*.18*aligning;
   ty=ty*(1-aligning)+si*L*.18*aligning;
   const norm=max(1,hypot(tx,ty)/(L*(1.8+abs(scroll))));
   this.vx=follow(this.vx,tx/norm,flight>.5?15:7,dt);
   this.vy=follow(this.vy,ty/norm,flight>.5?15:7,dt);
   this.x=clamp(this.x+dt*this.vx,.15*L,w-.15*L);
   this.y=clamp(this.y+dt*this.vy,.16*L,h-.16*L);
   const speed=hypot(this.vx,this.vy)/L;
   this.activity=follow(this.activity,min(1,.53*speed+abs(scroll)*.46+flight*.55),7,dt);
   this.phase+=dt*(3.2+.44*sin(this.phase*.39)+this.activity*5.8+3*burst);
   this.joints[G]=this.a;
   for(let i=G+1;i<=N;i++){
    const u=i/N;
    this.joints[i]=follow(this.joints[i],this.joints[i-1],N*(1.25+speed*.75)/(1+.6*u),dt)
   }
  }
  pose(){
   const P=this.path,L=this.L,phase=this.phase,K=this.activity;
   P[G].x=this.x;P[G].y=this.y;
   for(let i=0;i<=N;i++){
    let u=i/N,s=smooth((u-.14)/.86),wave=phase-u*6.5;
    const bend=(.035+.57*s)*sin(wave)*(1+K*.35)+.112*s*sin(wave*2-.9);
    const reflex=this.age<.48?this.sign*.56*sin(PI*this.age/.48)*sin(PI*u):0;
    let theta=(i<G?this.a:this.joints[i])+bend+reflex;
    P[i].a=theta;P[i].c=cos(theta);P[i].s=sin(theta)
   }
   for(let i=G-1;i>=0;i--){P[i].x=P[i+1].x+P[i].c*L/N;P[i].y=P[i+1].y+P[i].s*L/N}
   for(let i=G+1;i<=N;i++){P[i].x=P[i-1].x-P[i].c*L/N;P[i].y=P[i-1].y-P[i].s*L/N}
   this.fins=[];
   for(let side of [-1,1])for(let j=1;j<=5;j++)this.fins.push(this.vertex(23+j,side*(.075+j*.043)))
  }
  vertex(i,v){
   const u=i/N,p=this.path[i],side=Math.sign(v);
   const fin=smooth((abs(v)-.075)/.23)*exp(-(((u-.27)/.135)**2));
   const fan=sin(this.phase*1.23-.8*side-abs(v)*4);
   let offset=v*(1+fin*(.16*fan-.16*this.activity)+.12*smooth((u-.71)/.28)*sin(this.phase-7*u));
   let sweep=fin*(.052*cos(this.phase*1.23-abs(v)*4)+.046*this.activity);
   return [p.x+this.L*(p.s*offset-p.c*sweep),p.y-this.L*(p.c*offset+p.s*sweep)]
  }
 }
 return Koi
})();
