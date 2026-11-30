// Resize/crop and encode the supplied originals without altering their contents.
// Originals remain in Downloads; only web exports go into assets/media/.
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const source=path.join(process.env.USERPROFILE,'Downloads');
const output=path.join(root,'assets/media');fs.mkdirSync(output,{recursive:true});
const evidence=path.join(__dirname,'evidence');fs.mkdirSync(evidence,{recursive:true});
const ffmpeg=path.join(root,'docs/redesign/tools/media/ffmpeg.exe');
const cache=path.join(process.env.LOCALAPPDATA,'npm-cache/_npx');let canvas;
for(const directory of fs.readdirSync(cache)){try{canvas=require(path.join(cache,directory,'node_modules/@napi-rs/canvas'));break;}catch{}}
if(!canvas)throw Error('Native canvas encoder is required.');
const manifest=[];
async function exportImage(file,name,crop,widths,quality=62){
  const image=await canvas.loadImage(file);
  const [x,y,w,h]=crop||[0,0,image.width,image.height];
  const exports=[];
  for(const width of widths){
    const height=Math.round(width*h/w);
    const surface=canvas.createCanvas(width,height);
    const context=surface.getContext('2d');context.imageSmoothingQuality='high';
    context.drawImage(image,x,y,w,h,0,0,width,height);
    const nameOut=name+'-'+width+'.webp';const data=await surface.encode('webp',quality);
    fs.writeFileSync(path.join(output,nameOut),data);
    exports.push({file:nameOut,width,height,bytes:data.length});
  }
  manifest.push({source:path.basename(file),sourceBytes:fs.statSync(file).size,crop:[x,y,w,h],exports});
}
function run(args){const result=spawnSync(ffmpeg,['-hide_banner','-loglevel','error',...args],{encoding:'utf8',windowsHide:true});if(result.status!==0)throw Error(result.stderr||'FFmpeg failed');}
(async()=>{
  await exportImage(path.join(source,'IMG_0368.JPEG'),'buffet-hero',[1000,650,3600,3600],[640,768,960,1440],60);
  await exportImage(path.join(source,'IMG_3820.JPEG'),'salmon-dinner',[0,320,1206,540],[480,640,960],62);
  await exportImage(path.join(source,'IMG_3819.JPEG'),'prepared-meals',[0,15,1206,650],[480,960],62);
  await exportImage(path.join(source,'IMG_6934.jpeg'),'seafood-spread',[60,0,2290,1350],[480,960],60);
  await exportImage(path.join(source,'image002.jpg'),'event-hospitality',[0,400,4284,3213],[480,960],62);
  // Keep a lightweight candidate for future use; its tilted composition is not
  // used on the homepage, where stronger, more level views are available.
  await exportImage(path.join(source,'image001.jpg'),'brunch-alternative',null,[720],62);
  const videos=[
    {file:'2e4d3a7223594ceb9669d15763658975.MOV',name:'brunch-buffet',poster:4.5,cropY:900},
    {file:'IMG_0162.MOV',name:'celebration-buffet',poster:1.2,cropY:500}
  ];
  for(const video of videos){
    const input=path.join(source,video.file);const target=path.join(output,video.name+'.mp4');
    run(['-i',input,'-map','0:v:0','-vf','scale=540:-2,fps=24,setsar=1','-c:v','libx264','-preset','medium','-crf','25','-maxrate','1200k','-bufsize','2400k','-pix_fmt','yuv420p','-an','-map_metadata','-1','-map_chapters','-1','-movflags','+faststart','-y',target]);
    const poster=path.join(evidence,video.name+'-poster.png');
    run(['-ss',String(video.poster),'-i',input,'-vf','scale=960:-2,crop=960:600:0:'+video.cropY,'-frames:v','1','-update','1','-y',poster]);
    await exportImage(poster,video.name+'-poster',null,[480,960],62);
    manifest.push({source:video.file,sourceBytes:fs.statSync(input).size,exports:[{file:video.name+'.mp4',bytes:fs.statSync(target).size}],settings:'540x960, H.264, 24 fps, silent visual preview, faststart, full original duration; metadata removed'});
  }
  fs.writeFileSync(path.join(evidence,'exports.json'),JSON.stringify(manifest,null,2));
  console.log(JSON.stringify(manifest,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
