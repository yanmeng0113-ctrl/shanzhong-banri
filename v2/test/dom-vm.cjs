// These headless fixtures exercise game logic, not the browser's HTML parser. Playwright covers the real sink.
'use strict';
const vm=require('node:vm');
module.exports={...vm,createContext(c,...args){c.GameHTML??={into(el){return {set value(html){el.innerHTML=html}}}};
 return vm.createContext(c,...args)}};
