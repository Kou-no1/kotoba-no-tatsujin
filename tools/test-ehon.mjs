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

// 0.8.24: validate the ten reviewed feelings cards and their exact WebP bytes.
const feelings024={
  "ehon/feelings-002.webp": "89ee9c49d6d37038bca51070425c161b5ae21018475429031745a1ca6ee3f827",
  "ehon/feelings-003.webp": "98fdd5c345282f4bdd2f30010305def984d215c235a5f83ad989b259adee5b81",
  "ehon/feelings-004.webp": "7870bf47e0955f5ebe4f90bd6889b2eb6192f4eb660348a9f31e2ce9b2aee30e",
  "ehon/feelings-005.webp": "8c8311e75e7bdd705476bba962a0fdeb5a802dc8e9bb81d3278b7b5230af3077",
  "ehon/feelings-006.webp": "265532f3f4ed0a8225ca50ee00db7fc394569747c5a31cdaec703959d3cb32ee",
  "ehon/feelings-007.webp": "9303407f6bde0f75849c62be97924a06773b9bd8736f76d61bf092771c894229",
  "ehon/feelings-008.webp": "230bb30c6e2f4552ddb203f864e9bae4c2fa463c6a4a1138d43091e42089535f",
  "ehon/feelings-009.webp": "44c3d72c55cab96446716b44753b6eca03364bbdeb7aebd5348ccd06f6a4917c",
  "ehon/feelings-010.webp": "15c369daba03d28d8ca70b3d576638aa9d45a74c7bdc27bd47dcfff457a44917",
  "ehon/feelings-011.webp": "798cd9163b1ad2e781bb44a105661bb6eae67f7c3e87704404f5f80ed416e52b"
};
for(const [p,digest] of Object.entries(feelings024)){
 const id=p.split('/').at(-1).replace('.webp','');
 const card=cards.find(c=>c.id===id);
 assert(card&&card.image===p,'missing reviewed card '+id);
 assert.equal(createHash('sha256').update(validateArt(new URL('../public/'+p,import.meta.url),p)).digest('hex'),digest,'card art checksum '+id);
}
