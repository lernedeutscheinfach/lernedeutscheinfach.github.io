import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp, gemini, promptOf, wait } from './harness.js';

const answer = extra => ({ baseForm: 'x', georgianMeaning: 'მნიშვნელობა', sentenceTranslation: 'თარგმანი', ...extra });

async function appWithText(content, handler) {
  const app = await loadApp({ geminiHandler: handler });
  app.run(`state.texts.push({ id: 't1', title: 'T', content: ${JSON.stringify(content)}, updatedAt: 1 });
    state.activeTextId = 't1'; renderReader();`);
  return app;
}
const token = (word, n = 0) => `document.querySelectorAll('.word-token[data-word="${word}"]')[${n}]`;

// The fields firestore.rules allows on a word document.
const CLOUD_FIELDS = ['occId', 'textId', 'textTitle', 'sentenceIdx', 'tokenIdx', 'startTokenIdx', 'endTokenIdx',
  'isPhrase', 'word', 'baseForm', 'article', 'partOfSpeech', 'rektion', 'georgianMeaning', 'sentence',
  'sentenceTranslation', 'grammarNote', 'synonyms', 'companionSurface', 'color', 'updatedAt'];

test('click, save, reopen and update a separable verb', async () => {
  const app = await appWithText('Deutsch fällt mir leicht.', () => gemini(answer({ baseForm: 'leicht', georgianMeaning: 'უადვილდება' })));
  await app.run(`openWordAnalysis(${token('leicht')})`);
  app.run(`applyWordMark('yellow')`);
  const saved = app.value(`state.savedWords['t1::s0::t3']`);
  assert.match(saved.baseForm, /leicht·fallen/);
  assert.equal(saved.georgianMeaning, 'უადვილდება');
  assert.ok(saved.companionSurface.includes('fällt'));

  // A saved word opens without a request, even with an empty cache.
  app.run(`state.aiCache = {}; closePopover()`);
  await app.run(`openWordAnalysis(${token('leicht')})`);
  assert.equal(app.geminiRequests().length, 1);
  assert.equal(app.run(`document.getElementById('popGeorgianMeaning').textContent`), 'უადვილდება');

  app.run(`applyWordMark('green')`);
  const updated = app.value(`state.savedWords['t1::s0::t3']`);
  assert.equal(updated.color, 'green');
  assert.equal(updated.baseForm, saved.baseForm);
  assert.equal(Object.keys(app.value('state.savedWords')).length, 1);
  app.close();
});

test('a saved phrase keeps its whole form and fits the cloud schema', async () => {
  const app = await appWithText('Die Länder sind eng verbunden.', () => gemini(answer({ baseForm: 'verbinden' })));
  await app.run(`openPhraseAnalysis('eng verbunden', 'Die Länder sind eng verbunden.', 0, 3, 4,
    { left: 0, top: 0, bottom: 0, width: 0, height: 0 })`);
  app.run(`applyWordMark('orange')`);
  const saved = app.value(`Object.values(state.savedWords)[0]`);
  assert.equal(saved.baseForm, 'eng verbunden sein');
  assert.equal(saved.rektion, 'verbunden sein mit + Dativ');
  assert.equal(saved.word, 'eng verbunden');
  const cloud = app.value(`wordToCloud(Object.values(state.savedWords)[0])`);
  assert.deepEqual(Object.keys(cloud).filter(k => !CLOUD_FIELDS.includes(k)), []);
  app.close();
});

test('words saved by the previous version survive reload and are not rewritten', async () => {
  const app = await loadApp();
  const old = { occId: 'welcome-intro::s0::t3', textId: 'welcome-intro', sentenceIdx: 0, tokenIdx: 3, isPhrase: false,
    word: 'alt', baseForm: 'alt', georgianMeaning: 'ძველი', sentence: 'x', color: 'yellow', updatedAt: 5 };
  app.run(`state.savedWords = { [${JSON.stringify(old.occId)}]: ${JSON.stringify(old)} };
    persistLocalState(); state.savedWords = {}; loadState(localScope);`);
  assert.deepEqual(app.value(`state.savedWords[${JSON.stringify(old.occId)}]`), old);
  app.close();
});

test('saving before the answer arrives is filled in afterwards', async () => {
  let release;
  const app = await appWithText('Er steht früh auf.', () => new Promise(resolve => { release = () => resolve(gemini(answer({ baseForm: 'auf·stehen' }))); }));
  const pending = app.run(`openWordAnalysis(${token('steht')})`);
  await wait(20);
  app.run(`applyWordMark('yellow')`);
  release();
  await pending;
  assert.equal(app.value(`state.savedWords['t1::s0::t1']`).georgianMeaning, 'მნიშვნელობა');
  app.close();
});

test('a failed forced refresh keeps the earlier cache entry', async () => {
  let fail = false;
  const app = await appWithText('Das Haus ist alt.', () => fail ? new Response('{}', { status: 500 }) : gemini(answer()));
  await app.run(`openWordAnalysis(${token('Haus')})`);
  fail = true;
  await app.run(`forceReanalyzeCurrentWord()`);
  assert.equal(app.value(`state.aiCache['haus::Das Haus ist alt.']`).georgianMeaning, 'მნიშვნელობა');
  app.close();
});

test('refreshing a manually added phrase keeps its id', async () => {
  const app = await appWithText('Das Haus ist alt.', () => gemini(answer()));
  app.run(`document.getElementById('manualPhraseInput').value = 'ins kalte Wasser springen'`);
  await app.run(`submitManualPhrase({ preventDefault() {} })`);
  await app.run(`forceReanalyzeCurrentWord()`);
  assert.match(app.run(`state.activeSelection.occId`), /^manual::/);
  app.close();
});

test('selecting text does not swallow the word it only touches', async () => {
  const app = await appWithText('Er ist eng verbunden.', () => gemini(answer()));
  app.run(`
    const tokens = document.querySelectorAll('.word-token');
    const range = document.createRange();
    range.setStart(tokens[2].firstChild, 0);
    range.setEnd(tokens[3].firstChild, tokens[3].textContent.length);
    const touching = document.createRange();
    touching.setStart(tokens[1].firstChild, tokens[1].textContent.length);
    touching.setEnd(range.endContainer, range.endOffset);
    window.getSelection = () => ({ isCollapsed: false, rangeCount: 1, toString: () => 'eng verbunden', getRangeAt: () => touching });
    handleTextSelectionPopover();`);
  assert.equal(app.run('state.activeSelection.word'), 'eng verbunden');
  app.close();
});

test('a manual phrase is located on whole words', async () => {
  const app = await appWithText('Der Vater hat Zeit. Er hat Geduld.');
  assert.equal(app.value(`findPhraseInActiveText('er hat')`).sentenceIdx, 1);
  app.close();
});

test('Anki export keeps two columns and marks every part of a split phrase', async () => {
  const app = await loadApp();
  app.run(`state.savedWords = { a: { occId: 'a', isPhrase: true, word: 'eng verbunden sein', baseForm: 'eng verbunden sein',
    rektion: 'verbunden sein mit + Dativ', georgianMeaning: 'კავშირშია', sentence: 'Sie sind eng miteinander verbunden.',
    synonyms: ['x'], companionSurface: [], color: 'yellow' } };
    window.__csv = null;
    window.Blob = class { constructor(parts) { window.__csv = parts.join(''); } };
    URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => {};
    HTMLAnchorElement.prototype.click = () => {};`);
  await app.run('exportAnkiCSV()');
  const csv = app.run('window.__csv');
  assert.equal(csv.split('\n').length, 1);
  assert.equal(csv.match(/","/g).length, 1);
  assert.match(csv, /<b style=""color:#1d4ed8;"">eng<\/b>/);
  assert.match(csv, /<b style=""color:#1d4ed8;"">verbunden<\/b>/);
  app.close();
});

test('the drawer search finds separable verbs typed without the dot', async () => {
  const app = await loadApp();
  app.run(`state.savedWords = { a: { occId: 'a', word: 'steht', baseForm: 'auf·stehen', georgianMeaning: 'ადგომა', color: 'yellow' } };
    document.getElementById('drawerSearchInput').value = 'aufstehen'; renderDrawerWordList();`);
  assert.match(app.run(`document.getElementById('drawerWordsList').textContent`), /auf·stehen/);
  app.close();
});

test('a homework word lookup does not cancel grading, and repeats are not saved twice', async () => {
  const app = await loadApp({ geminiHandler: r => new Promise(resolve => setTimeout(() =>
    resolve(gemini(promptOf(r) === 'grade' ? { score: 'ok' } : answer({ partOfSpeech: 'ზმნა' }))), promptOf(r) === 'grade' ? 60 : 5)) });
  const grading = app.run(`callGeminiMultimodalJson([{ text: 'grade' }])`);
  app.run(`const b = document.createElement('button'); b.dataset.word = 'geht'; document.body.appendChild(b);
    openHomeworkWord(b); openHomeworkWord(b);`);
  assert.equal((await grading).score, 'ok');
  assert.equal(app.geminiRequests().length, 2);
  app.run(`state.lastHwResult = { result: { missingWords: [{ baseForm: 'der Hund', georgianMeaning: 'ძაღლი' }] } };
    addHwWordToDictionary(0); addHwWordToDictionary(0);`);
  assert.equal(Object.keys(app.value('state.savedWords')).length, 1);
  app.close();
});

test('large homework history is trimmed for the cloud only', async () => {
  const app = await loadApp();
  const size = app.value(`(() => {
    const words = Array.from({ length: 400 }, () => ({ surface: 'Wort', georgianMeaning: 'სიტყვა'.repeat(6) }));
    state.hwHistory = Array.from({ length: 20 }, (_, i) => ({ id: 'h' + i, createdAt: 100 - i, result: { correctedText: 'x', finalWords: words } }));
    const cloud = hwHistoryForCloud(state.hwHistory);
    return { bytes: new TextEncoder().encode(JSON.stringify(cloud)).length, kept: cloud.length,
      newest: cloud[0].result.finalWords?.length, local: state.hwHistory[19].result.finalWords.length };
  })()`);
  assert.ok(size.bytes <= 850000);
  assert.deepEqual([size.kept, size.newest, size.local], [20, 400, 400]);
  app.run(`mergeCloudMeta({ hwHistory: hwHistoryForCloud(state.hwHistory), hwHistoryUpdatedAt: Date.now() })`);
  assert.equal(app.value(`state.hwHistory[19].result.finalWords.length`), 400);
  app.close();
});

test('without a key, the free fallback keeps the whole verb and is not requested twice', async () => {
  const app = await loadApp({ key: '' });
  app.run(`window.fetch = async url => { window.__urls = (window.__urls || []).concat(String(url));
    return String(url).includes('translate') ? new Response('[[["თარგმანი"]]]') : new Response('{}', { status: 500 }); };`);
  const run = () => app.run(`fetchGeminiAnalysis('leicht', 'Deutsch fällt mir leicht.')`);
  assert.match((await run()).baseForm, /leicht·fallen/);
  const count = app.run('window.__urls.length');
  await run();
  assert.equal(app.run('window.__urls.length'), count);
  assert.ok(app.run(`window.__urls.some(u => u.includes('q=leichtfallen'))`));
  app.close();
});

test('an uncertain phrase form is not shown or saved in place of the selection', async () => {
  const app = await appWithText('Er nimmt Rücksicht auf alle.', () => new Response('{}', { status: 500 }));
  app.run(`state.geminiKey = ''`);
  await app.run(`openPhraseAnalysis('nimmt Rücksicht auf', 'Er nimmt Rücksicht auf alle.', 0, 1, 3,
    { left: 0, top: 0, bottom: 0, width: 0, height: 0 })`);
  assert.equal(app.run('state.currentAnalysis.baseForm'), 'nimmt Rücksicht auf');
  app.close();
});
