export type Category = 'proverb' | 'yoji' | 'idiom';
export type Level = 1 | 2 | 3 | 4;
export interface Entry {
  id: string;
  category: Category;
  word: string;
  reading: string;
  level: Level;
  meaning: string;
  easyMeaning: string;
  example: string;
  origin: string | null;
  synonyms: string[];
  antonyms: string[];
  tags: string[];
  images: { literal: string | null; situation: string | null };
  imageAlt: string;
  imageKind: 'literal' | 'situation';
  quizTypes: string[];
  reviewStatus: 'draft' | 'verified';
}
