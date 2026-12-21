import './build.mjs';
import {build} from 'esbuild';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';

// Pages advanced mode, deployed independently of the standalone Worker config.
await build({
 entryPoints:['server/cloud.mjs'],outfile:'.site/_worker.js',
 bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true
});
writeFileSync('.site/_routes.json',JSON.stringify({
 version:1,include:['/admin','/admin/*','/api/*','/media/*'],exclude:[]
}));
for(const name of readdirSync('.site',{recursive:true})){
 if(!/\.(html|xml|txt)$/.test(name))continue;
 const path=join('.site',name);
 const text=readFileSync(path,'utf8');
 writeFileSync(path,text.replaceAll('https://martin666.site','https://jakobetharp.cloud')
 .replaceAll('http://martin666.site','https://jakobetharp.cloud')
 .replaceAll('"hostname":"martin666.site"','"hostname":"jakobetharp.cloud"'));
}
