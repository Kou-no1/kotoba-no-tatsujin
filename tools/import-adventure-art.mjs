import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
const root=resolve(process.argv[2]||'');
assert(process.argv[2],'Usage: npm run art:import-adventure -- <extracted ZIP folder>');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const pack=JSON.parse(read('../src/adventure/art-pack.json'));
const catalogPath=new URL('../public/adventure/catalog.json',import.meta.url);
const catalog=JSON.parse(readFileSync(catalogPath,'utf8'));
assert.equal(new Set(pack.map(p=>p.path)).size,pack.length,'duplicate asset path');
const previous=pack.filter(p=>catalog.includes(p.path)).length;
const staged=pack.map(p=>{
 assert(/^adventure\/[a-z0-9-]+\.webp$/.test(p.path),'invalid asset path');
 const incoming=resolve(root,'public',p.path),target=new URL('../public/'+p.path,import.meta.url);
 const b=existsSync(incoming)?readFileSync(incoming):readFileSync(target);
 assert.equal(b.length,p.bytes,p.path);
 assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');assert.equal(b.readUInt32LE(4)+8,b.length);
 assert.equal(createHash('sha256').update(b).digest('hex'),p.sha256,p.path);
 assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),p.gitBlob,p.path);
 return {p,b};
});
for(const {p,b} of staged){const target=new URL('../public/'+p.path,import.meta.url);if(existsSync(target))assert(readFileSync(target).equals(b),'refusing to replace '+p.path);}
for(const {p,b} of staged){const target=new URL('../public/'+p.path,import.meta.url);mkdirSync(new URL('.',target),{recursive:true});writeFileSync(target,b);}
writeFileSync(catalogPath,JSON.stringify([...new Set([...catalog,...pack.map(p=>p.path)])],null,2)+'\n');
const swPath=new URL('../public/sw.js',import.meta.url);
if(previous<pack.length){const sw=readFileSync(swPath,'utf8');assert(/prefix \+ 'v\d+'/.test(sw));writeFileSync(swPath,sw.replace(/prefix \+ 'v(\d+)'/,(_,v)=>"prefix + 'v"+(Number(v)+1)+"'"))}
console.log('Verified '+staged.length+' exact pack assets; added '+(pack.length-previous)+' catalog entries. Run npm test, npm run build, npm run test:dist and npm run test:browser before committing.');
