import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {imageStore} from './images.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:'site',modules:true,script:'export default {fetch(){return new Response("ok")}}',d1Databases:['DB'],compatibilityDate:'2025-11-01'}]}));
try{
const db=await mf.getD1Database('DB','site');
await db.exec(readFileSync('server/schema.sql','utf8').replace(/\s+/g,' ').replaceAll('; ',';\n'));
const media=imageStore(db);
const bytes=readFileSync('img/dog_logo.png');
await media.put('image',new Uint8Array(bytes).buffer,{httpMetadata:{contentType:'image/png'}});
const r=await media.get('image');
assert.ok(bytes.equals(Buffer.from(await r.body.arrayBuffer())));
console.log('D1 media roundtrip OK')
}finally{await mf.dispose()}


