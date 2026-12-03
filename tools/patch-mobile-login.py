# -*- coding: utf-8 -*-
"""手机端登录：微信内走一键授权/长按识别，微信外给复制链接引导。"""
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


# ---------- 1. 登录卡片：加复制链接按钮 ----------
sub("""    <button class="auth-btn" id="authLogin">微信扫码 / 授权登录</button>
    <p class="auth-msg" id="authMsg">正在检查登录状态…</p>""",
"""    <button class="auth-btn" id="authLogin">微信扫码 / 授权登录</button>
    <button class="auth-copy" id="authCopy" style="display:none">复制链接到微信中打开</button>
    <p class="auth-msg" id="authMsg">正在检查登录状态…</p>""", 'gate-html')

sub(""".auth-msg{margin:12px 0 0;font-size:11.5px;color:#8A90A0;min-height:16px}""",
""".auth-copy{width:100%;height:36px;margin-top:8px;border-radius:10px;background:#fff;color:#57606A;
  border:1px solid #E3E2DD;font-size:12.5px}
.auth-msg{margin:12px 0 0;font-size:11.5px;color:#8A90A0;min-height:16px;line-height:1.6}""", 'gate-copy-css')

# ---------- 2. 环境判断与门内文案 ----------
sub("""function authGateShow(msg){
  document.body.classList.add('gating');
  const m = $('#authMsg'); if(m) m.textContent = msg || '';
}""",
"""function authIsWeChat(){ return /MicroMessenger/i.test(navigator.userAgent || ''); }
function authIsMobile(){ return /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(navigator.userAgent || ''); }

function authGateShow(msg){
  document.body.classList.add('gating');
  const wx = authIsWeChat(), mob = authIsMobile();
  const m = $('#authMsg'); if(m) m.textContent = msg || '';
  const sub = document.querySelector('.auth-sub');
  const btn = $('#authLogin');
  const copy = $('#authCopy');
  if(btn){
    btn.textContent = wx ? '微信一键登录' : (mob ? '微信扫码登录' : '微信扫码 / 授权登录');
  }
  if(sub){
    sub.textContent = wx
      ? '使用当前微信账号授权，无需另一台设备扫码；若出现二维码，长按图片识别即可'
      : (mob ? '手机无法扫自己屏幕上的二维码：把链接复制到微信中打开最稳妥，也可尝试长按识别' : '使用微信扫码登录后进入白板');
  }
  if(copy) copy.style.display = (mob && !wx) ? '' : 'none';
}

/* 微信外（尤其手机浏览器）复制链接，引导去微信打开 */
function copyBoardLink(){
  const url = location.href;
  function done(){ toast('链接已复制，去微信里粘贴打开'); }
  function fallback(){
    try{
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if(ok) done();
      return ok;
    }catch(err){ return false; }
  }
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(url).then(done).catch(function(){ fallback(); });
  } else {
    fallback();
  }
}""", 'gate-env')

# ---------- 3. 微信内首访自动发起一次授权 ----------
sub("""    cloudReadSession().then(function(u){
      if(u){ authGateHide(); }
      else { authGateShow('请使用微信扫码登录后进入'); }
    });""",
"""    cloudReadSession().then(function(u){
      if(u){ authGateHide(); return; }
      if(authIsWeChat() && !sessionStorage.getItem('wb.wxAuto')){
        sessionStorage.setItem('wb.wxAuto', '1');
        authGateShow('正在使用当前微信账号登录…');
        setTimeout(cloudLogin, 400);
        return;
      }
      authGateShow(authIsWeChat()
        ? '点击下方按钮完成微信授权；若出现二维码，长按图片识别即可'
        : '请使用微信扫码登录后进入');
    });""", 'gate-auto-wx')

# ---------- 4. 绑定复制按钮 ----------
sub("""$('#authLogin').onclick = function(){ cloudLogin(); };""",
"""$('#authLogin').onclick = function(){ cloudLogin(); };
$('#authCopy').onclick = function(){ copyBoardLink(); };""", 'bind-copy')

io.open(WB, 'w', encoding='utf-8', newline='').write(s)
print('written', len(s))
