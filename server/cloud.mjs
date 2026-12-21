import {imageStore} from './images.mjs';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {route} from './api.mjs';
let keys,issuer;
export default {
 async fetch(request,env){
  const bindings=env.MEDIA||!env.DB?env:{...env,MEDIA:imageStore(env.DB)};
  return route(request,bindings,async req=>{
   const token=req.headers.get('Cf-Access-Jwt-Assertion');
   if(!token||!env.ACCESS_TEAM||!env.ACCESS_AUD)return false;
   const team='https://'+env.ACCESS_TEAM+'.cloudflareaccess.com';
   if(issuer!==team){
    issuer=team;
    keys=createRemoteJWKSet(new URL(team+'/cdn-cgi/access/certs'));
   }
   try{
    await jwtVerify(token,keys,{issuer:team,audience:env.ACCESS_AUD,algorithms:['RS256'],requiredClaims:['exp']});
    return true;
   }catch{return false}
  });
 }
};
