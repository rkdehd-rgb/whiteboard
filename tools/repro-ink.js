'use strict';
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const PORT = 9337;
const URL = 'http://127.0.0.1:8765/whiteboard.html';
const wait = ms => new Promise(r => setTimeout(r, ms));
function getJSON(path){ return new Promise((res, rej) => { http.get({host:'127.0.0.1',port:PORT,path}, r => { let b=''; r.on('data',d=>b+=d); r.on('end',()=>{ try{res(JSON.parse(b));}catch(e){rej(e);} }); }).on('error',rej); }); }
(async () => {
  const child = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new','--disable-gpu','--no-sandbox',
    '--remote-debugging-port='+PORT,'--user-data-dir=C:/Users/AJ/WorkBuddy/2026-09-16-15-08-29/tools/.cdp-ink-'+Date.now(),
    '--window-size=1280,860','about:blank'], { stdio:'ignore' });
  let targets=null;
  for(let i=0;i<40;i++){ try{ targets=await getJSON('/json'); if(targets&&targets.length) break; }catch(e){} await wait(250); }
  const page = targets.find(t=>t.type==='page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res,rej)=>{ ws.onopen=res; ws.onerror=rej; });
  let id=0; const pending=new Map();
  ws.onmessage = ev => { const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){ pending.get(m.id)(m); pending.delete(m.id);} };
  const send=(method,params)=>{ const i=++id; return new Promise(res=>{ pending.set(i,res); ws.send(JSON.stringify({id:i,method,params})); }); };
  const evalJS=async expr=>{ const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); const v=r&&r.result&&r.result.result; return v?v.value:undefined; };
  const shot=async name=>{ const r=await send('Page.captureScreenshot',{format:'png'}); fs.writeFileSync(name, Buffer.from(r.result.data,'base64')); };

  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate',{url:URL});
  await wait(3500);

  // 切画笔
  await evalJS("document.querySelector('[data-tool=\"pen\"]').click()");
  await wait(200);

  // 画一条折线
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:380,y:300,button:'left',clickCount:1});
  for(let i=0;i<14;i++){ await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:380+i*22,y:300+Math.sin(i/2)*40,button:'left'}); await wait(18); }
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:380+14*22,y:300,button:'left',clickCount:1});
  await wait(500);

  const stat = "JSON.stringify({inkW:(document.querySelector('#ink')||{}).width,inkH:(document.querySelector('#ink')||{}).height,boardW:(document.querySelector('#board')||{}).width,gating:document.body.classList.contains('gating'),inkUrl:(()=>{try{return document.querySelector('#ink').toDataURL().length}catch(e){return 'ERR '+e.message}})()})";
  console.log('BEFORE ' + await evalJS(stat));
  await shot('tools/repro-before.png');

  // 打开存档面板（会生成缩略图）
  await evalJS("document.querySelector('#boardsBtn').click()");
  await wait(2800);
  await shot('tools/repro-panel.png');
  await evalJS("(window.__T && __T.closeBoards) ? __T.closeBoards() : document.querySelector('#boardsBtn').click()");
  await wait(1200);

  console.log('AFTER ' + await evalJS(stat));
  await shot('tools/repro-after.png');

  try{ child.kill(); }catch(e){}
  process.exit(0);
})().catch(e=>{ console.error('FAIL', e && e.message); process.exit(1); });
