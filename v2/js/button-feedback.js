// 只呈现按压状态。点击、长按、手势识别和键盘激活仍由原控件处理。
(function(){
 const held=new Map(),releaseTimers=new WeakMap();
 const excluded=':disabled,[aria-disabled="true"],[inert],[hidden],.hidden,.ui-underlay';
 const listen=(type,fn)=>window.addEventListener(type,fn,{capture:true,passive:true});
 function clear(control){
  clearTimeout(releaseTimers.get(control));releaseTimers.delete(control);
  control.removeAttribute('data-press');
 }
 function release(key,cancel=false){
  const entry=held.get(key);
  if(!entry)return;
  held.delete(key);
  if(!held.size)watch.disconnect();
  const {control,start}=entry;
  for(const other of held.values())if(other.control===control)return;
  // 极短的触摸也给出可见反馈，绝不延迟 click。
  const remaining=48-(performance.now()-start);
  if(cancel||remaining<=0||!control.isConnected)clear(control);
  else releaseTimers.set(control,setTimeout(()=>clear(control),remaining));
 }
 // 选角、配方和活动菜单会在按键松开前重建。只在按住期间检查失效控件。
 const watch=new MutationObserver(()=>{
  for(const [key,{control}] of held)if(!control.isConnected||control.closest(excluded))release(key,true);
 });
 function press(key,target){
  release(key,true);
  const control=target.closest?.('button,summary,[role="button"]');
  if(!control||control.closest(excluded))return;
  if(!held.size)watch.observe(document.body,{subtree:true,childList:true,attributes:true,
   attributeFilter:['disabled','aria-disabled','inert','hidden','class']});
  clearTimeout(releaseTimers.get(control));releaseTimers.delete(control);
  held.set(key,{control,start:performance.now()});
  control.setAttribute('data-press','');
 }
 function reset(){for(const key of held.keys())release(key,true)}
 listen('pointerdown',e=>{if(e.button===0)press(e.pointerId,e.target)});
 // 触屏会隐式捕获指针，手指滑出时不一定立即发出 pointerout。
 listen('pointermove',e=>{
  const entry=held.get(e.pointerId);
  if(!entry||e.pointerType==='mouse')return;
  const r=entry.control.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom)release(e.pointerId,true);
 });
 listen('pointerup',e=>release(e.pointerId));
 for(const type of ['pointercancel','lostpointercapture'])listen(type,e=>release(e.pointerId,true));
 listen('pointerout',e=>{
  const entry=held.get(e.pointerId);
  if(entry&&!entry.control.contains(e.relatedTarget))release(e.pointerId,true);
 });
 listen('keydown',e=>{
  if((e.key===' '||e.key==='Enter')&&!e.repeat&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey)press(e.key,e.target);
 });
 listen('keyup',e=>release(e.key));
 listen('focusout',e=>{
  for(const [key,{control}] of held)if(typeof key==='string'&&control===e.target)release(key,true);
 });
 listen('blur',e=>{if(e.target===window)reset()});
 listen('pagehide',reset);
 listen('visibilitychange',()=>{if(document.hidden)reset()});
})();
