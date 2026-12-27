// Continuous UV mesh. The fallback uses the same centerline on software canvases.
function koiPainter(canvas,fish,context){
 const surface=document.createElement('canvas');surface.setAttribute('aria-hidden','true');
 const gl=surface.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:true});
 function fallback(koi){
  const ctx=context,d=ctx.getTransform().a,L=koi.L;
  ctx.save();ctx.globalCompositeOperation='darken';ctx.globalAlpha=koi.alpha;
  for(let i=0;i<96;i++){
   const p=koi.path[i],q=koi.path[i+1],a=koi.vertex(i,-1/3),b=koi.vertex(i,1/3);
   const dx=(b[0]-a[0])*.5,dy=(b[1]-a[1])*.5;
   const cx=(a[0]+b[0])*.5,cy=(a[1]+b[1])*.5;
   ctx.setTransform(d*dx,d*dy,d*(p.x-q.x),d*(p.y-q.y),d*cx,d*cy);
   ctx.drawImage(fish,0,Math.max(0,(94.3-i)*16),1024,27.2,-1,-1.7,2,1.7)
  }
  ctx.restore()
 }
 const soft={begin(){},paint:fallback};
 if(!gl)return soft;
 const program=gl.createProgram();
 function attach(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))return false;
  gl.attachShader(program,s);return true
 }
 if(!attach(gl.VERTEX_SHADER,`in vec4 data;out vec2 coord;
 void main(){gl_Position=vec4(data.x*2.-1.,1.-2.*data.y,0.,1.);coord=data.zw;}`)||
 !attach(gl.FRAGMENT_SHADER,`precision highp float;uniform sampler2D imageTex;uniform float opacity;in vec2 coord;out vec4 pixel;
 void main(){vec3 c=texture(imageTex,coord).rgb;
 float coverage=1.-min(c.r,min(c.g,c.b));
 float a=coverage*opacity;pixel=vec4(max(vec3(0.),(c-vec3(1.-coverage))*opacity),a);}`))return soft;
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return soft;
 gl.useProgram(program);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,fish);
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const cols=22,stride=cols+1,vertices=new Float32Array(stride*97*4),indices=[];
 for(let i=0;i<96;i++)for(let j=0;j<cols;j++){
  let a=i*stride+j;indices.push(a,a+1,a+stride,a+stride,a+1,a+stride+1)
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 const attr=gl.getAttribLocation(program,'data'),opacity=gl.getUniformLocation(program,'opacity');
 gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,4,gl.FLOAT,false,0,0);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);canvas.after(surface);
 return {
  begin(){
   if(surface.width!==canvas.width||surface.height!==canvas.height){
    surface.width=canvas.width;surface.height=canvas.height;gl.viewport(0,0,surface.width,surface.height)
   }
   gl.clear(gl.COLOR_BUFFER_BIT)
  },
  paint(koi){
   if(gl.isContextLost())return fallback(koi);
   let k=0;
   for(let i=0;i<=96;i++)for(let j=0;j<=cols;j++){
    const f=j/cols,[x,y]=koi.vertex(i,(f-.5)*2/3);
    vertices[k++]=x/innerWidth;vertices[k++]=y/innerHeight;vertices[k++]=f;vertices[k++]=1-i/96
   }
   gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW);gl.uniform1f(opacity,koi.alpha);
   gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
  }
 }
}
