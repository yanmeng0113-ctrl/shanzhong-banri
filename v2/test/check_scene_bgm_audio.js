// Offline checks on the actual encoded files. Numeric checks do not establish human listening quality.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),crypto=require('node:crypto');
const output=process.argv[2];if(!output)throw Error('Provide a new report path');
const report={ok:false,limitations:'Decoded PCM and loudness checks do not establish instrument identity, absence of vocals, human listening quality, or real iOS gapless playback.',tracks:{}};
function run(bin,args,encoding){const r=spawnSync(bin,args,{encoding,maxBuffer:64*1024*1024});assert.equal(r.status,0,`${bin} failed`);return r;}
try{for(const scene of ['home','copy','outer']){
 const file=path.resolve(__dirname,'../audio/bgm/'+scene+'-loop-v1.mp3');
 const probe=JSON.parse(run('ffprobe',['-v','error','-show_entries','format=duration,size:stream=codec_name,sample_rate,channels','-of','json',file],'utf8').stdout);
 const result=run('ffmpeg',['-hide_banner','-nostats','-i',file,'-af','loudnorm=I=-23:TP=-2:LRA=11:print_format=json','-f','null','-'],'utf8');
 const loudness=JSON.parse(result.stderr.match(/\{\s*"input_i"[\s\S]*?\}/)[0]);
 const pcm=run('ffmpeg',['-v','error','-i',file,'-f','f32le','-ar','44100','-ac','2','pipe:1']).stdout;
 assert.equal(pcm.length%8,0);const frames=pcm.length/8;let peak=0,sum=0,maxStep=0;const first=[],last=[];
 for(let c=0;c<2;c++){first[c]=pcm.readFloatLE(c*4);last[c]=pcm.readFloatLE(pcm.length-8+c*4);let previous=first[c];for(let i=c*4;i<pcm.length;i+=8){const v=pcm.readFloatLE(i);assert(Number.isFinite(v));peak=Math.max(peak,Math.abs(v));sum+=v*v;maxStep=Math.max(maxStep,Math.abs(v-previous));previous=v;}}
 const boundaryStep=Math.max(...first.map((v,c)=>Math.abs(v-last[c]))),rms=Math.sqrt(sum/(frames*2));
 assert.equal(probe.streams[0].codec_name,'mp3');assert.equal(probe.streams[0].sample_rate,'44100');assert.equal(probe.streams[0].channels,2);
 assert(Math.abs(frames/44100-119)<.03);assert(Math.abs(Number(loudness.input_i)+23)<=1);assert(Number(loudness.input_tp)<=-2);assert(rms>1e-5);
 assert(boundaryStep<=maxStep+.005,'Wrap boundary exceeds the largest internal sample step');
 report.tracks[scene]={file,sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),probe,decodedSeconds:frames/44100,lufs:Number(loudness.input_i),truePeakDbtp:Number(loudness.input_tp),rms,peak,boundaryStep,maxInternalStep:maxStep};
}report.ok=true;}catch(e){report.error=String(e.stack||e);process.exitCode=1;}finally{fs.writeFileSync(output,JSON.stringify(report,null,2),{flag:'wx'});console.log(JSON.stringify({ok:report.ok,report:output,error:report.error}));}
