// 只拦截一张角色图，确认不能进入不完整的选角状态。
const path=require('path'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/';
(async()=>{const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:375,height:667}});
 await page.route('**/assets/looks/m_short_walk.png',route=>route.fulfill({status:404,body:''}));
 await page.goto(base+'?dev&reset&days=1',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted);
 await page.fill('#nick','山中客');await page.click('#enter');
 assert.equal(await page.locator('#lookPicker').isVisible(),false,'缺失角色图时不能显示空白选角');
 assert.match(await page.locator('#nickErr').innerText(),/载入|加载/,'应说明资源未能加载');
 console.log('failed look asset: PASS');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
