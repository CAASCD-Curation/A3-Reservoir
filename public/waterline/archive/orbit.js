// Delay capture so that a stationary finger can still activate a case.
export function bindOrbit(host,accept,rotate){
 let gesture=null,blockClick=false;
 host.addEventListener('pointerdown',e=>{
  if(gesture||e.button!==0||!accept(e))return;
  blockClick=false;
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,active:false};
 });
 host.addEventListener('dragstart',e=>{if(gesture)e.preventDefault()});
 host.addEventListener('pointermove',e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
  if(!gesture.active && Math.hypot(dx,dy)<5)return;
  if(!gesture.active){host.setPointerCapture(e.pointerId);gesture.active=true}
  rotate(dx,dy);gesture.x=e.clientX;gesture.y=e.clientY;
 });
 const finish=e=>{
  if(gesture?.id!==e.pointerId)return;
  blockClick=gesture.active;gesture=null;
 };
 for(const event of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(event,finish);
 host.addEventListener('pointerleave',e=>{if(!gesture?.active)finish(e)});
 host.addEventListener('click',e=>{if(blockClick&&e.detail){e.preventDefault();e.stopImmediatePropagation();blockClick=false}},true);
}
