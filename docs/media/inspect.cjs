const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const evidence=path.join(__dirname,'evidence');fs.mkdirSync(evidence,{recursive:true});
const downloads=path.join(process.env.USERPROFILE,'Downloads');
const ffmpeg=path.join(root,'docs/redesign/tools/media/ffmpeg.exe');
const cache=path.join(process.env.LOCALAPPDATA,'npm-cache/_npx');let canvas;
for(const directory of fs.readdirSync(cache)){try{canvas=require(path.join(cache,directory,'node_modules/@napi-rs/canvas'));break;}catch{}}
if(!canvas)throw Error('Native canvas encoder is required.');
(async()=>{
  const inventory=[];
  for(const name of ['IMG_3820.JPEG','IMG_3819.JPEG','IMG_6934.jpeg','image002.jpg','image001.jpg','IMG_0368.JPEG']){
    const file=path.join(downloads,name);const image=await canvas.loadImage(file);
    inventory.push({name,bytes:fs.statSync(file).size,width:image.width,height:image.height});
  }
  for(const [index,name] of ['2e4d3a7223594ceb9669d15763658975.MOV','IMG_0162.MOV'].entries()){
    const file=path.join(downloads,name);
    const info=spawnSync(ffmpeg,['-hide_banner','-i',file],{encoding:'utf8',windowsHide:true});
    fs.writeFileSync(path.join(evidence,'video-'+(index+1)+'-metadata.txt'),info.stderr);
    console.log(info.stderr);
    const output=path.join(evidence,'video-'+(index+1)+'-contact.jpg');
    const frames=spawnSync(ffmpeg,['-hide_banner','-loglevel','error','-i',file,'-vf','fps=1/3,scale=240:-2,tile=4x2','-frames:v','1','-update','1','-y',output],{encoding:'utf8',windowsHide:true});
    if(frames.status!==0)throw Error(frames.stderr);
    inventory.push({name,bytes:fs.statSync(file).size,metadata:'video-'+(index+1)+'-metadata.txt'});
  }
  fs.writeFileSync(path.join(evidence,'sources.json'),JSON.stringify(inventory,null,2));
  console.log(JSON.stringify(inventory,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
