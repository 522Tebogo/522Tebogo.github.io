import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'node:http';
import {readFileSync,mkdirSync,existsSync,statSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,extname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {route} from './api.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const data=process.env.UIBO_DATA||join(homedir(),'.uibo-blog');
mkdirSync(data,{recursive:true});
const db=new DatabaseSync(join(data,'blog.sqlite'));
db.exec(readFileSync(join(root,'server/schema.sql'),'utf8'));
db.exec('CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY, mime TEXT, data BLOB)');
const types={html:'text/html;charset=utf-8',css:'text/css',js:'text/javascript',xml:'application/xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2'};
db.exec('CREATE TABLE IF NOT EXISTS local_password (id INTEGER PRIMARY KEY,salt BLOB,hash BLOB)');
const derive=promisify(scrypt);
const env={
 localPassword:{
  exists:()=>!!db.prepare('SELECT 1 FROM local_password WHERE id=1').get(),
  async verify(pw,setup){
   const row=db.prepare('SELECT * FROM local_password WHERE id=1').get();
   if(setup===!!row)return false;
   const salt=row?.salt||randomBytes(16);
   const hash=await derive(pw,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024});
   if(setup)return db.prepare('INSERT OR IGNORE INTO local_password VALUES (1,?,?)').run(salt,hash).changes===1;
   return timingSafeEqual(row.hash,hash);
  }
 },
 API_KEY:process.env.API_KEY,MODEL:process.env.MODEL,API_BASE_URL:process.env.API_BASE_URL,
 DB:{prepare(sql){
  const stmt=db.prepare(sql);
  let args=[];
  return {bind(...a){args=a;return this},first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})};
 }},
 MEDIA:{
  put:(k,bytes,opts)=>db.prepare('INSERT INTO media VALUES(?,?,?)').run(k,opts.httpMetadata.contentType,new Uint8Array(bytes)),
  get(k){const r=db.prepare('SELECT * FROM media WHERE id=?').get(k);return r&&{body:r.data,httpMetadata:{contentType:r.mime}}}
 },
 ASSETS:{fetch(req){
  const url=new URL(req.url);
  const path=decodeURIComponent(url.pathname);
  if(/(^|[\\/])(node_modules|server|\.[^\\/]+)([\\/]|$)/i.test(path))return new Response('Not found',{status:404});
  let file=resolve(root,'.'+path);
  if((file!==resolve(root)&&!file.startsWith(root))||!existsSync(file))return new Response('Not found',{status:404});
  if(statSync(file).isDirectory()){
   if(!path.endsWith('/'))return Response.redirect(url.origin+url.pathname+'/'+url.search,302);
   file=join(file,'index.html');
  }
  const type=types[extname(file).slice(1)];
  if(!type||!existsSync(file))return new Response('Not found',{status:404});
  return new Response(readFileSync(file),{headers:{'Content-Type':type,'Cache-Control':'no-cache','X-Frame-Options':'DENY'}});
 }}
};
const port=Number(process.env.PORT||4173);
createServer(async(req,res)=>{
 try{
  const host=req.headers.host;
  if(!['127.0.0.1:'+port,'localhost:'+port].includes(host)||!req.url.startsWith('/')||req.url.startsWith('//'))return res.writeHead(403).end();
  const chunks=[];let n=0;
  for await(const buf of req){n+=buf.length;if(n>6*1024*1024)return res.writeHead(413).end();chunks.push(buf)}
  const decoded=decodeURIComponent(req.url.split('?')[0]);
  if(decoded.includes('\\')||decoded.includes('..')||(/^\/+admin/i.test(decoded)&&!/^\/admin(?:\/|$)/.test(req.url.split('?')[0])))return res.writeHead(404).end();
  const request=new Request('http://'+host+req.url,{method:req.method,headers:req.headers,body:n?Buffer.concat(chunks):undefined});
  const response=await route(request,env,()=>true);
  res.writeHead(response.status,{...Object.fromEntries(response.headers),...(req.url.startsWith('/admin')?{'cache-control':'no-store'}:{})});
  res.end(Buffer.from(await response.arrayBuffer()));
 }catch(e){console.error(e.message);res.writeHead(500).end('Server error')}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/admin/'));
