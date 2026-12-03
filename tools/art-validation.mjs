import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
export function validateArt(file,label='image'){
 const bytes=readFileSync(file);
 assert(bytes.length>20,'empty art '+label);
 if(label.endsWith('.svg')){
  const s=bytes.toString('utf8');
  assert(s.includes('<svg')&&s.trim().endsWith('</svg>'),'invalid SVG '+label);
 }else if(label.endsWith('.webp')){
  assert(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP','invalid WebP '+label);
  assert.equal(bytes.readUInt32LE(4)+8,bytes.length,'incomplete WebP '+label);
 }else throw Error('unsupported image '+label);
 return bytes;
}
