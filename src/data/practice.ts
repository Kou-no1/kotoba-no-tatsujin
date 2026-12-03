import raw from './practice.json';
import {entries} from './catalog';
import type {Bank,PracticeCard} from '../engines/quizEngine';
export const practiceBank:Bank={entries,cards:raw as PracticeCard[]};
