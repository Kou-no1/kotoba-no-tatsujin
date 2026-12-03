import raw from './entries.json';
import type { Category, Entry, Level } from '../types';
export const entries = raw as Entry[];
export const categories: Record<Category,string> = {proverb:'ことわざ',yoji:'四字熟語',idiom:'慣用句'};
export const levels: Record<Level,string> = {1:'小学生入門',2:'中学受験',3:'高校受験',4:'一般・教養'};
export const kankenUrl = 'https://manabitane.jp/kanken/';
