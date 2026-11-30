const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {pathToFileURL} = require('node:url');
const {gzipSync} = require('node:zlib');
if (Number(process.versions.node.split('.')[0]) < 22) {
  const installed=path.join(__dirname,'tools/node_modules/node/bin/node.exe');
  const runtime=fs.existsSync(installed)?installed:path.join(process.env.LOCALAPPDATA,'Programs/Microsoft VS Code/Code.exe');
  const result=require('node:child_process').spawnSync(runtime,[__filename,...process.argv.slice(2)],{stdio:'inherit',windowsHide:true,env:{...process.env,ELECTRON_RUN_AS_NODE:'1'}});
  process.exit(result.status??1);
}
const root = path.resolve(__dirname, '../..');
const stage = process.argv[2] || 'before';
if (!['before','after'].includes(stage)) throw Error('Expected before or after');
const out = path.join(__dirname, 'evidence', 'lighthouse', stage);
fs.mkdirSync(out,{recursive:true});
function cached(name){
  try{return require.resolve(path.join(__dirname,'tools/node_modules',name));}catch{}
  try{return require.resolve(name);}catch{}
  const cache=path.join(process.env.LOCALAPPDATA,'npm-cache','_npx');
  for(const dir of fs.readdirSync(cache)){
    try{return require.resolve(path.join(cache,dir,'node_modules',name));}catch{}
  }
  throw Error('Install '+name+' before running the audit');
}
// Mirror the existing Apache compression, cache and security configuration.
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(file,(err,data)=>{
    if(err){res.writeHead(404).end();return;}
    const ext=path.extname(file);
    res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.pdf':'application/pdf','.woff2':'font/woff2','.mp4':'video/mp4'})[ext]||'application/octet-stream');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    const longCache=fs.readFileSync(path.join(root,'.htaccess'),'utf8').includes('access plus 1 year');
    const maxAge=({'.css':longCache?31536000:604800,'.js':longCache?31536000:604800,'.webp':15552000,'.pdf':2592000,'.woff2':31536000,'.mp4':15552000})[ext];
    if(maxAge)res.setHeader('Cache-Control','public, max-age='+maxAge);
    if(/\.(html|css|js)$/.test(file)&&req.headers['accept-encoding']?.includes('gzip')){res.setHeader('Content-Encoding','gzip');res.setHeader('Vary','Accept-Encoding');data=gzipSync(data);}
    res.end(data);
  });
});
let chrome;
(async()=>{
  const lighthousePath=cached('lighthouse');
  const lighthouse=(await import(pathToFileURL(lighthousePath).href)).default;
  const desktopConfig=(await import(pathToFileURL(path.join(path.dirname(lighthousePath),'config/desktop-config.js')).href)).default;
  const launcher=await import(pathToFileURL(cached('chrome-launcher')).href);
  await new Promise(resolve=>server.listen(4174,'127.0.0.1',resolve));
  chrome=await launcher.launch({chromePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',chromeFlags:['--headless=new','--disable-gpu','--no-first-run']});
  const summaries=[];
  for(const device of ['mobile','desktop']){
    console.log('Auditing '+device+' ('+stage+')');
    const result=await lighthouse('http://127.0.0.1:4174/',{port:chrome.port,output:['html','json'],logLevel:'error',onlyCategories:['performance','accessibility','best-practices','seo']},device==='desktop'?desktopConfig:undefined);
    fs.writeFileSync(path.join(out,device+'.html'),result.report[0]);
    fs.writeFileSync(path.join(out,device+'.json'),result.report[1]);
    const lhr=result.lhr;
    const summary={device,version:lhr.lighthouseVersion,formFactor:lhr.configSettings.formFactor,warnings:lhr.runWarnings,scores:Object.fromEntries(Object.entries(lhr.categories).map(([id,c])=>[id,Math.round(c.score*100)])),metrics:Object.fromEntries(['first-contentful-paint','largest-contentful-paint','total-blocking-time','cumulative-layout-shift','speed-index'].map(id=>[id,lhr.audits[id].displayValue])),issues:Object.values(lhr.audits).filter(a=>(a.score!==null&&a.score<1)||a.scoreDisplayMode==='error').map(a=>({id:a.id,title:a.title,score:a.score,errorMessage:a.errorMessage,displayValue:a.displayValue,details:a.details}))};
    summaries.push(summary);
    console.log(JSON.stringify({...summary,issues:summary.issues.map(({details,...a})=>a)},null,2));
  }
  fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summaries,null,2));
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{await chrome?.kill();server.close();});
