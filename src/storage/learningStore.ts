import {emptyLearning,validLearning} from '../engines/learning';
import type {Learning} from '../engines/learning';
const dbName='manabitane-kotoba-no-tatsujin-learning-v1';
const key='manabitane:kotoba-no-tatsujin:learning:v1';
let pending:Promise<unknown>=Promise.resolve();
function database():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  if(!('indexedDB' in window)){reject(new Error('IndexedDB unavailable'));return}
  const r=indexedDB.open(dbName,1);
  r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('state'))r.result.createObjectStore('state')};
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(new Error('blocked'));
 });
}
async function getDB():Promise<unknown>{const db=await database();try{return await new Promise((resolve,reject)=>{const r=db.transaction('state','readonly').objectStore('state').get('learning');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}finally{db.close()}}
async function setDB(value:Learning):Promise<void>{const db=await database();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('state','readwrite');tx.objectStore('state').put(value,'learning');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
function local():Learning|null{try{const v:unknown=JSON.parse(localStorage.getItem(key)||'null');return validLearning(v)?v:null}catch{return null}}
async function read():Promise<Learning>{const fallback=local();if(fallback)return fallback;try{const v=await getDB();return validLearning(v)?v:emptyLearning()}catch{return emptyLearning()}}
export async function loadLearning():Promise<Learning>{await pending.catch(()=>undefined);return read()}
export function updateLearning(change:(old:Learning)=>Learning):Promise<Learning>{
 const work=async()=>{const next=change(await read());if(!validLearning(next))throw new Error('invalid learning record');try{await setDB(next);try{localStorage.removeItem(key)}catch{/* noop */}}catch{localStorage.setItem(key,JSON.stringify(next))}return next};
 const job:Promise<Learning>=pending.catch(()=>undefined).then(async()=>{
  if(typeof navigator!=='undefined'&&navigator.locks)return await navigator.locks.request(dbName,work);
  return await work();
 });
 pending=job;return job;
}
export function downloadLearning(state:Learning){
 const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='kotoba-learning-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
