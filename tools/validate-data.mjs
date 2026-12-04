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
