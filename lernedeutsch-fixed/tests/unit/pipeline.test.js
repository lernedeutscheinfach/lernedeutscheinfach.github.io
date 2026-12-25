import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp, gemini, geminiStream, promptOf, wait } from './harness.js';

const answer = extra => ({ baseForm: 'x', georgianMeaning: 'მნიშვნელობა', sentenceTranslation: 'თარგმანი', ...extra });
const call = (app, word, sentence, rest = '') =>
  app.run(`fetchGeminiAnalysis(${JSON.stringify(word)}, ${JSON.stringify(sentence)}${rest})`);
const later = (ms, response) => new Promise(resolve => setTimeout(() => resolve(response()), ms));

test('concurrent and repeated lookups share one request', async () => {
  const app = await loadApp({ geminiHandler: () => later(40, () => gemini(answer({ baseForm: 'das Haus' }))) });
  const [a, b] = await Promise.all([call(app, 'Haus', 'Das Haus.'), call(app, 'Haus', 'Das Haus.')]);
  assert.equal(a.baseForm, 'das Haus');
  assert.equal(b.baseForm, 'das Haus');
  await call(app, 'Haus', 'Das Haus.');
  assert.equal(app.geminiRequests().length, 1);
  assert.ok(app.requests.every(r => !r.url.endsWith('/models')), 'no model list request');
  app.close();
});

test('a new click does not cancel the previous request', async () => {
  const app = await loadApp({ geminiHandler: () => later(30, () => gemini(answer())) });
  const first = call(app, 'Haus', 'Das Haus.');
  const second = call(app, 'Hund', 'Der Hund.');
  await Promise.all([first, second]);
  assert.equal(app.geminiRequests().length, 2);
  assert.ok(app.geminiRequests().every(r => !r.signal.aborted));
  app.close();
});

test('the paragraph prefetch does not replace the focused answer', async () => {
  const sentence = 'Das fällt mir leicht.';
  const app = await loadApp({ geminiHandler: () => gemini(answer({
    baseForm: 'leicht·fallen', georgianMeaning: 'უადვილდება',
    paragraphWords: [{ surface: 'leicht', sentence, baseForm: 'leicht', georgianMeaning: 'მსუბუქი' }]
  })) });
  const first = await call(app, 'leicht', sentence);
  const second = await call(app, 'leicht', sentence);
  assert.equal(second.baseForm, first.baseForm);
  assert.equal(second.georgianMeaning, 'უადვილდება');
  assert.equal(app.geminiRequests().length, 1);
  app.close();
});

test('an answer for one sentence is not reused where the word means something else', async () => {
  const app = await loadApp({ geminiHandler: r => gemini(answer({
    baseForm: promptOf(r).includes('Koffer') ? 'leicht' : 'leicht·fallen'
  })) });
  await call(app, 'leicht', 'Das fällt mir leicht.');
  const other = await call(app, 'leicht', 'Der Koffer ist leicht.');
  assert.equal(other.baseForm, 'leicht');
  assert.equal(app.geminiRequests().length, 2);
  app.close();
});

test('the same word twice in one sentence has two cache entries', async () => {
  const app = await loadApp({ geminiHandler: () => gemini(answer()) });
  const sentence = 'Er steht auf und steht dort.';
  await call(app, 'steht', sentence, ", false, '', false, { tokenIdx: 1 }");
  await call(app, 'steht', sentence, ", false, '', false, { tokenIdx: 4 }");
  assert.equal(app.geminiRequests().length, 2);
  app.close();
});

test('a wrong cached lemma from the old version is asked again, and a bad AI lemma is corrected', async () => {
  const app = await loadApp({ geminiHandler: () => gemini(answer({ baseForm: 'leicht' })) });
  app.run(`state.aiCache['leicht::Deutsch fällt mir leicht.'] = { word: 'leicht', baseForm: 'leicht', georgianMeaning: 'მსუბუქი', source: 'gemini-paragraph' }`);
  const result = await call(app, 'leicht', 'Deutsch fällt mir leicht.');
  assert.equal(app.geminiRequests().length, 1);
  assert.match(result.baseForm, /leicht·fallen/);
  assert.equal(result.rektion, 'jemandem (Dativ) leicht·fallen');
  app.close();
});

test('the target word is returned before the rest of the paragraph has arrived', async () => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const full = JSON.stringify({ ...answer({ baseForm: 'das Haus' }), sentences: [{ de: 'Er ist alt.', ka: 'ის ძველია.' }], paragraphWords: [] });
  const cut = full.indexOf(',"sentences"') + ',"sentences":'.length;
  const app = await loadApp({ geminiHandler: () => geminiStream([full.slice(0, cut), full.slice(cut)], gate) });
  const result = await call(app, 'Haus', 'Das Haus.', ", false, 'Das Haus. Er ist alt.'");
  assert.equal(result.baseForm, 'das Haus');
  assert.equal(app.run(`state.aiCache['__sent__::Er ist alt.']`), undefined);
  release();
  await wait(30);
  assert.equal(app.run(`state.aiCache['__sent__::Er ist alt.']`), 'ის ძველია.');
  app.close();
});

test('while a paragraph is loading, another word asks only for itself', async () => {
  const app = await loadApp({ geminiHandler: () => later(30, () => gemini(answer())) });
  const paragraph = 'Das Haus ist alt.';
  await Promise.all(['Haus', 'alt'].map(word => call(app, word, paragraph, `, false, ${JSON.stringify(paragraph)}`)));
  const prompts = app.geminiRequests().map(promptOf);
  assert.equal(prompts.filter(p => p.includes('paragraphWords')).length, 1);
  app.close();
});

test('low thinking level, and a retry without it when the model rejects it', async () => {
  const app = await loadApp({ geminiHandler: r => r.body.generationConfig.thinkingConfig
    ? new Response(JSON.stringify({ error: { message: 'thinking_level is not supported' } }), { status: 400 })
    : gemini(answer()) });
  const result = await call(app, 'Haus', 'Das Haus.');
  assert.equal(result.source, 'gemini');
  assert.equal(app.geminiRequests()[0].body.generationConfig.thinkingConfig.thinkingLevel, 'low');
  assert.equal(app.geminiRequests()[0].body.generationConfig.temperature, undefined);
  assert.equal(app.geminiRequests().length, 2);
  app.close();
});

test('a rejected key is not tried on every model', async () => {
  const app = await loadApp({ geminiHandler: () => new Response(JSON.stringify({ error: { message: 'API key not valid' } }), { status: 400 }) });
  await call(app, 'Haus', 'Das Haus.');
  assert.equal(app.geminiRequests().length, 1);
  app.close();
});

test('a rate-limited model is skipped on the next lookup', async () => {
  let first = true;
  const app = await loadApp({ geminiHandler: () => {
    if (!first) return gemini(answer());
    first = false;
    return new Response('{"error":{"message":"quota"}}', { status: 429 });
  } });
  await call(app, 'Haus', 'Das Haus.');
  await call(app, 'Hund', 'Der Hund.');
  const models = app.geminiRequests().map(r => r.url.match(/models\/([^:]+)/)[1]);
  assert.deepEqual(models, ['gemini-helium', 'gemini-4-hydrogen', 'gemini-4-hydrogen']);
  app.close();
});

test('changing account aborts requests and their answers are dropped', async () => {
  const app = await loadApp({ geminiHandler: r => new Promise((resolve, reject) => {
    r.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  }) });
  const pending = call(app, 'Haus', 'Das Haus.').then(() => 'answered', e => e.name);
  await wait(10);
  app.run('clearPrivateViews()');
  assert.equal(await pending, 'AbortError');
  assert.equal(app.geminiRequests()[0].signal.aborted, true);
  app.close();
});
