import {passwordGate} from './auth.mjs';
import chat from '../workers.js';

const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const error = (message,status=400) => json({error:message},status);
const imageTypes = new Set(['image/png','image/jpeg','image/webp','image/gif']);
const maxImage = 5*1024*1024;
const fields = 'id,title,category,tags,cover,status,published,updated';

// Best-effort per-isolate throttling. Never trust client-provided IPs locally.
const chatWindows=new Map();
function limitChat(ip){
 const now=Date.now();
 let entry=chatWindows.get(ip);
 if(!entry || now>=entry.until){
  if(chatWindows.size>=4096){
   for(const [key,value] of chatWindows)if(now>=value.until)chatWindows.delete(key);
   if(chatWindows.size>=4096)return true;
  }
  entry={until:now+60000,count:0};
  chatWindows.set(ip,entry);
 }
 return ++entry.count>10;
}

export async function route(req,env,authorize) {
 const {pathname:path,origin,searchParams}=new URL(req.url);
 const admin=path==='/admin'||path.startsWith('/admin/');
 const api=path.startsWith('/admin/api/');
 const read=req.method==='GET';
 if(path==='/api/chat'){
   if(req.headers.get('Origin')!==origin)return error('请求来源无效',403);
   if(req.method==='POST' && limitChat(env.localPassword?'local':req.headers.get('CF-Connecting-IP')||'unknown')){
     return Response.json({error:{message:'发送太快，请一分钟后再试。'}},{status:429,headers:{'Cache-Control':'no-store'}});
   }
   return chat.fetch(req,{API_KEY:env.API_KEY,MODEL:env.MODEL,API_BASE_URL:env.API_BASE_URL,ALLOWED_ORIGINS:origin});
 }
 if(admin && !(await authorize(req))) return error('需要管理员身份，请通过 Cloudflare Access 登录。',403);
 if(admin){
   const denied=await passwordGate(req,env);
   if(denied)return denied;
 }
 if(api && (req.headers.get('X-Blog-Admin')!=='1' || (!read && req.headers.get('Origin')!==origin)))
   return error('请求来源无效',403);
 if(path.startsWith('/media/')){
   const key=path.slice(7);
   if(!read || !/^[a-f0-9-]{36}$/.test(key))return error('图片不存在',404);
   const file=await env.MEDIA?.get(key);
   if(!file)return error('图片不存在',404);
   return new Response(file.body,{headers:{'Content-Type':file.httpMetadata.contentType,'X-Content-Type-Options':'nosniff','Cache-Control':'public,max-age=31536000,immutable'}});
 }
 if(!api && path!=='/api/posts')return env.ASSETS.fetch(req);
 const db=env.DB;
 if(path==='/admin/api/media' && req.method==='POST'){
   if(!env.MEDIA)return error('请先绑定 R2 存储桶 MEDIA',503);
   const contentType=req.headers.get('Content-Type');
   if(!imageTypes.has(contentType))return error('仅支持 PNG、JPEG、WebP 和 GIF');
   if(+req.headers.get('Content-Length')>maxImage)return error('图片不能超过 5 MB');
   const bytes=await req.arrayBuffer();
   if(!bytes.byteLength||bytes.byteLength>maxImage)return error('图片为空或超过 5 MB');
   const key=crypto.randomUUID();
   await env.MEDIA.put(key,bytes,{httpMetadata:{contentType}});
   return json({url:'/media/'+key});
 }
 if(path==='/admin/api/ai' && req.method==='POST'){
   if(!env.API_KEY||!env.MODEL)return error('请先配置 API_KEY 和 MODEL',503);
   const {title,content}=await req.json();
   const prompt='为下面的博客文章写一段简洁中文摘要，最多 100 字，只输出摘要，不要使用 Markdown。\n'+String(title).slice(0,150)+'\n'+String(content).slice(0,7000);
   const result=await chat.fetch(new Request(origin,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({messages:[{role:'user',content:prompt}]})}),{...env,ALLOWED_ORIGINS:origin});
   const data=await result.json();
   return result.ok?json(data):error(data.error.message,result.status);
 }
 if(!db)return error('请绑定 D1 数据库 DB',503);
 if(!['/admin/api/posts','/api/posts'].includes(path))return error('未找到接口',404);
 const id=searchParams.get('id');
 if(read){
   const where=api?'1=1':"status='published'";
   if(id){
     const post=await db.prepare('SELECT * FROM posts WHERE '+where+' AND id=?').bind(id).first();
     return post?json(post):error('文章不存在或尚未发布',404);
   }
   const columns=api?fields:fields+(searchParams.has('search')?',content':',substr(content,1,160) AS excerpt');
   const {results}=await db.prepare('SELECT '+columns+' FROM posts WHERE '+where+' ORDER BY '+(api?'updated':'published')+' DESC').all();
   return json(results);
 }
 if(!api)return error('只读接口',405);
 if(req.method==='DELETE'&&id){
   const result=await db.prepare('DELETE FROM posts WHERE id=? AND updated=?').bind(id,searchParams.get('updated')||'').run();
   return result.meta.changes?json({ok:true}):error('文章已变更，请刷新',409);
 }
 if(req.method!=='POST')return error('不支持此操作',405);
 const body=await req.json().catch(()=>null);
 if(!body||!['draft','published'].includes(body.status))return error('文章状态无效');
 const {status}=body;
 const values=[];
 for(const [name,max] of Object.entries({title:150,content:200000,category:40,tags:200,cover:1000})){
   const v=body[name]??'';
   if(typeof v!=='string'||v.length>max)return error('字段格式错误或过长：'+name);
   values.push(v.trim());
 }
 const [title,content,,,cover]=values;
 if(!title||(!content&&status==='published'))return error('请填写标题，发布前还需填写正文');
 if(cover&&!/^(https:\/\/|\/(?![\/\\]))/.test(cover))return error('封面请填写 HTTPS 地址或站内路径');
 const now=new Date().toISOString(), key=id||crypto.randomUUID();
 const published=status==='published'?now:null;
 if(id){
   const result=await db.prepare('UPDATE posts SET title=?,content=?,category=?,tags=?,cover=?,status=?,published=coalesce(published,?),updated=? WHERE id=? AND updated=?')
     .bind(...values,status,published,now,id,body.updated||'').run();
   if(!result.meta.changes)return error('文章已被修改或删除，请先备份编辑内容再刷新',409);
 }else{
   await db.prepare('INSERT INTO posts (id,title,content,category,tags,cover,status,published,updated) VALUES (?,?,?,?,?,?,?,?,?)')
     .bind(key,...values,status,published,now).run();
 }
 return json({id:key,updated:now,status});
}
