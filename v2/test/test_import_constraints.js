'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8');
const ctx=vm.createContext({window:{},TextEncoder,TextDecoder,btoa,atob,Phaser:{Scene:class{}}});
vm.runInContext(source('save')+'\n'+source('star')+'\nwindow.StarScene=StarScene;',ctx);
const {GameSave,StarScene}=ctx.window;
const base={nick:'访客',login_dates:['2026-11-12']};
const code=data=>'YQ2.1.'+Buffer.from(JSON.stringify({app:'shanzhong-banri',v:1,data})).toString('base64url');

test('导入前拦截会阻止进入的袍色记录，允许历史袍色与无袍色的旧档',()=>{
 for(const robe_seen of [null,{},[{}],['cream',1],[null]]){
  assert.throws(()=>GameSave.decode(code({...base,robe_seen})),/异常/);
 }
 for(const data of [base,{...base,robe_seen:[]},{...base,robe_seen:['cream','older_style']}]){
  assert.deepEqual(JSON.parse(JSON.stringify(GameSave.decode(GameSave.encode(data)))),data);
 }
});

test('旧迁移码和新备份都按不同登录日计数，导出不改原记录',()=>{
 const records={...base,login_dates:['2026-11-12','2026-11-11','2026-11-12']};
 for(const value of [code(records),GameSave.encode(records)]){
  const decoded=GameSave.decode(value);
  assert.deepEqual([...decoded.login_dates],['2026-11-12','2026-11-11']);
 }
 assert.deepEqual(records.login_dates,['2026-11-12','2026-11-11','2026-11-12']);
 assert.throws(()=>GameSave.decode(code({...base,login_dates:['2026-02-29','2026-02-29']})));
});

test('四象分组索引须有效，旧本机异常值回到首组且不覆盖原记录',()=>{
 const scene=new StarScene();
 scene.X={groups:['青龙','玄武','白虎','朱雀'].map(xiang=>({xiang}))};
 for(const star_group of [0,1,2,3,4,99,-1,1.5,'1',null,{}]){
  const valid=Number.isInteger(star_group)&&star_group>=0&&star_group<4;
  const data={...base,star_group};
  if(valid)assert.equal(GameSave.decode(GameSave.encode(data)).star_group,star_group);
  else assert.throws(()=>GameSave.decode(code(data)),/异常/);
  ctx.Store={get(key){assert.equal(key,'star_group');return star_group}};
  scene.gi=scene.savedGroup();
  assert.equal(scene.group(),scene.X.groups[valid?star_group:0]);
 }
});
