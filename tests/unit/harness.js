// Loads index.html and every script in js/ into jsdom, the way the browser does.
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';

const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');

export const wait = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));

// Answer in the shape of the Gemini REST API.
export const gemini = object => new Response(JSON.stringify({
  candidates: [{ content: { parts: [{ text: JSON.stringify(object) }] } }]
}), { status: 200 });

// Server-sent events; `release` delays everything after the first chunk.
export function geminiStream(chunks, release) {
  const encoder = new TextEncoder();
  const event = text => encoder.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\r\n\r\n`);
  return new Response(new ReadableStream({
    async start(controller) {
      controller.enqueue(event(chunks[0]));
      if (release) await release;
      chunks.slice(1).forEach(c => controller.enqueue(event(c)));
      controller.close();
    }
  }), { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

export async function loadApp({ geminiHandler, key = 'AIzaTEST-KEY-0000000000' } = {}) {
  const html = read('index.html');
  const scripts = [...html.matchAll(/<script src="(js\/[^"?]+)[^"]*"><\/script>/g)].map(m => m[1]);
  const dom = new JSDOM(html.replace(/<script[^>]*><\/script>/g, ''), {
    runScripts: 'dangerously', url: 'https://lernedeutscheinfach.github.io/',
    virtualConsole: new VirtualConsole()     // Firebase cannot load here; keep output quiet
  });
  const w = dom.window;
  const requests = [];
  w.fetch = async (url, options = {}) => {
    const request = { url: String(url), body: options.body ? JSON.parse(options.body) : null, signal: options.signal };
    requests.push(request);
    if (request.url.includes('generativelanguage') && geminiHandler) return geminiHandler(request);
    return new Response('{}', { status: 500 });
  };
  Object.assign(w, { Response, TextDecoder, TextEncoder, AbortController, DOMException });
  w.CSS = { escape: s => s.replace(/["\\]/g, '\\$&') };
  w.scrollTo = () => {};
  w.Element.prototype.scrollIntoView = () => {};
  w.Range.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });
  for (const src of scripts) {
    const tag = w.document.createElement('script');
    tag.textContent = read(src);
    w.document.body.appendChild(tag);
  }
  await wait(60);                              // let DOMContentLoaded run loadState
  const run = code => w.eval(code);
  const call = (name, ...args) => run(`${name}(${args.map(a => JSON.stringify(a) ?? 'undefined').join(',')})`);
  // Copy values out of the jsdom realm so assert.deepEqual compares plain objects.
  const value = code => JSON.parse(run(`JSON.stringify(${code})`));
  run(`state.geminiKey = ${JSON.stringify(key)}`);
  const geminiRequests = () => requests.filter(r => r.url.includes('generativelanguage'));
  return { w, run, call, value, requests, geminiRequests, close: () => w.close() };
}

export const promptOf = request => request.body.contents[0].parts[0].text;
