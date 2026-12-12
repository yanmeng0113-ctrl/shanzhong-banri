// Run in a fresh context. Synthetic viewport resizing verifies layout, not an OS keyboard.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(16000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const base=process.argv[2]||'http://127.0.0.1:18956/';
  await page.goto(new URL('?dev&reset',base).href);
  await page.waitForFunction(()=>window.__booted&&!document.getElementById('enter').disabled);
  const tick=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  async function keyboard(id){
   for(const [width,height,top,bottom] of [[390,844,0,340],[375,667,40,325],[320,568,55,296],[844,390,0,215],[667,320,30,160]]){
    await page.setViewportSize({width,height});await page.focus('#'+id);
    await page.evaluate(([height,offsetTop])=>{
     Object.defineProperties(visualViewport,{height:{value:height,configurable:true},offsetTop:{value:offsetTop,configurable:true}});
     visualViewport.dispatchEvent(new Event('resize'));
    },[height-top-bottom,top]);
    await tick();
    const visible=await page.evaluate(id=>{
     const editor=document.getElementById(id),view=visualViewport;
     const rects=[editor,editor.closest('#bag,#login'),editor.closest('#tab-save,#login')].map(el=>el.getBoundingClientRect());
     const low=Math.max(view.offsetTop,...rects.map(r=>r.top)),high=Math.min(view.height+view.offsetTop,...rects.map(r=>r.bottom));
     return high-low>=rects[0].height-1 && rects[0].height>20;
    },id);
    assert(visible,id+' clipped at '+width+' × '+height);
   }
   await page.evaluate(()=>{document.activeElement.blur();delete visualViewport.height;delete visualViewport.offsetTop;visualViewport.dispatchEvent(new Event('resize'))});
   await page.setViewportSize({width:390,height:844});await tick();
   assert.equal(await page.evaluate(()=>document.body.style.getPropertyValue('--entry-keyboard')),'');
  }
  await keyboard('nick');await page.tap('#loginSaveTools summary');await keyboard('loginSaveCode');
  await page.fill('#nick','春晓');
  await page.dispatchEvent('#nick','keydown',{key:'Enter',isComposing:true});
  assert.equal(await page.isVisible('#lookPicker'),false);
  await page.tap('#enter');await page.tap('[data-look-id=m_short]');await page.tap('#lookConfirm');
  await page.tap('#tripSkip');await page.tap('#btnBag');await page.tap('[data-tab="save"]');await keyboard('saveCode');
  await page.tap('[data-close="bag"]');
  await page.evaluate(()=>{
   const set=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){if(k===Store.NS+'last_pos')throw new DOMException('test','QuotaExceededError');return set.call(this,k,v)};
  });
  await page.tap('#btnExit');await page.tap('#exitAccept');
  assert.match(await page.textContent('#nickErr'),/位置未能保存/);
  assert.deepEqual(errors,[]);
  console.log('PASS 15 keyboard layouts, IME composition and position write failure');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
