import {bindOrbit} from './orbit.js';
import {spatialRecords,coordinateLabel,levels} from './spatial-model.js';
import {clamp} from '../chapters.js';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
export function mountCoordinateMap(host,rows,open){
 const items=spatialRecords(rows),box=el('div','xyz-map'),canvas=el('canvas'),plates=el('div','xyz-plates'),readout=el('p','xyz-readout','拖动坐标图旋转，点选案例查看档案。');canvas.setAttribute('aria-hidden','true');box.dataset.dense=String(items.length>40);box.append(canvas,plates);host.append(box,readout);
 const legend=el('div','xyz-legend');legend.innerHTML='<span><b>X</b> 动作机制</span><span><b>Y</b> 案例性质</span><span><b>Z</b> 水位</span>';box.before(legend);
 let width=0,height=0,yaw=-8,elevation=30,hover=null,drag=null,raf=0;const ctx=canvas.getContext('2d');const nodes=[];
 for(const item of items){const b=el('button','xyz-case');b.type='button';b.dataset.id=item.record.id;b.dataset.z=item.coord.z??'time';b.setAttribute('aria-label','阅读 '+item.record.title+'，'+coordinateLabel(item));b.title=item.record.title+'\n'+coordinateLabel(item);if(item.record.image){const img=el('img');img.src=new URL('../'+item.record.thumbnail,import.meta.url);img.alt='';img.loading='lazy';img.width=60;img.height=40;b.append(img)}else b.append(el('span','xyz-empty',item.record.id));b.append(el('small','',item.record.id));b.onclick=()=>open(item.record.id);b.onpointerenter=b.onfocus=()=>{hover=item;readout.textContent=item.record.title+' · '+coordinateLabel(item);schedule()};b.onpointerleave=b.onblur=()=>{hover=null;readout.textContent='拖动坐标图旋转，点选案例查看档案。';schedule()};plates.append(b);nodes.push([item,b]);}
 const project=(x,y,z)=>{
  const a=(yaw+32)*Math.PI/180, tilt=elevation*Math.PI/180;
  const rx=(x-440)*Math.cos(a)+(y-280)*Math.sin(a);
  const depth=-(x-440)*Math.sin(a)+(y-280)*Math.cos(a);
  const scale=Math.min((width-80)/1200,(height-62)/1110);
  return {x:width/2+rx*scale,y:height/2-(depth*Math.sin(tilt)+(z-50)*4*Math.cos(tilt))*scale};
 };
 function line(points,color='#263fd5',alpha=1,dash=[]){ctx.strokeStyle=color;ctx.globalAlpha=alpha;ctx.setLineDash(dash);ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;}
 function text(label,p,dx=0,dy=0){ctx.fillStyle='#263fd5';ctx.font='10px Consolas, monospace';ctx.fillText(label,p.x+dx,p.y+dy);}
 function axis(end,label,dx,dy){const o=project(0,0,0),p=project(...end);ctx.lineWidth=1.4;line([o,p]);const a=Math.atan2(p.y-o.y,p.x-o.x);line([{x:p.x-7*Math.cos(a-.4),y:p.y-7*Math.sin(a-.4)},p,{x:p.x-7*Math.cos(a+.4),y:p.y-7*Math.sin(a+.4)}]);text(label,p,dx,dy);}
 function paint(){raf=0;ctx.clearRect(0,0,width,height);ctx.lineWidth=.6;
  for(const z of levels){line([project(0,0,z),project(880,0,z),project(880,560,z),project(0,560,z),project(0,0,z)],'#6388b7',.17);for(let x=0;x<=880;x+=110)line([project(x,0,z),project(x,560,z)],'#6388b7',.07);text(z+'%',project(0,0,z),-34,z===101?-9:z===100?6:3);}
  for(const [x,y]of [[880,0],[880,560],[0,560]])line([project(x,y,0),project(x,y,101)],'#6388b7',.18);
  axis([980,0,0],'X / 动作机制',-85,27);axis([0,650,0],'Y / 案例性质',6,-7);axis([0,0,120],'Z / 水位',8,-5);
  const stages=[...new Set(items.map(i=>i.record.stage))];if(stages.length===1&&items.length){const c=items[0].chapter;for(let i=0;i<c.mechanisms.length;i++){const p=project(80+800/c.mechanisms.length*(i+.5),0,0);text(rows.find(r=>r.mechanism.startsWith(c.mechanisms[i]+"｜"))?.mechanism.split("｜").at(-1)||c.mechanisms[i],p,-25,14);} }
  if(width>500)for(const [i,label]of ['真实系统','转译实践','观念延伸'].entries())text(label,project(0,80+i*205,0),-20,-8);
  if(hover){const {x,y,z}=hover.position,X=x+440,Y=y+285,p=project(X,Y,z);ctx.lineWidth=1;line([project(X,Y,0),p,project(0,Y,z),project(0,0,z)],'#263fd5',.8,[3,4]);line([p,project(X,0,z)],'#263fd5',.6,[3,4]);ctx.fillStyle='#263fd5';ctx.fillRect(p.x-2,p.y-2,4,4);}
  for(const [item,b]of nodes){const p=project(item.position.x+440,item.position.y+285,item.position.z),size=width<650?Math.max(9,Math.min(items.length>40?20:34,width/(items.length>40?30:16))):items.length>40?34:48;b.style.width=size+'px';b.style.transform=`translate(${p.x-size/2}px,${p.y-size*.75}px)`;b.style.zIndex=String(20+Math.round(item.position.z));b.style.opacity=hover&&hover!==item?'.22':item.coord.temporal?'.65':'1';}box.dataset.yaw=String(yaw);box.dataset.elevation=String(elevation);
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(paint)}
 const observer=new ResizeObserver(()=>{width=box.clientWidth;height=box.clientHeight;const d=Math.min(devicePixelRatio||1,1.5);canvas.width=width*d;canvas.height=height*d;ctx.setTransform(d,0,0,d,0,0);schedule()});observer.observe(box);
 bindOrbit(box,()=>true,(dx,dy)=>{
  yaw+=dx*320/Math.max(320,width);elevation=clamp(elevation-dy*.26,-65,78);schedule();
 });
 const controls=el('div','xyz-controls');for(const [label,action]of [['左转',()=>yaw=yaw-15],['右转',()=>yaw=yaw+15],['俯视',()=>elevation=clamp(elevation+10,-65,78)],['复位',()=>{yaw=-8;elevation=30}]]){const b=el('button','',label);b.type='button';b.onclick=()=>{action();schedule()};controls.append(b)}box.after(controls);
 return ()=>{observer.disconnect();cancelAnimationFrame(raf);box.onpointerdown=box.onpointermove=box.onpointerup=box.onpointercancel=null;};
}

