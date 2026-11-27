import {FluidSurface} from './fluid.js';
import {chapters,resolveState,clamp} from './chapters.js';
const $=id=>document.getElementById(id),stage=$('stage'),canvas=$('field'),ctx=canvas.getContext('2d',{alpha:false});
const filterHost=document.createElementNS('http://www.w3.org/2000/svg','svg');filterHost.setAttribute('aria-hidden','true');filterHost.style.cssText='position:absolute;width:0;height:0';filterHost.innerHTML='<defs><filter id="water-refraction" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.014 0.045" numOctaves="1" seed="8" result="noise"/><feDisplacementMap id="refract-scale" in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';document.body.append(filterHost);
let W=innerWidth,H=innerHeight,dpr=1,progress=0,lastChapter=-1,raf=0,lastTime=0,clock=0,db=[],lastPaint=0;
const liquid=new FluidSurface(49);let previousProgress=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function resize(){W=stage.clientWidth;H=stage.clientHeight;dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);scroll();}
function scroll(){const travel=Math.max(1,$('journey').offsetHeight-innerHeight);
 const physical=clamp(scrollY/travel);
 // Keep the first six chapters at their original scroll distances.
 const drainageStart=clamp(1-.35*innerHeight/travel,.5,.99);
 progress=physical<drainageStart ? physical*.88/drainageStart : .88+(physical-drainageStart)*.12/(1-drainageStart);if(Math.abs(progress-previousProgress)>.0001)liquid.impulse(.35+progress*.25,Math.min(8,Math.abs(progress-previousProgress)*600));previousProgress=progress;schedule();}
function schedule(){if(!raf&&!document.hidden)raf=requestAnimationFrame(frame);}
function setChapter(s){const c=chapters[s.chapter];stage.dataset.chapter=s.chapter;
 const title=s.chapter===0?'WATERLINE':c.name;$('hero-title').replaceChildren(document.createTextNode(title));const wetTitle=document.createElement('span');wetTitle.className='title-wet';wetTitle.setAttribute('aria-hidden','true');wetTitle.textContent=title;$('hero-title').append(wetTitle);
 if(s.chapter===6){const translation=document.createElement('small');translation.className='title-translation';translation.textContent=c.zh;$('hero-title').append(translation)}
 $('hero-number').innerHTML='<div class="number-dry">'+c.level+'<span>%</span></div><div class="number-wet">'+c.level+'<span>%</span></div>';
 $('statement').innerHTML=c.statement;$('description').textContent=c.description;$('english').innerHTML=c.english;
 $('warning').hidden=s.chapter!==4;$('pressure-note').hidden=s.chapter!==3;
 $('announcement').textContent=c.name+'，'+c.zh;
 lastChapter=s.chapter;}
function frame(t){raf=0;if(document.hidden)return;const dt=lastTime?Math.min((t-lastTime)/1000,.05):0;lastTime=t;let s=resolveState(progress,clock,reduced.matches);if(!s.frozen)clock+=dt;s=resolveState(progress,clock,reduced.matches);if(s.chapter!==lastChapter)setChapter(s);liquid.update(dt,{frozen:s.frozen,energy:s.chapter===3?1.35:s.chapter===5?2:.65});
 const level=s.chapter===6?s.level.toFixed(1):Math.round(s.level),capacity=s.chapter===6?s.capacity.toFixed(1):100-level;$('water-value').innerHTML=level+'<small>%</small>';$('capacity-value').innerHTML=capacity+'<small>%</small>';stage.dataset.level=s.level.toFixed(3);stage.dataset.capacity=s.capacity.toFixed(3);if(s.chapter===3)$('pressure-note').firstChild.textContent=capacity+'%';
 const b={left:W*.05244,right:W*.96382,top:Math.max(90,Math.min(126,H*.13587)),bottom:H*.9163},y=b.bottom-(b.bottom-b.top)*Math.min(s.level,100)/100;
 $('line-label').style.top=y+'px';$('line-label').textContent=(s.chapter===6?'RECEDING / ':s.chapter===4?'THRESHOLD / ':'')+level+'%';stage.style.setProperty('--echo-opacity',(s.breach*.15).toFixed(3));stage.style.setProperty('--echo-x',(-s.breach*W*.15)+'px');stage.style.setProperty('--breach-shift',s.breach*W*.025+'px');stage.style.setProperty('--flow',.55+Math.sin(clock*1.2)*.25);stage.style.setProperty('--case-x',(s.breach*W*.20+Math.sin(clock*.7)*(s.chapter===3?3:1))+'px');stage.style.setProperty('--case-y',s.breach*H*.13+'px');
 const titleTop=H*(s.chapter===0?(W<=800?.34:.32):s.chapter===6?(W<=800?.31:.34):(W<=800?.29:.30));stage.style.setProperty('--title-cut',Math.max(0,y-titleTop)+'px');
 const numberTop=H*(W<=800?.34:H<760?.39:.36),cut=Math.max(0,y-numberTop);stage.style.setProperty('--number-cut',cut+'px');$('refract-scale').setAttribute('scale',s.frozen?'0':String([0,3,5,8,0,23,2][s.chapter]));stage.style.setProperty('--refract-offset',s.frozen?'0px':Math.sin(clock*.8)*[0,1,2,3,0,12,1][s.chapter]+'px');
 if(t-lastPaint>=30||s.frozen||reduced.matches){draw(s,b,y);lastPaint=t;}if(!s.frozen&&!reduced.matches)schedule();}
function drawOverflow(amount, bounds, waterY) {
  const reach = 1 - (1 - amount) ** 3;
  const left = bounds.left * (1 - reach);
  const right = W - (W - bounds.right) * (1 - reach);
  const bottom = bounds.bottom + (H - bounds.bottom) * reach;
  const phase = clock * .64;
  const surface = x => {
    const u = x / W;
    const crest = Math.sin(u * 4.7 - phase) + .26 * Math.sin(u * 8.5 - phase * 1.3);
    return waterY * (1 - reach) + H * reach * (-.048 + .042 * crest);
  };

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left, bottom);
  for (let x = left; x < right; x += 8) ctx.lineTo(x, surface(x));
  ctx.lineTo(right, surface(right));
  ctx.lineTo(right, bottom);
  ctx.closePath();
  ctx.clip();

  // The full reservoir pushes beyond the viewport. Light travels through its depth.
  const body = ctx.createLinearGradient(0, 0, W * .12, H);
  body.addColorStop(0, '#d7ebef');
  body.addColorStop(.40, '#bddbe4');
  body.addColorStop(1, '#82afc6');
  ctx.globalAlpha = reach;
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, W, H);
  const motion = Math.sin(phase);
  for (const [x, y, radius, opacity] of [
    [.21 + .14 * motion, .12 + .16 * Math.cos(phase), .64, .60],
    [.78 + .12 * Math.cos(phase * .8), .63 + .12 * motion, .46, .37]
  ]) {
    ctx.save();
    ctx.translate(W * x, H * y);
    ctx.scale(W * radius, H * radius * .67);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, 'rgba(238,253,250,' + opacity + ')');
    light.addColorStop(1, 'rgba(238,253,250,0)');
    ctx.fillStyle = light;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(left, surface(left));
  for (let x = left + 8; x < right; x += 8) ctx.lineTo(x, surface(x));
  ctx.lineTo(right, surface(right));
  ctx.strokeStyle = 'rgba(62,113,153,.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}
function draw(s,b,y){ctx.fillStyle='#f4f6f5';ctx.fillRect(0,0,W,H);const wet=s.level>.01,amp=s.frozen?0:[0,2.5,3.5,6,0,3,4][s.chapter];
 const wave=x=>s.frozen?0:liquid.sample(x/W)*amp;
 const surface=x=>clamp(y+wave(x),b.top,b.bottom);
 const left=b.left,right=b.right;
 if(wet){ctx.save();ctx.beginPath();ctx.moveTo(left,b.bottom);for(let x=left;x<right;x+=8)ctx.lineTo(x,surface(x));ctx.lineTo(right,surface(right));ctx.lineTo(right,b.bottom);ctx.closePath();ctx.clip();const g=ctx.createLinearGradient(0,b.top,0,b.bottom);g.addColorStop(0,s.chapter===4?'#d1e5ee':'#dcedf0');g.addColorStop(1,s.chapter===4?'#9abbd6':'#aecddb');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.restore();}
 if(s.breach>0) drawOverflow(s.breach,b,y);
 const cell=W>800?64:44;function displace(x,yy){if(yy<surface(x)||!wet)return[x,yy];const depth=clamp((yy-y)/180),a=amp*depth;return[x+Math.sin(yy*.027+clock*.8+x*.005)*a,yy+Math.sin(x*.018+clock*.55)*a*.65];}
 ctx.save();ctx.beginPath();ctx.rect(left,b.top,right-left,b.bottom-b.top);ctx.clip();ctx.lineWidth=.65;ctx.strokeStyle=s.chapter===0?'rgba(48,87,127,.09)':'rgba(48,87,127,.19)';
 for(let x=b.left;x<=b.right;x+=cell){ctx.beginPath();for(let yy=b.top;yy<=b.bottom;yy+=12){const p=displace(x,yy);yy===b.top?ctx.moveTo(...p):ctx.lineTo(...p)}ctx.stroke()}
 for(let yy=b.top;yy<=b.bottom;yy+=cell){ctx.beginPath();for(let x=b.left;x<=b.right;x+=12){const p=displace(x,yy);x===b.left?ctx.moveTo(...p):ctx.lineTo(...p)}ctx.stroke()}ctx.restore();
 ctx.strokeStyle='rgba(30,62,105,.35)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(b.left,b.top);ctx.lineTo(b.left,b.bottom);ctx.lineTo(b.right,b.bottom);ctx.lineTo(b.right,b.top);ctx.lineTo(b.left,b.top);ctx.stroke();
 if(s.residue){[30,50,80,100].forEach((l,i)=>{const yy=b.bottom-(b.bottom-b.top)*l/100;ctx.strokeStyle=`rgba(122,197,222,${(.50+i*.06)*s.residue})`;ctx.lineWidth=i===3?2:1;ctx.beginPath();ctx.moveTo(b.left,yy);for(let x=b.left;x<b.right;x+=12)ctx.lineTo(x,yy+Math.sin(x*.04+i)*1.2);ctx.stroke();ctx.fillStyle=`rgba(43,114,145,${.86*s.residue})`;ctx.font='12px system-ui,sans-serif';ctx.save();ctx.textAlign='right';ctx.fillText(l+'%痕迹',b.right-12,yy-8);ctx.restore()});ctx.fillStyle=`rgba(51,86,114,${.10*s.residue})`;ctx.font=`${W*.065}px Arial`;ctx.fillText('THRESHOLD',W*.48,H*.31);}
 ctx.save();ctx.globalAlpha=1-s.breach;ctx.strokeStyle='#263fd5';ctx.lineWidth=s.chapter===4?2:1.8;ctx.beginPath();for(let x=left;x<=right;x+=5){x===left?ctx.moveTo(x,surface(x)):ctx.lineTo(x,surface(x))}ctx.stroke();ctx.restore();
 ctx.strokeStyle='rgba(30,62,105,.6)';ctx.lineWidth=1;for(let n=0;n<=100;n+=5){const yy=b.bottom-(b.bottom-b.top)*n/100;ctx.beginPath();ctx.moveTo(b.left-(n%10?5:10),yy);ctx.lineTo(b.left,yy);ctx.stroke()}if(s.chapter===4){ctx.fillStyle='#be3034';ctx.fillRect(b.right-52,b.top-1,52,3);}}
addEventListener('scroll',scroll,{passive:true});addEventListener('resize',resize);reduced.addEventListener('change',schedule);document.addEventListener('visibilitychange',()=>{lastTime=0;if(document.hidden){cancelAnimationFrame(raf);raf=0}else schedule()});fetch('database.json').then(r=>r.json()).then(data=>{db=data;lastChapter=-1;schedule()}).catch(()=>{});resize();scroll();



