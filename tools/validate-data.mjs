import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateArt} from './art-validation.mjs';
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const entries=json('../src/data/entries.json'),manifest=json('../public/illustrations/catalog.json');
assert.equal(entries.length,221);assert(manifest.length>=70&&manifest.length<=entries.length);
const ids=new Set(),words=new Set(),paths=new Set(),drawings=new Set();
const counts={proverb:0,yoji:0,idiom:0};
for(const e of entries){
 for(const k of ['id','word','reading','meaning','easyMeaning','example'])assert(typeof e[k]==='string'&&e[k].trim(),e.id+': '+k);
 assert.match(e.id,/^(proverb|yoji|idiom)-\d{4}$/);assert(e.id.startsWith(e.category+'-'));
 assert(!ids.has(e.id));ids.add(e.id);assert(!words.has(e.word));words.add(e.word);
 assert(Object.hasOwn(counts,e.category));counts[e.category]++;
 assert([1,2,3,4].includes(e.level));assert(['draft','verified'].includes(e.reviewStatus));
 for(const k of ['synonyms','antonyms','tags','quizTypes'])assert(Array.isArray(e[k])&&e[k].every(x=>typeof x==='string'&&x.trim()));
 assert(['literal','situation'].includes(e.imageKind));
 const p=e.images[e.imageKind];
 if(p!==null){
  assert(['illustrations/'+e.id+'.svg','illustrations/'+e.id+'.webp'].includes(p));assert(!paths.has(p));paths.add(p);assert(e.imageAlt.trim());
  const bytes=validateArt(new URL('../public/'+p,import.meta.url),p);
  if(p.endsWith('.svg')){
    const svg=bytes.toString('utf8');assert(svg.includes('viewBox="0 0 320 210"')&&svg.includes('<title>'));
    assert(!/<(?:text|script|image|foreignObject)\b/i.test(svg));
  }
  const digest=createHash('sha256').update(bytes).digest('hex');assert(!drawings.has(digest));drawings.add(digest);
 }else{assert.equal(e.images.literal,null);assert.equal(e.images.situation,null)}
 assert(e.images[e.imageKind==='literal'?'situation':'literal']===null);
 if(e.reviewStatus==='draft')assert(e.quizTypes.length===0);
}
assert.deepEqual(counts,{proverb:81,yoji:70,idiom:70});
assert.deepEqual(new Set(manifest),paths);assert.equal(manifest.length,paths.size);
for(const e of entries)for(const w of [...e.synonyms,...e.antonyms])assert(words.has(w)&&w!==e.word,'related word '+w);
console.log(entries.length+' entries and '+paths.size+' unique dictionary illustrations: structural validation passed; semantic review pending.');

// 0.8.11: verify the imported bytes for the nine reviewed WebP images.
const art011={
  "illustrations/yoji-0014.webp": "867633a01bdfa3dbbdc714cd92db30397d3e048f98fc10ace392f8fb7e43e934",
  "illustrations/yoji-0015.webp": "96f96f165a28e783248e2cc7f90520c65456290de9b759a1cdd483d5545e21ef",
  "illustrations/yoji-0016.webp": "9fa0148f541484036c1209c81d9487ef0c82c39b24e2b777d864f6a3e376de0d",
  "illustrations/yoji-0017.webp": "be13d5b44e9d72ec65490e653a347d87fe46c7caf5fd57d28961f7ca8e7c77d2",
  "illustrations/yoji-0018.webp": "fe43e1edef84a4aba1c5f046b1bff71b7b328a4aa5a0b9327ff94e0cb6ac43fb",
  "illustrations/yoji-0020.webp": "9cdbf88ad1a9bb936cc5345637628b6bcbe03521537ea48f0779859ac9a18e55",
  "illustrations/yoji-0021.webp": "4c81bd9dc6327e304295583d624b64a4b6647660cc8a0e8699bac41cbe7c6ce6",
  "illustrations/yoji-0022.webp": "ffe0770fd3102bbe4fed0c06540aceed0148cb46c853636deacf18a614ebcc80",
  "illustrations/yoji-0023.webp": "57d15c6a05392eb75f20045b6029db2614dd97a16eade1a6a271b0e25c3f66a4"
};
for(const [p,digest] of Object.entries(art011)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}

// 0.8.12: verify imported WebP files against their reviewed patch hashes.
const art012={
  "illustrations/yoji-0019.webp": "003a47f92c80d5c610ccdd496eac7713ae34b752d7c7bf957b13884befb06ff7",
  "illustrations/yoji-0024.webp": "2d36dbdfe3dc115a29f6b9f62e7b93981ddc53c58681d85d6ca9a9e9040410c0",
  "illustrations/yoji-0025.webp": "1004862ef06f250362c3920cd1f013790a2d05393042285a4014569561b2b407",
  "illustrations/yoji-0026.webp": "4202ab5ed63a7801f0a48670873bb7c29acf6ff50d6523a889c2084cbe603f0e",
  "illustrations/yoji-0027.webp": "f7f457761bc3e4c77ec4303998029442ed4fd220171c7b65d4847449217dbd3c",
  "illustrations/yoji-0028.webp": "ee1d955694dd992230a2480877c72acd30b0d26bf893be2becd1331c83d13259",
  "illustrations/yoji-0030.webp": "dac2c4b8efac30d075ceeefff9d45d334e5c62e3322be7755e9efe1ad4208088",
  "illustrations/yoji-0031.webp": "c06801be40272850637e6f034acc8cf55feef6489a110b83ddecb41cceb4cf7b",
  "illustrations/yoji-0032.webp": "0c2b3b21b1bfd35f0f8181c033131c9efdc9b6b68cbc3f7efc47ffcc425df8b0"
};
for(const [p,digest] of Object.entries(art012)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}
