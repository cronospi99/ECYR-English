import { test } from '@playwright/test';
import { guard, open, expectHealthy, expectNoSideScroll } from './helpers';

/** Páginas principales: cargan sin errores y caben a lo ancho (celular y computador). */
const ROUTES = [
  '/',
  '/learn',
  '/learn/a1',
  '/learn/a1/1',
  '/learn/b2/1',
  '/learn/grammar',
  '/learn/grammar/animations',
  '/learn/foundations',
  '/exams/a1-cp1',
  '/practice',
  '/practice/verbs',
  '/practice/reading',
  '/practice/listening',
  '/practice/vocabulary',
  '/practice/review',
  '/practice/review?tab=words',
  '/practice/pronunciation',
  '/practice/quick-listening',
  '/placement',
  '/progress?tab=achievements',
  '/games',
  '/games/where-is-it',
  '/games/find-them',
  '/border-hop',
  '/play/fast-match',
  '/play/taxi-rush',
  '/play/would-you-rather',
  '/plan',
  '/progress',
  '/tasks',
  '/toefl',
  '/international',
  '/itep',
  '/itep/fill-blank?set=set-1',
  '/itep/error-id?set=set-1',
  '/itep/reading-2?set=r2-01',
  '/itep/mock?test=1',
  '/linguaskill',
  '/linguaskill/notice?set=b1-1',
  '/linguaskill/match-two?set=b1-1',
  '/linguaskill/gapped?set=b1-1',
  '/linguaskill/sentence?set=b1-1',
  '/linguaskill/reading-test',
  '/linguaskill/email?set=ls-we-01',
  '/linguaskill/recommendation?set=ls-sr-01',
  '/gep',
  '/gep/b1',
  '/gep/b1/exam',
  '/gep/c1/writing-2',
  '/gep/a2/speaking',
  '/aptis',
  '/aptis?tab=practica',
  '/aptis/reading-2',
  '/aptis/writing-1',
  '/aptis/speaking-2',
  '/aptis/mock-1',
  '/toefl/academic-passage?set=ap-01',
  '/toefl/build-sentence?set=set-1',
  '/toefl/complete-words?set=cw-01',
];

for (const path of ROUTES) {
  test(`abre ${path}`, async ({ page }) => {
    const errors = await guard(page);
    await open(page, path);
    await expectHealthy(page, errors);
    await expectNoSideScroll(page);
  });
}
