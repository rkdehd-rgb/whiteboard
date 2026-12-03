'use strict';
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const PORT = 9338, URL='http://127.0.0.1:8765/whiteboard.html';
const wait = ms => new Promise(r=>setTimeout(r,ms));
function getJSON(p){ return new Promise((res,rej)=>{ http.get({host:'127.0.0.1',port:PORT,path:p}, r=>{let b='';r.on('data',d=>b+=d);r.on('end',()=>{try{res(JSON.parse(b));}catch(e){rej(e);}});}).on('error',rej); }); }
(async()=>{
  const child=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-sandbox','--remote-debugging-port='+PORT,'--user-data-dir=C:/Users/AJ/WorkBuddy/2026-09-16-15-08-29/tools/.cdp-gate-'+Date.now(),'--window-size=1280,860','about:blank'],{stdio:'ignore'});
  let t=null; for(let i=0;i<40;i++){ try{ t=await getJSON('/json'); if(t&&t.length) break; }catch(e){} await wait(250); }
  const page=t.find(x=>x.type==='page'); const ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
  let id=0; const pend=new Map();
  ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
  const send=(m,p)=>{const i=++id;return new Promise(r=>{pend.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p}));});};
  const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});return r&&r.result&&r.result.result&&r.result.result.value;};
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate',{url:URL}); await wait(2600);
  await ev("window.__WB_AUTH && window.__WB_AUTH.show('')");
  await wait(400);
  const r=await send('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync('tools/gate-shot.png', Buffer.from(r.result.data,'base64'));
  console.log('SHOT ' + await ev("JSON.stringify({appVis:getComputedStyle(document.querySelector('.app')).visibility,gate:getComputedStyle(document.querySelector('#authGate')).display})"));
  try{child.kill();}catch(e){}
  process.exit(0);
})().catch(e=>{console.error('FAIL',e&&e.message);process.exit(1);});
