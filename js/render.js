window.renderArticle = (element,post)=>{
 const h=document.createElement('h1');
 h.textContent=post.title;
 element.replaceChildren(h);
 if(/^(https:\/\/|\/(?![\/\\]))/.test(post.cover)){
  const img=document.createElement('img');
  img.src=post.cover;
  img.alt='';
  element.append(img);
 }
 const fragment=DOMPurify.sanitize(marked.parse(post.content),{
  RETURN_DOM_FRAGMENT:true,USE_PROFILES:{html:true},
  FORBID_TAGS:['form','input','button','style','textarea','select','video','audio'],
  FORBID_ATTR:['style','id','name']
 });
 element.append(fragment);
};
