import {DatabaseSync} from 'node:sqlite';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
const db=new DatabaseSync(join(process.env.UIBO_DATA||join(homedir(),'.uibo-blog'),'blog.sqlite'),{readOnly:true});
const target=join(homedir(),'uibo-export-'+Date.now());
mkdirSync(target,{recursive:true});
const names=['id','title','content','category','tags','cover','status','published','updated'];
const cols=names.join(',');
const lines=[];
const quote=v=>v===null?'NULL':"'"+v.replaceAll("'","''")+"'";
for(const row of db.prepare('SELECT * FROM posts').iterate()){
 const insert='INSERT OR IGNORE INTO posts ('+cols+') VALUES ('+names.map(n=>n==='content'?'(SELECT body FROM uibo_import)':quote(row[n])).join(',')+');';
 // Split long text so individual statements also fit D1's SQL size limit.
 // Stage content before inserting the final row, never overwriting cloud edits.
 lines.push('DELETE FROM uibo_import;', "INSERT INTO uibo_import VALUES ('');");
 const chars=Array.from(row.content);
 for(let i=0;i<chars.length;i+=15000){
  lines.push('UPDATE uibo_import SET body=body||'+quote(chars.slice(i,i+15000).join(''))+';');
 }
 lines.push(insert);
}
if(lines.length)writeFileSync(join(target,'posts.sql'),['CREATE TABLE IF NOT EXISTS uibo_import(body TEXT);',...lines,'DROP TABLE uibo_import;'].join('\n'));
const commands=[];
const ext={'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp'};
for(const row of db.prepare('SELECT * FROM media').iterate()){
 if(!/^[a-f0-9-]{36}$/.test(row.id)||!Object.hasOwn(ext,row.mime))continue;
 const file=row.id+'.'+ext[row.mime];
 writeFileSync(join(target,file),row.data);
 commands.push('npx wrangler r2 object put uibo-images/'+row.id+' --remote --content-type '+row.mime+' --file "'+join(target,file)+'"');
}
if(commands.length)writeFileSync(join(target,'upload.txt'),commands.join('\n'));
console.log(target);
