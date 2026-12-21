const encoder=new TextEncoder();
async function digest(text){
 const bytes=await crypto.subtle.digest('SHA-256',encoder.encode(text));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
const headers={'Cache-Control':'no-store','X-Frame-Options':'DENY','Referrer-Policy':'same-origin'};
function form(setup,message='',status=200){
 const label=setup?'设置管理员密码':'登录写作台';
 const input='type="password" required minlength="12" maxlength="128"';
 return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
 <meta name="viewport" content="width=device-width,initial-scale=1"><title>${label} · UIBO</title>
 <style>
 *{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;background:linear-gradient(#83cef3,#f4f8f6 68%);font:16px/1.6 system-ui;color:#163450}
 form{width:min(90vw,400px);padding:34px;border:1px solid white;border-radius:24px;background:#ffffffcf;box-shadow:0 16px 56px #16466b20}
 h1{font-size:24px;margin:18px 0 8px}b{font:bold 26px monospace}b span,p{color:#bd4528}label,small,a{display:block;font-size:14px;color:#395872;margin-top:16px}
 input,button{width:100%;font:inherit;padding:12px;border-radius:10px;border:1px solid #b7cddc;margin-top:6px}button{background:#153955;color:white;border:none;cursor:pointer;margin-top:18px}button:hover{background:#225c82}
 </style><form method="post" action="/admin/login"><b>UIBO<span>_</span></b><h1>${label}</h1>
 ${setup?'<small>首次使用，请为本机写作台设置 12 至 128 个字符的密码。</small>':''}
 <input type="hidden" name="mode" value="${setup?'setup':'login'}">
 <label>管理员密码<input ${input} autofocus name="password" autocomplete="${setup?'new':'current'}-password"></label>
 ${setup?'<label>确认密码<input '+input+' name="confirm" autocomplete="new-password"></label>':''}
 ${message?'<p role="alert">'+message+'</p>':''}
 <button>${setup?'设置密码并进入':'登录'}</button><a href="/">← 返回博客</a></form></html>`,
 {status,headers:{...headers,'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'"}});
}

// Access identity is checked before entering this gate in production.
export async function passwordGate(req,env){
 const {pathname,origin,protocol}=new URL(req.url);
 const db=env.DB,local=env.localPassword;
 const password=env.ADMIN_PASSWORD?.trim();
 if(!db||(!local&&(!password||password.length<12||password.length>128)))
  return new Response('请配置 DB 和 12 至 128 位 ADMIN_PASSWORD Secret。',{status:503,headers});
 const setup=local?!local.exists():false;
 const now=Date.now();
 const token=req.headers.get('cookie')?.match(/(?:^|;\s*)uibo_session=([a-f0-9-]{36})(?:;|$)/)?.[1];
 const key=token?await digest(token+(local?'':password)):null;
 const redirect=value=>new Response(null,{status:303,headers:{...headers,Location:'/admin/',
  'Set-Cookie':'uibo_session='+value+'; Path=/admin; HttpOnly; SameSite=Strict; Max-Age='+(value?28800:0)+(protocol==='https:'?'; Secure':'')}});
 if(pathname==='/admin/login'||pathname==='/admin/logout'){
  if(req.method!=='POST'||req.headers.get('origin')!==origin)return new Response('Forbidden',{status:403,headers});
  if(pathname==='/admin/logout'){
   if(key)await db.prepare('DELETE FROM admin_sessions WHERE digest=?').bind(key).run();
   return redirect('');
  }
  if(!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')||Number(req.headers.get('content-length'))>4096)
   return new Response('Invalid form',{status:400,headers});
  const data=new URLSearchParams(await req.text()),pw=data.get('password')||'';
  if(setup!==(data.get('mode')==='setup'))return form(setup,'登录状态已变化，请重试。',409);
  const limit=await db.prepare('SELECT * FROM admin_limits WHERE id=1').first();
  if(limit?.until_ms>now&&limit.attempts>=5)return form(setup,'尝试过多，请一分钟后重试。',429);
  if(pw.trim().length<12||pw.length>128)return form(setup,'密码长度应为 12 至 128 个字符。',400);
  if(setup&&pw!==data.get('confirm'))return form(true,'两次密码不一致。',400);
  const valid=local?await local.verify(pw,setup):crypto.subtle.timingSafeEqual(
   await crypto.subtle.digest('SHA-256',encoder.encode(pw)),
   await crypto.subtle.digest('SHA-256',encoder.encode(password)));
  if(!valid){
   await db.prepare('INSERT INTO admin_limits VALUES (1,1,?) ON CONFLICT(id) DO UPDATE SET attempts=CASE WHEN until_ms>? THEN attempts+1 ELSE 1 END, until_ms=excluded.until_ms').bind(now+60000,now).run();
   return form(false,'密码错误，请重新输入。',401);
  }
  await db.prepare('DELETE FROM admin_limits').run();
  await db.prepare('DELETE FROM admin_sessions WHERE expires<=? OR digest=?').bind(now,key||'').run();
  const next=crypto.randomUUID();
  await db.prepare('INSERT INTO admin_sessions VALUES (?,?)').bind(await digest(next+(local?'':password)),now+28800000).run();
  return redirect(next);
 }
 if(!setup&&key&&await db.prepare('SELECT 1 FROM admin_sessions WHERE digest=? AND expires>?').bind(key,now).first())return null;
 if(pathname.startsWith('/admin/api/'))return Response.json({error:'请重新登录写作台。'},{status:401,headers});
 return form(setup);
}

