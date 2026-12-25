import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './harness.js';

let app;
before(async () => { app = await loadApp(); });
after(() => app.close());

// Unit of the first occurrence of `word` in `sentence`.
const unitOf = (word, sentence) => app.value(`getLexicalUnit(${JSON.stringify(word)}, ${JSON.stringify(sentence)})`);
const lemmaOf = (word, sentence) => unitOf(word, sentence)?.lemma ?? null;

const cases = (name, expected, list) => test(name, () => {
  for (const [word, sentence] of list) assert.equal(lemmaOf(word, sentence), expected, `${word} | ${sentence}`);
});

cases('leichtfallen in all its forms', 'leichtfallen', [
  ['leicht', 'Deutsch fällt mir leicht.'],
  ['fällt', 'Deutsch fällt mir leicht.'],
  ['leicht', 'Es fiel ihm nicht leicht.'],
  ['leichtgefallen', 'Die Prüfung ist mir leichtgefallen.'],
  ['gefallen', 'Die Prüfung ist mir leicht gefallen.'],
  ['leichtfällt', 'Ich weiß, dass dir das leichtfällt.'],
  ['leicht', 'Es fällt ihnen leicht, die Jugendlichen zu finden.']
]);
cases('the same construction with schwer', 'schwerfallen', [
  ['schwer', 'Der Abschied fällt mir schwer.'], ['fiel', 'Das Aufstehen fiel ihm schwer.']
]);
cases('aufstehen', 'aufstehen', [
  ['steht', 'Er steht früh auf.'], ['auf', 'Er steht früh auf, weil er arbeitet.'],
  ['aufgestanden', 'Ich bin früh aufgestanden.'], ['aufzustehen', 'Er versucht, früh aufzustehen.'],
  ['aufsteht', 'Sie sagt, dass sie früh aufsteht.']
]);
cases('anrufen', 'anrufen', [
  ['ruft', 'Sie ruft mich an.'], ['an', 'Sie ruft mich an.'],
  ['angerufen', 'Er hat mich angerufen.'], ['rief', 'Gestern rief er seine Mutter an.']
]);
cases('teilnehmen', 'teilnehmen', [
  ['nimmt', 'Er nimmt an dem Kurs teil.'], ['teilgenommen', 'Wir haben teilgenommen.']
]);
cases('sich interessieren', 'interessieren', [
  ['interessiert', 'Er interessiert sich für Kunst.'], ['sich', 'Er interessiert sich für Kunst.']
]);

test('government and reflexive pronoun are kept', () => {
  const interest = unitOf('interessiere', 'Ich interessiere mich für Musik.');
  assert.equal(interest.rektion, 'sich interessieren für + Akkusativ');
  assert.deepEqual([...interest.companions].sort(), ['für', 'mich']);
  assert.equal(unitOf('nimmt', 'Er nimmt an dem Kurs teil.').rektion, 'teilnehmen an + Dativ');
});

test('unrelated uses are not merged', () => {
  assert.equal(lemmaOf('leicht', 'Die Tasche ist leicht.'), 'leicht');
  assert.notEqual(lemmaOf('leicht', 'Der leichte Koffer fällt um.'), 'leichtfallen');
  assert.equal(lemmaOf('fällt', 'Der Baum fällt um.'), 'umfallen');
  assert.equal(unitOf('ab', 'Ab und zu regnet es.'), null);
  assert.equal(unitOf('Zimmer', 'Das Zimmer ist klein.'), null);
});

test('strong and irregular verb forms', () => {
  const forms = {
    ging: 'gehen', gegangen: 'gehen', war: 'sein', hatte: 'haben', wurde: 'werden', sah: 'sehen',
    gibt: 'geben', nahm: 'nehmen', isst: 'essen', las: 'lesen', brachte: 'bringen', dachte: 'denken',
    weiß: 'wissen', konnte: 'können', musste: 'müssen', gefunden: 'finden', gesprochen: 'sprechen',
    trifft: 'treffen', hält: 'halten', läuft: 'laufen', stirbt: 'sterben', geschrieben: 'schreiben'
  };
  for (const [form, infinitive] of Object.entries(forms)) {
    const found = app.value(`(Morph.forms.get(${JSON.stringify(form)}) || []).map(e => e.inf)`);
    assert.ok(found.includes(infinitive), `${form} → ${infinitive}, got ${found}`);
  }
});

test('adjective declension and comparison', () => {
  const forms = {
    schönen: 'schön', kleines: 'klein', neuem: 'neu', größeren: 'groß', besten: 'gut',
    höher: 'hoch', teuren: 'teuer', dunklen: 'dunkel', ältesten: 'alt'
  };
  for (const [form, lemma] of Object.entries(forms)) {
    assert.equal(app.value(`Morph.adjectiveLemma(${JSON.stringify(form)})?.lemma ?? null`), lemma, form);
  }
});

test('selected phrases stay whole', () => {
  const phrase = (text, sentence = text) => app.value(`Morph.analyzePhrase(${JSON.stringify(text)}, ${JSON.stringify(sentence)})`);
  for (const [text, sentence] of [
    ['eng verbunden sein'], ['ist eng verbunden'], ['sind eng miteinander verbunden'],
    ['eng verbunden', 'Die Länder sind eng verbunden.'],
    ['eng mit der Natur verbunden sein']
  ]) {
    const unit = phrase(text, sentence);
    assert.equal(unit.baseForm, 'eng verbunden sein', text);
    assert.equal(unit.rektion, 'verbunden sein mit + Dativ', text);
  }
  assert.equal(phrase('interessiert sich für').baseForm, 'sich interessieren für');
  assert.equal(phrase('teilnehmen an').baseForm, 'teil·nehmen an');
  assert.equal(phrase('nimmt an', 'Er nimmt an dem Kurs teil.').baseForm, 'teil·nehmen an');
  assert.equal(phrase('warten auf').baseForm, 'warten auf');
  assert.equal(phrase('fällt ihnen leicht').baseForm, 'leicht·fallen');
});

test('a certain local lemma corrects an answer that lost part of the unit', () => {
  const fix = base => app.value(`Morph.reconcile({ baseForm: ${JSON.stringify(base)}, companionSurface: [] },
    getLexicalUnit('leicht', 'Deutsch fällt mir leicht.'), 'leicht').baseForm`);
  for (const wrong of ['leicht', 'fallen']) assert.match(fix(wrong), /leicht·fallen/);
  assert.equal(fix('leichtfallen'), 'leichtfallen');
});
