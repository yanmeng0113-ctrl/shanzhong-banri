// Game UI markup boundary and local diagnostics, without network reporting.
(function(){
 const tags=new Set(['DIV','SPAN','P','SMALL','BR','I','B','STRONG','EM','BUTTON','H4','IMG']);
 const drop=new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','MATH','LINK','TEMPLATE']);
 const named=new Set(['class','id','alt','type','aria-pressed','aria-label','aria-hidden','role']);
 const classes=/^[a-zA-Z0-9_\- ]{0,160}$/;
 function copy(node){
  if(node.nodeType===3)return document.createTextNode(node.nodeValue);
  if(node.nodeType!==1||drop.has(node.tagName))return null;
  if(!tags.has(node.tagName))return document.createTextNode(node.textContent);
  const out=document.createElement(node.tagName);
  for(const {name,value} of node.attributes){
   if((named.has(name)||/^data-[a-z0-9-]{1,28}$/.test(name))&&value.length<160){
    if((name==='class'||name==='id')&&!classes.test(value))continue;
    if(name==='type'&&(node.tagName!=='BUTTON'||value!=='button'))continue;
    out.setAttribute(name,value);
   }else if(name==='src'&&node.tagName==='IMG'&&/^assets\/spr\/[\w-]+\.png$/.test(value))out.src=value;
   else if(name==='style'){
    for(const field of value.split(';')){
     const m=field.trim().match(/^(background(?:-color)?|width|font-size|opacity)\s*:\s*(#[a-f0-9]{3,8}|(?:\d+(?:\.\d+)?|\.\d+)(?:px|%)?|rgba?\([\d.,% ]+\))$/i);
     if(m)out.style.setProperty(m[1].toLowerCase(),m[2]);
    }
   }
  }
  if(node.tagName==='BUTTON')out.type='button';
  for(const child of node.childNodes){const n=copy(child);if(n)out.append(n)}
  return out;
 }
 function setHTML(el,html){
  if(!html){el.replaceChildren();return}
  const template=document.createElement('template');template.innerHTML=html;
  const f=document.createDocumentFragment();
  for(const child of template.content.childNodes){const n=copy(child);if(n)f.append(n)}
  el.replaceChildren(f);
 }
 window.GameHTML={setHTML,into:el=>({set value(html){setHTML(el,html)}})};
 const history=[],name='yunqi_local_errors_v1';
 const safe=val=>String(val||'').match(/^[a-zA-Z0-9_.-]{1,80}$/)?.[0]||'unknown';
 function record(kind,err,source,line){
  if(history.length>=12)return;
  let file='';try{file=new URL(source,location.href).pathname.split('/').pop()}catch{}
  history.push({at:new Date().toISOString(),kind,type:safe(err?.name),file:safe(file),line:Number.isInteger(line)?line:0});
  try{localStorage.setItem(name,JSON.stringify(history))}catch{}
  console.warn('[山中半日] 本地诊断:',history.at(-1));
 }
 window.addEventListener('error',e=>{if(e instanceof ErrorEvent)record('js',e.error,e.filename,e.lineno);else if(e.target?.tagName==='SCRIPT')record('load',null,e.target.src,0)},true);
 window.addEventListener('unhandledrejection',e=>record('async',e.reason,'',0));
})();

