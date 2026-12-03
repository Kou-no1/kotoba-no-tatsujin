import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const dist=resolve('dist');
const html=readFileSync(resolve(dist,'index.html'),'utf8');
assert(!html.includes('/src/main.tsx'),'development TSX must not be deployed');
const assets=[...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map(m=>m[1]);
assert(assets.some(p=>p.endsWith('.js')),'compiled JS missing');
assert(assets.some(p=>p.endsWith('.css')),'compiled CSS missing');
for(const path of [...assets,'./sw.js','./manifest.webmanifest','./favicon.svg','./art-catalog.json','./illustrations/catalog.json','./ehon/catalog.json'])assert(existsSync(resolve(dist,path)),'missing '+path);
for(const file of ['illustrations/catalog.json','ehon/catalog.json','art-catalog.json']){
 const paths=JSON.parse(readFileSync(resolve(dist,file),'utf8'));
 for(const path of paths)assert(existsSync(resolve(dist,path)),'missing '+path);
}
console.log('Pages artifact: compiled relative JS/CSS, manifest, SW and every catalog image present.');
