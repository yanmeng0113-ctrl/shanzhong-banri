// 抚琴反馈的样式契约；实际可辨性、触摸和动画仍需浏览器截图验证。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const css=fs.readFileSync(path.join(__dirname,'../css/style.css'),'utf8');

test('纸张入炉提供可见反馈，装饰不拦截接触',()=>{assert.match(css,/\.prayer-hearth \.prayer-fire\.offered \.prayer-token\s*\{animation:paper-into-brazier 1\.8s/);assert.match(css,/\.prayer-flame,\.prayer-token\s*\{[^}]+pointer-events:none/)});
test('减少动画下烧纸仍有静态反馈',()=>{assert.match(css,/prefers-reduced-motion:reduce[^\n]+\.prayer-fire\.offered \.prayer-token\{animation:none;opacity:1/)});
