// One local ledger; each inventory change and its matching count are written together.
const Prayer=(()=>{
 const key='prayer_v1', kinds={plain:'素纸',pine:'纸钱',cloud:'元宝'};
 const limits={pine:2,cloud:1}, rel={self:'自己',family:'家人',friend:'朋友',other:'其他'};
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const norm=s=>String(s??'').normalize('NFC').trim().replace(/\s+/gu,' ');
 const count=n=>Number.isSafeInteger(n)&&n>=0;
 const validName=n=>typeof n==='string'&&n===norm(n)&&[...n].length>=1&&[...n].length<=24&&!/[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(n);
 const blank=()=>({v:1,seq:0,people:[],daily:{date:'',pine:0,cloud:0}});
 const person=p=>p&&Number.isSafeInteger(p.id)&&p.id>0&&validName(p.name)&&own(rel,p.relation)&&count(p.hits)&&count(p.papers)&&count(p.candles);
 function read(){
  const r=Store.read(key), x=r.ok&&(r.found?r.value:blank());
  if(!x||x.v!==1||!count(x.seq)||!Array.isArray(x.people)||x.people.length>60||!x.people.every(p=>person(p)&&p.id<=x.seq)||new Set(x.people.map(p=>p.id)).size!==x.people.length||!x.daily||typeof x.daily.date!=='string'||!count(x.daily.pine)||!count(x.daily.cloud))return null;
  return {...x,people:x.people.map(p=>({...p})),daily:{...x.daily}};
 }
 function left(x=read()){
  if(!x)return null;const date=Tasks.today(), d=x.daily.date===date?x.daily:{pine:0,cloud:0};
  return {plain:Infinity,pine:Math.max(0,limits.pine-d.pine),cloud:Math.max(0,limits.cloud-d.cloud)};
 }
 function list(){return read()?.people??null}
 function choose(raw,relation){
  if(!own(rel,relation))return {ok:false,reason:'请选择与祈福对象的关系。'};
  const name=norm(raw);if(!validName(name))return {ok:false,reason:'请输入 1–24 个字符，可以用昵称。'};
  const x=read();if(!x)return {ok:false,reason:'祈福记录暂不可读。'};
  const found=x.people.find(p=>p.name===name&&p.relation===relation);if(found)return {ok:true,p:found};
  if(x.people.length>=60||!count(x.seq+1))return {ok:false,reason:'本机最多保存 60 位祈福对象。'};
  const p={id:++x.seq,name,relation,hits:0,papers:0,candles:0};x.people.push(p);
  return Store.set(key,x)===true?{ok:true,p}:{ok:false,reason:'无法保存祈福对象，请重试。'};
 }
 function record(id,action,kind){
  const x=read(),p=x?.people.find(q=>q.id===id);
  if(!p||!['hits','candles','papers'].includes(action)||!count(p[action]+1))return {ok:false,reason:'祈福记录暂不可写，请重试。'};
  if(action==='papers'){
   if(!own(kinds,kind))return {ok:false,reason:'请先选纸。'};
   const date=Tasks.today();
   if(x.daily.date>date)return {ok:false,reason:'日期发生变动，请重新进入活动。'};
   if(x.daily.date!==date)x.daily={date,pine:0,cloud:0};
   if(kind!=='plain'){if(!left(x)[kind])return {ok:false,reason:'这种纸今日已用完，仍可免费使用素纸。'};x.daily[kind]++}
  }
  p[action]++;
  return Store.set(key,x)===true?{ok:true,p}:{ok:false,reason:'未能保存，本次未计数、未扣道具，请重试。'};
 }
 return {list,left,choose,record,kinds,rel};
})();
const PrayerPanel=(()=>{
 const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
 function open({paper=false,active=()=>true,onSelection=()=>{},onCandle=()=>{},onPaper=()=>{},extras=[],stageAnchor=null}={}){
  const root=make('section','','prayer-panel'+(paper?' paper-prayer':''));root.setAttribute('aria-label',paper?'祈愿亭':'佛堂祈福');
  const form=make('form','','prayer-form'), title=make('label',paper?'这盏烛为谁而点？':'为谁祈福？');
  const name=make('input');name.placeholder='名字或称呼';name.maxLength=48;name.setAttribute('aria-describedby','prayerNameError');form.noValidate=true;name.autocomplete='off';title.append(name);
  const relation=make('select');relation.setAttribute('aria-label','与祈福对象的关系');
  Object.entries(Prayer.rel).forEach(([k,v])=>{const o=make('option',v);o.value=k;relation.append(o)});relation.value='family';
  const submit=make('button','确认对象');submit.type='submit';form.append(title,relation,submit);
  const err=make('p','','prayer-error');err.id='prayerNameError';err.hidden=true;err.setAttribute('role','status');
  const recent=make('select');recent.setAttribute('aria-label','选择已有祈福对象');form.append(recent);
  const status=make('p','','prayer-status');status.setAttribute('role','status');
  const panel=make('div','','prayer-actions'), current=make('p','','prayer-current');
  const btn=(text,handler)=>{const b=make('button',text);b.type='button';b.onclick=handler;return b};
  const candle=btn('点一盏烛',()=>{if(!canAct()||lit)return;const r=Prayer.record(id,'candles');if(!r.ok){tell(r.reason);return}
   const focused=document.activeElement===candle;
   lit=true;Sfx.soft?.();onCandle(true);draw();tell(paper?'点一下或上滑，送出这张纸。':'烛火已点亮。');
   if(paper&&focused)burn.focus({preventScroll:true})});
  const edit=btn('换一位',()=>{if(!active()||busy)return;set(null);name.focus()});
  const secondary=make('div','','prayer-secondary'),more=extras.map(({label,run,show})=>{const b=btn(label,()=>{if(active()&&!disposed&&!busy)run()});secondary.append(b);return {b,show}});
  const ledger=make('details','','prayer-ledger'), sum=make('summary','本机祈福记录'), list=make('ul');ledger.append(sum,list);
  const types=make('div','','prayer-papers');types.setAttribute('role','group');types.setAttribute('aria-label','选择纸张');
  const cards=Object.entries(Prayer.kinds).map(([k,label])=>{const b=btn('',()=>{if(!active()||disposed||busy)return;kind=k;draw();if(paper&&lit)tell('点一下或上滑，送出这张纸。')});b.className='prayer-paper';b.dataset.kind=k;b.setAttribute('aria-pressed','false');const icon=make('span','','prayer-paper-icon'),body=make('span','','prayer-paper-caption'),n=make('strong',label),qty=make('small');icon.setAttribute('aria-hidden','true');icon.append(make('i'),make('i'),make('i'));body.append(n,qty);b.append(icon,body);types.append(b);return {k,b,qty}});
  const fire=make('div','','prayer-fire');fire.setAttribute('aria-hidden','true');fire.append(make('span','','prayer-brazier'),make('span','','prayer-flame'),make('span','','prayer-embers'),make('span','','prayer-token'));
  const hearth=make('div','','prayer-hearth prayer-stage-hearth');hearth.setAttribute('aria-hidden','true');hearth.append(make('span','','prayer-stage-candle'),fire);
  const burn=btn('',()=>send());burn.className='prayer-sheet-control';burn.setAttribute('aria-label','向上滑入炉 · 或点此送纸');
  const sheetArt=make('span','','prayer-paper-icon'),sheetGuide=make('span','','prayer-sheet-guide');sheetArt.setAttribute('aria-hidden','true');sheetArt.append(make('i'),make('i'),make('i'));burn.append(sheetArt,sheetGuide);
  sheetGuide.id='prayerSheetGuide';burn.setAttribute('aria-describedby',sheetGuide.id);
  let id=null,lit=false,busy=false,gesture=null,suppress=false,timer=null,disposed=false,kind='plain',burnAt=0,burnRemaining=0,receipt=null,quietTimer=null;
  const canAct=()=>!disposed&&id!==null&&active()&&!ledger.open;
  function disarm(){gesture=null}
 function finishPaper(){
  const sent=receipt,offering=Prayer.kinds[sent?.kind||kind];timer=null;burnRemaining=0;busy=false;
  fire.classList.remove('offered');draw();const text=paper&&sent?'已为'+sent.name+'送出'+(sent.kind==='cloud'?'一个':'一张')+offering+'，'+offering+'已化作余烬。':offering+'已化作余烬。';tell(text);
  if(paper){clearTimeout(quietTimer);quietTimer=setTimeout(()=>{if(!disposed&&!busy&&status.textContent===text)tell('')},6500)}
 }
 function armPaper(ms){burnRemaining=ms;burnAt=performance.now();timer=setTimeout(finishPaper,ms)}
 function onVisibility(){disarm();if(!busy)return;if(document.hidden&&timer!==null){clearTimeout(timer);timer=null;burnRemaining=Math.max(0,burnRemaining-(performance.now()-burnAt))}else if(!document.hidden&&timer===null)armPaper(burnRemaining)}
 window.addEventListener('blur',disarm);document.addEventListener('visibilitychange',onVisibility);
 function tell(t){clearTimeout(quietTimer);status.textContent=t;status.title=t}
  function row(p){return '木鱼 '+p.hits+' 下 · 送纸 '+p.papers+' 张'}
  function nameError(t=''){err.hidden=!t;err.textContent=t;name.setAttribute('aria-invalid',String(!!t))}
  function empty(){return !name.value.trim()}
  function syncSubmit(){submit.disabled=empty()}
  name.addEventListener('input',()=>{syncSubmit();if(name.value.trim())nameError()});
  name.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229&&empty()){e.preventDefault();nameError('请先写下名字或称呼。')}});
  function draw(){
   syncSubmit();
   const people=Prayer.list();
   const p=people?.find(x=>x.id===id);
   form.hidden=!!p;panel.hidden=!p;
   if(!p){const greeting=make('option','选一位已有对象');greeting.value='';recent.replaceChildren(greeting);for(const q of people||[]){const o=make('option',q.name+'（'+Prayer.rel[q.relation]+'）');o.value=String(q.id);recent.append(o)}recent.hidden=!(people?.length)}
   if(p)current.textContent=paper?'为 '+p.name+'（'+Prayer.rel[p.relation]+'）祈愿':'为 '+p.name+'（'+Prayer.rel[p.relation]+'）祈福 · '+row(p);
   const reading=!!ledger.open;
   candle.disabled=lit||reading;candle.textContent=lit?(paper?'烛火亮着':'烛火已点亮'):reading?'收起记录后点烛':'点一盏烛';root.classList.toggle('prayer-lit',lit);if(paper)hearth.classList.toggle('prayer-lit',lit);
   if(paper){
    const left=Prayer.left();if(!busy&&!left?.[kind])kind='plain';
    cards.forEach(({k,b,qty})=>{b.disabled=busy||reading||k!=='plain'&&!left?.[k];b.setAttribute('aria-pressed',String(k===kind));qty.textContent=k==='plain'?'不限量':(left?.[k]?'剩 '+left[k]+(k==='cloud'?' 件':' 张'):'今日用尽')});
    burn.disabled=!lit||busy||reading;burn.dataset.kind=kind;burn.classList.toggle('is-sending',busy);
    sheetGuide.textContent=busy?'入炉中':reading?'请收起记录':lit?'送纸':'点烛后送纸';
    edit.disabled=busy;
   }
   for(const {b,show} of more){b.hidden=!!show&&!show();b.disabled=busy}
   secondary.hidden=!more.some(({b})=>!b.hidden);
   if(ledger.open){list.replaceChildren();if(people?.length)for(const q of people)list.append(make('li',q.name+'（'+Prayer.rel[q.relation]+'）：'+row(q)+' · 点烛 '+q.candles+' 盏'));else list.append(make('li',people?'暂无记录':'记录暂不可读'))}
  }
  function set(next){nameError();ledger.open=false;clearTimeout(timer);clearTimeout(quietTimer);receipt=null;timer=null;id=next;lit=false;busy=false;gesture=null;suppress=false;fire.classList.remove('offered');onSelection(id);onCandle(false);draw();tell(next?(paper?'为'+(Prayer.list()?.find(p=>p.id===next)?.name||'这位对象')+'点一盏烛。':'可先点一盏烛，再轻敲木鱼。'):paper?'':'使用称呼即可，记录只在当前浏览器。')}
  function send(sheet=kind,from=null){if(suppress||busy||!lit||!canAct())return;const r=Prayer.record(id,'papers',sheet);if(!r.ok){tell(r.reason);draw();return}
   kind=sheet;busy=true;receipt={name:r.p.name,kind:sheet};fire.dataset.kind=sheet;
   const f=fire.getBoundingClientRect?.(),c=sheetArt.getBoundingClientRect?.();
   if(f&&c){const x=from?.x??c.left+c.width/2,y=from?.y??c.top+c.height/2;fire.style.setProperty('--paper-start-x',(x-f.left-f.width/2)+'px');fire.style.setProperty('--paper-start-y',Math.max(0,y-f.top-21)+'px');fire.style.setProperty('--paper-start-scale',Math.max(1,c.height/24).toFixed(2))}
   fire.classList.add('offered');onPaper();Sfx.soft?.();draw();tell('正在为'+r.p.name+'焚化'+Prayer.kinds[sheet]+'…');armPaper(2800);
  }
  form.onsubmit=e=>{e.preventDefault();if(!active()||disposed)return;if(empty()){nameError('请先写下名字或称呼。');return}const r=Prayer.choose(name.value,relation.value);if(!r.ok){tell(r.reason);return}set(r.p.id);candle.focus()};
  recent.onchange=()=>{if(!active()||disposed)return;const p=Prayer.list()?.find(x=>String(x.id)===recent.value);if(p){name.value=p.name;relation.value=p.relation;set(p.id);candle.focus()}};
  ledger.ontoggle=()=>{
   if(disposed)return;
   draw();
   // 只在展开时滚动祈福面板。计数刷新不能打断用户翻阅后面的记录。
   if(!ledger.open||!list.firstElementChild)return;
   const first=list.firstElementChild.getBoundingClientRect();
   const top=root.getBoundingClientRect().top+root.clientTop,bottom=top+root.clientHeight;
   if(first.top<top)root.scrollTop+=first.top-top;
   else if(first.bottom>bottom)root.scrollTop+=Math.min(first.top-top,Math.ceil(first.bottom-bottom)+8);
  };
  if(paper){
   const swipe=(target,chosen)=>{target.onpointerdown=e=>{if(!lit||!canAct()||!e.isPrimary||e.button!==0)return;gesture={id:e.pointerId,y:e.clientY,x:e.clientX};target.setPointerCapture?.(e.pointerId)};
    target.onpointercancel=disarm;target.onlostpointercapture=disarm;target.onpointerup=e=>{const g=gesture;gesture=null;if(!g||g.id!==e.pointerId||Math.hypot(g.x-e.clientX,g.y-e.clientY)<20)return;
     if(g.y-e.clientY>=36&&Math.abs(g.x-e.clientX)<96)send(chosen(),{x:e.clientX,y:e.clientY});
     suppress=true;setTimeout(()=>{suppress=false},0)};};
   swipe(burn,()=>kind);
   burn.onclick=()=>send();
  }
  panel.append(current,candle,edit);if(paper)panel.append(burn,types);
  const tail=make('div','','prayer-tail');tail.append(secondary,ledger);root.append(form,err,panel,status,tail);const host=document.getElementById('mg');host.append(root);
  // iOS can shrink only the visual viewport while its keyboard covers the layout viewport.
  const viewport=window.visualViewport;
  function fitKeyboard(){
   if(!viewport)return;
   const inset=viewport.scale===1?Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop):0;
   host.style.setProperty('--keyboard-inset',inset+'px');
  }
  viewport?.addEventListener('resize',fitKeyboard);viewport?.addEventListener('scroll',fitKeyboard);fitKeyboard();
  let resize=null;
  const align=()=>{const card=root.getBoundingClientRect?.(),screen=host.getBoundingClientRect?.();if(card&&screen){const a=stageAnchor?.(),near=card.left<=screen.left+screen.width/2&&card.right>=screen.left+screen.width/2;hearth.style.left=a?(a.x-screen.left)+'px':'50%';hearth.style.top=(a?Math.max(78,Math.min(a.y-screen.top-48,near?card.top-screen.top-60:screen.height-76)):Math.max(84,card.top-screen.top-76))+'px'}};
  if(paper){host.append(hearth);align();if(typeof ResizeObserver==='function'){resize=new ResizeObserver(align);resize.observe(root);resize.observe(host)}}
  root.addEventListener('pointerdown',e=>e.stopPropagation());
  root.addEventListener('keydown',e=>{
   e.stopPropagation();
   // 确认称呼、点烛会移动焦点。按住回车时不能顺带点烛或扣掉下一张纸。
   if(e.repeat&&!e.isComposing&&e.keyCode!==229&&(e.key==='Enter'||(e.key===' '&&e.target.tagName==='BUTTON')))e.preventDefault();
  });
  set(null);
  return {get subject(){return canAct()?id:null},draw,tell,needsSubject(t){if(id===null&&!ledger.open){nameError(t)}else if(ledger.open)tell('先收起本机祈福记录，再继续。')},mountHint:()=>name.focus(),close(){disposed=true;clearTimeout(timer);clearTimeout(quietTimer);window.removeEventListener('blur',disarm);document.removeEventListener('visibilitychange',onVisibility);viewport?.removeEventListener('resize',fitKeyboard);viewport?.removeEventListener('scroll',fitKeyboard);host.style?.removeProperty('--keyboard-inset');resize?.disconnect();hearth.remove();root.remove()}};
 }
 return {open};
})();
