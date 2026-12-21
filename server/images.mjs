// Keep individual D1 rows small. A batch either persists the whole image or none of it.
export function imageStore(db){
 return {
  async put(id,bytes,{httpMetadata}){
   const insert=db.prepare('INSERT INTO media_chunks (media_id,part,mime,bytes) VALUES (?,?,?,?)');
   const batch=[];
   const size=256*1024;
   for(let offset=0;offset<bytes.byteLength;offset+=size){
    batch.push(insert.bind(id,batch.length,httpMetadata.contentType,bytes.slice(offset,offset+size)));
   }
   await db.batch(batch);
  },
  async get(id){
   const rows=await db.prepare('SELECT mime,bytes FROM media_chunks WHERE media_id=? ORDER BY part').bind(id).raw();
   if(!rows.length)return null;
   return {body:new Blob(rows.map(([,bytes])=>new Uint8Array(bytes))),httpMetadata:{contentType:rows[0][0]}};
  }
 };
}
