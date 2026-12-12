// Run with an isolated Chromium profile against a served v2 game URL.
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(require.resolve('playwright',{paths:[__dirname,path.resolve(__dirname,'../../test')]}));

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    const session = await page.context().newCDPSession(page);
    const preview = () => page.locator('#lookPreview').evaluate(canvas=>canvas.toDataURL());
    async function checkPicker(count) {
      assert.equal(await page.locator('#lookChoices button').count(),count);
      const validFrames = await page.locator('.look-card canvas').evaluateAll(canvases=>canvases.every(canvas=>{
        const {width,height}=canvas;
        if(width<144 || width!==height)return false;
        // Catch 48px draws stranded in the corner of a full-size canvas.
        const pixels=canvas.getContext('2d').getImageData(0,0,width,height).data;
        let first=height,last=-1;
        for(let i=3;i<pixels.length;i+=4)if(pixels[i]>128){
          const row=Math.floor(i/(4*width));
          first=Math.min(first,row);last=row;
        }
        return last-first>height*.6;
      }));
      assert.ok(validFrames,'complete high-resolution preview and thumbnails');
      // width, height, top, bottom, side insets, minimum usable preview width
      for (const [width,height,top,bottom,side,minSize] of [
        [320,568,20,0,0,120], [375,667,44,34,0,132], [667,300,0,21,44,90],
        [852,320,0,21,59,100], [844,390,0,21,47,140], [1280,800,0,0,0,144], [390,844,47,34,0,144]
      ]) {
        await page.setViewportSize({width,height});
        await session.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,bottom,left:side,right:side}});
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
        const errors = await page.locator('.look-card').evaluate((card,{top,bottom,side,minSize})=>{
          const issues=[];
          if(card.scrollWidth>card.clientWidth || card.scrollHeight>card.clientHeight)issues.push('scroll');
          for(const canvas of card.querySelectorAll('canvas')){
            const box=canvas.getBoundingClientRect();
            if(box.width!==box.height || box.width<(canvas.id==='lookPreview'?minSize:40))issues.push('preview size');
          }
          for(const button of card.querySelectorAll('button')){
            const box=button.getBoundingClientRect();
            if(!box.width)continue;
            const hit=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
            if(!button.contains(hit) || box.left<side || box.right>innerWidth-side ||
              box.top<top || box.bottom>innerHeight-bottom-30)issues.push(button.id||button.innerText);
          }
          return issues;
        },{top,bottom,side,minSize});
        assert.deepEqual(errors,[],count+' choices at '+width+'x'+height);
      }
    }
    await page.goto(new URL('?dev&reset&days=14',process.argv[2]||'http://127.0.0.1:18940/').href);
    await page.fill('#nick','山中客');
    await page.tap('#enter');
    await page.tap('[data-look-id=m_band]');
    await checkPicker(4);
    const plain=await preview();
    await page.tap('#lookConfirm');
    await page.tap('#tripSkip');
    await page.tap('#btnBag');
    await page.tap('#robeList [data-id=greyblue]');
    await page.tap('#lookOpen');
    assert.ok((await preview())!==plain,'current robe color shown in wardrobe');
    await page.tap('[data-look-id=original]');
    assert.ok((await page.textContent('#lookPreviewLabel')).includes('原貌'));
    await checkPicker(5);
    await page.tap('[data-look-id=f_buns]');
    const front=await preview();
    await page.tap('[data-row="1"]');
    const side=await preview();
    await page.tap('[data-row="3"]');
    assert.equal(new Set([front,side,await preview()]).size,3,'distinct directions');
    await page.tap('[data-row="0"]');
    await page.tap('[data-skin=deep]');
    assert.ok((await preview())!==front,'skin tone updates preview');
    await page.tap('#lookConfirm');
    await page.tap('#lookOpen');
    assert.equal(await page.getAttribute('[data-look-id=f_buns]','aria-pressed'),'true');
    assert.equal(await page.getAttribute('[data-skin=deep]','aria-pressed'),'true');
    // Check that the in-world idle frame matches the preview once dyeing finishes.
    await page.waitForFunction(()=>{
      const canvas=document.getElementById('lookPreview'),{width:w,height:h}=canvas;
      const visible=canvas.getContext('2d').getImageData(0,0,w,h).data;
      const world=Game.game.textures.get('hero').getSourceImage().getContext('2d').getImageData(4*w,0,w,h).data;
      return visible.every((channel,i)=>channel===world[i]);
    });
    console.log('PASS wardrobe resolution, layout, touch targets, preview and selection');
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
