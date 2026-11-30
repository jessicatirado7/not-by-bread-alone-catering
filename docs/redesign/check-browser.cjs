const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {spawn} = require('node:child_process');
const os = require('node:os');
const assert = require('node:assert/strict');
// Node 22+ includes WebSocket. Older Node can reuse an installed ws package.
const WebSocket = globalThis.WebSocket || (() => {
  try { return require('ws'); } catch {}
  const cache = path.join(process.env.LOCALAPPDATA, 'npm-cache', '_npx');
  for (const directory of fs.readdirSync(cache)) {
    try { return require(path.join(cache, directory, 'node_modules', 'ws')); } catch {}
  }
  throw Error('Use Node 22+ or install ws to run browser checks.');
})();
const root = path.resolve(__dirname, '../..');
const output = path.join(__dirname, 'evidence');
fs.mkdirSync(output, {recursive:true});
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'nbba-browser-'));
const server = http.createServer((req,res) => {
  const file = path.resolve(root, '.' + decodeURIComponent(req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0]));
  if (!file.startsWith(root + path.sep)) {res.writeHead(403).end();return;}
  fs.readFile(file, (error,data) => {
    if(error){res.writeHead(404).end();return;}
    const mime = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.pdf':'application/pdf','.woff2':'font/woff2','.mp4':'video/mp4'};
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
    if(path.extname(file)==='.mp4'){
      res.setHeader('Accept-Ranges','bytes');
      const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
      if(range){const start=Number(range[1]);const end=Math.min(Number(range[2]||data.length-1),data.length-1);if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+data.length}).end();return;}res.writeHead(206,{'Content-Range':`bytes ${start}-${end}/${data.length}`,'Content-Length':end-start+1});res.end(data.subarray(start,end+1));return;}
    }
    res.setHeader('Content-Length',data.length);res.end(data);
  });
});
let browser, socket;
const pending = new Map();let sequence=0;const mediaRequests=[];const browserErrors=[];
const pause = ms => new Promise(r=>setTimeout(r,ms));
function call(method,params={}){return new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const response=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(response.exceptionDetails)throw Error(JSON.stringify(response.exceptionDetails));return response.result.value;}
async function check(name, expression){const result=await evaluate(expression);assert.equal(result,true,name + ': ' + JSON.stringify(result));return name;}
(async()=>{
  await new Promise(r=>server.listen(4173,'127.0.0.1',r));
  browser=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=9334','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
  let targets;
  for(let i=0;i<40;i++){try{targets=await(await fetch('http://127.0.0.1:9334/json')).json();break;}catch{await pause(250);}}
  assert.ok(targets,'Chrome started');
  socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise(r=>socket.addEventListener('open',r,{once:true}));
  socket.addEventListener('message',event=>{const msg=JSON.parse(event.data);if(msg.method==='Network.requestWillBeSent'&&/\.mp4(?:\?|$)/.test(msg.params.request.url))mediaRequests.push(msg.params.request.url);if(msg.method==='Runtime.exceptionThrown')browserErrors.push(msg.params.exceptionDetails.text);const p=pending.get(msg.id);if(p){pending.delete(msg.id);msg.error?p.reject(Error(JSON.stringify(msg.error))):p.resolve(msg.result);}});
  await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
  const checks=[];
  for(const width of [2560,1920,1440,1024,768,390,320]){
    await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
    await call('Page.navigate',{url:'http://127.0.0.1:4173/'});await pause(1200);
    await evaluate('document.fonts.ready');
    await evaluate(`window.scrollTo({top:0,behavior:'instant'});`);
    await evaluate(`Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode().catch(()=>{});}));`);
    if(await evaluate('document.documentElement.scrollWidth > innerWidth')) console.log(await evaluate(`JSON.stringify([...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>({tag:e.tagName,cls:e.className,right:e.getBoundingClientRect().right})).slice(0,20))`));
    checks.push(await check('No horizontal overflow at '+width, 'document.documentElement.scrollWidth <= innerWidth'));
    checks.push(await check('Images load at '+width, '[...document.images].every(i=>i.complete && i.naturalWidth > 0)'));
    if(width>=1440){
      checks.push(await check('Hero fills browser width at '+width, `Math.abs(document.querySelector('.hero').getBoundingClientRect().width-document.documentElement.clientWidth)<1 && document.querySelector('.hero').getBoundingClientRect().left===0`));
      checks.push(await check('Headline stays within three lines at '+width, `document.querySelector('.hero h1').getBoundingClientRect().height <= parseFloat(getComputedStyle(document.querySelector('.hero h1')).lineHeight)*3+2`));
    }
    if(width===1920){const wide=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(output,'wide-desktop.png'),Buffer.from(wide.data,'base64'));}
    if(width===1440||width===390){const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(output,width===1440?'desktop.png':'mobile.png'),Buffer.from(shot.data,'base64'));}
    if(width===1440||width===390){await evaluate(`document.getElementById('gallery').scrollIntoView({behavior:'instant'});`);await pause(250);const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(output,width===1440?'gallery-desktop.png':'gallery-mobile.png'),Buffer.from(shot.data,'base64'));}
  }
  checks.push(await check('All internal anchors resolve', `[...document.querySelectorAll('a[href^="#"]')].every(a=>document.getElementById(a.hash.slice(1)))`));
  await evaluate(`document.documentElement.style.scrollBehavior='auto'`);
  for(const id of ['menu','gallery','about','faq','inquire']){
    await evaluate(`document.getElementById('${id}').scrollIntoView({behavior:'instant'});`);await pause(400);
    checks.push(await check('Section navigation reveals '+id,`document.getElementById('${id}').getBoundingClientRect().top>=0 && document.getElementById('${id}').getBoundingClientRect().top<200`));
  }
  checks.push(await check('Mobile navigation opens', `document.querySelector('.navbar-toggler').click();document.querySelector('.navbar-toggler').getAttribute('aria-expanded')==='true' && getComputedStyle(document.getElementById('main-nav')).display!=='none'`));
  checks.push(await check('Escape closes navigation', `document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));document.querySelector('.navbar-toggler').getAttribute('aria-expanded')==='false'`));
  checks.push(await check('Event selection carries into form', `document.querySelector('[data-event]').click();document.getElementById('eventType').value==='Wedding or rehearsal dinner'`));
  checks.push(await check('Menu accordion expands', `const detail=document.querySelectorAll('#menu-accordion details')[1];detail.querySelector('summary').click();detail.open`));
  checks.push(await check('Empty form focuses first invalid field', `document.getElementById('submit-button').click();document.activeElement.id==='name' && document.getElementById('name').getAttribute('aria-invalid')==='true'`));
  await evaluate(`document.getElementById('name').value='Test Host';document.getElementById('email').value='host@example.com';document.getElementById('eventDate').value='2027-10-30';document.getElementById('guestCount').value='40';`);
  checks.push(await check('Form accepts undecided menu and budget', `document.getElementById('inquiry-form').checkValidity()`));
  await evaluate(`window.fetch=async()=>({ok:true,text:async()=>JSON.stringify({success:true,message:'Test received'})});document.getElementById('submit-button').click()`);await pause(100);
  checks.push(await check('Successful submission resets form and announces result', `document.getElementById('form-status').textContent==='Test received' && document.getElementById('name').value==='' && !document.getElementById('submit-button').disabled`));
  await evaluate(`document.getElementById('name').value='Test Host';document.getElementById('email').value='host@example.com';document.getElementById('eventDate').value='2027-10-30';document.getElementById('guestCount').value='40';document.getElementById('eventType').value='Corporate or team event';window.fetch=async()=>{throw Error('Offline')};document.getElementById('submit-button').click()`);await pause(100);
  checks.push(await check('Network error preserves input and offers email', `document.getElementById('form-status').textContent.includes('nbbacatering@gmail.com') && document.getElementById('name').value==='Test Host' && !document.getElementById('submit-button').disabled`));
  assert.equal(mediaRequests.length,0,'Video bytes must not be requested during load or scrolling');checks.push('No video requests before explicit playback');
  for(let index=0;index<2;index++){
    await evaluate(`document.querySelectorAll('[data-video]')[${index}].scrollIntoView({behavior:'instant',block:'center'});`);
    const point=await evaluate(`(()=>{const r=document.querySelectorAll('[data-video]')[${index}].getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
    await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
    checks.push(await check('Video '+(index+1)+' opens and decodes', `new Promise(resolve=>{const v=document.getElementById('event-video');const start=Date.now();const poll=setInterval(()=>{if(v.readyState>=2){clearInterval(poll);resolve(document.getElementById('media-player').open&&v.videoWidth===540&&v.videoHeight===960&&v.duration>9);}else if(Date.now()-start>10000){clearInterval(poll);resolve(false);}},50);})`));
    if(index===1){await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(output,'video-mobile.png'),Buffer.from(shot.data,'base64'));}
    if(index===0){await evaluate(`document.querySelector('.media-close').click();`);}else{await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});}await pause(100);
    checks.push(await check('Closing video '+(index+1)+' stops and releases playback', `!document.getElementById('media-player').open && document.getElementById('event-video').paused && !document.getElementById('event-video').hasAttribute('src') && document.activeElement===document.querySelectorAll('[data-video]')[${index}]`));
  }
  assert.ok(mediaRequests.length>=2,'Each selected video was requested');assert.deepEqual(browserErrors,[],'No browser JavaScript exceptions');checks.push('Both videos load only on demand; no JavaScript exceptions');
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await evaluate(`document.documentElement.style.scrollBehavior='auto';document.getElementById('inquiry-form').reset();document.getElementById('form-status').className='d-none';document.getElementById('inquire').scrollIntoView({behavior:'instant'});`);await pause(200);
  const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(output,'inquiry.png'),Buffer.from(shot.data,'base64'));
  fs.writeFileSync(path.join(output,'checks.json'),JSON.stringify({checks,limitations:['Submission responses are mocked. PHP mail delivery requires verification on the PHP host.']},null,2));
  console.log(JSON.stringify({passed:checks.length,checks},null,2));
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{socket?.close();browser?.kill();server.close();await pause(700);try{fs.rmSync(profile,{recursive:true,force:true});}catch{}});
