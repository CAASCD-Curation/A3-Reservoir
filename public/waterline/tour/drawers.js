export function drawerControls(button) {
  const states = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let selected = null, pointer = null, hovered = false;
  let lastVisiblePose=null;
  let checkedAt = -Infinity, visible = new Set();
  button.className = 'basket-action';
  button.onpointerenter = () => { hovered = true; };
  button.onpointerleave = () => { hovered = false; };
  document.getElementById('hall').addEventListener('pointermove', e => {
    pointer = [e.clientX, e.clientY];
  });
  function toggle(id) {
    selected = id;
    const state = states.get(selected) || { amount: 0, target: 0 };
    state.target = 1 - state.target;
    states.set(selected, state);
    button.textContent = state.target ? '推入' : '拉开';
  }
  button.onclick=()=>{if(selected !== null && !button.hidden)toggle(selected)};
  update.toggle=toggle;
  return update;
  function update(drawers, renderer, eye, yaw, pitch, dt, enabled) {
    for (const [id, state] of states) {
      if (!renderer || state.amount === state.target) continue;
      const step = reduced.matches ? 1 : dt * 2.5;
      state.amount += Math.sign(state.target-state.amount)*Math.min(step,Math.abs(state.target-state.amount));
      renderer.drawer(id,state.amount);
    }
    const candidates = [];
    for (const part of enabled && renderer ? drawers : []) {
      const open = states.get(part.id)?.amount || 0;
      const [x,y,z] = part.center.map((p,i) => p+(open+.30)*part.delta[i]-eye[i]-(i===2?1.62:0));
      const range = Math.hypot(x,y,z);
      if (range > (selected===part.id?6:5) || Math.abs(part.center[2]-eye[2])>2.15) continue;
      const forward = x*Math.cos(yaw)+y*Math.sin(yaw);
      const depth = forward*Math.cos(pitch)+z*Math.sin(pitch);
      if (depth < .18) continue;
      const scale = .75*innerHeight/depth;
      const px = innerWidth/2+(x*Math.sin(yaw)-y*Math.cos(yaw))*scale;
      const py = innerHeight/2-(z*Math.cos(pitch)-forward*Math.sin(pitch))*scale;
      if (px<10 || px>innerWidth-10 || py<52 || py>innerHeight-42) continue;
      const distance = Math.hypot(px-(pointer?.[0]??innerWidth/2),py-(pointer?.[1]??innerHeight/2));
      candidates.push({id:part.id,part,px,py,score:distance+range*17-(selected===part.id?16:0)});
    }
    if (!candidates.length) { button.hidden=true; selected=null;visible.clear();checkedAt=-Infinity;return; }
    if (performance.now()-checkedAt>150) {
      const offsets=[[0,0],[0,-10],[0,10],[-9,0],[9,0]];
      const hits=renderer(eye,yaw,candidates.flatMap(v=>offsets.map(([dx,dy])=>[v.px+dx,v.py+dy])));
      visible=new Set(candidates.filter((v,i)=>hits.slice(i*5,i*5+5).some(id=>renderer.basketHit(id,v.part))).map(v=>v.id));
      checkedAt=performance.now();
    }
    const current=candidates.find(v=>v.id===selected);
    const choices=candidates.filter(v=>visible.has(v.id));
    // The moving handle can pass behind its own rim. Keep the active return control on that fixture.
    if(current && visible.has(selected)) lastVisiblePose={id:selected,eye:eye.slice(),yaw};
    const withinReach=lastVisiblePose?.id===selected &&
      Math.hypot(...eye.map((v,i)=>v-lastVisiblePose.eye[i]))<.75 &&
      Math.cos(yaw-lastVisiblePose.yaw)>.85;
    const pinned=current && (hovered || states.get(selected)?.target) &&
      (withinReach || visible.has(selected) || choices.some(v=>v.part.code===current.part.code));
    const next=pinned?current:choices.sort((a,b)=>a.score-b.score)[0];
    if (!next){button.hidden=true;return;}
    selected=next.id;button.hidden=false;
    button.style.left=Math.max(34,Math.min(innerWidth-34,next.px))+'px';
    button.style.top=Math.max(67,Math.min(innerHeight-56,next.py-10))+'px';
    button.textContent=states.get(selected)?.target?'推入':'拉开';
    button.setAttribute('aria-label',button.textContent+'网篮');
  };
}
