import type {Category, Entry, Level} from '../../types';

export type Filter = {
  category: Category | 'all';
  level: Level | 'all';
  search: string;
  tag: string;
  kana: string;
  favoritesOnly: boolean;
};
export const kanaGroups = [
  ['あ','あいうえお'],['か','かきくけこがぎぐげご'],['さ','さしすせそざじずぜぞ'],
  ['た','たちつてとだぢづでど'],['な','なにぬねの'],['は','はひふへほばびぶべぼぱぴぷぺぽ'],
  ['ま','まみむめも'],['や','やゆよ'],['ら','らりるれろ'],['わ','わをん']
] as const;
export function normalize(value: string):string {
  return value.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,char=>String.fromCharCode(char.charCodeAt(0)-0x60));
}
export function findEntries(entries:Entry[],filters:Filter,favorites:string[]):Entry[]{
  const terms=normalize(filters.search).trim().split(/\s+/).filter(Boolean);
  const group=kanaGroups.find(([label])=>label===filters.kana)?.[1];
  return entries.filter(e=>{
    const text=normalize([e.word,e.reading,e.meaning,e.easyMeaning,e.example,...e.tags,...e.synonyms,...e.antonyms].join(' '));
    return (filters.category==='all'||e.category===filters.category)
      && (filters.level==='all'||e.level===filters.level)
      && (!filters.tag||e.tags.includes(filters.tag))
      && (!group||group.includes(normalize(e.reading)[0]||'!'))
      && (!filters.favoritesOnly||favorites.includes(e.id))
      && terms.every(term=>text.includes(term));
  }).sort((a,b)=>a.reading.localeCompare(b.reading,'ja')||a.id.localeCompare(b.id));
}
