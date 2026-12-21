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
