// Deterministic asset optimization: retain the original photography and logo.
const fs=require('node:fs');
const path=require('node:path');
if(Number(process.versions.node.split('.')[0])<22){
  const installed=path.join(__dirname,'tools/node_modules/node/bin/node.exe');
  const runtime=fs.existsSync(installed)?installed:path.join(process.env.LOCALAPPDATA,'Programs/Microsoft VS Code/Code.exe');
  const result=require('node:child_process').spawnSync(runtime,[__filename],{stdio:'inherit',windowsHide:true,env:{...process.env,ELECTRON_RUN_AS_NODE:'1'}});process.exit(result.status??1);
}
const root=path.resolve(__dirname,'../..');
(async()=>{
  const fonts=path.join(root,'assets/fonts');fs.mkdirSync(fonts,{recursive:true});
  const response=await fetch('https://fonts.googleapis.com/css2?family=Montserrat:wght@400..700&family=Playfair+Display:ital,wght@0,500..600;1,500..600&display=swap',{headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'}});
  if(!response.ok)throw Error('Font CSS download failed: '+response.status);
  const source=await response.text();
  fs.writeFileSync(path.join(__dirname,'evidence','google-fonts-source.css'),source);
  const faces=[...source.matchAll(/\/\* latin \*\/\s*(@font-face\s*\{[^}]+\})/g)].map(m=>m[1]);
  if(faces.length!==3)throw Error('Expected three Latin variable font faces, got '+faces.length);
  const local=[];
  for(const face of faces){
    const family=/font-family: '([^']+)'/.exec(face)[1];
    const italic=/font-style: italic/.test(face);
    const name=family.toLowerCase().replaceAll(' ','-')+(italic?'-italic':'')+'-latin.woff2';
    const remote=/url\((https:[^)]+)\)/.exec(face)[1];
    const data=await fetch(remote);if(!data.ok)throw Error('Font download failed');
    fs.writeFileSync(path.join(fonts,name),Buffer.from(await data.arrayBuffer()));
    local.push(face.replace(remote,'../fonts/'+name));
  }
  fs.writeFileSync(path.join(fonts,'font-faces.css'),local.join('\n'));
  for(const family of ['montserrat','playfairdisplay']){
    const license=await fetch('https://raw.githubusercontent.com/google/fonts/main/ofl/'+family+'/OFL.txt');
    if(!license.ok)throw Error('Font license download failed');
    fs.writeFileSync(path.join(fonts,family+'-OFL.txt'),await license.text());
  }
  let resize;
  try {
    const sharp=require('./tools/node_modules/sharp');
    resize=async(input,width,quality,output)=>sharp(input).resize({width}).webp({quality}).toFile(output);
  } catch {
    // Reuse an installed native canvas if npm omitted sharp's optional binary.
    const cache=path.join(process.env.LOCALAPPDATA,'npm-cache','_npx');let canvas;
    for(const dir of fs.readdirSync(cache)){
      try{canvas=require(path.join(cache,dir,'node_modules','@napi-rs/canvas'));break;}catch{}
    }
    if(!canvas)throw Error('Install a working sharp or @napi-rs/canvas image encoder.');
    resize=async(input,width,quality,output)=>{
      const image=await canvas.loadImage(input);
      const surface=canvas.createCanvas(width,Math.round(width*image.height/image.width));
      surface.getContext('2d').drawImage(image,0,0,surface.width,surface.height);
      fs.writeFileSync(output,await surface.encode('webp',quality));
    };
  }
  for(const width of [640,960])await resize(path.join(root,'assets/images/catering-hero-template.webp'),width,60,path.join(root,'assets/images/catering-'+width+'.webp'));
  for(const width of [96,320])await resize(path.join(root,'assets/images/nbba-logo.webp'),width,85,path.join(root,'assets/images/nbba-logo-'+width+'.webp'));
  console.log('Saved three local fonts, font licenses, and four responsive image variants.');
})().catch(error=>{console.error(error);process.exitCode=1;});
