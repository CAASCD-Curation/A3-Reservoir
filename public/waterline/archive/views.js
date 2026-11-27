import {keywordLabels} from './keyword-labels.js';
import {mountCoordinateMap} from './coordinate-map.js';
import {views,keywordIndex,coordinates} from './view-model.js';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
export function createViews({host,card,open,onKeyword,onView}){
 let mode='grid',density=3,cleanup=()=>{};
 const tabs=el('nav',null,'view-tabs');tabs.setAttribute('aria-label','档案阅读方式');
 for(const [id,en,zh]of views){const b=el('button');b.type='button';b.dataset.view=id;const icon=el('i',({grid:'⊞',flow:'≈',layer:'≡',map:'⌖'})[id],'view-icon');icon.setAttribute('aria-hidden','true');b.append(icon,el('span',zh),el('small',en));b.onclick=()=>{mode=id;onView()};tabs.append(b)}host.before(tabs);
 function render(rows,chapter){cleanup();cleanup=()=>{};host.className='archive-view view-'+mode;host.replaceChildren();host.style.setProperty('--columns',density);
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.view===mode));
  if(mode==='grid'){host.classList.add('cards');host.append(...rows.map(card));}
  if(mode==='flow'){
   const groups=keywordIndex(rows),max=groups[0]?.records.length||1;
   const heading=el('header',null,'current-heading');heading.append(el('span','关键词流 / KEYWORD CURRENT'),el('span',groups.length+' 个关键词 / WORDS'));host.append(heading,el('p','按关联案例数排列。词越常见，越大、越靠前；点击查看当前范围内的关联档案。','view-explanation'));
   const bands=el('div',null,'current-bands');let count=-1,band;
   for(const g of groups){if(count!==g.records.length){count=g.records.length;band=el('div',null,'current-band');band.dataset.frequency=count;bands.append(band)}
    const b=el('button',null,'current-word');b.type='button';b.setAttribute('aria-label',g.word+'，'+count+'条关联档案');b.style.setProperty('--word-size',(28+Math.sqrt(count/max)*76)+'px');b.append(el('span',g.word,'current-cn'));const english=keywordLabels[g.word];if(english)b.append(el('span',english,'current-en'));
    const mark=el('span',null,'current-mark');mark.append(el('sup','('+count+')'));const r=g.records.find(r=>r.image);if(r){const im=el('img');im.src=new URL('../'+r.image,import.meta.url);im.alt='';im.loading='lazy';mark.append(im)}b.append(mark);b.onclick=()=>onKeyword(g.word);band.append(b);
   }host.append(bands);if(!groups.length)host.append(el('p','当前筛选范围没有关键词。','view-explanation'));
  }
  if(mode==='layer'){
   host.append(el('p','每条水平带是一种机制。沿横向阅读同组案例，沿纵向比较不同机制。','view-explanation'));
   for(const mechanism of chapter.mechanisms){const rowsInLayer=rows.filter(r=>r.mechanism?.split('｜')[0]===mechanism);if(!rowsInLayer.length)continue;
    const group=el('section',null,'mechanism-band');group.dataset.mechanism=mechanism;
    const caption=el('header',null,'band-caption');const first=rowsInLayer[0];caption.append(el('small',first.stage==='after'?'退水之后':'水位 '+first.stage+'%'),el('h3',first.mechanism.split('｜')[1]?.trim()||mechanism),el('p',mechanism),el('span',rowsInLayer.length+' 条档案'));
    const lane=el('div',null,'mechanism-shelf');lane.tabIndex=0;lane.setAttribute('role','region');lane.setAttribute('aria-label',mechanism+' 档案带，可横向滚动');
    const order=['REAL SYSTEM','TRANSLATION','METAPHOR'];rowsInLayer.sort((a,b)=>order.indexOf(a.nature.split('｜')[0])-order.indexOf(b.nature.split('｜')[0]));
    for(const r of rowsInLayer){const b=card(r);b.classList.add('shelf-case');b.append(el('span',r.nature.split('｜')[1]||r.nature,'shelf-type'));lane.append(b)}
    const controls=el('div',null,'shelf-controls');for(const [label,dir,symbol]of [['向左阅读',-1,'←'],['向右阅读',1,'→']]){const b=el('button',symbol);b.type='button';b.setAttribute('aria-label',mechanism+' '+label);b.onclick=()=>lane.scrollBy({left:dir*lane.clientWidth*.7,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});controls.append(b)}
    group.append(caption,lane,controls);host.append(group);
   }
  }
  if(mode==='map'){cleanup=mountCoordinateMap(host,rows,open);}

 }
 return {render,setDensity(value){density=value;host.style.setProperty('--columns',value)},setMode(value){mode=value},get mode(){return mode}};
}

