(() => {
 const input=document.querySelector('#local-search-input');
 const results=document.querySelector('#local-search-result');
 if(!input||!results)return;
 let data=[];
 async function fixed(){
  const xml=await (await fetch(CONFIG.search_path||'/local-search.xml')).text();
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  return [...doc.querySelectorAll('entry')].map(entry=>{
   const get=name=>entry.querySelector(name)?.textContent||'';
   return {title:get('title'),url:get('url'),content:get('content').replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]*>/g,'')};
  });
 }
 async function live(){
  const res=await fetch('/api/posts?search=1');
  if(!res.ok)return [];
  return (await res.json()).map(p=>({...p,url:'/post/?id='+encodeURIComponent(p.id)}));
 }
 function search(){
  results.replaceChildren();
  const q=input.value.trim().toLowerCase();
  if(!q)return;
  const words=q.split(/\s+/);
  for(const p of data){
   const text=(p.title+' '+p.content).toLowerCase();
   if(!words.every(w=>text.includes(w)))continue;
   const a=document.createElement('a');
   a.href=p.url;
   if(!['http:','https:'].includes(a.protocol))continue;
   a.className='list-group-item list-group-item-action font-weight-bolder search-list-title';
   a.textContent=p.title;
   const snippet=document.createElement('p');
   snippet.className='search-list-content';
   const index=Math.max(0,p.content.toLowerCase().indexOf(words[0])-20);
   const excerpt=p.content.slice(index,index+100);
   const start=excerpt.toLowerCase().indexOf(words[0]);
   if(start<0)snippet.textContent=excerpt;
   else{
    const mark=document.createElement('mark');
    mark.textContent=excerpt.slice(start,start+words[0].length);
    snippet.append(excerpt.slice(0,start),mark,excerpt.slice(start+words[0].length));
   }
   results.append(a,snippet);
  }
  if(!results.children.length)results.textContent='没有找到相关文章';
 }
 input.oninput=search;
 jQuery('#modalSearch').on('show.bs.modal',async()=>{
  results.textContent='正在载入…';
  data=(await Promise.all([live().catch(()=>[]),fixed().catch(()=>[])])).flat();
  search();
 }).on('shown.bs.modal',()=>input.focus()).on('hidden.bs.modal',()=>{
  input.value='';results.replaceChildren();
 });
})();
