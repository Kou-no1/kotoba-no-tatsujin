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
for(const file of ['illustrations/catalog.json','ehon/catalog.json','art-catalog.json','adventure/catalog.json']){
 const paths=JSON.parse(readFileSync(resolve(dist,file),'utf8'));
 for(const path of paths)assert(existsSync(resolve(dist,path)),'missing '+path);
}
console.log('Pages artifact: compiled relative JS/CSS, manifest, SW and every catalog image present.');

const iconHashes={
  "favicon-32.png": "61d583e21f7f4936af8ebf07c9fe3e9f418b5136b03f2ad95d19fe3b77fa4824",
  "apple-touch-icon.png": "645f5dbb9330562efbde7fdb265c55bd65aeb77d8c1866ab7f8cbf69783d1cb3",
  "icon-192.png": "614236c05fed5092d04225396b2625b551969728feb2e81f42bac9a29f808884",
  "icon-512.png": "d8bb8e21f3555297e39931f45d93f5e518760193c2a05b592259f4e498b0f724",
  "icon-maskable-512.png": "cccf88ed35e477947c95dce220fb1b05fb9a9f9ab079a99a11c36a062c829091",
  "favicon.ico": "f7ff8351f936fddb1ef2c8ad9250498f83f71e5fbb0a239ace429bc6a549ff5b"
};
const {createHash}=await import('node:crypto');
const pngSizes={'favicon-32.png':32,'apple-touch-icon.png':180,'icon-192.png':192,'icon-512.png':512,'icon-maskable-512.png':512};
for(const [path,hash] of Object.entries(iconHashes)){
 const bytes=readFileSync(resolve(dist,path));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,'icon checksum '+path);
 if(path.endsWith('.png')){
   assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a','PNG signature '+path);
   assert.equal(bytes.readUInt32BE(16),pngSizes[path]);
   assert.equal(bytes.readUInt32BE(20),pngSizes[path]);
 }else{
   assert.equal(bytes.readUInt16LE(0),0);assert.equal(bytes.readUInt16LE(2),1);
   const sizes=Array.from({length:bytes.readUInt16LE(4)},(_,i)=>bytes[6+i*16]);
   assert.deepEqual(sizes.sort((a,b)=>a-b),[16,32,48],'ICO icon sizes');
 }
}
const appManifest=JSON.parse(readFileSync(resolve(dist,'manifest.webmanifest'),'utf8'));
assert(appManifest.icons.some(i=>i.src==='./icon-192.png'&&i.sizes==='192x192'&&i.purpose==='any'));
assert(appManifest.icons.some(i=>i.src==='./icon-512.png'&&i.sizes==='512x512'&&i.purpose==='any'));
assert(appManifest.icons.some(i=>i.src==='./icon-maskable-512.png'&&i.sizes==='512x512'&&i.purpose==='maskable'));
for(const p of ['favicon.ico','favicon-32.png','apple-touch-icon.png'])assert(html.includes('./'+p),'HTML missing '+p);
console.log('Favicon and PWA icon hashes, dimensions, manifest and HTML references passed.');

for(const [p,meta] of Object.entries({"adventure/tower-world.webp":{"bytes":99520,"sha256":"da60915eb5b74563d53c467f124f4a78133cca6f6be47486ee725881f9a3cdfe"},"adventure/castle-hall.webp":{"bytes":93860,"sha256":"b05b46ab7b1ee8db54db1e108c5cd8b3f3907c94c2600625c597c399187bb837"},"adventure/castle-guardian.webp":{"bytes":63226,"sha256":"522d6ad0ed1e0ecead852c8d6d7525cab41dcaba3d9f3a822e58134af28fb8b9"},"adventure/treasure-chest.webp":{"bytes":58966,"sha256":"fc09ca660d8edabbf5234cbfbce132d7f62e4bb3202c5deff9a75c4909ce7694"}})){
 const b=readFileSync(resolve(dist,p));assert.equal(b.length,meta.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),meta.sha256);
}
console.log('Four adventure artworks copied to the deployment artifact with matching checksums.');

const optionalPack=JSON.parse(readFileSync(new URL('../src/adventure/art-pack.json',import.meta.url),'utf8'));
const advCatalog=JSON.parse(readFileSync(resolve(dist,'adventure/catalog.json'),'utf8'));
const extra=optionalPack.filter(p=>advCatalog.includes(p.path));
assert(extra.length===0||extra.length===optionalPack.length);
for(const p of extra){const b=readFileSync(resolve(dist,p.path));assert.equal(b.length,p.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),p.sha256);}
