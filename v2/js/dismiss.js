// Esc 关闭最上层可关闭的弹层。登录、选角不响应；小游戏本身不响应（离开仍须点「离开」并确认）。
// 复用页面上各弹层已有的关闭按钮，保留它们原有的音效、焦点恢复和存档标记。
(function(){
const $=id=>document.getElementById(id);
const shown=id=>{const el=$(id);return !!el&&!el.classList.contains('hidden')};
// 自上而下，对应层叠顺序：离开确认 > 札记／结果／签 > 今日小事 > 操作提示 > 道观引导 > 地图／山中记。
const LAYERS=[
 ['exitConfirm','#exitCancel'],['journal','#journalClose'],['result','#resClose'],['slip','#slipClose'],['qian','#qianClose'],
 ['trip','#tripSkip'],['coach','#coachOk'],['daoGuide','#daoSkip'],['map','[data-close="map"]'],['bag','[data-close="bag"]']
];
function dismiss(){
 if(!window.Game||!window.Game.started||shown('login'))return false;
 const lookLocked=shown('lookPicker');
 for(const [id,selector] of LAYERS){
  if(lookLocked&&id!=='exitConfirm')return false;
  if(!shown(id))continue;
  const button=$(id).querySelector(selector);
  if(button&&!button.disabled){button.click();return true}
 }
 const dialog=window.Dialog;
 if(dialog&&dialog.open&&dialog.canAdvance()){dialog.close();return true}
 return false;
}
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.repeat||e.defaultPrevented)return;
 if(dismiss())e.preventDefault();
});
window.Dismiss={dismiss,LAYERS};
})();
