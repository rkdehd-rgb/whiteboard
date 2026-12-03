# -*- coding: utf-8 -*-
"""存档缩略图叠加当前视口框。"""
import io
import sys

WB = 'C:/Users/AJ/WorkBuddy/2026-09-16-15-08-29/whiteboard.html'
s = io.open(WB, 'r', encoding='utf-8', newline='').read()


def sub(old, new, label):
    global s
    n = s.count(old)
    if n != 1:
        print('FAIL %s: 命中 %d 次' % (label, n)); sys.exit(1)
    s = s.replace(old, new, 1)
    print('ok   %s' % label)


# ---------- 1. 缩略图记录带上世界区域 ----------
sub("""function thumbPut(id, url){
  if(!url) return Promise.resolve(false);
  return idbThumbStore('readwrite').then(store => new Promise(resolve => {
    if(!store) return resolve(false);
    try{
      const req = store.put({ id:id, url:url, ts:Date.now() });""",
"""function thumbPut(id, url, box){
  if(!url) return Promise.resolve(false);
  return idbThumbStore('readwrite').then(store => new Promise(resolve => {
    if(!store) return resolve(false);
    try{
      const req = store.put({ id:id, url:url, box:box || null, ts:Date.now() });""", 'put-box')

sub("""      const req = store.get(id);
      req.onsuccess = () => { const v = req.result; resolve(v && typeof v.url === 'string' ? v.url : ''); };
      req.onerror = () => resolve('');""",
"""      const req = store.get(id);
      req.onsuccess = () => {
        const v = req.result;
        resolve(v && typeof v.url === 'string' ? { url:v.url, box:v.box || null } : null);
      };
      req.onerror = () => resolve(null);""", 'get-record')

sub("""    if(!store) return resolve('');
    try{
      const req = store.get(id);""",
"""    if(!store) return resolve(null);
    try{
      const req = store.get(id);""", 'get-null')

# ---------- 2. 生成时记录世界区域 ----------
sub("""      try{
        if(!contentBounds()) return resolve('');
        const oHD = exportHD, oGrid = exportGrid, oPF = exportPerFrame;
        exportHD = false; exportGrid = false; exportPerFrame = false;
        let r = null;
        try{ r = renderExport(); }
        finally{ exportHD = oHD; exportGrid = oGrid; exportPerFrame = oPF; }
        if(!r || !r.canvas) return resolve('');""",
"""      try{
        const b = contentBounds();
        if(!b) return resolve(null);
        const pad = 46;
        const box = { x0: b.x - pad, y0: b.y - pad, w: b.w + pad*2, h: b.h + pad*2 };
        const oHD = exportHD, oGrid = exportGrid, oPF = exportPerFrame;
        exportHD = false; exportGrid = false; exportPerFrame = false;
        let r = null;
        try{ r = renderExport(); }
        finally{ exportHD = oHD; exportGrid = oGrid; exportPerFrame = oPF; }
        if(!r || !r.canvas) return resolve(null);""", 'gen-box')

sub("""        const url = c.toDataURL('image/jpeg', 0.72);
        thumbPut(room, url);
        resolve(url);
      }catch(err){ resolve(''); }""",
"""        const url = c.toDataURL('image/jpeg', 0.72);
        thumbPut(room, url, box);
        resolve({ url: url, box: box });
      }catch(err){ resolve(null); }""", 'gen-return')

# ---------- 3. 视口框计算与绘制 ----------
sub("""/* 异步补图：没有缩略图的显示占位，取到后设置背景 */""",
"""/* 当前视口在世界坐标里占整板的哪一块（百分比，用于叠加框） */
function viewportBoxPct(box){
  if(!box || !box.w || !box.h) return null;
  const vw = VW / view.z, vh = VH / view.z;
  const wx = -view.x / view.z, wy = -view.y / view.z;
  return {
    left: (wx - box.x0) / box.w * 100,
    top: (wy - box.y0) / box.h * 100,
    width: vw / box.w * 100,
    height: vh / box.h * 100
  };
}

function applyViewportBox(el, box){
  if(!el) return;
  const p = viewportBoxPct(box);
  if(!p) return;
  let f = el.querySelector('.bp-viewport');
  if(!f){
    f = document.createElement('div');
    f.className = 'bp-viewport';
    el.appendChild(f);
  }
  f.style.left = p.left + '%';
  f.style.top = p.top + '%';
  f.style.width = p.width + '%';
  f.style.height = p.height + '%';
  el.classList.add('has');
}

/* 异步补图：没有缩略图的显示占位，取到后设置背景 */""", 'viewport-fn')

# ---------- 4. 补图时按记录画框（只画当前板） ----------
sub("""    thumbGet(b.id).then(function(url){
      if(!url) return;
      el.style.backgroundImage = 'url("' + url + '")';
      el.classList.add('has');
    });""",
"""    thumbGet(b.id).then(function(rec){
      if(!rec || !rec.url) return;
      el.style.backgroundImage = 'url("' + rec.url + '")';
      el.classList.add('has');
      if(b.id === ROOM && rec.box) applyViewportBox(el, rec.box);
    });""", 'fill-box')

# ---------- 5. 打开面板时刷新当前板（含框） ----------
sub("""  makeBoardThumb().then(function(url){
    if(!url) return;
    const el = document.querySelector('.bp-thumb[data-thumb="' + ROOM + '"]');
    if(el){ el.style.backgroundImage = 'url("' + url + '")'; el.classList.add('has'); }
  });""",
"""  makeBoardThumb().then(function(rec){
    if(!rec || !rec.url) return;
    const el = document.querySelector('.bp-thumb[data-thumb="' + ROOM + '"]');
    if(el){
      el.style.backgroundImage = 'url("' + rec.url + '")';
      el.classList.add('has');
      applyViewportBox(el, rec.box);
    }
  });""", 'open-box')

# ---------- 6. 样式：容器定位 + 框 ----------
sub(""".bp-thumb{width:96px;height:62px;flex:0 0 auto;border-radius:8px;border:1px solid #ECE9E2;
  background:#F5F3EE center/cover no-repeat;display:grid;place-items:center;cursor:pointer;overflow:hidden}""",
""".bp-thumb{width:96px;height:62px;flex:0 0 auto;border-radius:8px;border:1px solid #ECE9E2;
  background:#F5F3EE center/100% 100% no-repeat;display:grid;place-items:center;cursor:pointer;
  overflow:hidden;position:relative}
.bp-viewport{position:absolute;box-sizing:border-box;border:1.5px solid #E2703A;
  background:rgba(226,112,58,.14);border-radius:2px;pointer-events:none}""", 'thumb-css')

io.open(WB, 'w', encoding='utf-8', newline='').write(s)
print('written', len(s))
