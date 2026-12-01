/* 端到端验证：云服务读写（headless Chrome + CDP） */
'use strict';
const { spawn } = require('child_process');
const http = require('http');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333;
const BASE = 'https://collab-whiteboard-77706.app.workbuddy.host/?sharecode=2VNXT5LZ37';

const wait = ms => new Promise(r => setTimeout(r, ms));

function getJSON(path){
  return new Promise((res, rej) => {
    http.get({ host: '127.0.0.1', port: PORT, path }, r => {
      let b = '';
      r.on('data', d => b += d);
      r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } });
    }).on('error', rej);
  });
}

(async () => {
  const profile = 'C:/Users/AJ/WorkBuddy/2026-09-16-15-08-29/tools/.cdp-' + Date.now();
  const child = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + profile,
    '--window-size=1280,900', 'about:blank'
  ], { stdio: 'ignore' });

  let targets = null;
  for (let i = 0; i < 40; i++) {
    try { targets = await getJSON('/json'); if (targets && targets.length) break; } catch (e) {}
    await wait(250);
  }
  if (!targets) throw new Error('devtools 未就绪');

  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let id = 0;
  const pending = new Map();
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  };
  const send = (method, params) => {
    const i = ++id;
    return new Promise(res => { pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  };
  const evalJS = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    const v = r && r.result && r.result.result;
    return v ? v.value : undefined;
  };
  const goto = async url => { await send('Page.navigate', { url }); await wait(2600); };
  const click = async (x, y, clickCount) => {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount });
    await wait(30);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount });
  };

  await send('Page.enable');
  await send('Runtime.enable');

  /* ---- 1. 读：云端预置的房间应被拉回并渲染 ---- */
  await goto(BASE + '#room=cloudverify');
  let state = '';
  for (let i = 0; i < 40; i++) {
    state = await evalJS("(window.__WB_CLOUD && window.__WB_CLOUD.state) || ''");
    if (state === 'ready') break;
    await wait(300);
  }
  await wait(3500);
  const readResult = await evalJS("JSON.stringify({cloud:(window.__WB_CLOUD||{}).state, notes:document.querySelectorAll('#notes .note').length, texts:[...document.querySelectorAll('#notes .note .note-text')].map(e=>e.textContent)})");
  console.log('READ ' + readResult);

  /* ---- 2. 写：新房间内双击建便签 → 输入 → 点空白提交 → 等云推送 ---- */
  await goto(BASE + '#room=cloudwrite');
  await wait(1800);
  const rect = await evalJS("(()=>{const r=document.querySelector('#viewport').getBoundingClientRect();return{x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()");
  if (!rect) throw new Error('取不到画布坐标');
  await click(rect.x, rect.y, 1);
  await wait(50);
  await click(rect.x, rect.y, 2);
  await wait(400);
  await send('Input.insertText', { text: '云端写入验证' });
  await wait(400);
  await click(rect.x + 320, rect.y + 240, 1);
  await wait(5000);
  const writeResult = await evalJS("JSON.stringify({cloud:(window.__WB_CLOUD||{}).state, notes:document.querySelectorAll('#notes .note').length, texts:[...document.querySelectorAll('#notes .note .note-text')].map(e=>e.textContent)})");
  console.log('WRITE ' + writeResult);

  try { child.kill(); } catch (e) {}
  process.exit(0);
})().catch(err => { console.error('FAIL ' + (err && err.message)); process.exit(1); });
