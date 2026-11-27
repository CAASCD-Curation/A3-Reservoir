export function outsideClose(dialog){
 let startedOutside=false;
 function outside(e){const r=dialog.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom}
 dialog.addEventListener('pointerdown',e=>startedOutside=outside(e));
 dialog.addEventListener('click',e=>{if(startedOutside&&outside(e))dialog.close();startedOutside=false});
}
export function extraNav(nav){
 for(const [label,path] of [['策展手记','../about/'],['走进展厅','../tour/index.html'],['展览周边','../objects/']]){
  const link=document.createElement('a');link.textContent=label;link.href=new URL(path,import.meta.url);nav.append(link);
 }
}