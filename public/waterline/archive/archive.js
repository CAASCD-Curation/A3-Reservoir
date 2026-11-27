import {compactRail} from './compact-rail.js';
import {extraNav,outsideClose} from './navigation.js';
import {createViews} from './views.js';
import {keywordIndex,keywords} from './view-model.js';
import {chapters} from '../chapters.js';
import {createField} from './field.js';
import {coordinateLabel} from './spatial-model.js';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search),inline=!!$('journey');
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
let data=[],stage=chapters.some(c=>c.id===params.get('stage'))?params.get('stage'):'0',scope=params.get('stage')||'all',mechanism=params.get('mechanism')||'',selected=[],opened=null,keyword='',mode=params.get('view')==='index'?'index':'field',field=null,returnY=0,detailTimer=0;
const archive=$('archive')||document.body,indexLayout=document.querySelector('.archive-layout'),indexHeader=document.querySelector('.archive-header'),filterHome=document.querySelector('.archive-content'),filters=document.querySelector('.archive-tools');
archive.classList.add('spatial-archive');
const backToTop=el('button','↑　回到顶部','archive-back-top');
backToTop.type='button';
backToTop.hidden=true;
indexLayout.append(backToTop);
function updateBackToTop(){
  backToTop.hidden=indexLayout.hidden || indexHeader.getBoundingClientRect().bottom > -160;
}
window.addEventListener('scroll',updateBackToTop,{passive:true});
window.addEventListener('resize',updateBackToTop);
backToTop.onclick=()=>{
  const title=$('archive-title');
  title.tabIndex=-1;
  title.focus({preventScroll:true});
  indexHeader.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
};
const selector=el('select');selector.id='mechanism-filter';selector.setAttribute('aria-label','动作机制');selector.append(new Option('全部动作机制',''));filters.insertBefore(selector,$('nature'));selector.value=mechanism;
const projections=el('nav',null,'index-projections');projections.setAttribute('aria-label','数据库投影');for(const [id,text]of [['field','空间坐标'],['index','展品图录']]){const b=el('button',text);b.type='button';b.setAttribute('aria-pressed',String(id==='index'));b.onclick=()=>setMode(id);projections.append(b)}extraNav(projections);indexHeader.append(projections);
const chip=el('button',null,'active-keyword');chip.id='active-keyword';chip.type='button';chip.hidden=true;chip.setAttribute('aria-label','清除关键词筛选');chip.onclick=()=>{keyword='';render()};filters.append(chip);
const sidebar=document.querySelector('.archive-sidebar');sidebar.append($('archive-mechanisms'));const dredge=el('section',null,'dredge');dredge.innerHTML='<p class="sidebar-label">打捞 / DREDGE</p><p>从一个词，进入另一种关系。</p><div id="dredge-words"></div>';sidebar.append(dredge);
const controls=el('aside',null,'archive-controls');controls.innerHTML='<section class="density-control"><label for="grid-density">阅读密度 / DENSITY</label><div class="density-value"><output id="density-value">03</output><span>桌面列数</span></div><input type="range" id="grid-density" min="2" max="5" step="1" value="3"><div class="density-labels"><span>疏 / LOW</span><span>密 / HIGH</span></div><div id="density-preview" aria-hidden="true"></div></section><section class="archive-state"><p class="sidebar-label">平面索引 / PROJECTION</p><p>相同的坐标，另一种阅读方式。</p><p>X / 动作机制<br>Y / 案例性质<br>Z / 水位阶段</p><p>时间痕迹 / AFTER WATER</p></section>';indexLayout.append(controls);sidebar.id='index-sections';controls.id='index-settings';compactRail(sidebar,'展览索引滚动');compactRail(controls,'阅读设置滚动');
const summary=el('section',null,'archive-summary'),inspector=el('section',null,'archive-inspector');controls.querySelector('.archive-state').before(summary,inspector);
function inspectCase(r){inspector.replaceChildren(el('h3','案例坐标 / CASE COORDINATE'));if(!r)return;inspector.append(el('p',r.id+' / '+r.title,'inspector-title'),el('p',(r.stage==='after'?'TIME / AFTER WATER':'Z / '+r.stage+'%')+' · X / '+r.mechanism.split('｜')[0]+' · Y / '+r.nature.split('｜')[0],'inspector-coordinate'),el('p',r.tags,'inspector-domain'));}
function summarize(){summary.replaceChildren(el('h3','当前范围 / IN THIS VIEW'));const n=el('p',String(selected.length).padStart(2,'0'),'summary-total');n.append(el('small','/ '+data.length+' 条档案'));summary.append(n);for(const [type,label]of [['REAL SYSTEM','真实系统'],['TRANSLATION','转译实践'],['METAPHOR','观念延伸']]){const count=selected.filter(r=>r.nature.startsWith(type)).length;const b=el('button',label,'summary-type');b.type='button';b.append(el('span',String(count)));const bar=el('i');bar.style.width=(count/Math.max(1,selected.length)*100)+'%';b.append(bar);b.setAttribute('aria-label',label+'，'+count+'条，点击筛选');b.onclick=()=>{$('nature').value=$('nature').value===type?'':type;render()};summary.append(b);}inspectCase(null);}
const reader=createViews({host:$('cards'),card,open:detail,onKeyword:chooseKeyword,onView:render});
function updateURL(){const p=new URLSearchParams({view:mode});if(mode==='field'||scope!=='all')p.set('stage',mode==='field'?stage:scope);if(mechanism)p.set('mechanism',mechanism);if(opened)p.set('case',opened);if(!inline||location.hash==='#archive')history.replaceState(null,'','?'+p+(inline?'#archive':''));}
function filteredRows(){const q=$('search').value.trim().toLocaleLowerCase(),nature=$('nature').value,domain=$('domain').value;return data.filter(r=>(!mechanism||r.mechanism?.split('｜')[0]===mechanism)&&(!nature||r.nature?.startsWith(nature))&&(!domain||r.tags?.split(/[／/、]/).includes(domain))&&(!keyword||keywords(r).includes(keyword))&&(!q||[r.title,r.titleEn,r.titleZh,r.description,r.keywords,r.datePlace,r.id].join(' ').toLocaleLowerCase().includes(q)));}
function hasFilters(){return !!(mechanism||keyword||$('search').value||$('nature').value||$('domain').value)}
function render(){const all=filteredRows();selected=mode==='field'?all:all.filter(r=>scope==='all'||r.stage===scope);field?.setMatches(all.map(r=>r.id),hasFilters());selector.value=mechanism;chip.hidden=!keyword;chip.textContent=keyword+' ×';
 if(mode==='index'){
 controls.querySelector('.density-control').hidden=reader.mode!=='grid';controls.querySelector('.archive-state .sidebar-label').textContent=reader.mode==='map'?'三维坐标 / PROJECTION':'平面索引 / PROJECTION';
 const chapter=chapters.find(c=>c.id===scope)||chapters.find(c=>c.id===stage)||chapters[0];
 $('archive-stages').replaceChildren(...[{id:'all',name:'ALL POSITIONS',zh:'全部坐标'},...chapters].map(c=>{const b=el('button',null,'stage-link');b.type='button';b.setAttribute('aria-label',c.name+' '+c.zh);if(c.id===scope)b.setAttribute('aria-current','page');const tile=el('span',null,'stage-tile');tile.setAttribute('aria-hidden','true');tile.style.setProperty('--tile-level',(c.level||0)+'%');if(c.id==='after')tile.classList.add('tile-after');tile.append(el('strong',c.id==='after'?'AW':c.id==='all'?'XYZ':c.id.padStart(2,'0')));const span=el('span',c.zh);span.append(el('small',c.name));b.append(tile,span);b.onclick=()=>{scope=c.id;render()};return b}));
 $('archive-title').textContent=scope==='all'?'WATERLINE INDEX':chapter.name;if(scope==='all')$('archive-title').append(el('small','水位线索引','index-translation'));$('archive-coordinate').hidden=scope==='all';$('archive-subtitle').textContent=scope==='all'?'每一条内容，都在蓄水池中占据一个位置。':chapter.description;$('archive-coordinate').textContent=scope==='all'?'':scope==='after'?'TIME / AFTER WATER':'Z / '+scope+' · '+chapter.zh;
 $('archive-mechanisms').replaceChildren(...['',...(scope==='all'?[]:chapter.mechanisms)].map(m=>{const b=el('button',m||'全部机制');b.type='button';b.setAttribute('aria-pressed',String(mechanism===m));b.onclick=()=>{mechanism=m;render()};return b}));
 $('case-count').replaceChildren(document.createTextNode(String(selected.length).padStart(2,'0')),el('small','条档案 / '+data.length+' 总计'));
 reader.render(selected,scope==='all'?{mechanisms:[...new Set(selected.map(r=>r.mechanism.split('｜')[0]))]}:chapter);
 if(scope==='all'&&reader.mode==='grid'){$('cards').className='index-slices';$('cards').replaceChildren(...chapters.map(c=>{const group=el('section',null,'index-slice');group.dataset.stage=c.id;group.style.setProperty('--slice-level',c.level+'%');const heading=el('h3',(c.id==='after'?'TIME':c.id+'%')+' / '+c.name);heading.append(el('small',c.zh+' · '+selected.filter(r=>r.stage===c.id).length));group.append(heading);const grid=el('div',null,'slice-records');grid.append(...selected.filter(r=>r.stage===c.id).map(card));group.append(grid);return group}).filter(s=>s.querySelector('.case-card')));}
 $('empty-results').hidden=selected.length>0;summarize();
 $('dredge-words').replaceChildren(...keywordIndex(selected).slice(0,15).map(g=>{const b=el('button',g.word);b.type='button';b.onclick=()=>chooseKeyword(g.word);return b}));
 }updateURL();}
function card(r){const b=el('button',null,'case-card');b.type='button';b.setAttribute('aria-label','阅读 '+r.title);const item=field?.getItem(r.id);b.title=item?coordinateLabel(item):r.id;const f=el('div',null,'card-image');if(r.image){const im=el('img');im.src=new URL('../'+r.image,import.meta.url);im.alt=r.title;im.loading='lazy';im.width=400;im.height=260;f.append(im)}else f.textContent=r.imageStatus||'图像待补充';const m=el('div',null,'case-meta');m.append(el('span',r.id),el('span',r.stage==='after'?'退水痕迹':'水位 '+r.stage+'%'));b.append(f,m,el('h3',r.titleZh),el('small',r.titleEn,'case-en'),el('p',zh(r.mechanism)+' / '+zh(r.nature)),el('p',r.tags));b.onpointerenter=b.onfocus=()=>inspectCase(r);b.onpointerleave=b.onblur=()=>inspectCase(null);b.onclick=()=>detail(r.id);return b;}
function chooseKeyword(word){keyword=word;reader.setMode('grid');render();chip.focus({preventScroll:true});}
function setMode(value,{initial=false}={}){if(!initial&&mode===value)return;const previous=mode;mode=value;archive.dataset.mode=mode;indexLayout.hidden=mode==='field';indexHeader.hidden=mode==='field';updateBackToTop();if(field){if(mode==='index'){field.setMode('index');document.documentElement.style.setProperty('--intro-retreat','1');filterHome.insertBefore(filters,document.querySelector('.view-tabs'));}else field.setMode('field');}render();if(!initial){const top=archive.getBoundingClientRect().top+scrollY;if(mode==='index')scrollTo({top,behavior:'instant'});else field.go(stage,true);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)(mode==='index'?indexLayout:document.querySelector('.field-viewport')).animate([{opacity:.65,transform:mode==='index'?'translateY(12px)':'perspective(1200px) rotateX(-4deg)'},{opacity:1,transform:'none'}],{duration:400,easing:'cubic-bezier(.2,.7,.2,1)'});}}
function density(){const value=Number($('grid-density').value);reader.setDensity(value);archive.style.setProperty('--index-columns',value);$('density-value').textContent=String(value).padStart(2,'0');$('density-preview').style.gridTemplateColumns='repeat('+value+',minmax(0,1fr))';$('density-preview').replaceChildren(...Array.from({length:value*2},()=>el('i')));} const slider=$('grid-density');
slider.oninput=density;
function dragDensity(e){
 const box=slider.getBoundingClientRect(),radius=8;
 const fraction=Math.max(0,Math.min(1,(e.clientX-box.left-radius)/Math.max(1,box.width-2*radius)));
 const value=String(Math.round(+slider.min+fraction*(slider.max-slider.min)));
 if(slider.value!==value){slider.value=value;density()}
}
slider.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();slider.focus({preventScroll:true});slider.setPointerCapture(e.pointerId);dragDensity(e)};
slider.onpointermove=e=>{if(slider.hasPointerCapture(e.pointerId))dragDensity(e)};
slider.onpointerup=e=>{if(slider.hasPointerCapture(e.pointerId)){dragDensity(e);slider.releasePointerCapture(e.pointerId)}};
density();
const zh=value=>value.split('｜').at(-1);
outsideClose($('detail'));
function detail(id){const r=data.find(x=>x.id===id),item=field?.getItem(id);if(!r||!item)return;if(!opened)returnY=scrollY;opened=id;if(mode==='field'){if(field.stage!==r.stage)field.go(r.stage,true);field.focus(id);}$('detail').dataset.stage=r.stage;$('detail').style.setProperty('--detail-level',(item.coord.z??item.traceAnchor)+'%');
 const im=$('detail-image');im.replaceChildren();if(r.image){const img=el('img');img.src=new URL('../'+r.image,import.meta.url);img.alt=r.title;im.append(img)}else im.textContent=r.imageStatus||'图像待补充';$('detail-title').replaceChildren(document.createTextNode(r.titleZh),el('small',r.titleEn,'case-en'));$('detail-meta').textContent=[item.chapter.zh,zh(r.mechanism),zh(r.nature)].join(' · ');$('detail-description').textContent=r.description;$('detail-fields').replaceChildren(...[['水位阶段',r.stage==='after'?'退水之后':r.stage+'% '+item.chapter.zh],['动作机制',zh(r.mechanism)],['案例性质',zh(r.nature)],['领域',r.tags],['时间 / 地点',r.datePlace],['关键词',r.keywords]].flatMap(([k,v])=>[el('dt',k),el('dd',v||'未注明')]));clearTimeout(detailTimer);if(!$('detail').open){detailTimer=setTimeout(()=>{$('detail').showModal();$('detail').scrollTop=0;},mode==='field'&&!matchMedia('(prefers-reduced-motion: reduce)').matches?180:0);}updateURL();}
$('detail-close').onclick=()=>$('detail').close();$('detail').addEventListener('close',()=>{opened=null;field?.focus(null);if(mode==='field')scrollTo({top:returnY,behavior:'instant'});updateURL()});
for(const [id,dir]of [['previous-case',-1],['next-case',1]])$(id).onclick=()=>{if(!selected.length)return;const i=selected.findIndex(r=>r.id===opened);detail(selected[(i+dir+selected.length)%selected.length].id)};
for(const id of ['search','nature','domain','mechanism-filter'])$(id).addEventListener(id==='search'?'input':'change',()=>{mechanism=selector.value;render()});
$('reset-filters').onclick=()=>{mechanism='';keyword='';$('search').value='';$('nature').value='';$('domain').value='';render()};
fetch(new URL('../database.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Database unavailable');return r.json()}).then(rows=>{data=rows;const labels=new Map(rows.map(r=>r.mechanism.split('｜')).reverse());for(const c of chapters)for(const m of c.mechanisms){selector.append(new Option((c.id==='after'?'退水之后':c.id+'%')+' / '+labels.get(m),m))}selector.value=mechanism;[...new Set(rows.flatMap(r=>(r.tags||'').split(/[／/、]/)))].filter(Boolean).sort().forEach(t=>$('domain').append(new Option(t,t)));field=createField({archive,rows,onStage:id=>{stage=id;if(field)render()},onOpen:detail,onMode:setMode,filters});setMode(mode,{initial:true});if(params.has('stage')&&mode==='field')requestAnimationFrame(()=>field.go(params.get('stage'),true));const requested=params.get('case');if(requested)detail(requested);}).catch(error=>{console.error(error);indexLayout.hidden=false;indexHeader.hidden=false;$('cards').textContent='档案暂时未能载入，请刷新重试。'});
document.addEventListener('waterline:filter',e=>{stage=e.detail.stage;scope=stage;mechanism=e.detail.mechanism;keyword='';$('search').value='';$('nature').value='';$('domain').value='';setMode('index');render();});
