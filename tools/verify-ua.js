'use strict';
const { spawn } = require('child_process');
const http = require('http');
const UA = process.argv[2] || '';
const TAG = process.argv[3] || 'case';
const PORT = 9335;
const URL = 'http://127.0.0.1:8765/tools/.ua-preview.html';
const wait = ms => new Promise(r => setTimeout(r, ms));
function getJSON(path){ return new Promise((res, rej) => { http.get({host:'127.0.0.1',port:PORT,path}, r => { let b=''; r.on('data',d=>b+=d); r.on('end',()=>{ try{res(JSON.parse(b));}catch(e){rej(e);} }); }).on('error',rej); }); }
(async () => {
  const args = ['--headless=new','--disable-gpu','--no-sandbox','--remote-debugging-port='+PORT,
    '--user-data-dir=C:/Users/AJ/WorkBuddy/2026-09-16-15-08-29/tools/.cdp-ua-'+Date.now(),'about:blank'];
  if(UA) args.push('--user-agent=' + UA);
  const child = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', args, { stdio:'ignore' });
  let targets=null;
  for(let i=0;i<40;i++){ try{ targets=await getJSON('/json'); if(targets&&targets.length) break; }catch(e){} await wait(250); }
  const page = targets.find(t=>t.type==='page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res,rej)=>{ ws.onopen=res; ws.onerror=rej; });
  let id=0; const pending=new Map();
  ws.onmessage = ev => { const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){ pending.get(m.id)(m); pending.delete(m.id);} };
  const send=(method,params)=>{ const i=++id; return new Promise(res=>{ pending.set(i,res); ws.send(JSON.stringify({id:i,method,params})); }); };
  const evalJS=async expr=>{ const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); const v=r&&r.result&&r.result.result; return v?v.value:undefined; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate',{url:URL}); await wait(3200);
  const out = await evalJS("JSON.stringify({wx:(window.__WB_AUTH||{}).isWeChat&&window.__WB_AUTH.isWeChat(),mob:window.__WB_AUTH&&window.__WB_AUTH.isMobile(),btn:(document.querySelector('#authLogin')||{}).textContent,sub:(document.querySelector('.auth-sub')||{}).textContent,copy:(document.querySelector('#authCopy')||{}).style.display,gating:document.body.classList.contains('gating')})");
  console.log(TAG + ' ' + out);
  try{ child.kill(); }catch(e){}
  process.exit(0);
})().catch(e=>{ console.error('FAIL', e && e.message); process.exit(1); });
