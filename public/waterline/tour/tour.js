import {hallVertex,hallFragment,setupLighting} from './hall-light.js';
import {artworkSurfaces} from './artwork-surfaces.js';
import {createGallery} from './ui.js';
import {drawerControls} from './drawers.js';
const el=id=>document.getElementById(id),canvas=el('hall'),map=el('map'),ctx=map.getContext('2d');
const g=canvas.getContext('webgl',{antialias:true,alpha:false});
let pts=[],dist=[0],length=0,travel=0,speed=0,running=false,last=0,look=0,pitch=0,direction=null,renderer;
const at=(d)=>{d=Math.max(0,Math.min(length,d));let i=1;while(i<pts.length-1&&dist[i]<d)i++;const f=(d-dist[i-1])/(dist[i]-dist[i-1]);return pts[i].map((v,k)=>pts[i-1][k]+f*(v-pts[i-1][k]))};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function pause(){running=false;speed=0;el('play').textContent='自动游览'}
const loading=el('hall-loading');
function water(value){ loading.style.setProperty('--water',(100-value)+'%') }
function reveal(){ loading.classList.add('done');setTimeout(()=>loading.remove(),340) }
async function initGL(bytes,parts=[],placements=[]){
 const pr=g.createProgram();
 for(const [type,src] of [[g.VERTEX_SHADER,hallVertex],[g.FRAGMENT_SHADER,hallFragment]]){
 const sh=g.createShader(type);g.shaderSource(sh,src);g.compileShader(sh);if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));g.attachShader(pr,sh)}
 g.linkProgram(pr);if(!g.getProgramParameter(pr,g.LINK_STATUS))throw Error('图形程序初始化失败');g.useProgram(pr);
 const bind=(data)=>{let b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);return b};
 await setupLighting(g,pr);
 const printData=await jsonResource('hall-prints.json');
 let uploaded=0;
 const pages=new Set(placements.filter(m=>m.dbId).map(m=>m.page)).size+new Set(printData.map(m=>m.image)).size;
 const progress=n=>water(38+58*(uploaded+=n)/Math.max(1,pages));
 const prints=await artworkSurfaces(g,pr,printData.map(r=>({...r,dbId:true,page:r.image,uv:[0,0,1,1],partId:0})),[],progress);
 const readMesh=async(name,compressed)=>{
   const response=await fetch(name);
   if(!response.ok)throw Error('建筑模型读取失败');
   const data=compressed?await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():await response.arrayBuffer();
   return {buffer:bind(new Uint8Array(data)),count:data.byteLength/20};
 };
 const [exterior,panes]=await Promise.all([readMesh('exterior.gz',true),readMesh('panes.bin',false)]);
 const glass=g.getUniformLocation(pr,'glass');
 const model=bind(new Uint8Array(bytes)); const surfaces=await artworkSurfaces(g,pr,placements,parts,progress);
 function draw(b,mode,n){g.bindBuffer(g.ARRAY_BUFFER,b);for(const [name,count,type,offset] of [['pos',3,g.FLOAT,0],['n',3,g.BYTE,12],['owner',1,g.UNSIGNED_BYTE,15],['col',4,g.UNSIGNED_BYTE,16]]){const a=g.getAttribLocation(pr,name);g.enableVertexAttribArray(a);g.vertexAttribPointer(a,count,type,type!==g.FLOAT&&name!=='owner',20,offset)}g.drawArrays(mode,0,n)}
 g.enable(g.DEPTH_TEST);g.clearColor(.89,.89,.865,1);
 const render=(p,h,pixel)=>{let ratio=Math.min(1.35,devicePixelRatio);let w=Math.round(innerWidth*ratio),v=Math.round(innerHeight*ratio);if(canvas.width!==w||canvas.height!==v){canvas.width=w;canvas.height=v}g.viewport(0,0,w,v);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);const cs=Math.cos(h),sn=Math.sin(h),c=Math.cos(pitch+tilt),s=Math.sin(pitch+tilt);
 for(const [name,val] of Object.entries({eye:[p[0],p[1],p[2]+1.62],right:[sn,-cs,0],up:[-cs*s,-sn*s,c],forward:[cs*c,sn*c,s]}))g.uniform3fv(g.getUniformLocation(pr,name),val);
 g.uniform1f(g.getUniformLocation(pr,'aspect'),w/v);g.uniform1i(g.getUniformLocation(pr,'picking'),pixel?1:0);
 if(pixel){g.disable(g.DITHER);g.clearColor(0,0,0,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)}
 draw(exterior.buffer,g.TRIANGLES,exterior.count);
 draw(model,g.TRIANGLES,bytes.byteLength/20);if(!pixel){
   g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
   g.depthMask(false);prints.draw();g.depthMask(true);g.disable(g.BLEND);
 }surfaces.draw();
 if(!pixel){
   g.uniform1i(glass,1);g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
   g.depthMask(false);draw(panes.buffer,g.TRIANGLES,panes.count);g.depthMask(true);
   g.disable(g.BLEND);g.uniform1i(glass,0);
 }
 if(pixel){
   const samples=Array.isArray(pixel[0])?pixel:[pixel];
   const out=new Uint8Array(4);
   const ids=samples.map(([x,y])=>{
     g.readPixels(Math.min(w-1,Math.max(0,Math.floor(x*w/innerWidth))),Math.min(v-1,Math.max(0,v-1-Math.floor(y*v/innerHeight))),1,1,g.RGBA,g.UNSIGNED_BYTE,out);
     return out[0]+256*out[1];
   });
   g.enable(g.DITHER);g.clearColor(.89,.89,.865,1);
   return Array.isArray(pixel[0])?ids:ids[0];
 }}
 // Baskets occupy contiguous vertex ranges. Keep GPU picking and visible geometry in the same buffer.
 const drawers=new Map(parts.filter(part=>part.kind==='drawer').map(part=>[part.id,part]));
 render.drawer=(id,fraction)=>{
   const part=drawers.get(id);
   if(!part)return;
   const offset=part.first*20;
   const moved=bytes.slice(offset,offset+part.count*20);
   const coords=new DataView(moved);
   const progress=Math.max(0,Math.min(1,fraction));surfaces.move(id,progress);
   for(let i=0;i<moved.byteLength;i+=20){
     for(let axis=0;axis<3;axis++){
       const k=i+axis*4;
       coords.setFloat32(k,coords.getFloat32(k,true)+part.delta[axis]*progress,true);
     }
   }
   g.bindBuffer(g.ARRAY_BUFFER,model);
   g.bufferSubData(g.ARRAY_BUFFER,offset,new Uint8Array(moved));
 };
 const contents=new Map(placements.filter(p=>p.drawerId).map(p=>[p.pickId??p.partId,p.drawerId]));
 const codeById=new Map([...parts.map(p=>[p.id,p.code]),...placements.map(p=>[p.partId,p.code])]);
 render.basketHit=(id,part)=>codeById.get(id)===part.code || id===part.id || contents.get(id)===part.id || exhibits[id-1]?.code===part.code;
 return render;
}
const visitorMap=new Image();visitorMap.src='visitor-map.jpg';
// Reference drawing uses schematic turns. Anchor them to the corresponding route vertices.
const mapAnchors=[[0,2100,665],[1,2100,422],[2,1720,180],[3,1520,390],[4,1182,390],[5,1057,159],[6,988,159],[29,994,593],[30,918,593],[31,596,486],[32,607,277],[33,286,202],[35,208,328],[36,265,665]];
function mapPoint(p){
 const near=nearest(p),i=mapAnchors.findIndex(a=>dist[a[0]]>=near.distance);
 const a=mapAnchors[Math.max(0,i-1)],b=mapAnchors[i<0?mapAnchors.length-1:i];
 const f=(near.distance-dist[a[0]])/(dist[b[0]]-dist[a[0]]||1);
 return [(a[1]+(b[1]-a[1])*f+(p[0]-near.point[0])*62)/2,(a[2]+(b[2]-a[2])*f-(p[1]-near.point[1])*55)/2]
}
let position, exhibits=[],walk,focus=null,wheel=0,autoTarget=null,keys=new Set(),heading=0,tilt=0;
const zones={A:'0% · 空池',B:'30% · 蓄积',C:'50% · 平衡',D:'80% · 承压',E:'100% · 临界',F:'101% · 越界',G:'退水之后'};
function nearest(p){let best=Infinity,point=null,distance=0;
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dy=b[1]-a[1];
 const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
 const q=a.map((v,k)=>v+t*(b[k]-v)),gap=Math.hypot(q[0]-p[0],q[1]-p[1],.4*(q[2]-p[2]));
 if(gap<best){best=gap;point=q;distance=dist[i-1]+t*(dist[i]-dist[i-1])}}
 return {gap:best,point,distance}}
function tryWalk(dx,dy){const x=position[0]+dx,y=position[1]+dy,z=position[2],i=Math.floor((x+17)*20),j=Math.floor((y+8)*20);
 if(i<0||j<0||i>=680||j>=320)return;
 const cell=j*680+i, tread=walk[435200+cell], near=nearest([x,y,z]);
 if(tread && Math.abs(pts[tread][2]-z)<.34){
  position=[x,y,Math.max(pts[tread][2]-.09,Math.min(pts[tread][2]+.09,near.point[2]))];return
 }
 const floor=z<3.1?1.2:4.95;
 if(Math.abs(z-floor)<.28&&walk[(floor>3?217600:0)+cell])position=[x,y,floor];
 else if(near.gap<.16&&Math.abs(z-near.point[2])<.26)position=[x,y,near.point[2]]
}
function forwardBearing(d){
 const a=at(d-.25), b=at(d+1.5);return Math.atan2(b[1]-a[1],b[0]-a[0])
}
const centerOf=r=>r.lo.map((n,i)=>(n+r.hi[i])/2);
let guideStops, hold=0, heldAt=-1;
function makeStops(){
 const views=[];
 for(const r of exhibits.filter(r=>r.lo && r.hi[2]-r.lo[2]<.7)){
  const c=centerOf(r);let best=null;
  for(let d=.3;d<length;d+=.15){
   const p=at(d),dx=c[0]-p[0],dy=c[1]-p[1],gap=Math.hypot(dx,dy);
   const angle=Math.abs(wrap(Math.atan2(dy,dx)-forwardBearing(d)));
   if(Math.abs(r.lo[2]-p[2])>.2||gap<1.5||gap>7||angle>1.16)continue;
   const score=Math.abs(gap-3.2)+angle*1.2;
   if(!best||score<best.score)best={d,c,score,code:r.code}
  }
  if(best)views.push(best)
 }
 return views.sort((a,b)=>a.d-b.d)
}
function nearby(p){let best=Infinity,result=null;for(const r of exhibits){if(!r.lo||p[2]+1.8<r.lo[2]||p[2]>r.hi[2]+.4)continue;
 let gap=Math.hypot(...[0,1].map(i=>Math.max(0,r.lo[i]-p[i],p[i]-r.hi[i])));if(gap<best){best=gap;result=r}}return best<3.4?result:null}
function manual(){if(running)pause();pitch+=tilt;tilt=0;autoTarget=null}
let modalFrameDrawn=false;
function frame(t){
 if(el('modal').open&&modalFrameDrawn){last=t;requestAnimationFrame(frame);return}
 modalFrameDrawn=el('modal').open;
 const dt=Math.min(.05,(t-last)/1000);last=t;position??=at(0);
 guideStops??=makeStops();
 if(running){
  if(hold>0)hold=Math.max(0,hold-dt);
  else {
   speed=Math.min(.82,speed+dt*.45);
   const next=guideStops.find(s=>s.d>travel+.00001);
   const gap=next?next.d-travel:Infinity;
   const advance=dt*Math.min(speed,Math.max(.12,Math.sqrt(gap*.8)));
   travel=Math.min(length,travel+advance);
   if(next&&advance>=gap){travel=next.d;hold=2.6;heldAt=travel;speed=0}
  }
  position=at(travel);if(travel>=length)pause()
 }
 let yaw=forwardBearing(travel);direction??=yaw;
 if(running){
  let target=hold>0?guideStops.find(s=>s.d===heldAt):guideStops.find(s=>s.d>=travel&&s.d-travel<2.5);
  let wantedTilt=0;
  if(target){
   const [x,y,z]=target.c,dx=x-position[0],dy=y-position[1];
   yaw+=Math.max(-1.16,Math.min(1.16,wrap(Math.atan2(dy,dx)-yaw)));
   wantedTilt=Math.atan2(z-position[2]-1.62,Math.hypot(dx,dy));
  }
  else {
   const r=nearby(position);
   if(r){
    const [x,y,z]=centerOf(r),dx=x-position[0],dy=y-position[1];
    const glance=wrap(Math.atan2(dy,dx)-yaw);
    if(Math.abs(glance)<.78){
     const weight=Math.cos(glance/.78*Math.PI*.5);
     yaw+=glance*weight;wantedTilt=weight*Math.atan2(z-position[2]-1.62,Math.hypot(dx,dy))
    }
   }
  }
  tilt+=(wantedTilt-tilt)*(1-Math.exp(-dt*2));
  const change=wrap(yaw-direction);direction+=Math.sign(change)*Math.min(Math.abs(change)*(1-Math.exp(-dt*2.3)),dt*.78)
 }
 const h=direction+look,forward=stick.forward+Number(keys.has('KeyW'))-Number(keys.has('KeyS')),side=stick.side+Number(keys.has('KeyD'))-Number(keys.has('KeyA')),scale=1.6*dt/Math.max(1,Math.hypot(forward,side));
 const impulse=Math.sign(wheel)*Math.min(Math.abs(wheel),dt*3);wheel-=impulse;
 if(forward||side||impulse){const f=forward*scale+impulse;tryWalk(f*Math.cos(h)+side*scale*Math.sin(h),0);tryWalk(0,f*Math.sin(h)-side*scale*Math.cos(h));travel=nearest(position).distance}
 const p=position;if(!running)el('play').textContent=nearest(p).gap>.45?'从入口自动游览':'自动游览';heading=h;focus=nearby(p);el('zone').textContent=focus?zones[focus.code[0]]:'展厅通道';updateDrawers(drawers,renderer,p,h,pitch+tilt,dt,!el('modal').open);renderer?.(p,h);el('seek').value=travel/length*1000;el('status').textContent=(running?'自动游览':'自由行走')+' · '+(focus?'展具 '+focus.code:p[2]<1.23?'一楼':p[2]<4.94?'楼梯':'二楼');
 if(el('panel').open){ctx.clearRect(0,0,map.width,map.height);if(visitorMap.naturalWidth)ctx.drawImage(visitorMap,0,0,map.width,map.height);const [x,y]=mapPoint(p);ctx.save();ctx.translate(x,y);ctx.rotate(-h);ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(-5,5);ctx.lineTo(-5,-5);ctx.closePath();ctx.fillStyle='#193b9d';ctx.fill();ctx.restore()}requestAnimationFrame(frame)}
el('play').onclick=()=>{if(running)return pause();if(!position)return;const n=nearest(position);
 if(n.gap>.45||travel===length){position=at(0);travel=0;direction=null}else travel=n.distance;
 hold=0;running=true;keys.clear();wheel=0;look=pitch=0;el('play').textContent='暂停导览'};
el('reset').onclick=()=>{pause();position=at(0);travel=0;look=pitch=0;direction=null;tilt=0;autoTarget=null};
el('seek').oninput=e=>{pause();travel=length*e.target.value/1000;position=at(travel);direction=null};
function key(e,down){if(!position||el('modal').open||el('welcome').open||!['KeyW','KeyA','KeyS','KeyD'].includes(e.code))return;e.preventDefault();if(down){manual();keys.add(e.code)}else keys.delete(e.code)}
addEventListener('keydown',e=>key(e,true));addEventListener('keyup',e=>key(e,false));addEventListener('blur',()=>{keys.clear();wheel=0;pause()});
canvas.addEventListener('wheel',e=>{e.preventDefault();manual();wheel=Math.max(-1.2,Math.min(1.2,wheel-e.deltaY*(e.deltaMode===1?.045:.003)))},{passive:false});
const pad=el('pad'), knob=pad.querySelector('i');
const stick={id:null,forward:0,side:0};
function steer(e){
 if(e.pointerId!==stick.id)return;
 const r=pad.getBoundingClientRect(), radius=(r.width-knob.offsetWidth)/2-4;
 const dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
 const distance=Math.hypot(dx,dy), reach=Math.min(distance,radius);
 const magnitude=Math.max(0,(reach/radius-.1)/.9), ux=dx/(distance||1),uy=dy/(distance||1);
 stick.side=ux*magnitude;stick.forward=-uy*magnitude;
 knob.style.transform='translate('+ux*reach+'px,'+uy*reach+'px)';
}
function releaseStick(e){
 if(e?.pointerId!=null && e.pointerId!==stick.id)return;
 stick.id=null;stick.forward=stick.side=0;knob.style.transform='';
}
pad.onpointerdown=e=>{
 if(stick.id!==null||e.button!==0||!position)return;
 e.preventDefault();manual();stick.id=e.pointerId;pad.setPointerCapture(e.pointerId);steer(e);
};
pad.onpointermove=steer;
pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=releaseStick;
addEventListener('blur',releaseStick);
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseStick()});
let gallery, drawers=[], partById=new Map();
const updateDrawers=drawerControls(el('drawer'));
let workByPickId=new Map();
function pick(id){
 const work=workByPickId.get(id);
 if(work){gallery.item(work);return}
 const basket=partById.get(id);
 if(basket?.kind==='drawer' && position && Math.hypot(basket.center[0]-position[0],basket.center[1]-position[1],basket.center[2]-position[2]-1.62)<5){
   updateDrawers.toggle(id);return;
 }
 const code=partById.get(id)?.code || exhibits[id-1]?.code;
 if(code)gallery.fixture(code);
}
async function jsonResource(path){
 const response=await fetch(path);
 if(!response.ok)throw Error('资料读取失败 '+path);
 return response.json();
}
let drag,start,moved=false;canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);start=drag=[e.clientX,e.clientY];moved=false};
canvas.onpointermove=e=>{if(!drag)return;if(Math.hypot(e.clientX-start[0],e.clientY-start[1])>4)moved=true;if(moved){look=wrap(look-(e.clientX-drag[0])*.004);pitch=Math.max(-1.2,Math.min(1.2,pitch-(e.clientY-drag[1])*.004))}drag=[e.clientX,e.clientY]};
canvas.onpointerup=e=>{if(!moved&&renderer&&position){const id=renderer(position,heading,[e.clientX,e.clientY]);pick(id)}drag=null};canvas.onlostpointercapture=()=>drag=null;
el('demo').onclick=()=>gallery?.catalog();el('retry').onclick=()=>location.reload();
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
try{
 const [fixtures,parts,allocation,db,placements]=await Promise.all(['exhibits.json','parts.json','allocation.json','../database.json','placements.json'].map(jsonResource));
 water(10); exhibits=fixtures;
 partById=new Map(parts.map(r=>[r.id,r]));drawers=parts.filter(r=>r.kind==='drawer');
 workByPickId=new Map(placements.filter(r=>r.dbId).map(r=>[r.pickId??r.partId,r.dbId]));
 gallery=createGallery(exhibits,allocation,()=>{pause();keys.clear();wheel=0},db);
 if(new URLSearchParams(location.search).has('gallery'))gallery.catalog();
 walk=new Uint8Array(await(await fetch('walk.bin')).arrayBuffer());pts=await(await fetch('route.json')).json();for(let i=1;i<pts.length;i++){length+=Math.hypot(...pts[i].map((v,k)=>v-pts[i-1][k]));dist.push(length)}
 if(g){const r=await fetch('geometry.gz');if(!r.ok)throw Error('模型读取失败');const total=Number(r.headers.get("Content-Length"))||3328903;const reader=r.body.getReader(),chunks=[];let received=0;while(true){const {done,value}=await reader.read();if(done)break;received+=value.length;chunks.push(value);water(12+22*Math.min(1,received/total));el('status').textContent='载入展厅 '+(received/1048576).toFixed(1)+' MB'}renderer=await initGL(await new Response(new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),parts,placements)}
 else {canvas.hidden=true;el('panel').open=true} el('play').disabled=false;requestAnimationFrame(t=>{frame(t);water(100);requestAnimationFrame(()=>{reveal();if(g && !el('modal').open)el('welcome').showModal()})})
}catch(e){canvas.hidden=true;reveal();el('retry').hidden=false;el('status').textContent='载入失败：'+e.message;el('panel').open=true;}

