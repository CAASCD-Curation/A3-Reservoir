export function compactRail(pane, label) {
  const rail=document.createElement('div'), thumb=document.createElement('button');
  rail.className='index-scroll-rail'; thumb.type='button';
  thumb.setAttribute('role','scrollbar'); thumb.setAttribute('aria-label',label);
  thumb.setAttribute('aria-orientation','vertical');thumb.setAttribute('aria-controls',pane.id);
  rail.append(thumb);document.body.append(rail);
  const desktop=matchMedia('(min-width:901px)');
  let drag=null,frame=0;
  function paint(){
    frame=0;
    const rect=pane.getBoundingClientRect(),top=Math.max(0,rect.top)+10,bottom=Math.min(innerHeight,rect.bottom)-10;
    const range=pane.scrollHeight-pane.clientHeight;
    rail.hidden=!desktop.matches||range<2||bottom-top<100||!rect.width;
    if(rail.hidden)return;
    const h=bottom-top, size=Math.min(84,h*.22);
    rail.style.cssText='top:'+top+'px;left:'+(rect.right-12)+'px;height:'+h+'px';
    thumb.style.height=size+'px';thumb.style.top=(h-size)*pane.scrollTop/range+'px';
    thumb.setAttribute('aria-valuenow',Math.round(100*pane.scrollTop/range));
  }
  function refresh(){if(!frame)frame=requestAnimationFrame(paint)}
  function move(y){const rect=rail.getBoundingClientRect();pane.scrollTop=(y-rect.top-drag)/(rect.height-thumb.offsetHeight)*(pane.scrollHeight-pane.clientHeight)}
  rail.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();thumb.focus({preventScroll:true});drag=e.target===thumb?e.clientY-thumb.getBoundingClientRect().top:thumb.offsetHeight/2;rail.setPointerCapture(e.pointerId);move(e.clientY)};
  rail.onpointermove=e=>{if(drag!==null)move(e.clientY)};
  rail.onlostpointercapture=()=>drag=null;
  thumb.onkeydown=e=>{const steps={ArrowDown:38,ArrowUp:-38,PageDown:pane.clientHeight,PageUp:-pane.clientHeight,Home:-pane.scrollHeight,End:pane.scrollHeight};if(e.key in steps){e.preventDefault();pane.scrollTop+=steps[e.key]}};
  pane.classList.add('compact-scroll');
  pane.addEventListener('scroll',refresh,{passive:true});window.addEventListener('scroll',refresh,{passive:true});window.addEventListener('resize',refresh);
  new ResizeObserver(refresh).observe(pane);
  new MutationObserver(refresh).observe(pane,{subtree:true,childList:true,attributes:true});
  refresh();
}
