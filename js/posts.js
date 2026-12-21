(() => {
 const $=s=>document.querySelector(s);
 const node=(tag,cls,text)=>{
  const n=document.createElement(tag);
  if(cls)n.className=cls;
  if(text)n.textContent=text;
  return n;
 };
 const link=(href,text,cls)=>{
  const a=node('a',cls,text);a.href=href;return a;
 };
 const date=p=>p.published.slice(0,10);
 const url=p=>'/post/?id='+encodeURIComponent(p.id);
 const group=(type,label)=>'/'+type+'/?name='+encodeURIComponent(label);
 const tags=p=>p.tags.split(/[,，]/).map(s=>s.trim().replace(/^#/,'')).filter(Boolean);
 function meta(p){
  const row=node('div','index-btm post-metas cms-meta');
  row.append(node('time','',date(p)));
  if(p.category)row.append(link(group('categories',p.category),p.category));
  for(const tag of tags(p))row.append(link(group('tags',tag),'#'+tag));
  return row;
 }
 function card(p){
  const row=node('div','row mx-auto index-card');
  const cover=link(url(p),'','index-img');
  const img=node('img');
  img.alt=p.title;img.loading='lazy';img.src=p.cover||'/img/dog.jpg';
  img.onerror=()=>{img.onerror=null;img.src='/img/dog.jpg'};
  cover.append(img);
  const article=node('article','index-info');
  const title=node('h2','index-header');title.append(link(url(p),p.title));
  const excerpt=link(url(p),'','index-excerpt');
  excerpt.append(node('div','',p.excerpt.replace(/!\[.*?\]\(.*?\)|[#>*_`]/g,'')));
  article.append(title,excerpt,meta(p));row.append(cover,article);return row;
 }
 function archive(box,posts){
  const total=box.querySelectorAll('a.list-group-item').length+posts.length;
  const count=box.querySelector('.h4')||node('p','h4');
  count.textContent='共 '+total+' 篇文章';
  box.prepend(count);
  for(const p of posts){
   const year=date(p).slice(0,4);
   let heading=Array.from(box.querySelectorAll('.h5')).find(h=>h.textContent.trim()===year);
   if(!heading){heading=node('p','h5',year);(box.querySelector('hr')||count).after(heading)}
   const a=link(url(p),'','list-group-item list-group-item-action');
   a.append(node('time','',date(p).slice(5)),node('div','list-group-item-title',p.title));
   heading.after(a);
  }
 }
 async function start(){
  const parts=decodeURIComponent(location.pathname).split('/').filter(x=>x&&x!=='index.html');
  const [type,name]=parts;
  const params=new URLSearchParams(location.search);
  if($('#entry')){
   try{
    const res=await fetch('/api/posts?id='+encodeURIComponent(params.get('id')||'missing'));
    if(!res.ok)throw Error();
    const p=await res.json();
    document.title=p.title+' · UIBO';
    $('#subtitle').textContent=p.title;
    $('#post-meta').append(meta(p));
    renderArticle($('#entry'),{...p,title:''});
    $('#entry h1').remove();
   }catch{$('#entry').textContent='文章不存在、尚未发布或服务不可用。'}
   return;
  }
  if(!$('.feed')&&!['archives','categories','tags'].includes(type))return;
  const res=await fetch('/api/posts');
  if(!res.ok)return;
  const posts=await res.json();
  if(!posts.length)return;
  for(const p of posts.reverse()){
   if($('.feed'))$('.feed').after(card(p));
  }
  if(type==='archives'){
   const prefix=parts.slice(1).join('-');
   archive($('#board .list-group'),posts.filter(p=>date(p).startsWith(prefix)));
  }
  if(!['categories','tags'].includes(type))return;
  const labels=p=>type==='tags'?tags(p):[p.category].filter(Boolean);
  if(name){
   archive($('#board .list-group'),posts.filter(p=>labels(p).includes(name)));
   return;
  }
  const box=node('div','cms-groups');
  const selected=params.get('name');
  box.append(node('h3','',selected||'新文章'));
  const groups=[...new Set(posts.flatMap(labels))];
  if(!groups.length)return;
  for(const label of groups)box.append(link(group(type,label),label,'cms-chip'));
  if(selected){
   const list=node('div','list-group');
   archive(list,posts.filter(p=>labels(p).includes(selected)));
   box.append(list);
  }
  const old=$('#board .category-list')||$('#board .tagcloud');
  old.before(box);
 }
 start().catch(e=>console.warn('文章服务不可用',e.message));
})();
