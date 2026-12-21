'use strict';
const el=id=>document.getElementById(id);
const fields=['title','category','tags','cover','content'];
const values=()=>Object.fromEntries(fields.map(k=>[k,el(k).value]));
let posts=[],current={},dirty=false,busy=false,filter='all',coverUpload=false;
const label=status=>status==='published'?'已发布':status==='draft'?'草稿':'新文章';
const url=id=>'posts'+(id?'?id='+encodeURIComponent(id):'');
async function api(path,method='GET',data){
 const headers={'X-Blog-Admin':'1'};
 let body=data;
 if(data && !(data instanceof File)){
  body=JSON.stringify(data);
  headers['Content-Type']='application/json';
 }
 const res=await fetch('/admin/api/'+path,{method,headers,body});
 const result=await res.json().catch(()=>null);
 if(!res.ok||!result)throw Error(result?.error||'服务不可用，请检查登录状态和数据库配置');
 return result;
}
async function task(fn){
 if(busy)return;
 busy=true;
 el('notice').textContent='';
 const controls=document.querySelectorAll('main button, #editor input, textarea');
 controls.forEach(b=>b.disabled=true);
 try{await fn()}catch(e){el('notice').textContent=e.message}
 finally{busy=false;controls.forEach(b=>b.disabled=false)}
}
function list(){
 el('list').replaceChildren();
 const matches=posts.filter(p=>(filter==='all'||filter===p.status)&&p.title.toLowerCase().includes(el('filter').value.toLowerCase()));
 for(const p of matches){
  const button=document.createElement('button');
  button.textContent=p.title;
  if(current.id===p.id)button.className='active';
  const meta=document.createElement('small');
  meta.textContent=label(p.status)+' · '+new Date(p.updated).toLocaleDateString();
  button.append(meta);
  button.onclick=()=>{if(leave())task(async()=>load(await api(url(p.id))))};
  el('list').append(button);
 }
 if(!matches.length)el('list').textContent=posts.length?'暂无匹配文章':'还没有文章';
}
async function refresh(){
 posts=await api('posts');
 el('categories').replaceChildren(...[...new Set(posts.map(p=>p.category).filter(Boolean))].map(c=>new Option(c,c)));
 list();
}
function preview(){
 el('count').textContent=el('content').value.replace(/\s/g,'').length+' 字';
 if(!el('preview').hidden)renderArticle(el('preview'),values());
}
function changed(){
 dirty=true;
 el('saveState').textContent='尚未保存';
 preview();
}
function load(p={}){
 current=p;
 dirty=false;
 fields.forEach(k=>el(k).value=p[k]||'');
 el('state').textContent=label(p.status);
 el('saveState').textContent=p.id?'已保存':'Ctrl + S 保存';
 const published=p.status==='published';
 el('view').hidden=!published;
 el('view').href='/post/?id='+p.id;
 el('remove').hidden=!p.id;
 el('publish').textContent=published?'更新文章':'发布文章';
 el('draft').textContent=published?'撤回为草稿':'保存草稿';
 el('notice').textContent='';
 preview();list();
}
const leave=()=>!dirty||confirm('放弃尚未保存的修改？');
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}};
el('editor').oninput=changed;
el('filter').oninput=list;
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{
 document.querySelector('nav .active').classList.remove('active');
 b.classList.add('active');filter=b.dataset.filter;list();
});
el('newPost').onclick=()=>{if(leave()){load();el('title').focus()}};
function save(status){
 if(status==='draft'&&current.status==='published'&&!confirm('撤回后读者将无法访问这篇文章，继续吗？'))return;
 task(async()=>{
  const p={...values(),status,updated:current.updated};
  const result=await api(url(current.id),'POST',p);
  load({...p,...result});
  await refresh();
 });
}
el('draft').onclick=()=>save('draft');
el('publish').onclick=()=>save('published');
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
  e.preventDefault();save(current.status||'draft');
 }
});
el('remove').onclick=()=>{
 if(current.id&&confirm('永久删除《'+current.title+'》？此操作无法撤销。'))task(async()=>{
  await api(url(current.id)+'&updated='+encodeURIComponent(current.updated),'DELETE');
  load();await refresh();
 });
};
el('toggle').onclick=()=>{
 el('preview').hidden=!el('preview').hidden;
 el('toggle').textContent=el('preview').hidden?'实时预览':'关闭预览';
 el('toggle').setAttribute('aria-pressed',!el('preview').hidden);
 preview();
};
function insert(before,after=''){
 const t=el('content');
 const start=t.selectionStart,end=t.selectionEnd;
 t.setRangeText(before+t.value.slice(start,end)+after,start,end,'end');
 t.focus();changed();
}
document.querySelectorAll('[data-wrap]').forEach(b=>b.onclick=()=>{
 const v=b.dataset.wrap;
 if(v==='code')insert('\n```\n','\n```\n');
 else insert(v,v==='**'?v:'');
});
function pick(cover){coverUpload=cover;el('file').click()}
el('pickCover').onclick=()=>pick(true);
el('pickImage').onclick=()=>pick(false);
el('file').onchange=()=>{
 const file=el('file').files[0];el('file').value='';
 if(!file)return;
 task(async()=>{
  if(file.size>5242880)throw Error('图片不能超过 5 MB');
  const {url}=await api('media','POST',file);
  if(coverUpload){el('cover').value=url;changed()}
  else insert('\n![]('+url+')\n');
 });
};
el('ai').onclick=()=>{
 if(!el('content').value.trim()||!confirm('将标题和正文前 7000 字发送至配置的 AI 中转站生成摘要？'))return;
 task(async()=>{
  const data=await api('ai','POST',values());
  el('summary').querySelector('p').textContent=data.reply;
  el('summary').showModal();
 });
};
el('cancel').onclick=()=>el('summary').close();
el('insert').onclick=()=>{
 el('content').value=el('summary').querySelector('p').textContent+'\n\n'+el('content').value;
 el('summary').close();changed();
};
task(refresh);

window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
