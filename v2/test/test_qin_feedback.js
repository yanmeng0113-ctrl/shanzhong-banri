// 抚琴反馈的样式契约；实际可辨性、触摸和动画仍需浏览器截图验证。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const css=fs.readFileSync(path.join(__dirname,'../css/style.css'),'utf8');

test('拨弦时对应琴弦有醒目的非交互视觉标记',()=>{
 const rule=css.match(/#qinFree\s+\.qf-s\.ring::after\s*\{([^}]*)\}/);
 assert.ok(rule,'拨弦时应在对应琴弦旁显示视觉标记');
 assert.match(rule[1],/content\s*:\s*['"]♪['"]/,'标记应为轻盈音符');
 assert.match(rule[1],/pointer-events\s*:\s*none/,'视觉标记不能拦截拨弦');
});

test('减少动画偏好下依然可见提示，但标记不移动',()=>{
 const reduced=css.match(/@media\s*\(prefers-reduced-motion\s*:\s*reduce\)\s*\{\s*#qinFree\s+\.qf-s\.ring\s+b\s*\{([^}]*)\}\s*#qinFree\s+\.qf-s\.ring::after\s*\{([^}]*)\}\s*\}/);
 assert.ok(reduced,'减少动画模式应覆盖琴弦与提示动画');
 assert.match(reduced[1],/qfRingStill/);
 assert.match(reduced[2],/qfNoteStill/);
 const keyframes=css.match(/@keyframes\s+qfNoteStill\s*\{([\s\S]*?)\}\s*\}/);
 assert.ok(keyframes,'应有减少动画提示的透明度变化');
 assert.doesNotMatch(keyframes[1],/transform|translate|scale/,'减少动画时标记不得移动或缩放');
});
