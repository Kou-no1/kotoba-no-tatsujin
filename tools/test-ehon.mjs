import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {validateArt} from './art-validation.mjs';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const themes=json('../src/data/ehon.json'),manifest=json('../public/ehon/catalog.json');
const entries=json('../src/data/entries.json'),comics=json('../src/data/comics.json'),stories=json('../src/data/stories.json');
const cards=themes.flatMap(t=>t.cards);
assert.equal(themes.length,8);assert.equal(cards.length,196);assert.equal(new Set(cards.map(c=>c.id)).size,196);
for(const t of themes){assert(t.title&&t.description&&t.cards.length>0);for(const c of t.cards){assert(c.word&&c.prompt&&c.alt&&c.id.startsWith(t.id+'-'));assert(manifest.includes(c.image));validateArt(new URL('../public/'+c.image,import.meta.url),c.image);}}
assert.deepEqual(new Set(manifest),new Set(cards.map(c=>c.image)));
const ids=new Set(entries.map(e=>e.id));
assert.equal(comics.length,6);for(const c of comics){assert(ids.has(c.entryId));assert.equal(c.panels.length,4);assert.equal(new Set(c.options).size,4);assert(c.options.includes(c.entryId));assert(c.options.every(id=>ids.has(id)));}
assert.equal(stories.length,10);for(const s of stories)assert(s.word&&s.reading&&s.story&&s.meaning&&s.example&&s.source);
console.log('Ehon: 8 themes, 196 cards, 6 comics and 10 stories; asset and data integrity passed.');

// 0.8.23: reviewed first preschool illustration.
const {createHash}=await import('node:crypto');
const first=cards.find(c=>c.id==='feelings-001');
assert.equal(first.word,'うれしい');
assert.equal(first.image,'ehon/feelings-001.webp');
assert.equal(createHash('sha256').update(validateArt(new URL('../public/'+first.image,import.meta.url),first.image)).digest('hex'),"8b9d07817c84720b3e4e2f29d573379268cd77caf6dcdba62e6a5395f982512e",'first preschool illustration checksum');
