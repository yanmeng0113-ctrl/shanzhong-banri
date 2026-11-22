// 小屋和田按累计登录日解锁；同一规则供地图、世界入口与活动启动共用。
window.HomeAccess={required:{hut:3,field:7},remaining(id,days){const required=this.required[id];if(!required)return 0;const n=Number(days);return Math.max(0,required-(Number.isFinite(n)?Math.max(0,Math.floor(n)):0))},
 canEnter(id,days){return !!this.required[id]&&this.remaining(id,days)===0},
 entryHint(id,days){const n=this.remaining(id,days);return n?'累计登录 '+this.required[id]+' 天解锁 · 还差 '+n+' 天':'已解锁 · 靠近后可进入'},
 signRect(h){return{x:h.x+h.w/2-19,y:h.y+h.h/2-13,w:38,h:14}}};
// 地图数据（单位：地图原生像素）。碰撞为手量矩形，?debug 可显示。
window.MAPS={
 outer:{key:'map_outer',name:'山门外',w:480,h:856,ambient:'forest',
  spawn:{x:220,y:820,face:'up'},
  placards:[{x:240,y:128,text:'云栖小院'}],
  blocks:[[95,0,290,232],[0,0,95,235],[385,0,95,235],          // 山门、院墙
   [60,70,30,215],[388,70,30,215],                              // 幢幡
   [108,180,58,100],[312,180,58,100],                           // 石狮
   [206,236,66,64],                                             // 香炉
   [0,290,150,82],[345,290,135,82],                             // 台基挡墙
   [0,470,140,386],[140,555,55,55],[318,470,162,250],[302,632,60,50],
   [238,708,160,148],[380,700,100,156],[140,760,60,60],[0,240,92,50],[392,240,88,50]],
  npcs:[{id:'zhiliao',x:312,y:432}],
  hotspots:[{id:'gate',x:160,y:222,w:160,h:26,entryCue:{x:196,y:252},label:'进入山门',to:'court',spawn:{x:240,y:780,face:'up'}},
            {id:'bottom',x:170,y:832,w:130,h:24,entryCue:{x:220,y:828},label:'下山 · 到岔路口',to:'foot',spawn:{x:96,y:150,face:'down'}}],
 },
 court:{key:'map_court',name:'云栖小院',w:480,h:856,ambient:'court',
  spawn:{x:240,y:780,face:'up'},
  placards:[{x:240,y:204,text:'云栖小院'},{x:289,y:322,text:'求签'}],
  blocks:[[0,0,480,175],[60,175,360,100],[0,175,60,330],[420,175,60,90],    // 大殿、院墙
   [85,335,100,14],[300,335,95,14],[205,288,72,48],                         // 台基边、香炉
   [10,380,70,95],[92,432,44,50],[152,345,26,30],[312,345,26,30],          // 银杏、盆栽
   [360,400,108,152],                                                       // 钟亭
   [0,520,86,215],[86,520,46,82],[86,668,46,70],                            // 池塘（留出木平台）
   [0,728,190,128],[292,728,188,128],[340,612,140,116],[420,265,60,140]],
  npcs:[{id:'amo',x:166,y:586}],
  props:[{key:'spr_broom',x:68,y:478,angle:-30}],
  leafFall:{x:14,y:200,w:100,h:90,keys:['spr_leaf_ginkgo','spr_leaf_ginkgo','spr_leaf_brown'],every:1800,drop:90},
  // 大殿入口前有香炉及台阶，实际可站在香炉南侧的台阶前。
  hotspots:[{id:'hall',x:190,y:268,w:100,h:24,approach:{x:220,y:344,w:40,h:12},label:'入殿 · 自由敲木鱼',game:'muyu'},
            {id:'slips',x:196,y:338,w:90,h:28,label:'香炉旁 · 求签',slips:true},
            {id:'pond',x:86,y:602,w:62,h:64,label:'坐下钓鱼',game:'fishing'},
            {id:'east',x:452,y:552,w:28,h:28,entryCue:{x:452,y:580},label:'往东院 · 抄经堂',to:'east',spawn:{x:62,y:522,face:'right'}},
            {id:'bell',x:372,y:552,w:64,h:22,label:'上钟亭 · 撞钟',game:'bell'},
            {id:'sweep',x:58,y:460,w:126,h:50,label:'拿起扫帚 · 扫落叶',game:'sweep'},
            {id:'exit',x:190,y:820,w:100,h:36,entryCue:{x:236,y:820},label:'走出山门',to:'outer',spawn:{x:188,y:270,face:'down'}}],
 },
 // 家园地图：小屋在前，私人田在屋后；两侧留出绕屋通路。
 home:{key:'map_home',name:'我的家园',w:480,h:856,ambient:'court',music:'home',
  spawn:{x:240,y:750,face:'up'},
  blocks:[[0,0,480,78],[0,78,30,700],[450,78,30,700],
          [119,375,242,231],[141,149,198,125],[0,805,195,51],[285,805,195,51]],
  fieldBeds:[[141,149,199,201],[211,149,269,201],[281,149,339,201],[141,222,199,274],[211,222,269,274],[281,222,339,274]],
  hotspots:[{id:'hut',x:215,y:615,w:50,h:35,label:'进入我的小屋',game:'hut'},
            {id:'field',x:205,y:314,w:70,h:28,label:'照看我的田',game:'field'},
            {id:'exit',x:200,y:820,w:80,h:28,entryCue:{x:236,y:820},label:'回山脚岔路口',to:'foot',spawn:{x:270,y:750,face:'down'}}],
 },
 east:{key:'map_east',name:'东院 · 抄经堂',w:480,h:856,ambient:'court',
  spawn:{x:62,y:522,face:'right'},
  placards:[{x:231,y:161,text:'抄经堂'}],
  blocks:[[0,0,480,22],[81,22,291,229],[105,251,71,42],[280,251,67,42],      // 抄经堂、台基（留出台阶）
   [334,244,141,124],[326,326,22,36],                                       // 禅堂、经幢
   [0,397,12,96],[82,397,35,96],                                            // 月洞门两侧墙；门洞供人物走过
   [165,482,103,50],[290,478,30,32],[266,540,53,38],[55,590,45,18],          // 石桌凳、银杏树干、石盆、石头
   [0,594,237,262],[280,594,200,262],[237,640,43,216]],                     // 竹林（中间留一条小径入口）
  npcs:[{id:'master',x:150,y:352}],
  // 叠加的 Agnes 像素小景：flat=贴地（在人物下层），sway=随风轻摆，sh=投影
  props:[
   {key:'d_shrub',x:420,y:160,sh:1},{key:'d_fern',x:392,y:110,sway:1},{key:'d_shoots',x:455,y:72,sway:1},{key:'d_moss',x:436,y:206,flat:1},{key:'d_grass',x:404,y:236,sway:1},
   {key:'d_flower_w',x:58,y:300,sway:1},{key:'d_grass',x:36,y:332,sway:1},{key:'d_rocks',x:22,y:372,sh:1},{key:'d_flower_p',x:112,y:330,sway:1},{key:'d_grass',x:132,y:384,sway:1},
   {key:'d_flower_p',x:300,y:358,sway:1},{key:'d_grass',x:458,y:420,sway:1},{key:'d_flower_w',x:444,y:474,sway:1},{key:'d_grass',x:420,y:522,sway:1},{key:'d_flower_p',x:462,y:560,sway:1},
   {key:'d_moss',x:226,y:424,flat:1},{key:'d_steps',x:44,y:252,flat:1},{key:'d_flower_w',x:150,y:562,sway:1},{key:'d_grass',x:204,y:582,sway:1},{key:'d_moss',x:54,y:566,flat:1},{key:'d_grass',x:30,y:562,sway:1},
   {key:'spr_fern_pot',x:364,y:392,sh:1},{key:'spr_fern_pot',x:438,y:392,sh:1},
   {key:'spr_jingchuang',x:337,y:362,sh:1}],   // 原图石灯已抹掉，换成经幢
  leafFall:{x:268,y:380,w:90,h:60,keys:['spr_leaf_ginkgo','spr_leaf_ginkgo','spr_leaf_brown'],every:2600,drop:70},
  hotspots:[{id:'copy',x:195,y:282,w:90,h:30,label:'入抄经堂 · 抄一句',game:'copy'},
            {id:'zen',x:378,y:368,w:48,h:22,label:'入禅堂 · 打坐听唱诵',game:'zen'},
            {id:'bamboo',x:240,y:604,w:38,h:34,label:'进竹林 · 听雨',game:'rain'},
            {id:'westgate',x:8,y:488,w:84,h:26,entryCue:{x:60,y:516},label:'回小院',to:'court',spawn:{x:440,y:566,face:'left'}}],
 },
 // 山脚岔路口：左路上佛寺（山门外），右路上道观
 foot:{key:'map_foot',name:'山脚 · 岔路口',w:480,h:856,ambient:'forest',
  // 初次到访从山下中央小路开始；下山返回仍使用入口各自的显式出生点。
  spawn:{x:240,y:780,face:'up'},
  blocks:[[0,0,480,62],[0,62,58,300],[58,62,22,50],[118,62,280,78],[175,140,138,165],[195,322,80,48],  // 林子、山坡与瀑布、石桥；右路留足人物通行宽度
   [440,62,40,215],[345,280,135,126],[198,432,28,26],                                                     // 竹林、凉亭、石碑
   [28,556,60,30],[418,530,42,28],[362,612,76,46],[350,724,46,36],[0,740,36,70]],                          // 石头
  props:[{key:'spr_h_ai',x:58,y:668,sway:1},{key:'spr_h_jyh',x:86,y:664,sway:1},{key:'d_grass',x:70,y:678,sway:1}],
  hotspots:[{id:'up_left',x:62,y:96,w:58,h:40,entryCue:{x:108,y:140},label:'左路上山 · 佛寺「云栖小院」',to:'outer',spawn:{x:220,y:800,face:'up'}},
            {id:'up_right',x:396,y:126,w:50,h:40,entryCue:{x:396,y:172},label:'右路上山 · 道观「青崖小观」',to:'dao',spawn:{x:238,y:800,face:'up'}},
            {id:'home',x:304,y:690,w:40,h:28,entryCue:{x:300,y:716},label:'去我的家园',to:'home',spawn:{x:240,y:750,face:'up'}},
            {id:'wild',x:36,y:640,w:76,h:44,label:'路边采一把草药（每天一次）',wild:true},
            {id:'stele',x:194,y:458,w:36,h:16,label:'石碑：左边佛寺，右边道观',info:true},
            {id:'down',x:170,y:832,w:130,h:24,label:'下山 · 林下小径',game:'trail'}],
 },
 // 道观「青崖小观」（虚构）：晨练、药圃、丹房、观星台、琴亭、香炉前每日一句
 dao:{key:'map_dao',name:'青崖小观',w:480,h:856,ambient:'forest',
  spawn:{x:238,y:800,face:'up'},
  blocks:[[0,0,480,92],[0,92,30,612],[446,92,34,612],                                  // 院墙
   [130,92,215,128],[130,200,65,36],[275,200,70,36],[155,250,40,39],                   // 正殿、台基、左侧香炉
   [40,110,70,70],[365,140,75,75],                                                     // 松
   [30,215,90,115],[122,300,18,38],[30,357,84,228],                                    // 丹房、盆栽、药圃
   [326,245,117,100],[326,345,29,45],[400,345,40,45],[402,390,44,50],                  // 观星台（留出台阶）、竹
   [244,352,62,70],                                                                    // 院中古松
   [324,436,114,124],[345,620,101,52],[405,588,40,32],[20,598,64,72],[90,600,58,70],   // 琴亭、水池、石、竹
   [0,670,212,40],[264,670,216,40],[0,710,190,80],[290,710,190,80],[0,790,205,66],[275,790,205,66]],                   // 院墙、门外树丛
  npcs:[{id:'daozhang',x:302,y:296}],
  plots:[[38,367,108,424],[38,446,109,495],[37,517,109,576]],
  hotspots:[{id:'taiji',x:168,y:408,w:90,h:56,label:'当院晨练 · 跟道长做八段锦',game:'taiji'},
            {id:'herb',x:112,y:404,w:30,h:150,label:'药圃 · 种药采药',game:'herb'},
            {id:'dan',x:48,y:314,w:60,h:40,label:'丹房 · 煮茶缝香囊',game:'dan'},
            {id:'star',x:348,y:364,w:62,h:48,label:'上观星台（19:00–05:00 连星）',game:'star'},
            {id:'qin',x:344,y:548,w:64,h:42,label:'琴亭 · 抄经或随手抚琴',game:'qin'},
            {id:'qian',x:145,y:285,w:65,h:32,label:'香炉前 · 取今日一句',qian:true},
            {id:'jingshi',x:270,y:220,w:56,h:36,label:'进静室 · 静室打坐',game:'jingshi'},
            {id:'exit',x:205,y:820,w:70,h:36,entryCue:{x:236,y:820},label:'下山 · 回岔路口',to:'foot',spawn:{x:414,y:176,face:'down'}}],
 }
};
