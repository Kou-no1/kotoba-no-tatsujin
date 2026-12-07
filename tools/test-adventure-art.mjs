import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateArt} from './art-validation.mjs';
const expected={
  "adventure/tower-world.webp": {
    "bytes": 99520,
    "sha256": "da60915eb5b74563d53c467f124f4a78133cca6f6be47486ee725881f9a3cdfe"
  },
  "adventure/castle-hall.webp": {
    "bytes": 93860,
    "sha256": "b05b46ab7b1ee8db54db1e108c5cd8b3f3907c94c2600625c597c399187bb837"
  },
  "adventure/castle-guardian.webp": {
    "bytes": 63226,
    "sha256": "522d6ad0ed1e0ecead852c8d6d7525cab41dcaba3d9f3a822e58134af28fb8b9"
  },
  "adventure/treasure-chest.webp": {
    "bytes": 58966,
    "sha256": "fc09ca660d8edabbf5234cbfbce132d7f62e4bb3202c5deff9a75c4909ce7694"
  }
};
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const catalog=json('../public/adventure/catalog.json');
const pack=json('../src/adventure/art-pack.json');
const registered=pack.filter(p=>catalog.includes(p.path));
assert.equal(registered.length,pack.length,'all approved adventure art must be registered');
assert.equal(new Set(pack.map(p=>p.id)).size,pack.length);
assert.equal(new Set(pack.map(p=>p.path)).size,pack.length);
for(const p of registered){const bytes=readFileSync(new URL('../public/'+p.path,import.meta.url));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),p.gitBlob,'git blob '+p.path)}
for(const id of ['world-grassland','world-wisdom-forest','world-ancient-desert','world-emotion-lake','world-snow-mountains','world-sky-islands','detective-guild'])assert(pack.some(p=>p.id===id),'missing region '+id);
for(const species of ['light','flame','water','thunder','forest','ice'])for(const stage of ['egg','hatchling','young','final'])assert(pack.some(p=>p.id===species+'-'+stage),'missing spirit '+species+' '+stage);
for(const chapter of ['garden','library','ruins','ice','flame','crystal','thunder','sky','star'])for(const kind of ['hall','guardian'])assert(pack.some(p=>p.id==='tower-'+chapter+'-'+kind),'missing tower art '+chapter+' '+kind);
for(const kind of ['hall','guardian'])assert(pack.some(p=>p.id==='tower-endless-'+kind),'missing endless tower art '+kind);
assert.equal(catalog.length,56,'adventure art coverage at v0.9.15');
for(const p of registered)expected[p.path]={bytes:p.bytes,sha256:p.sha256};
assert.deepEqual(catalog,Object.keys(expected));
const used=new Set();
const educational=new Set([...json('../public/illustrations/catalog.json'),...json('../public/ehon/catalog.json'),...json('../public/art-catalog.json')]);
assert.equal(educational.size,431);
for(const p of educational){used.add(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'))}
for(const p of catalog){const b=validateArt(new URL('../public/'+p,import.meta.url),p);const h=createHash('sha256').update(b).digest('hex');assert.equal(b.length,expected[p].bytes);assert.equal(h,expected[p].sha256);assert(!used.has(h),'duplicate art '+p);used.add(h)}
const sw=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');
assert(sw.includes("'./adventure/catalog.json'")&&sw.includes('...art,...adventure'),'offline adventure art missing');
console.log('Adventure art: '+catalog.length+' distinct registered GPT Images WebP assets; exact bytes and offline catalog validated; educational catalog still 431.');
