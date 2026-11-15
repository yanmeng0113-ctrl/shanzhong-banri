const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../js/audio.js'),'utf8');
function boot(){
 const nodes=[],param=()=>({value:0,setTargetAtTime(v){this.value=v},setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v}});
 const node=()=>{const n={links:[],gain:param(),frequency:param(),Q:param(),connect(v){this.links.push(v);return v},start(){this.started=true},stop(){this.stopped=true}};nodes.push(n);return n};
 class Context{constructor(){this.sampleRate=1000;this.currentTime=0;this.state='running';this.destination={}}createGain(){return node()}createOscillator(){return node()}createBiquadFilter(){return node()}createBufferSource(){return node()}createBuffer(c,n){return{getChannelData(){return new Float32Array(n)}}}}
 const c={console,Math,Float32Array,AudioContext:Context,Store:{get:()=>false,set(){}},document:{dispatchEvent(){},addEventListener(){}},CustomEvent:class{},setTimeout,clearTimeout,setInterval,clearInterval};c.window=c;vm.createContext(c);vm.runInContext(source,c);c.Sfx.unlock();return{A:c.Sfx,nodes};
}
test('琴亭调用默认连接主音量',()=>{const b=boot(),master=b.A.out();b.A.qin(220);assert(b.nodes.some(n=>n.links.includes(master)))});
test('场景配乐传入的独立总线被用于古琴输出',()=>{const b=boot(),bus={name:'scene-bus'},before=b.nodes.length;b.A.qin(220,{out:bus});assert(b.nodes.slice(before).some(n=>n.links.includes(bus)));assert(!b.nodes.slice(before).some(n=>n.links.includes(b.A.out())))});
test('佛堂静音效果总线会截断排程声并保留木鱼，总静音仍然生效',()=>{
 const b=boot(),master=b.A.out();b.A.ui();const otherBus=b.nodes.find(n=>n!==master&&n.links.includes(master));assert(otherBus);assert.equal(otherBus.gain.value,1);
 b.A.qin(220);const oldQin=b.nodes.find(n=>n.started&&n.buffer);assert(oldQin);b.A.setMuyuOnly(true);assert.equal(otherBus.gain.value,0);assert(oldQin.stopped);
 const before=b.nodes.length;b.A.tok(true);const added=b.nodes.slice(before);assert(added.some(n=>n.links.includes(master)),'木鱼直接接总音量');
 b.A.setMuted(true);assert.equal(master.gain.value,0);b.A.setMuted(false);assert.equal(master.gain.value,1);assert.equal(otherBus.gain.value,0);
 b.A.setMuyuOnly(false);assert.equal(otherBus.gain.value,1);const next=b.nodes.length;b.A.ui();assert(b.nodes.slice(next).some(n=>n.links.includes(otherBus)),'离开佛堂后恢复普通音效总线');
});
