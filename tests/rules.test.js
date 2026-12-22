import { test, before, after, beforeEach } from 'node:test';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, getDocs, collection, serverTimestamp,
} from 'firebase/firestore';
import { readFileSync } from 'node:fs';

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-lerne',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const alice = () => env.authenticatedContext('alice').firestore();
const bob = () => env.authenticatedContext('bob').firestore();
const anon = () => env.unauthenticatedContext().firestore();

const meta = (extra = {}) => ({
  schemaVersion: 3, updatedAt: 1, hwHistory: [], hwHistoryUpdatedAt: 5,
  activeTextId: 't1', activeTextUpdatedAt: 1,
  deletedTextIds: {}, deletedWordIds: {}, ...extra,
});
const word = (extra = {}) => ({
  occId: 'a|1|2', word: 'Haus', georgianMeaning: 'სახლი', color: 'yellow',
  updatedAt: 1, syncedAt: serverTimestamp(), ...extra,
});
const text = (extra = {}) => ({
  id: 't1', title: 'სათაური', content: 'Hallo Welt', syncedAt: serverTimestamp(), ...extra,
});
const lex = (extra = {}) => ({ word: 'Haus', georgianMeaning: 'სახლი', ...extra });

// ---------- მომხმარებლის პროფილი ----------
test('პროფილი: შეუსვლელი ვერ წერს და ვერ კითხულობს', async () => {
  await assertFails(setDoc(doc(anon(), 'users/alice'), meta()));
  await assertFails(getDoc(doc(anon(), 'users/alice')));
});

test('პროფილი: სხვა მომხმარებლის მონაცემებს ვერ კითხულობს', async () => {
  await assertSucceeds(setDoc(doc(alice(), 'users/alice'), meta()));
  await assertFails(getDoc(doc(bob(), 'users/alice')));
});

test('პროფილი: მფლობელი წერს schemaVersion 3 და hwHistoryUpdatedAt-ით', async () => {
  await assertSucceeds(setDoc(doc(alice(), 'users/alice'), meta()));
});

test('პროფილი: schemaVersion 4 უარყოფილია', async () => {
  await assertFails(setDoc(doc(alice(), 'users/alice'), meta({ schemaVersion: 4 })));
});

test('პროფილი: უცნობი ველი უარყოფილია', async () => {
  await assertFails(setDoc(doc(alice(), 'users/alice'), meta({ hack: true })));
});

test('პროფილი: ახალ ვერსიაში texts ველი უარყოფილია', async () => {
  await assertFails(setDoc(doc(alice(), 'users/alice'), meta({ texts: [] })));
});

test('პროფილი: ძველი texts/savedWords შეიძლება დარჩეს უცვლელი', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'users/alice'), {
      schemaVersion: 1, texts: [{ id: 'x' }], savedWords: { a: { word: 'x' } },
    });
  });
  await assertSucceeds(setDoc(doc(alice(), 'users/alice'), meta({
    texts: [{ id: 'x' }], savedWords: { a: { word: 'x' } },
  })));
});

test('პროფილი: ძველი texts-ის შეცვლა უარყოფილია', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'users/alice'), {
      schemaVersion: 1, texts: [{ id: 'x' }], savedWords: {},
    });
  });
  await assertFails(setDoc(doc(alice(), 'users/alice'), meta({
    texts: [{ id: 'CHANGED' }], savedWords: {},
  })));
});

// ---------- სიტყვები ----------
test('სიტყვა: სწორი ჩანაწერი ინახება', async () => {
  await assertSucceeds(setDoc(doc(alice(), 'users/alice/words/w1'), word()));
});

test('სიტყვა: ცუდი ფერი უარყოფილია', async () => {
  await assertFails(setDoc(doc(alice(), 'users/alice/words/w1'), word({ color: 'red' })));
});

test('სიტყვა: ზედმეტი ველი უარყოფილია', async () => {
  await assertFails(setDoc(doc(alice(), 'users/alice/words/w1'), word({ extra: 1 })));
});

test('სიტყვა: სხვის სიაში ჩაწერა უარყოფილია', async () => {
  await assertFails(setDoc(doc(bob(), 'users/alice/words/w1'), word()));
});

test('სიტყვა: სხვის სიტყვებს ვერ კითხულობს', async () => {
  await assertSucceeds(setDoc(doc(alice(), 'users/alice/words/w1'), word()));
  await assertFails(getDocs(collection(bob(), 'users/alice/words')));
});

// ---------- ტექსტები ----------
test('ტექსტი: სწორი ტექსტი ინახება', async () => {
  await assertSucceeds(setDoc(doc(alice(), 'users/alice/texts/t1'), text()));
});

test('ტექსტი: 25000 სიმბოლოზე გრძელი უარყოფილია', async () => {
  await assertFails(setDoc(doc(alice(), 'users/alice/texts/t1'),
    text({ content: 'a'.repeat(25001) })));
});

test('ტექსტი: წაშლის ნიშანი (deleted) სათაურის გარეშეც ინახება', async () => {
  await assertSucceeds(setDoc(doc(alice(), 'users/alice/texts/t1'),
    { id: 't1', deleted: true, syncedAt: serverTimestamp() }));
});

// ---------- საერთო ლექსიკონი ----------
test('ლექსიკონი: ნებისმიერი კითხულობს ერთ ჩანაწერს', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'sharedLexicon/e1'), lex());
  });
  await assertSucceeds(getDoc(doc(anon(), 'sharedLexicon/e1')));
});

test('ლექსიკონი: მთელი სიის წაკითხვა აკრძალულია', async () => {
  await assertFails(getDocs(collection(alice(), 'sharedLexicon')));
});

test('ლექსიკონი: შესული ამატებს, შეუსვლელი ვერა', async () => {
  await assertSucceeds(setDoc(doc(alice(), 'sharedLexicon/e1'), lex()));
  await assertFails(setDoc(doc(anon(), 'sharedLexicon/e2'), lex()));
});

test('ლექსიკონი: არსებულის შეცვლა უარყოფილია', async () => {
  await assertSucceeds(setDoc(doc(alice(), 'sharedLexicon/e1'), lex()));
  await assertFails(setDoc(doc(bob(), 'sharedLexicon/e1'), lex({ georgianMeaning: 'სხვა' })));
});

test('ლექსიკონი: ზედმეტი ველი უარყოფილია', async () => {
  await assertFails(setDoc(doc(alice(), 'sharedLexicon/e1'), lex({ extra: 'x' })));
});
