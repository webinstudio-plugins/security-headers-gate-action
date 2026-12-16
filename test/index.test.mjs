import assert from 'node:assert/strict';
import test from 'node:test';
import { meetsMinGrade, parseUrls, runGate } from '../index.js';

test('parseUrls normalizes bare hosts and comma/newline lists', () => {
  assert.deepEqual(parseUrls('stripe.com, https://github.com\nopenai.com'), [
    'https://stripe.com',
    'https://github.com',
    'https://openai.com',
  ]);
});

test('meetsMinGrade ranks A+ > A > B > C > D > E > F', () => {
  assert.equal(meetsMinGrade('A+', 'A'), true);
  assert.equal(meetsMinGrade('A', 'B'), true);
  assert.equal(meetsMinGrade('C', 'B'), false);
  assert.equal(meetsMinGrade('F', 'D'), false);
});

test('runGate passes free preview mode when grade meets threshold and fails when below', async () => {
  const mockFetch = async (url) => {
    if (String(url).includes('stripe.com')) {
      return new Response(JSON.stringify({ data: { finalUrl: 'https://stripe.com/', grade: 'A', score: 84, headers: { 'Permissions-Policy': { present: false } } } }), { status: 200 });
    }
    return new Response(JSON.stringify({ data: { finalUrl: 'https://openai.com/', grade: 'C', score: 61, headers: { 'X-Frame-Options': { present: false } } } }), { status: 200 });
  };

  const ok = await runGate({ urlsRaw: 'https://stripe.com', minGrade: 'B', failOnBelow: true, fetchImpl: mockFetch });
  assert.equal(ok.passed, true);
  assert.equal(ok.lowestGrade, 'A');

  await assert.rejects(
    () => runGate({ urlsRaw: 'https://openai.com', minGrade: 'B', failOnBelow: true, fetchImpl: mockFetch }),
    /below required minimum B/
  );
});
