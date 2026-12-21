import {cpSync, mkdirSync} from 'node:fs';
const entries = [
 '2025','admin','archives','assets','categories','cloudflare-workers-get-ip','css',
 'free-gemini','gemini-enterprise','images','img','js','lib','links','Linux-Do',
 'OllamaInCursor','post','Quark-Speed','tags','tiktok-sim','xml',
 '404.html','index.html','local-search.xml','sitemap.txt','sitemap.xml'
];
mkdirSync('.site',{recursive:true});
for(const entry of entries)cpSync(entry,'.site/'+entry,{recursive:true});
cpSync('server/headers.txt','.site/_headers');
