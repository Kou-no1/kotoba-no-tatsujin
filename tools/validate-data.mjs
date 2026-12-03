import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const entries=JSON.parse(readFileSync(new URL('../src/data/entries.json',import.meta.url),'utf8'));
assert(Array.isArray(entries)&&entries.length>0);
const ids=new Set(), words=new Set();
for(const e of entries){
  for(const key of ['id','word','reading','meaning','easyMeaning','example'])assert(typeof e[key]==='string'&&e[key].trim(),e.id+': '+key);
  assert(!ids.has(e.id),'duplicate id: '+e.id);ids.add(e.id);
  assert(!words.has(e.word),'duplicate word: '+e.word);words.add(e.word);
  assert(['proverb','yoji','idiom'].includes(e.category));
  assert([1,2,3,4].includes(e.level));
  assert(['draft','verified'].includes(e.reviewStatus));
  for(const key of ['synonyms','antonyms','tags','quizTypes'])assert(Array.isArray(e[key]));
  assert(e.images&&['literal','situation'].every(k=>e.images[k]===null||typeof e.images[k]==='string'));
  if(e.reviewStatus==='draft')assert(e.quizTypes.length===0,'unreviewed item in quiz');
}
console.log('Data structure validation: '+entries.length+' entries OK (not semantic verification).');
