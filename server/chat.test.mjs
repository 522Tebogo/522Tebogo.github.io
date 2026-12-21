import test from 'node:test';
import assert from 'node:assert/strict';
import {route} from './api.mjs';

test('same-origin chat uses only server configuration', async t=>{
 const origin='https://blog.example';
 const env={API_BASE_URL:'https://relay.example/v1/',MODEL:'test-model',API_KEY:'mock-key'};
 const request=(messages,source=origin)=>new Request(origin+'/api/chat',{
  method:'POST',headers:{Origin:source,'Content-Type':'application/json'},
  body:JSON.stringify({messages,model:'client-model'})
 });
 const messages=[{role:'user',content:'hello'},{role:'assistant',content:'hi'},{role:'user',content:'again'}];
 const upstream=t.mock.method(globalThis,'fetch',async (url,options)=>{
  assert.equal(url,'https://relay.example/v1/chat/completions');
  assert.equal(options.headers.Authorization,'Bearer mock-key');
  const data=JSON.parse(options.body);
  assert.equal(data.model,env.MODEL);
  assert.deepEqual(data.messages,messages);
  return Response.json({choices:[{message:{content:'ok'}}]});
 });
 assert.equal((await route(request(messages,'https://other.example'),env)).status,403);
 assert.equal((await route(request(messages),{})).status,503);
 assert.equal((await route(request([]),env)).status,400);
 assert.equal(upstream.mock.callCount(),0);
 const res=await route(request(messages),env);
 assert.equal(res.status,200);
 assert.deepEqual(await res.json(),{reply:'ok'});
 upstream.mock.mockImplementation(async()=>new Response('sensitive error',{status:401}));
 const denied=await route(request(messages),env);
 assert.equal(denied.status,401);
 assert.doesNotMatch(await denied.text(),/sensitive error|mock-key/);
 for(let i=0;i<6;i++)await route(request(messages),env);
 assert.equal((await route(request(messages),env)).status,429);
});

test('combine streamed Chat Completions text and never switch models on 503', async t=>{
 const origin='https://blog.example';
 const env={API_KEY:'mock-key',MODEL:'primary'};
 const call=()=>route(new Request(origin+'/api/chat',{
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.12'},
  body:JSON.stringify({messages:[{role:'user',content:'hi'}]})
 }),env);
 const models=[];
 const upstream=t.mock.method(globalThis,'fetch',async (url,options)=>{
  const {model}=JSON.parse(options.body);
  models.push(model);

  return new Response(['data: {"choices":[{"delta":{"content":"你"}}]}','','data: {"choices":[{"delta":{"content":"好"}}]}','','data: [DONE]'].join('\n'));
 });
 assert.deepEqual(await (await call()).json(),{reply:'你好'});
 assert.deepEqual(models,['primary']);
 upstream.mock.mockImplementation(async()=>new Response(null,{status:503}));
 assert.equal((await call()).status,424);
 assert.equal(upstream.mock.callCount(),2);
 upstream.mock.mockImplementation(async()=>Response.json({error:{code:'chat_completions_disabled'}},{status:400}));
 assert.match((await (await call()).json()).error.message,/未启用 Chat Completions/);
});
