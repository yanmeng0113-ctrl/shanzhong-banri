// Real browser regression for the herb -> craft -> explicit gift flow.
// Run: NODE_PATH=... GIFT_FLOW_ENGINES=webkit node v2/test/browser-gift-flow.cjs URL
// Optional: GIFT_FLOW_VIEWPORTS=375x667, GIFT_FLOW_OUTPUT=/absolute/path.
// All storage belongs to fresh browser contexts and the explicit ?dev namespace.
// Fixtures set inventory, daily tasks, a saved map position, and prior map visits.
// Map travel/hero positioning only shorten already-tested walking. Crafting,
// task selection, result actions, dialogue and gifting use real DOM/canvas input.
// No direct calls to Dan.work/done, Dao.give or Dialog choice/advance methods.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const playwright = require('playwright');

const BASE = process.argv[2] || 'http://127.0.0.1:18966/';
const DATE = '2026-12-13';
const OUT = process.env.GIFT_FLOW_OUTPUT || path.resolve(__dirname, '../../shots/gift-flow');
const ENGINES = (process.env.GIFT_FLOW_ENGINES || 'chromium,webkit').split(',');
const ALL_SIZES = [
  [375,667], [390,844], [412,915], [430,932], [1280,800],
  [667,375,'landscape'], [568,320,'landscape']
];
const selected = process.env.GIFT_FLOW_VIEWPORTS?.split(',');
const SIZES = ALL_SIZES.filter(([w,h]) => !selected || selected.includes(w+'x'+h));
const RECIPES = [
  {id:'tea_mint',name:'薄荷茶',herb:'mint',texture:'spr_p_tea',friend:'zhiliao'},
  {id:'tea_ju',name:'菊花茶',herb:'ju',texture:'spr_p_tea',friend:'master'},
  {id:'tea_jyh',name:'金银花茶',herb:'jyh',texture:'spr_p_tea',friend:'amo'},
  {id:'sachet_ai',name:'艾草香囊',herb:'ai',texture:'spr_p_sachet'}
];
fs.mkdirSync(OUT,{recursive:true});
const report = {base:BASE,date:DATE,started:new Date().toISOString(),cases:[],engines:[],
  testScriptSha256:require('node:crypto').createHash('sha256').update(fs.readFileSync(__filename)).digest('hex'),
  environment:{audioDriver:process.env.ALSOFT_DRIVERS||'system',headless:true},
  limitations:['Browser emulation does not validate physical-device audio, gestures or long-term retention.'],
  fixtures:['Fresh browser contexts; ?dev&days=1&date=2026-12-13&hour=12.',
    'Fixture nickname/avatar, tutorial markers, daily gift/bell/fish tasks and visited maps.',
    'Saved dao map positions and hero-body positioning shorten walking only.',
    'Crafting starts with six herbs of each type; double-tap case supplies two chrysanthemum teas.']};
function persist(){fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(report,null,2))}
const clean = x => JSON.parse(JSON.stringify(x));

async function runCase(browser, engine, size) {
  const [width,height,kind] = size, mobile = width < 700;
  const rec={engine,viewport:{width,height},kind:kind||'full',steps:[],errors:[],events:[],screenshots:[]};
  report.cases.push(rec);persist();
  const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,locale:'zh-CN',timezoneId:'Asia/Shanghai'});
  let page;
  const prefix=engine+'-'+width+'x'+height;
  const touch=async locator=>mobile?locator.tap():locator.click();
  const point=async(x,y)=>mobile?page.touchscreen.tap(x,y):page.mouse.click(x,y);
  const step=(name,details)=>{rec.steps.push({name,details});console.log(prefix+' PASS '+name);persist()};
  async function shot(name){const file=prefix+'-'+name+'.png';await page.screenshot({path:path.join(OUT,file)});rec.screenshots.push(file)}
  async function frame(){await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))}
  async function state(){return page.evaluate(()=>{const v=Store.get('inv',{herbs:{},goods:{}});return {herbs:v.herbs,goods:v.goods,book:{...Store.get('giftbook',{}),...v.giftbook},danTotal:v.danTotal||0}})}
  async function buttonsInView(selector){
    const bounds=await page.locator(selector).evaluateAll(els=>els.filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {text:e.textContent.trim(),x:r.x,y:r.y,w:r.width,h:r.height,inside:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,reachable:hit===e||e.contains(hit)}}));
    assert.ok(bounds.length,'No visible controls: '+selector);
    for(const b of bounds)assert.ok(b.inside&&b.reachable,'Control clipped/covered: '+JSON.stringify(b));
    return bounds;
  }
  async function openSavedWorld(){
    const url=new URL(BASE);url.search='?dev&days=1&date='+DATE+'&hour=12';
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    const position=await page.waitForFunction(()=>{
      const button=document.querySelector('#enter');
      if(!window.__booted||button.disabled)return false;
      const rect=button.getBoundingClientRect();
      const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
      return button.contains(document.elementFromPoint(x,y))&&{x,y};
    });
    const {x,y}=await position.jsonValue();
    await position.dispose();
    await point(x,y);
    await page.waitForFunction(()=>Game.started&&window.__world?.mapId==='dao'&&__world.hero?.body&&__world.scene.isActive());
    await frame();
    assert.equal(await page.evaluate(()=>Store.TEST&&Store.NS==='yq2t_'),true);
    assert.deepEqual(await page.evaluate(()=>window.__assetErrors||[]),[]);
  }
  async function boot({herbs={},goods={},x=130,y=350,starter=false}={}){
    if(page)await page.close();
    page=await context.newPage();page.setDefaultTimeout(12000);
    page.on('pageerror',e=>rec.errors.push(e.message));
    page.on('crash',()=>{rec.events.push({event:'renderer-crash',at:new Date().toISOString()});persist()});
    page.on('close',()=>{rec.events.push({event:'page-close',at:new Date().toISOString()});persist()});
    await page.addInitScript(seed=>{
      for(const k of Object.keys(localStorage))if(k.startsWith('yq2t_'))localStorage.removeItem(k);
      const values={nick:'验收山客',look:{id:'m_short',gender:'male',skin:'light'},coach_done:1,dao_guide:1,
        visited:['foot','dao','outer','court','east'],last_pos:{map:'dao',x:seed.x,y:seed.y,face:'up'},
        inv:{herbs:seed.herbs,goods:seed.goods},daily:{date:seed.date,ids:['gift','bell','fish'],done:{}}};
      if(seed.starter)values.herb_starter=1;
      for(const [k,v] of Object.entries(values))localStorage.setItem('yq2t_'+k,JSON.stringify(v));
      localStorage.setItem('yq2_regression_guard',JSON.stringify('unchanged'));
    },{herbs,goods,x,y,starter,date:DATE});
    await openSavedWorld();
  }
  async function nearHot(map,key){
    if(await page.evaluate(()=>!!Game._taskGuide))await touch(page.locator('#act'));
    if(await page.evaluate(()=>!!Game.mg))await touch(page.locator('#mgExit'));
    await page.waitForFunction(()=>!Game.mg);
    const current=await page.evaluate(()=>__world.mapId);
    if(current!==map){
      // Explicit spatial fixture; uses the normal map loader, without opening dialogue.
      await page.evaluate(map=>Game.travel(map),map);
      await page.waitForFunction(map=>__world.mapId===map&&__world.scene.isActive(),map,{timeout:25000});
    }
    // A spatial fixture must not teleport the hero during a map fade transition.
    await page.waitForFunction(()=>!__world.cameras.main.fadeEffect.isRunning);
    await page.evaluate(({key})=>{
      const w=__world,h=w.hots.find(h=>h.id===key);if(!h)throw Error('Fixture hotspot missing '+key);
      w.target=null;w._navProgress=null;w._selectedHot=null;
      let x,y;if(h.npc){const n=w.M.npcs.find(n=>n.id===h.npc);x=n.x;y=n.y+26}
      else if(key==='dan'){x=130;y=350}else if(key==='herb'){x=130;y=479}
      else{x=h.x+h.w/2;y=h.y+h.h/2}
      if(!WorldPath.isFree(w.navMap,x,y)||!WorldPath.find(w.navMap,{x,y},w.M.spawn).reached)throw Error('Spatial fixture is not on the reachable map path: '+key);
      w.hero.body.reset(x,y);w.hero.setVelocity(0,0);
    },{key});
    await page.waitForFunction(key=>__world.hot?.id===key&&!Game.ui.blocked(),key);
    await frame();
  }
  async function enterActivity(id){await nearHot('dao',id);await touch(page.locator('#act'));await page.waitForFunction(id=>Game.mg===id&&Game.game.scene.isActive(Game.MG[id]),id,{timeout:25000});await frame()}
  async function observeCraft(){
    await page.evaluate(()=>{
      const scene=__dan,canvas=scene.game.canvas;
      const evidence=window.__giftCraftEvidence={frame:null,lastCanvasInput:null,lastWorkHit:null};
      const recordInput=event=>{
        evidence.lastCanvasInput={type:event.pointerType,trusted:event.isTrusted,x:event.clientX,y:event.clientY,at:performance.now()};
      };
      const recordHit=()=>{evidence.lastWorkHit={count:scene.n,at:performance.now()}};
      const recordFrame=()=>{
        if(document.querySelector('#result').classList.contains('hidden'))return;
        const products=scene.children.list.filter(x=>x.depth===30&&x.texture&&x.active&&x.visible&&x.alpha>0);
        if(!products.length)return;
        evidence.frame=products.map(x=>({key:x.texture.key,width:x.frame.realWidth,height:x.frame.realHeight}));
        scene.events.off('postupdate',recordFrame);
      };
      const stop=()=>{
        canvas.removeEventListener('pointerdown',recordInput);
        scene.hit.off('pointerdown',recordHit);
        scene.events.off('postupdate',recordFrame);
        scene.events.off('shutdown',stop);
        if(window.__stopGiftCraftObservation===stop)delete window.__stopGiftCraftObservation;
      };
      window.__stopGiftCraftObservation?.();
      window.__stopGiftCraftObservation=stop;
      canvas.addEventListener('pointerdown',recordInput);
      scene.hit.on('pointerdown',recordHit);
      // Retain the first visible product frame even after the animation ends.
      scene.events.on('postupdate',recordFrame);
      scene.events.once('shutdown',stop);
    });
  }
  async function workTarget(count){
    const target=await page.waitForFunction(expected=>{
      const scene=window.__dan;
      if(!scene||scene.state!=='work'||scene.n!==expected||!scene.scene.isActive()||Game.ui.blocked(true))return false;
      const camera=scene.cameras.main,canvas=scene.game.canvas,rect=canvas.getBoundingClientRect();
      if(camera.fadeEffect.isRunning)return false;
      const x=rect.left+(scene.workX-camera.worldView.left)*camera.zoom*rect.width/scene.scale.width;
      const y=rect.top+(scene.workY-camera.worldView.top)*camera.zoom*rect.height/scene.scale.height;
      if(document.elementFromPoint(x,y)!==canvas)return false;
      return {x,y,sew:scene.sew.texture.key};
    },count);
    try{return await target.jsonValue()}finally{await target.dispose()}
  }
  async function resultArtwork(){
    const image=page.locator('#resArtwork img');
    await image.waitFor();
    return image.evaluate(node=>{
      const rect=node.getBoundingClientRect();
      return {file:new URL(node.currentSrc).pathname.split('/').pop(),width:node.naturalWidth,
        height:node.naturalHeight,renderWidth:rect.width,renderHeight:rect.height};
    });
  }
  async function giftTask(){await touch(page.locator('#btnBag'));await touch(page.locator('#bag [data-tab="task"]'));await touch(page.locator('#taskList [data-id="gift"]'))}
  async function dialogueButton(text){await page.waitForFunction(()=>Dialog.open&&performance.now()>=Dialog.actionReadyAt);await touch(page.locator('#dlgActions').getByRole('button',{name:text,exact:true}))}
  async function openNpc(id){const map={zhiliao:'outer',master:'east',amo:'court'}[id];await nearHot(map,'npc_'+id);await touch(page.locator('#act'));await page.waitForFunction(id=>Dialog.open&&Dialog.who===id&&Dialog.mode==='choices',id);await buttonsInView('#dlgActions button')}
  async function finishDialogue(){
    for(let i=0;i<16&&await page.evaluate(()=>Dialog.open);i++){
      assert.ok(await page.evaluate(()=>['chat','gift'].includes(Dialog.mode)),'Unexpected dialogue mode');
      await page.waitForFunction(()=>performance.now()>=Dialog.actionReadyAt&&(!Dialog.typing?performance.now()>=Dialog.readyAt:true));
      await touch(page.locator('#dlgText'));
    }
    assert.equal(await page.evaluate(()=>Dialog.open),false,'Dialogue did not finish through pointer input');
  }
  try {
    if(process.env.GIFT_FLOW_CONTROL==='maps'){
      rec.kind='baseline-map-control';
      await boot({herbs:{mint:6,ju:6,jyh:6,ai:6}});
      for(const recipe of RECIPES){
        await enterActivity('dan');await touch(page.locator('#mgPick [data-k="'+recipe.id+'"]'));
        await touch(page.locator('#mgBtnRow [data-id="make"]'));await page.waitForFunction(()=>__dan.state==='work');await frame();
        const q=await page.evaluate(()=>{const s=__dan,c=s.cameras.main,r=s.game.canvas.getBoundingClientRect();return {x:r.left+(s.workX-c.worldView.left)*c.zoom*r.width/s.scale.width,y:r.top+(s.workY-c.worldView.top)*c.zoom*r.height/s.scale.height}});
        for(let n=1;n<=6;n++){await point(q.x,q.y);await page.waitForFunction(n=>__dan.n===n,n)}
        await touch(page.locator('#resClose'));await touch(page.locator('#mgExit'));await page.waitForFunction(()=>!Game.mg);
      }
      step('Control: same four craft allocations before map transitions');
      for(let round=0;round<3;round++)for(const [id,map] of [['zhiliao','outer'],['master','east'],['amo','court']]){
        await nearHot(map,'npc_'+id);await touch(page.locator('#act'));await page.waitForFunction(()=>Dialog.open);
        if(await page.locator('#dlgActions button').count())await dialogueButton('先告辞');
        else for(let i=0;i<16&&await page.evaluate(()=>Dialog.open);i++){
          await page.waitForFunction(()=>Dialog.typing||performance.now()>=Dialog.readyAt);
          await touch(page.locator('#dlgText'));
        }
        assert.equal(await page.evaluate(()=>Dialog.open),false);
        step('Control map/NPC '+round+' '+map+'/'+id);
      }
      await shot('map-control');
    }else if(kind==='landscape'){
      await boot({x:130,y:479});await enterActivity('herb');
      const b=await buttonsInView('#mgBtnRow button');await buttonsInView('#mgPick button');
      const overlap=await page.evaluate(()=>{const t=document.querySelector('#activityTip').getBoundingClientRect();return [...document.querySelectorAll('#mgBtnRow button')].some(b=>{const r=b.getBoundingClientRect();return t.width&&t.height&&Math.min(t.right,r.right)>Math.max(t.left,r.left)&&Math.min(t.bottom,r.bottom)>Math.max(t.top,r.top)})});
      assert.equal(overlap,false,'Herb hint overlaps action buttons');
      await shot('herb-layout');await touch(page.locator('#mgBtnRow [data-id="dan"]'));
      await page.waitForFunction(()=>Game.mg==='dan',{timeout:25000});
      step('Landscape herb controls, seeds and hint do not overlap; go-to-Dan works',b);
    }else{
      await boot({herbs:{mint:6,ju:6,jyh:6,ai:6}});
      assert.equal(await page.evaluate(()=>Game.game.textures.exists('bg_dan')),false,'Cold fixture accidentally preloaded Dan');
      await enterActivity('dan');
      const coldTextures=await page.evaluate(()=>['bg_dan','spr_p_tea','spr_p_sachet'].map(key=>{const t=Game.game.textures.get(key),s=t.getSourceImage();return {key,actual:t.key,width:s.width,height:s.height}}));
      for(const t of coldTextures)assert.ok(t.actual===t.key&&t.width>1&&t.height>1,'Cold texture missing: '+JSON.stringify(t));
      step('Cold direct Dan entry loads real tea and sachet textures',coldTextures);
      const checkReopen=width===375&&height===667;
      for(const recipe of RECIPES){
        if(await page.evaluate(()=>Game.mg!=='dan'))await enterActivity('dan');
        await page.waitForFunction(()=>window.__dan?.state==='pick');
        await touch(page.locator('#mgPick [data-k="'+recipe.id+'"]'));
        const before=await state();await touch(page.locator('#mgBtnRow [data-id="make"]'));
        await page.waitForFunction(()=>__dan.state==='work');await frame();
        await observeCraft();
        let target;
        const acknowledgements=[];
        for(let n=1;n<=6;n++){
          rec.workInput={recipe:recipe.id,expectedCount:n};
          target=await workTarget(n-1);
          rec.workInput.target=target;
          assert.ok(target.x>0&&target.x<width&&target.y>0&&target.y<height,'Craft target off-screen');
          assert.equal(target.sew,'spr_p_sachet');
          await point(target.x,target.y);
          // The renderer acknowledges a real press independently of Playwright's poll scheduling.
          const receipt=await page.waitForFunction(expected=>{
            const {lastCanvasInput,lastWorkHit}=window.__giftCraftEvidence;
            if(__dan.n!==expected||lastWorkHit?.count!==expected||!lastCanvasInput)return false;
            return {count:expected,type:lastCanvasInput.type,trusted:lastCanvasInput.trusted,
              latencyMs:lastWorkHit.at-lastCanvasInput.at};
          },n,{polling:50});
          const acknowledgement=await receipt.jsonValue();
          await receipt.dispose();
          assert.equal(acknowledgement.trusted,true);
          assert.equal(acknowledgement.type,mobile?'touch':'mouse');
          assert.ok(acknowledgement.latencyMs>=0&&acknowledgement.latencyMs<=3500,'Craft did not acknowledge input within 3500 ms');
          acknowledgements.push(acknowledgement);
          if(n<6)assert.deepEqual((await state()).goods,before.goods,'Craft consumed/produced before sixth input');
        }
        delete rec.workInput;
        await page.waitForSelector('#result:not(.hidden)');
        const after=await state(),expected=clean(before);
        expected.herbs[recipe.herb]-=2;if(!expected.herbs[recipe.herb])delete expected.herbs[recipe.herb];
        expected.goods[recipe.id]=(expected.goods[recipe.id]||0)+1;expected.danTotal++;
        assert.deepEqual(after,expected,'Craft must subtract exactly one recipe and produce one good');
        await page.waitForFunction(()=>window.__giftCraftEvidence.frame!==null);
        const product=await page.evaluate(()=>window.__giftCraftEvidence.frame);
        assert.ok(product.some(x=>x.key===recipe.texture&&x.width>1&&x.height>1),'Rendered result texture missing');
        assert.ok(product.every(x=>x.key!=='__MISSING'),'Phaser missing-texture result');
        const artwork=await resultArtwork();
        assert.equal(artwork.file,recipe.texture.slice(4)+'.png');
        assert.ok(artwork.width>1&&artwork.height>1&&artwork.renderWidth>0&&artwork.renderHeight>0,'Result artwork was not visible and decoded');
        if(checkReopen&&recipe.id==='tea_mint'){
          await page.locator('#resArtwork img').evaluate(image=>{
            window.__previousGiftArtwork={image,load:image.onload,error:image.onerror};
          });
        }
        if(checkReopen&&recipe.id==='sachet_ai'){
          const replaced=await page.locator('#resArtwork img').evaluate(image=>{
            const previous=window.__previousGiftArtwork;
            previous.load.call(previous.image);
            previous.error.call(previous.image);
            delete window.__previousGiftArtwork;
            return image!==previous.image;
          });
          assert.equal(replaced,true,'The new result must use a new image element');
          assert.deepEqual(await resultArtwork(),artwork,'Callbacks from closed result affected the new artwork');
          step('Closed tea callbacks leave the open sachet artwork visible');
        }
        assert.deepEqual(await page.locator('#resActions button').allTextContents(),['带我去知了','带我去松云师父','带我去阿墨']);
        assert.equal(await page.locator('#resClose').textContent(),'先收好');
        await buttonsInView('#resActions button, #resClose');
        await shot(recipe.id+'-result');
        if(recipe.friend){
          await touch(page.locator('#resActions [data-friend="'+recipe.friend+'"]'));
          await page.waitForFunction(id=>!Game.mg&&Game._taskGuide?.friend===id,recipe.friend);
          assert.deepEqual(await state(),after,'Travel must not automatically gift');
          await touch(page.locator('#act')); // Cancel the long walk by the real route control.
        }else{
          await touch(page.locator('#resClose'));await page.waitForFunction(()=>__dan.state==='pick',{timeout:6000});
          assert.deepEqual(await state(),after,'Storing the crafted result changes inventory');
        }
        step('Six real inputs craft '+recipe.name+' exactly once; result choices work',{target,acknowledgements,product,artwork,inventory:after});
      }
      await touch(page.locator('#mgExit'));await page.waitForFunction(()=>!Game.mg);
      if(checkReopen){
        const beforeColdOpen=await state();
        await page.close();
        page=await context.newPage();page.setDefaultTimeout(12000);
        page.on('pageerror',e=>rec.errors.push(e.message));
        await openSavedWorld();
        assert.deepEqual(await state(),beforeColdOpen,'Crafted inventory changed after a cold open');
        step('Cold open preserves the crafted inventory exactly once',beforeColdOpen);
      }
      await openNpc('zhiliao');
      assert.deepEqual(await page.locator('#dlgActions button').allTextContents(),['聊一聊','送一件东西','先告辞']);
      const talkBefore=await state();await dialogueButton('聊一聊');await finishDialogue();
      assert.deepEqual(await state(),talkBefore,'Ordinary conversation must not consume a gift');
      step('NPC menu and ordinary conversation preserve goods');
      await openNpc('zhiliao');await dialogueButton('送一件东西');await dialogueButton('返回');await dialogueButton('先告辞');
      assert.deepEqual(await state(),talkBefore,'Cancelling gift selection must not consume goods');
      step('Gift selection back/cancel preserves goods');
      // Two available copies make the double-input assertion meaningful.
      await page.evaluate(()=>{const v=Store.get('inv');v.goods.tea_ju=2;Store.set('inv',v)});
      await openNpc('zhiliao');await dialogueButton('送一件东西');
      await page.waitForFunction(()=>performance.now()>=Dialog.actionReadyAt);
      const give=page.locator('#dlgActions').getByRole('button',{name:'送出菊花茶 ×1',exact:true});
      await buttonsInView('#dlgActions button');await shot('gift-choice');
      const giveBefore=await state(),rect=await give.boundingBox();
      await point(rect.x+rect.width/2,rect.y+rect.height/2);await point(rect.x+rect.width/2,rect.y+rect.height/2);
      await page.waitForFunction(()=>Dialog.mode==='gift');
      const giveAfter=await state(),giveExpected=clean(giveBefore);giveExpected.goods.tea_ju--;giveExpected.book['zhiliao:tea_ju']=DATE;
      assert.deepEqual(giveAfter,giveExpected,'Double input must commit selected gift exactly once');
      await finishDialogue();assert.deepEqual(await state(),giveExpected);
      step('Explicit selected gift and rapid double input subtract one; giftbook adds one',giveAfter);
      for(const id of ['master','amo']){
        await openNpc(id);assert.deepEqual(await page.locator('#dlgActions button').allTextContents(),['聊一聊','送一件东西','先告辞']);
        const before=await state();await dialogueButton('先告辞');assert.deepEqual(await state(),before);
      }
      step('All three recipient menus expose the same explicit choices');
      await boot({x:130,y:479});await giftTask();
      await page.waitForFunction(()=>Game.mg==='herb',{timeout:25000});
      assert.deepEqual((await state()).herbs,{mint:1,ju:1,ai:1,jyh:1});
      await buttonsInView('#mgBtnRow button');await shot('new-gift-herb');
      await touch(page.locator('#mgBtnRow [data-id="dan"]'));await page.waitForFunction(()=>Game.mg==='dan',{timeout:25000});
      step('New gift task reaches Herb; starter and go-to-Dan form an actual route');
      await touch(page.locator('#mgExit'));await page.waitForFunction(()=>!Game.mg);
      await page.evaluate(()=>Store.set('inv',{herbs:{mint:2},goods:{}}));
      await giftTask();await page.waitForFunction(()=>Game.mg==='dan',{timeout:25000});
      step('Gift task with sufficient materials reaches Dan');
    }
    assert.deepEqual(rec.errors,[],'Uncaught browser errors');
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('yq2_regression_guard'))),'unchanged');
    rec.status='passed';
  }catch(error){rec.status='failed';rec.error=error.stack||String(error);if(page){await shot('FAIL').catch(()=>{});rec.dom=await page.locator('body').innerText().catch(()=>null);rec.runtime=await page.evaluate(()=>({mg:window.Game?.mg,map:window.__world?.mapId,dan:window.__dan?.state,workCount:window.__dan?.n,
      craftObservation:window.__giftCraftEvidence,dialog:window.Dialog?.mode,assets:window.__assetErrors})).catch(()=>null)}throw error}
  finally{persist();await context.close()}
}

let localServer;
(async()=>{
  if(process.env.GIFT_FLOW_START_SERVER==='1'){
    const url=new URL(BASE);assert.ok(['localhost','127.0.0.1'].includes(url.hostname),'Local server option only supports loopback');
    const serveRoot=process.env.GIFT_FLOW_ROOT||path.resolve(__dirname,'../../v2-deploy/site');
    report.servedRoot=serveRoot;report.builtIndexSha256=require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(serveRoot,'index.html'))).digest('hex');
    const code="import sys,runpy\nfrom functools import partial\nm=runpy.run_path(sys.argv[1])\ns=m['TestServer'](('127.0.0.1',int(sys.argv[3])),partial(m['QuietHandler'],directory=sys.argv[2]))\nprint('Local test server:',sys.argv[2],flush=True)\ns.serve_forever()";
    localServer=spawn(process.env.PYTHON||'python',['-u','-c',code,path.join(__dirname,'serve.py'),serveRoot,url.port||'18966'],{stdio:['ignore','pipe','pipe']});
    await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Local test server did not start')),10000);localServer.stdout.on('data',chunk=>{if(String(chunk).includes('Local test server:')){clearTimeout(timer);resolve()}});localServer.stderr.on('data',chunk=>console.error(String(chunk)));localServer.once('exit',code=>{clearTimeout(timer);reject(Error('Local test server exited '+code))});localServer.once('error',reject)});
  }
  for(const engine of ENGINES){
    assert.ok(playwright[engine],'Unknown browser engine '+engine);
    let browser;
    try{
      const options={headless:true};
      if(engine==='chromium'&&process.env.CHROMIUM_PATH)options.executablePath=process.env.CHROMIUM_PATH;
      browser=await playwright[engine].launch(options);
      report.engines.push({engine,status:'available',version:browser.version()});persist();
      // Deliberately sequential: a renderer/frame failure should not be hidden by concurrent load.
      for(const size of SIZES)await runCase(browser,engine,size);
    }catch(error){
      if(!browser)report.engines.push({engine,status:'unavailable',error:error.message});
      throw error;
    }finally{if(browser)await browser.close();persist()}
  }
  report.finished=new Date().toISOString();persist();console.log('PASS '+report.cases.length+' browser/viewport cases; '+path.join(OUT,'report.json'));
})().catch(error=>{report.failed=error.message;report.finished=new Date().toISOString();persist();console.error(error);process.exitCode=1}).finally(()=>{if(localServer)localServer.kill('SIGTERM')});
