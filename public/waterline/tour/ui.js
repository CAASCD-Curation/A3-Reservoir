const zones={A:'0% · 空池',B:'30% · 蓄积',C:'50% · 平衡',D:'80% · 承压',E:'100% · 临界',F:'101% · 越界',G:'退水之后'};
function element(tag,text,className){const node=document.createElement(tag);if(text!=null)node.textContent=text;if(className)node.className=className;return node}
function button(label,action){const b=element('button',label);b.type='button';b.onclick=action;return b}
const split=value=>String(value||'').split(/[|｜／/、，,]/).map(x=>x.trim()).filter(Boolean);
const zh=value=>split(value).at(-1)||'';
function locationOf(f){return zones[f.code[0]]+' · 展具 '+f.code}
function thumb(row){const img=element('img');img.loading='lazy';img.alt='';img.src='../'+(row.thumbnail||row.image);return img}
export function createGallery(exhibits,allocation,onOpen,db){
  const byId=new Map(db.map(row=>[row.id,row])),byCode=new Map(allocation.map(f=>[f.code,f]));
  let lineDrawing=false;
  const placed=new Map(allocation.flatMap(f=>f.ids.map(id=>[id,f])));
  const modal=document.getElementById('modal'),content=document.getElementById('gallery-content'),back=document.getElementById('gallery-back');
  function show(title,parent,label){
    content.replaceChildren();const heading=element('h2',title);heading.id='gallery-title';content.append(heading);
    back.hidden=!parent;back.textContent=label||'';back.onclick=parent||null;
    if(!modal.open){onOpen();modal.showModal()}modal.scrollTop=0;
  }
  function catalog(){
    show('所有展具展示');
    for(const [key,label] of Object.entries(zones)){
      const records=exhibits.filter(r=>r.code.startsWith(key));if(!records.length)continue;
      content.append(element('h3',label));const grid=element('div',null,'gallery-grid');content.append(grid);
      for(const r of records){const b=button('展具 '+r.code,()=>fixture(r.code));b.className='gallery-card';const img=element('img');img.alt='';img.loading='lazy';img.src='fixtures/'+r.code+'-cad.webp';b.prepend(img);if(byCode.get(r.code)?.theme)b.append(element('small',byCode.get(r.code).theme));grid.append(b)}
    }
  }
  function workCard(row,extra){
    const b=button('',()=>item(row.id));b.className='work-card';
    if(row.thumbnail||row.image)b.append(thumb(row));
    const labels=element('span');labels.append(element('small',row.id),element('strong',row.titleZh||row.title));
    if(extra)labels.append(element('small',extra));b.append(labels);return b;
  }
  function fixture(code){
    const f=byCode.get(code);if(!f)return;
    show('展具 '+code,catalog,'所有展具展示');content.append(element('p',[zones[code[0]],f.theme].filter(Boolean).join('　·　')));
    if(code!=='C' && code!=='G'){
      const styles=element('div',null,'model-styles');
      styles.setAttribute('role','group');
      styles.setAttribute('aria-label','展具演示风格');
      const stage=element('div',null,'fixture-stage');
      const poster=element('img',null,'fixture-poster');
      poster.src='fixtures/'+code+'-cad.webp';
      poster.alt='展具 '+code+' 轴测图';
      const status=element('small',null,'fixture-status');
      status.setAttribute('role','status');
      stage.append(poster,status);
      const players=new Map();
      let selection=0,visible=null;
      const color=button('彩色模型',()=>select(false));
      const ink=button('黑白线稿',()=>select(true));
      function player(lines){
        if(players.has(lines))return players.get(lines);
        const video=element('video',null,'fixture-animation');
        video.muted=true;video.loop=true;video.playsInline=true;
        video.preload='auto';video.hidden=true;
        video.setAttribute('aria-label','展具 '+code+' '+(lines?'黑白线稿':'彩色模型')+'搭建演示');
        video.src='fixtures/'+code+(lines?'-ink.mp4':'-color.mp4');
        stage.insertBefore(video,status);players.set(lines,video);
        return video;
      }
      async function select(lines){
        const token=++selection;
        lineDrawing=lines;
        color.setAttribute('aria-pressed',String(!lines));
        ink.setAttribute('aria-pressed',String(lines));
        const video=player(lines);
        for(const other of players.values())if(other!==visible&&other!==video)other.pause();
        const current=()=>selection===token&&stage.isConnected&&modal.open;
        status.textContent='正在载入'+(lines?'黑白线稿':'彩色模型')+'…';
        let next=video;
        try{
          await video.play();
        }catch{
          if(!current())return;
          const gif=element('img',null,'fixture-animation');
          gif.alt=video.getAttribute('aria-label');
          try{
            await new Promise((resolve,reject)=>{
              gif.onload=resolve;gif.onerror=reject;
              gif.src=video.src.replace(/\.mp4$/,'.gif');
            });
          }catch{
            if(current())status.textContent='载入失败，请再点一次重试';
            return;
          }
          if(!current())return;
          stage.insertBefore(gif,status);next=gif;
        }
        if(!current())return;
        if(visible&&visible!==next){
          if(visible instanceof HTMLVideoElement){visible.pause();visible.hidden=true}
          else visible.remove();
        }
        visible=next;next.hidden=false;poster.hidden=true;status.textContent='';
        if(next===video)player(!lines);
      }
      styles.append(color,ink);content.append(styles,stage);select(lineDrawing);
    } else {
      const preview=element('img',null,'gallery-image');preview.src='fixtures/'+code+'-cad.webp';preview.alt='展具 '+code+' 方案图';content.append(preview);
    }
    content.append(element('h3','展品资料 · '+f.ids.length+' 件'));
    const grouped=new Set();
    function section(ids,label){
      const rows=ids.filter(id=>!grouped.has(id)&&byId.has(id));if(!rows.length)return;
      if(label)content.append(element('h4',label));const list=element('div',null,'works-grid');content.append(list);
      for(const id of rows){grouped.add(id);list.append(workCard(byId.get(id)))}
    }
    for(const group of f.groups||[])section(group.ids,group.label);section(f.ids);
  }
  function related(row,fixture){
    const matches=[];const keys=split(row.keywords);
    for(const [id,target] of placed){
      if(id===row.id)continue;const other=byId.get(id);if(!other)continue;
      const common=split(other.keywords).filter(k=>keys.includes(k));
      const group=(fixture.groups||[]).find(g=>g.ids.includes(row.id)&&g.ids.includes(id));
      let reason='',weight=0;
      if([row.id,id].sort().join('+')==='G-11+G-13'){reason='策展资料明确记录：《暗流》在休斯顿蓄水池展出。';weight=100}
      else if(common.length){reason='按数据库关键词关联 · '+common.join('、');weight=60+common.length}
      else if(group){reason='按策展分组关联 · '+group.label;weight=50}
      else if(row.mechanism&&other.mechanism===row.mechanism){reason='按共同动作机制关联 · '+zh(row.mechanism);weight=30}
      else if(target.code===fixture.code&&fixture.theme){reason='按展具主题关联 · '+fixture.theme;weight=20}
      else if(row.nature&&other.nature===row.nature){reason='按共同案例性质关联 · '+zh(row.nature);weight=10}
      if(reason)matches.push({other,target,reason,weight})
    }
    return matches.sort((a,b)=>b.weight-a.weight||a.other.id.localeCompare(b.other.id)).slice(0,2);
  }
  function item(id){
    const row=byId.get(id),f=placed.get(id);if(!row||!f)return;
    show(row.titleZh||row.title,()=>fixture(f.code),'返回展具 '+f.code);
    if(row.titleEn)content.append(element('p',row.titleEn,'work-title-en'));
    content.append(element('p',id+'　·　'+locationOf(f)));
    if(row.image){const figure=element('figure',null,'work-figure'),img=element('img',null,'gallery-image');img.src='../'+row.image;img.alt=row.titleZh||row.title;figure.append(img);
      content.append(figure)}
    content.append(element('p',row.description,'work-summary'));
    const dl=element('dl',null,'work-fields');
    for(const [label,value] of [['主题',f.theme],['动作机制',zh(row.mechanism)],['案例性质',zh(row.nature)],['领域',row.tags],['时间／地点',row.datePlace],['关键词',split(row.keywords).join('、')]])if(value)dl.append(element('dt',label),element('dd',value));content.append(dl);
    const matches=related(row,f);if(matches.length){content.append(element('h3','关联展品'));const list=element('div',null,'works-grid');for(const m of matches)list.append(workCard(m.other,locationOf(m.target)+'　·　'+m.reason));content.append(list)}
  }
  document.getElementById('close').onclick=()=>modal.close();modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});modal.addEventListener('close',()=>{content.replaceChildren()});
  return {catalog,fixture,item};
}
