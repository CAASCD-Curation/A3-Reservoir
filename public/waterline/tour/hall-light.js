export const hallVertex = `
attribute vec3 pos,n;
attribute vec4 col;
attribute float owner;
attribute vec2 artUV;
uniform bool textured,picking;
uniform vec3 eye,right,up,forward;
uniform float aspect;
varying vec2 uv;
varying vec3 color,world,normal;
void main(){
  vec3 p=pos-eye;
  float z=dot(p,forward);
  gl_Position=vec4(dot(p,right)*1.5/aspect,dot(p,up)*1.5,z*1.001-.061,z);
  color=picking?vec3(owner/255.,textured?col.r:col.a,0.):col.rgb;
  world=pos;normal=n;uv=artUV;
}`;
export const hallFragment = `
precision highp float;
uniform bool textured,picking;
uniform sampler2D atlas,shadowMap,colorGrade,timber,concrete;
uniform vec3 sun,shadowU,shadowV,shadowOrigin,shadowSpan;
uniform float lutSize,lutMix;
uniform vec4 lamps[11];
uniform bool glass;
uniform vec3 eye;
varying vec2 uv;
varying vec3 color,world,normal;
float daylight(){
  vec3 q=(vec3(dot(world,shadowU),dot(world,shadowV),dot(world,sun))-shadowOrigin)/shadowSpan;
  float lit=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 d=texture2D(shadowMap,q.xy+vec2(float(x),float(y))*.0011).rg;
    float blocker=dot(d,vec2(65280.,255.))/65535.;
    lit+=smoothstep(blocker-.0027,blocker-.0004,q.z);
  }
  return lit/9.;
}
vec3 grade(vec3 c){
 vec3 p=clamp(c,0.,1.)*(lutSize-1.);
 float b=floor(p.b);
 vec2 uv=(vec2(p.r+b*lutSize,p.g)+.5)/vec2(lutSize*lutSize,lutSize);
 vec3 lo=texture2D(colorGrade,uv).rgb;
 vec3 hi=texture2D(colorGrade,uv+vec2(min(1.,lutSize-1.-b)/lutSize,0.)).rgb;
 return mix(c,mix(lo,hi,fract(p.b)),lutMix*.48);
}
void main(){
 if(picking){gl_FragColor=vec4(color,1.);return;}
 if(glass){
   float grazing=pow(1.-abs(dot(normalize(normal),normalize(eye-world))),5.);
   float blue=step(color.r,.70);
   gl_FragColor=vec4(mix(vec3(.83,.88,.90),vec3(.70,.82,.88),blue),.018+.055*blue+.22*grazing);
   return;
 }
 vec4 surface=textured?texture2D(atlas,uv):vec4(color,1.);
 if(surface.a<.02)discard;
 if(!textured){
   vec3 an=abs(normal);
   vec2 uvMat=an.z>.72?world.xy:(an.x>an.y?world.yz:world.xz);
   float chroma=max(color.r,max(color.g,color.b))-min(color.r,min(color.g,color.b));
   if(color.r>color.g*1.09 && color.g>color.b*1.13){
     surface.rgb*=.80+.40*texture2D(timber,uvMat*vec2(.68,1.4)).r;
   }else if(chroma<.065 && color.r>.53){
     float grain=texture2D(concrete,uvMat*.52).r;
     surface.rgb=mix(surface.rgb,vec3(.90,.895,.884),.28)*(.86+.28*grain);
   }
 }
 float facing=textured?.82:abs(dot(normal,sun));
 float sky=textured?.91:.82+.12*abs(normal.z);
 vec3 fill=vec3(1.025,1.015,1.002)*sky;
 float interior=0.;
 for(int i=0;i<11;i++){
   vec3 toward=lamps[i].xyz-world;
   float facingLamp=textured?.83:(.3+.7*abs(dot(normal,normalize(toward))));
   interior+=lamps[i].w*facingLamp/(1.+dot(toward,toward)*.36);
 }
 vec3 light=fill+vec3(1.,.955,.892)*min(.20,interior*.22)+daylight()*(.07+.12*facing)*vec3(1.,.944,.85);
 gl_FragColor=vec4(textured?surface.rgb*(.93+.07*daylight()):grade(surface.rgb*light),surface.a);
}`;
export async function setupLighting(gl,program){
 const response=await fetch('hall-light.json');
 if(!response.ok)throw Error('展厅光照资料载入失败');
 const settings=await response.json();
 for(const [name,value] of Object.entries({sun:settings.sun,shadowU:settings.axis,shadowV:settings.up,shadowOrigin:settings.lo,shadowSpan:settings.span}))
   gl.uniform3fv(gl.getUniformLocation(program,name),value);
 gl.uniform4fv(gl.getUniformLocation(program,'lamps[0]'),new Float32Array(settings.lamps.flat()));
 for(const name of ['lutSize','lutMix'])gl.uniform1f(gl.getUniformLocation(program,name),settings[name]);
 for(const [unit,name,file,filter] of [[1,'shadowMap','hall-shadow.png',gl.NEAREST],[2,'colorGrade','hall-grade.png',gl.LINEAR],[3,'timber','hall-timber.webp',gl.LINEAR],[4,'concrete','hall-concrete.webp',gl.LINEAR]]){
   const image=new Image();image.src=file;await image.decode();
   gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
   for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,filter);
   for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
   if(unit>=3){
     gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
     for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.REPEAT);
   }
   gl.uniform1i(gl.getUniformLocation(program,name),unit);
 }
 gl.activeTexture(gl.TEXTURE0);
}
