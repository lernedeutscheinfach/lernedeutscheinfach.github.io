    // =========================================================================
    // 4. GERMAN GRAMMAR ENGINE (OFFLINE + GEMINI AI ENRICHMENT)
    // =========================================================================
    function getArticleBadgeInfo(articleRaw) {
      const art = (articleRaw || '').toLowerCase().trim();
      if (art === 'der') return { label: 'der', cls: 'bg-blue-100 text-blue-800 border border-blue-200' };
      if (art === 'die') return { label: 'die', cls: 'bg-rose-100 text-rose-800 border border-rose-200' };
      if (art === 'das') return { label: 'das', cls: 'bg-emerald-100 text-emerald-800 border border-emerald-200' };
      return null;
    }

    function aiPlaceholderMeaning() {
      return getConfiguredGeminiKeys().length > 0 ? 'მუშავდება AI-ით...' : 'დააჭირეთ „✎ შეცვლა“-ს ან ჩართეთ AI';
    }

    // Position of a word among the word tokens of a sentence; -1 when it is not a token of it.
    function findWordIndex(word, tokens, tokenIdx) {
      const words = tokens.filter(t => t.type === 'word');
      const norm = normalizeGerman(word);
      if (Number.isInteger(tokenIdx)) {
        return words[tokenIdx] && normalizeGerman(words[tokenIdx].text) === norm ? tokenIdx : -1;
      }
      return words.findIndex(t => normalizeGerman(t.text) === norm);
    }

    // Lexical unit (e.g. "leicht·fallen") of a clicked word or a selected phrase.
    function getLexicalUnit(word, sentence, isPhrase = false, tokenIdx) {
      if (isPhrase) return Morph.analyzePhrase(word, sentence);
      const idx = findWordIndex(word, tokenizeGermanSentence(sentence), tokenIdx);
      return idx < 0 ? null : Morph.analyzeWord(sentence, idx);
    }

    const CONTEXT_FREE_BUILTIN_POS = /არსებითი|საკუთარი|კავშირი|ზმნიზედა/;

    function analyzeLocally(word, sentence, sentenceTokens, tokenIdx) {
      const norm = normalizeGerman(word);
      const curatedSentence = Boolean(BUILTIN_SENTENCES[sentence.trim()]);
      const builtin = Object.prototype.hasOwnProperty.call(BUILTIN_LEXICON, norm) ? BUILTIN_LEXICON[norm] : null;
      const sentTranslation = BUILTIN_SENTENCES[sentence.trim()] || 'წინადადების დეტალური თარგმანისთვის დააკავშირეთ Gemini AI ან შეცვალეთ მნიშვნელობა ხელით.';

      // The built-in lexicon was written for the welcome text. Elsewhere only entries
      // that do not depend on context are reused, without government or companions.
      if (builtin && (curatedSentence || CONTEXT_FREE_BUILTIN_POS.test(builtin.partOfSpeech || ''))) {
        return {
          word,
          baseForm: builtin.baseForm,
          article: builtin.article || '',
          partOfSpeech: builtin.partOfSpeech || '',
          rektion: curatedSentence ? builtin.rektion || '' : '',
          georgianMeaning: builtin.georgianMeaning,
          sentenceTranslation: sentTranslation,
          grammarNote: curatedSentence ? builtin.grammarNote || '' : '',
          companionSurface: curatedSentence ? builtin.companionSurface || [] : [],
          source: 'builtin'
        };
      }

      const idx = findWordIndex(word, sentenceTokens, tokenIdx);
      const unit = idx < 0 ? null : Morph.analyzeWord(sentence, idx);
      const isCapitalized = /^[A-ZÄÖÜ]/.test(word) && idx !== 0;

      if (unit && (unit.confidence === 'high' || !/^[A-ZÄÖÜ]/.test(word))) {
        const partOfSpeech = unit.kind === 'adjective' ? 'ზედსართავი სახელი'
          : (unit.particle ? 'თავსართმოცილებადი ზმნა' : 'ზმნა');
        return {
          word,
          baseForm: unit.baseForm,
          article: '',
          partOfSpeech,
          rektion: unit.rektion || '',
          georgianMeaning: VERB_REKTION_RULES.find(r => r.formula === unit.rektion)?.meaning || aiPlaceholderMeaning(),
          sentenceTranslation: sentTranslation,
          grammarNote: unit.rektion ? `მართვა: ${unit.rektion}.` : `საწყისი ფორმა: ${unit.baseForm}.`,
          companionSurface: (unit.companions || []).filter(c => normalizeGerman(c) !== norm),
          source: 'heuristic'
        };
      }

      // Only suffixes that reliably determine the gender are used.
      let guessedArticle = '';
      if (isCapitalized) {
        if (/(ung|heit|keit|schaft|tät|ion)$/.test(norm)) guessedArticle = 'die';
        else if (/(chen|lein)$/.test(norm)) guessedArticle = 'das';
        else if (/(ling|ismus)$/.test(norm)) guessedArticle = 'der';
      }

      return {
        word,
        baseForm: guessedArticle ? `${guessedArticle} ${word}` : word,
        article: guessedArticle,
        partOfSpeech: isCapitalized ? 'არსებითი სახელი / სახელი' : 'სიტყვა',
        rektion: '',
        georgianMeaning: aiPlaceholderMeaning(),
        sentenceTranslation: sentTranslation,
        grammarNote: isCapitalized
          ? 'გერმანულში ყველა არსებითი სახელი იწყება დიდი ასოთი.'
          : 'კონტექსტური გრამატიკული გარჩევისთვის დააკავშირეთ Gemini AI.',
        companionSurface: [],
        source: 'fallback'
      };
    }

    const activeAnalysisControllers = new Set();
    const inFlightAnalyses = new Map();
    const paragraphsInFlight = new Set();
    const freeFallbackMemory = new Map();
    let activeHomeworkController = null;
    let activeKeyRoundRobin = 0;

    // Used when the signed-in account changes; a new click never cancels a paid request.
    function abortActiveAnalyses() {
      activeAnalysisControllers.forEach(c => c.abort());
      activeAnalysisControllers.clear();
      inFlightAnalyses.clear();
      paragraphsInFlight.clear();
      freeFallbackMemory.clear();
      activeHomeworkController?.abort();
    }

    function fetchWithTimeout(url, options = {}, ms = 8000) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), ms);
      return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
    }

    function getConfiguredGeminiKeys() {
      return (state.geminiKey || '')
        .split(/[\s,;]+/)
        .map(k => k.trim())
        .filter(k => k.length > 15 && !k.startsWith('gsk_'));
    }

    function getTodayDateStr() {
      return new Date().toISOString().slice(0, 10);
    }

    function loadAiUsageStats() {
      const today = getTodayDateStr();
      const empty = {
        date: today,
        gemini: { timestamps: [], dailyCount: 0, rateLimitedUntil: 0, lastError: '' }
      };
      try {
        const raw = localStorage.getItem(KEYS.AI_USAGE);
        if (!raw) return empty;
        const parsed = JSON.parse(raw);
        if (parsed.date !== today) return empty;
        const now = Date.now();
        parsed.gemini = parsed.gemini || { timestamps: [], dailyCount: 0, rateLimitedUntil: 0, lastError: '' };
        parsed.gemini.timestamps = (parsed.gemini.timestamps || []).filter(ts => now - ts < 60000);
        return parsed;
      } catch (_) {
        return empty;
      }
    }

    function recordAiUsage(engine, isRateLimitError = false, errMsg = '') {
      const stats = loadAiUsageStats();
      const bucket = stats.gemini;
      const now = Date.now();
      bucket.timestamps = (bucket.timestamps || []).filter(ts => now - ts < 60000);
      if (isRateLimitError) {
        bucket.rateLimitedUntil = now + 60000;
        bucket.lastError = errMsg || 'ლიმიტი ამოიწურა (429)';
      } else if (errMsg) {
        bucket.lastError = errMsg;
      } else {
        bucket.timestamps.push(now);
        bucket.dailyCount = (bucket.dailyCount || 0) + 1;
        bucket.rateLimitedUntil = 0;
        bucket.lastError = '';
      }
      try {
        localStorage.setItem(KEYS.AI_USAGE, JSON.stringify(stats));
      } catch (_) {}
      renderAiQuotaDashboard();
    }

    function renderAiQuotaDashboard() {
      const stats = loadAiUsageStats();
      const geminiKeys = getConfiguredGeminiKeys();
      const hasGemini = geminiKeys.length > 0;
      const now = Date.now();

      const gRpm = stats.gemini.timestamps.length;
      const gRpd = stats.gemini.dailyCount || 0;
      const maxRpm = Math.max(15, 15 * geminiKeys.length);
      const maxRpd = Math.max(500, 500 * geminiKeys.length);
      const gBadge = document.getElementById('geminiKeyStatusBadge');
      if (gBadge) {
        if (!hasGemini) {
          gBadge.textContent = 'არ წერია';
          gBadge.className = 'px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-700';
        } else if (stats.gemini.rateLimitedUntil > now) {
          const sec = Math.ceil((stats.gemini.rateLimitedUntil - now) / 1000);
          gBadge.textContent = `პაუზა (${sec}წმ)`;
          gBadge.className = 'px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800';
        } else if (gRpd >= maxRpd) {
          gBadge.textContent = 'დღიური ლიმიტი';
          gBadge.className = 'px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900';
        } else {
          gBadge.textContent = `მზადაა ✓ (${geminiKeys.length} გასაღები)`;
          gBadge.className = 'px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800';
        }
      }
      const gRpmEl = document.getElementById('geminiRpmLabel');
      const gRpdEl = document.getElementById('geminiRpdLabel');
      const gRpmBar = document.getElementById('geminiRpmBar');
      const gRpdBar = document.getElementById('geminiRpdBar');
      if (gRpmEl) gRpmEl.textContent = `${gRpm} / ${maxRpm}`;
      if (gRpdEl) gRpdEl.textContent = `${gRpd} / ${maxRpd}`;
      if (gRpmBar) gRpmBar.style.width = `${Math.min(100, (gRpm / maxRpm) * 100)}%`;
      if (gRpdBar) gRpdBar.style.width = `${Math.min(100, (gRpd / maxRpd) * 100)}%`;
    }

    function getBestSavedSentenceTranslation(sentence) {
      const cleanS = cleanSentenceKey(sentence);
      if (!cleanS) return '';
      // Saved words are synced between devices, so a corrected translation there wins.
      for (const w of Object.values(state.savedWords)) {
        if (w && cleanSentenceKey(w.sentence) === cleanS && w.sentenceTranslation && !w.sentenceTranslation.startsWith('წინადადების დეტალური')) {
          state.aiCache[`__sent__::${cleanS}`] = w.sentenceTranslation;
          return w.sentenceTranslation;
        }
      }
      if (state.aiCache[`__sentedit__::${cleanS}`]) return state.aiCache[`__sentedit__::${cleanS}`];
      if (BUILTIN_SENTENCES[cleanS]) return BUILTIN_SENTENCES[cleanS];
      if (state.aiCache[`__sent__::${cleanS}`]) return state.aiCache[`__sent__::${cleanS}`];

      const suffix = `::${cleanS}`;
      for (const [k, entry] of Object.entries(state.aiCache)) {
        if (k.endsWith(suffix) && entry && typeof entry === 'object' && entry.sentenceTranslation) {
          state.aiCache[`__sent__::${cleanS}`] = entry.sentenceTranslation;
          return entry.sentenceTranslation;
        }
      }
      return '';
    }

    // The first occurrence keeps the original key format; later occurrences of the
    // same word in one sentence get their own entry.
    function getAnalysisCacheKey(word, cleanSent, tokenIdx) {
      const norm = normalizeGerman(word);
      let occurrence = 0;
      if (Number.isInteger(tokenIdx) && tokenIdx > 0) {
        occurrence = tokenizeGermanSentence(cleanSent).filter(t => t.type === 'word')
          .slice(0, tokenIdx).filter(t => normalizeGerman(t.text) === norm).length;
      }
      return `${norm}${occurrence ? `#${occurrence}` : ''}::${cleanSent}`;
    }

    function isReusableCacheEntry(entry) {
      return Boolean(entry) && typeof entry === 'object' && entry.source !== 'free-translate' && entry.source !== 'groq';
    }

    const isNounEntry = entry => Boolean(entry.article) || /არსებითი|საკუთარი/.test(entry.partOfSpeech || '');

    function lookupLocalCache(word, sentence, { isPhrase = false, tokenIdx } = {}) {
      const normW = normalizeGerman(word);
      const cleanS = cleanSentenceKey(sentence);
      const unit = getLexicalUnit(word, cleanS, isPhrase, tokenIdx);
      const existingSentKa = getBestSavedSentenceTranslation(cleanS);

      // An answer that contradicts a certain local lemma is queried again.
      const exact = state.aiCache[getAnalysisCacheKey(word, cleanS, tokenIdx)];
      if (isReusableCacheEntry(exact) && !Morph.conflicts(unit, exact.baseForm)) {
        const hit = Morph.reconcile(exact, unit, normW);
        return { ...hit, sentenceTranslation: existingSentKa || hit.sentenceTranslation };
      }

      // Across sentences only nouns are reused: verbs and particles depend on context.
      const other = state.aiCache[`${normW}::__para__`];
      if (!isPhrase && !unit && isReusableCacheEntry(other) && isNounEntry(other)) {
        return { ...other, sentenceTranslation: existingSentKa };
      }
      return null;
    }

    async function fetchWiktionaryGrammar(word, depth = 0) {
      const cleanWord = String(word || '').replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').trim();
      if (!cleanWord || cleanWord.length < 2) return null;

      const candidates = [cleanWord];
      const cap = cleanWord.charAt(0).toUpperCase() + cleanWord.slice(1).toLowerCase();
      const low = cleanWord.toLowerCase();
      if (!candidates.includes(cap)) candidates.push(cap);
      if (!candidates.includes(low)) candidates.push(low);

      for (const term of candidates) {
        try {
          const url = `https://de.wiktionary.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&origin=*&titles=${encodeURIComponent(term)}`;
          const res = await fetchWithTimeout(url);
          if (!res.ok) continue;
          const data = await res.json();
          const pages = data?.query?.pages || {};
          const page = Object.values(pages)[0];
          if (!page || page.missing) continue;

          const wikitext = page?.revisions?.[0]?.slots?.main?.['*'] || '';
          if (!wikitext.includes('({{Sprache|Deutsch}})')) continue;

          const deSection = wikitext.split(/\n==\s*[^=]/)[0];

          const lemmaMatch = deSection.match(/\{\{Grundformverweis[^|}]*\|([^|}]+)/);
          if (lemmaMatch && lemmaMatch[1]) {
            const lemma = lemmaMatch[1].trim();
            if (depth < 2 && lemma && lemma.toLowerCase() !== term.toLowerCase()) {
              const lemmaData = await fetchWiktionaryGrammar(lemma, depth + 1);
              if (lemmaData) return lemmaData;
            }
          }

          const genusMatch = deSection.match(/\|Genus\s*=\s*([mfn])/i);
          const pluralMatch = deSection.match(/\|Nominativ Plural(?:\s*1)?\s*=\s*([^\n|}]+)/i);
          if (genusMatch) {
            const gMap = { m: 'der', f: 'die', n: 'das' };
            const art = gMap[genusMatch[1].toLowerCase()] || '';
            const plRaw = (pluralMatch?.[1] || '').replace(/<[^>]+>/g, '').replace(/\[|\]/g, '').trim();
            const plDisplay = plRaw && plRaw !== '—' && plRaw !== '-' ? ` (Pl. ${plRaw})` : '';
            return {
              baseForm: `${art} ${page.title}${plDisplay}`.trim(),
              article: art,
              partOfSpeech: 'არსებითი სახელი',
              grammarNote: `Wiktionary: ${art} ${page.title}${plDisplay}`
            };
          }

          if (/\{\{Wortart\|Verb\|Deutsch\}\}/.test(deSection)) {
            const praet = (deSection.match(/\|Präteritum_ich\s*=\s*([^\n|}]+)/i)?.[1] || '').trim();
            const part2 = (deSection.match(/\|Partizip II\s*=\s*([^\n|}]+)/i)?.[1] || '').trim();
            const forms = [praet, part2].filter(Boolean).join(', ');
            return {
              baseForm: forms ? `${page.title} (${forms})` : page.title,
              article: '',
              partOfSpeech: 'ზმნა',
              grammarNote: forms ? `Wiktionary: ძირითადი ფორმები — ${page.title} (${forms})` : `Wiktionary: ზმნის საწყისი ფორმა — ${page.title}`
            };
          }

          if (/\{\{Wortart\|Adjektiv\|Deutsch\}\}/.test(deSection)) {
            const komp = (deSection.match(/\|Komparativ\s*=\s*([^\n|}]+)/i)?.[1] || '').trim();
            const sup = (deSection.match(/\|Superlativ\s*=\s*([^\n|}]+)/i)?.[1] || '').trim();
            const deg = [komp, sup].filter(Boolean).join(', ');
            return {
              baseForm: page.title,
              article: '',
              partOfSpeech: 'ზედსართავი სახელი',
              grammarNote: deg ? `Wiktionary: შედარების ხარისხები — ${deg}` : 'Wiktionary: ზედსართავი სახელი'
            };
          }

          const posMatch = deSection.match(/\{\{Wortart\|([^|}]+)\|Deutsch\}\}/);
          if (posMatch) {
            return {
              baseForm: page.title,
              article: '',
              partOfSpeech: posMatch[1],
              grammarNote: `Wiktionary: ${page.title} (${posMatch[1]})`
            };
          }
        } catch (_) {}
      }
      return null;
    }

    async function translateSentenceQuickly(sentence) {
      const scopeAtStart = localScope;
      const cleanSent = cleanSentenceKey(sentence);
      if (!cleanSent) return '';
      const existing = getBestSavedSentenceTranslation(cleanSent);
      if (existing) return existing;
      try {
        const u = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=de&tl=ka&dt=t&q=${encodeURIComponent(cleanSent)}`;
        const r = await fetchWithTimeout(u);
        if (!r.ok) return '';
        const d = await r.json();
        if (!Array.isArray(d?.[0])) return '';
        const ka = d[0].map(part => part?.[0] || '').join('').trim();
        if (ka && localScope === scopeAtStart) {
          state.aiCache[`__sent__::${cleanSent}`] = ka;
          saveState();
        }
        return ka;
      } catch (_) {
        return '';
      }
    }

    async function enrichMissingSynonymsForSavedWords() {
      const scopeAtStart = localScope;
      const pending = Object.values(state.savedWords)
        .filter(w => !w.isPhrase && !(Array.isArray(w.synonyms) && w.synonyms.length > 0));
      let updated = false;
      for (let i = 0; i < pending.length; i += 6) {
        if (localScope !== scopeAtStart) return;
        await Promise.all(pending.slice(i, i + 6).map(async (w) => {
          const syns = await fetchGermanSynonymsFree(w.baseForm || w.word);
          const current = state.savedWords[w.occId];
          if (syns.length > 0 && current && localScope === scopeAtStart) {
            current.synonyms = syns;
            current.updatedAt = Date.now();
            updated = true;
          }
        }));
      }
      if (updated) saveState();
    }

    // Remembers Gemini models that are temporarily unusable for a given key
    // (daily/minute limit reached, or model not available), so the app skips them
    // instead of failing on every request. Stored per key fingerprint in this browser.
    const GEMINI_BLOCKS_STORAGE_KEY = 'lte_gemini_blocks_v1';

    function loadGeminiBlocks() {
      try {
        const parsed = JSON.parse(localStorage.getItem(GEMINI_BLOCKS_STORAGE_KEY) || '{}');
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch (_) { return {}; }
    }

    function pickAvailableGeminiModels(apiKey, models) {
      const blocks = loadGeminiBlocks();
      const fp = String(apiKey || '').slice(-8);
      const now = Date.now();
      const available = models.filter(m => !(blocks[fp + '|' + m] > now));
      // If every model is blocked, try them all anyway rather than failing outright.
      return available.length > 0 ? available : models;
    }

    async function blockGeminiModelAfterError(apiKey, model, res) {
      if (!res || (res.status !== 429 && res.status !== 404 && res.status !== 503)) return;
      let body = '';
      try { body = await res.text(); } catch (_) {}
      const isDaily = res.status === 429 && /PerDay|per day/i.test(body);
      const ms = res.status === 404 ? 6 * 3600 * 1000 : (isDaily ? 3600 * 1000 : 60 * 1000);
      try {
        const blocks = loadGeminiBlocks();
        const now = Date.now();
        Object.keys(blocks).forEach(k => { if (!(blocks[k] > now)) delete blocks[k]; });
        blocks[String(apiKey || '').slice(-8) + '|' + model] = now + ms;
        localStorage.setItem(GEMINI_BLOCKS_STORAGE_KEY, JSON.stringify(blocks));
      } catch (_) {}
    }

    const GEMINI_MODELS = [
      'gemini-helium',
      'gemini-4-hydrogen',
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite'
    ];
    const GEMINI_ATTEMPT_TIMEOUT_MS = 45000;
    // A clicked word should appear quickly: the fastest model goes first, and a model
    // that has shown nothing after a few seconds gives way to the next one.
    const LOOKUP_MODELS = [
      'gemini-3.5-flash-lite',
      'gemini-helium',
      'gemini-3.8-flash',
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite'
    ];
    const LOOKUP_FIRST_ANSWER_TIMEOUT_MS = 10000;

    // Vocabulary lookups need little reasoning; low levels answer much faster.
    function geminiGenerationConfig(model, withThinking = true) {
      const config = { responseMimeType: 'application/json' };
      if (withThinking) config.thinkingConfig = { thinkingLevel: model.includes('lite') ? 'minimal' : 'low' };
      return config;
    }

    // One request to one model. Retries once without thinkingConfig if it is rejected.
    async function postGemini(apiKey, model, parts, signal, stream = false) {
      const method = stream ? 'streamGenerateContent?alt=sse' : 'generateContent';
      const send = withThinking => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        signal,
        body: JSON.stringify({ contents: [{ parts }], generationConfig: geminiGenerationConfig(model, withThinking) })
      });
      const res = await send(true);
      if (res.status !== 400) return res;
      let body = '';
      try { body = await res.clone().text(); } catch (_) {}
      return /thinking/i.test(body) ? send(false) : res;
    }

    const geminiText = data => (data?.candidates?.[0]?.content?.parts || [])
      .filter(p => !p.thought).map(p => p.text || '').join('');

    // The target word's fields precede "sentences", so they can be shown before
    // the rest of the paragraph has been generated.
    function parseLeadingFields(text) {
      const cut = text.search(/,\s*"sentences"\s*:/);
      if (cut < 0) return null;
      try {
        const value = JSON.parse(`${text.slice(0, cut)}}`);
        return value && typeof value.georgianMeaning === 'string' && value.georgianMeaning.trim() ? value : null;
      } catch (_) { return null; }
    }

    async function readGeminiAnswer(res, onEarly) {
      // Only the streaming endpoint answers with server-sent events.
      const isStream = /event-stream/i.test(res.headers?.get('content-type') || '');
      if (!isStream || typeof res.body?.getReader !== 'function') return geminiText(await res.json());
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '', text = '', early = false;
      const consume = line => {
        if (!line.startsWith('data:')) return;
        try { text += geminiText(JSON.parse(line.slice(5))); } catch (_) {}
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop();
        lines.forEach(consume);
        if (!early) {
          const lead = parseLeadingFields(text);
          if (lead) { early = true; onEarly(lead); }
        }
      }
      consume(buffer + decoder.decode());
      return text;
    }

    async function callGeminiWithFallbackModels(prompt, signal, onEarly) {
      const geminiKeys = getConfiguredGeminiKeys();
      if (geminiKeys.length === 0) throw new Error('No Gemini API key');

      let lastError = null;
      const startKey = activeKeyRoundRobin;
      activeKeyRoundRobin = (activeKeyRoundRobin + 1) % geminiKeys.length;

      for (let kOffset = 0; kOffset < geminiKeys.length; kOffset++) {
        const apiKey = geminiKeys[(startKey + kOffset) % geminiKeys.length];
        for (const model of pickAvailableGeminiModels(apiKey, LOOKUP_MODELS)) {
          if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
          const attempt = new AbortController();
          const cancel = () => attempt.abort();
          signal.addEventListener('abort', cancel);
          let timer = setTimeout(cancel, LOOKUP_FIRST_ANSWER_TIMEOUT_MS);
          let shown = false;
          try {
            const res = await postGemini(apiKey, model, [{ text: prompt }], attempt.signal, Boolean(onEarly));
            if (res.ok) {
              const rawText = await readGeminiAnswer(res, lead => {
                shown = true;
                // The word is on screen; give the rest of the paragraph more time.
                clearTimeout(timer);
                timer = setTimeout(cancel, GEMINI_ATTEMPT_TIMEOUT_MS);
                onEarly?.(lead);
              });
              const parsedObj = JSON.parse(rawText || '{}');
              parsedObj._engine = 'gemini';
              recordAiUsage('gemini', false);
              return parsedObj;
            }

            await blockGeminiModelAfterError(apiKey, model, res.clone());
            let errDetail = `Gemini HTTP ${res.status}`;
            try {
              const errJson = await res.json();
              if (errJson?.error?.message) errDetail = `Gemini: ${errJson.error.message}`;
            } catch (_) {}
            recordAiUsage('gemini', res.status === 429, errDetail);
            if (!lastError && res.status !== 404) {
              lastError = new Error(errDetail);
              lastError.status = res.status;
            }
            // A rejected key fails on every model, so go to the next key.
            if (res.status === 401 || res.status === 403 || (res.status === 400 && /API key/i.test(errDetail))) break;
          } catch (err) {
            if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
            if (shown) throw err;   // the answer is already on screen; do not pay twice
            if (!lastError) lastError = err.name === 'AbortError' ? new Error('Gemini: პასუხი დაგვიანდა') : err;
          } finally {
            clearTimeout(timer);
            signal.removeEventListener('abort', cancel);
          }
        }
      }

      throw lastError || new Error('Gemini limit');
    }

    function normalizeGeorgianPos(rawPos) {
      const p = String(rawPos || '').trim().toLowerCase();
      if (!p) return '';
      if (p.includes('ქმედება') || p === 'verb' || p === 'ზმნა') return 'ზმნა';
      if (p.includes('substantiv') || p === 'noun' || p.includes('არსებითი')) return 'არსებითი სახელი';
      if (p.includes('adjektiv') || p === 'adjective' || p.includes('ზედსართავი')) return 'ზედსართავი სახელი';
      if (p === 'adverb' || p.includes('ზმნიზედა')) return 'ზმნიზედა';
      if (p.includes('präposition') || p === 'preposition' || p.includes('წინდებული')) return 'წინდებული';
      if (p.includes('konjunktion') || p === 'conjunction' || p.includes('კავშირი')) return 'კავშირი';
      if (p.includes('pronomen') || p === 'pronoun' || p.includes('ნაცვალსახელი')) return 'ნაცვალსახელი';
      if (p.includes('artikel') || p === 'article' || p.includes('არტიკლი')) return 'არტიკლი';
      if (p.includes('partikel') || p === 'particle' || p.includes('ნაწილაკი')) return 'ნაწილაკი';
      if (p.includes('phrase') || p.includes('ფრაზა')) return 'ფრაზა / გამოთქმა';
      return rawPos;
    }

    async function fetchGermanSynonymsFree(baseFormOrWord) {
      const cleanTerm = String(baseFormOrWord || '')
        .replace(/^(der|die|das)\s+/i, '')
        .replace(/·/g, '')
        .split('(')[0]
        .trim();
      if (!cleanTerm || cleanTerm.length < 2) return [];
      try {
        const res = await fetch(`https://www.openthesaurus.de/synonyme/search?q=${encodeURIComponent(cleanTerm)}&format=application/json`,
          { signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined });
        if (!res.ok) return [];
        const data = await res.json();
        const found = [];
        if (Array.isArray(data?.synsets)) {
          for (const synset of data.synsets) {
            if (!Array.isArray(synset?.terms)) continue;
            for (const t of synset.terms) {
              const term = (t?.term || '').replace(/\s*\(.*?\)\s*/g, '').trim();
              if (term && term.toLowerCase() !== cleanTerm.toLowerCase() && !found.includes(term)) {
                found.push(term);
                if (found.length >= 3) return found;
              }
            }
          }
        }
        return found;
      } catch (_) {
        return [];
      }
    }

    async function fetchFreeFallbackTranslation(word, cleanSent, isPhrase = false, reasonNote = '', tokenIdx) {
      const scopeAtStart = localScope;
      const memoryKey = `${localScope}|${getAnalysisCacheKey(word, cleanSent, tokenIdx)}|${isPhrase}`;
      if (freeFallbackMemory.has(memoryKey)) {
        return { ...freeFallbackMemory.get(memoryKey), fallbackReason: reasonNote || '' };
      }
      try {
        const unit = getLexicalUnit(word, cleanSent, isPhrase, tokenIdx);
        const lookupTerm = unit && unit.confidence === 'high' && !isPhrase ? unit.lemma : word;
        const settle = (promise, fallback) => promise.then(v => v, () => fallback);
        const translateTerm = async () => {
          const res = await fetchWithTimeout(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=de&tl=ka&dt=t&q=${encodeURIComponent(lookupTerm)}`);
          if (!res.ok) return '';
          const data = await res.json();
          return Array.isArray(data?.[0]) ? data[0].map(p => p?.[0] || '').join('').trim() : '';
        };
        const knownSentKa = getBestSavedSentenceTranslation(cleanSent);
        const [wordKa, sentKa, syns, wikiData] = await Promise.all([
          settle(translateTerm(), ''),
          knownSentKa ? Promise.resolve(knownSentKa) : translateSentenceQuickly(cleanSent),
          isPhrase ? Promise.resolve([]) : fetchGermanSynonymsFree(lookupTerm),
          isPhrase ? Promise.resolve(null) : settle(fetchWiktionaryGrammar(lookupTerm), null)
        ]);
        const localBase = isPhrase
          ? { baseForm: (unit?.confidence === 'high' && unit.baseForm) || word, article: '', partOfSpeech: 'მონიშნული ფრაზა', rektion: unit?.rektion || '', grammarNote: '', companionSurface: [] }
          : analyzeLocally(word, cleanSent, tokenizeGermanSentence(cleanSent), tokenIdx);

        // A certain local lemma wins over a dictionary lookup of the bare form.
        const useWiki = wikiData && !(unit && unit.confidence === 'high');
        const resolvedBase = (useWiki && wikiData.baseForm) || localBase.baseForm || word;
        const combinedNote = [
          reasonNote ? `[${reasonNote}]` : '',
          (useWiki && wikiData.grammarNote) || '',
          localBase.grammarNote || ''
        ].filter(Boolean).join(' ');

        if (localScope !== scopeAtStart) return null;
        const meaning = wordKa || (isPlaceholder(localBase.georgianMeaning) ? '' : localBase.georgianMeaning);
        const result = {
          word,
          baseForm: resolvedBase,
          article: (useWiki && wikiData.article) || localBase.article || '',
          partOfSpeech: (useWiki && wikiData.partOfSpeech) || localBase.partOfSpeech || '',
          rektion: localBase.rektion || '',
          georgianMeaning: meaning || '—',
          sentenceTranslation: sentKa || localBase.sentenceTranslation || '—',
          grammarNote: combinedNote,
          synonyms: syns,
          companionSurface: localBase.companionSurface || [],
          fallbackReason: reasonNote || '',
          source: useWiki ? 'wiktionary-free' : 'free-translate'
        };
        if (meaning) freeFallbackMemory.set(memoryKey, result);
        return result;
      } catch (_) {
        return null;
      }
    }

    function validateGeminiResponse(value) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error('Gemini-მა არასწორი JSON ობიექტი დააბრუნა. სცადეთ ხელახლა.');
      }
      const stringField = (key, max, fallback = '') => {
        const v = value[key];
        if (v == null) return fallback;
        if (typeof v !== 'string') throw new Error(`Gemini პასუხში ველი „${key}“ არასწორი ტიპისაა.`);
        return v.slice(0, max);
      };
      if (typeof value.georgianMeaning !== 'string' || !value.georgianMeaning.trim()) {
        throw new Error('Gemini პასუხში ქართული მნიშვნელობა აკლია ან არასწორია.');
      }
      const cleanStringArray = (v, maxItems, maxLength) => Array.isArray(v)
        ? v.filter(x => typeof x === 'string' && x.trim()).slice(0, maxItems).map(x => x.trim().slice(0, maxLength))
        : [];
      const cleanObjectArray = (v, fields, maxItems) => Array.isArray(v)
        ? v.filter(x => x && typeof x === 'object' && !Array.isArray(x)).slice(0, maxItems).map(x => {
            const out = {};
            fields.forEach(([key, max]) => { if (typeof x[key] === 'string') out[key] = x[key].slice(0, max); });
            return out;
          })
        : [];
      return {
        baseForm: stringField('baseForm', 180, ''),
        article: stringField('article', 16, ''),
        partOfSpeech: stringField('partOfSpeech', 80, ''),
        rektion: stringField('rektion', 120, ''),
        georgianMeaning: value.georgianMeaning.trim().slice(0, 300),
        sentenceTranslation: stringField('sentenceTranslation', 1200, ''),
        grammarNote: stringField('grammarNote', 600, ''),
        synonyms: cleanStringArray(value.synonyms, 4, 80),
        companionSurface: cleanStringArray(value.companionSurface, 4, 80),
        sentences: cleanObjectArray(value.sentences, [['de', 1200], ['ka', 1200]], 100)
          .filter(x => x.de && x.ka),
        paragraphWords: cleanObjectArray(value.paragraphWords, [
          ['surface', 140], ['sentence', 1200], ['baseForm', 180], ['article', 16],
          ['partOfSpeech', 80], ['rektion', 120], ['georgianMeaning', 300], ['grammarNote', 600]
        ], 500).map(x => ({ ...x, synonyms: Array.isArray(value.paragraphWords) ? cleanStringArray(
          value.paragraphWords.find(y => y && y.surface === x.surface && y.sentence === x.sentence)?.synonyms, 4, 80
        ) : [] })).filter(x => x.surface && x.georgianMeaning)
      };
    }

    function lookupSharedWithTimeout(word, cleanSent, isPhrase, ms = 700) {
      return Promise.race([
        window.lookupSharedLexicon(word, cleanSent, isPhrase),
        new Promise(resolve => setTimeout(() => resolve(null), ms))
      ]);
    }

    function buildAnalysisPrompt({ word, cleanSent, isPhrase, paragraph, unit, fullParagraph }) {
      const hint = unit && unit.confidence === 'high'
        ? `\nLocal grammar analysis: the target belongs to the lexical unit "${unit.baseForm}"${unit.rektion ? ` (${unit.rektion})` : ''}. Analyze that unit.`
        : '';
      const rules = `Rules:
- Analyze the complete lexical unit the target belongs to: separable verb, reflexive verb, verb with a fixed adjective/adverb/noun (e.g. "leichtfallen", "Rad fahren"), or idiom. Never reduce it to only one of its parts.
- baseForm is the dictionary form (infinitive for verbs, "·" after a separable prefix, article for nouns). Keep multi-word expressions whole (e.g. "eng verbunden sein").
- rektion gives the preposition and case the unit requires, else empty.
- georgianMeaning is the meaning of that unit in this sentence.`;
      const fields = `  "baseForm": "dictionary base form",
  "article": "der, die, das, or empty",
  "partOfSpeech": "${isPhrase ? 'ფრაზა / გამოთქმა' : 'part of speech in Georgian (e.g. არსებითი სახელი, ზმნა, ზედსართავი სახელი)'}",
  "rektion": "e.g. 'warten auf + Akkusativ', else empty",
  "georgianMeaning": "Georgian meaning in this context",
  "sentenceTranslation": "natural, idiomatic Georgian translation of the full German sentence",
  "grammarNote": "short grammar note in Georgian",
  "synonyms": ["1-3 German synonyms in base form"],
  "companionSurface": ["other words of the same unit as written in the sentence, else []"]`;

      if (!fullParagraph) {
        return `Analyze the German ${isPhrase ? 'phrase' : 'word'} "${word}" in this sentence: "${cleanSent}"${hint}
${rules}
Return ONLY valid JSON (all explanations in natural Georgian):
{
${fields}
}`;
      }

      return `Analyze "${word}" in this German sentence AND pre-translate all sentences and content words of the paragraph in ONE response.
Target word: "${word}"
Target sentence: "${cleanSent}"
Paragraph context: "${paragraph}"${hint}
${rules}
Return ONLY valid JSON (all explanations in natural Georgian), with the fields in exactly this order:
{
${fields},
  "sentences": [
    {"de": "exact German sentence from paragraph", "ka": "Georgian translation"}
  ],
  "paragraphWords": [
    {"surface": "word in paragraph", "sentence": "exact German sentence containing this word", "baseForm": "base form", "article": "", "partOfSpeech": "POS in Georgian", "rektion": "", "georgianMeaning": "Georgian meaning", "synonyms": ["1-2 German synonyms"], "grammarNote": "short note"}
  ]
}`;
    }

    function putAiCache(key, value) {
      const keys = Object.keys(state.aiCache);
      if (keys.length >= 1600 && !(key in state.aiCache)) delete state.aiCache[keys[0]];
      state.aiCache[key] = value;
    }

    // Returns the analysis of a word or phrase. Identical concurrent calls share one request.
    async function fetchGeminiAnalysis(word, sentence, isPhrase = false, paragraphText = '', skipShared = false, { tokenIdx } = {}) {
      const cleanSent = cleanSentenceKey(sentence);
      const context = { word, cleanSent, isPhrase, paragraphText, skipShared, tokenIdx,
        cacheKey: getAnalysisCacheKey(word, cleanSent, tokenIdx) };

      if (!skipShared) {
        const localCached = lookupLocalCache(word, cleanSent, { isPhrase, tokenIdx });
        if (localCached) return localCached;
      }

      const flightKey = `${localScope}|${context.cacheKey}|${isPhrase}`;
      let pending = inFlightAnalyses.get(flightKey);
      if (!pending) {
        pending = requestAnalysis(context).finally(() => {
          if (inFlightAnalyses.get(flightKey) === pending) inFlightAnalyses.delete(flightKey);
        });
        inFlightAnalyses.set(flightKey, pending);
      }
      const result = await pending;
      return result ? { ...result } : result;
    }

    async function requestAnalysis({ word, cleanSent, isPhrase, paragraphText, skipShared, tokenIdx, cacheKey }) {
      const scopeAtStart = localScope;
      const unit = getLexicalUnit(word, cleanSent, isPhrase, tokenIdx);
      const existingSentKa = getBestSavedSentenceTranslation(cleanSent);
      const isFirstOccurrence = cacheKey === `${normalizeGerman(word)}::${cleanSent}`;

      if (!skipShared && isFirstOccurrence && typeof window.lookupSharedLexicon === 'function') {
        try {
          const sharedHit = await lookupSharedWithTimeout(word, cleanSent, isPhrase);
          if (localScope !== scopeAtStart) return null;
          if (sharedHit && sharedHit.source !== 'groq' && !Morph.conflicts(unit, sharedHit.baseForm)) {
            const hit = Morph.reconcile(sharedHit, unit, normalizeGerman(word));
            if (existingSentKa) hit.sentenceTranslation = existingSentKa;
            else if (hit.sentenceTranslation) putAiCache(`__sent__::${cleanSent}`, hit.sentenceTranslation);
            putAiCache(cacheKey, hit);
            saveState();
            return hit;
          }
        } catch (_) {}
      }

      const fallback = reason => fetchFreeFallbackTranslation(word, cleanSent, isPhrase, reason, tokenIdx);
      if (getConfiguredGeminiKeys().length === 0) {
        const freeHit = await fallback('Gemini გასაღები არ წერია');
        return localScope === scopeAtStart ? freeHit : null;
      }

      const paragraph = cleanSentenceKey(paragraphText || cleanSent).slice(0, 1200);
      // While a paragraph is being pre-translated, further clicks ask for one word only.
      const fullParagraph = !isPhrase && !paragraphsInFlight.has(paragraph);
      if (fullParagraph) paragraphsInFlight.add(paragraph);
      const prompt = buildAnalysisPrompt({ word, cleanSent, isPhrase, paragraph, unit, fullParagraph });
      const controller = new AbortController();
      activeAnalysisControllers.add(controller);

      const request = { word, cleanSent, isPhrase, skipShared, cacheKey, unit, existingSentKa, scopeAtStart };
      let answerEarly;
      const early = new Promise(resolve => { answerEarly = resolve; });

      const complete = (async () => {
        try {
          const raw = await callGeminiWithFallbackModels(prompt, controller.signal, fullParagraph
            ? lead => {
                if (localScope !== scopeAtStart) return;
                try {
                  const result = storeTargetResult(validateGeminiResponse(lead), request);
                  saveState();
                  answerEarly(result);
                } catch (_) {}
              }
            : undefined);
          if (localScope !== scopeAtStart) return null;
          return storeFullResult(validateGeminiResponse(raw), request);
        } finally {
          if (fullParagraph) paragraphsInFlight.delete(paragraph);
          activeAnalysisControllers.delete(controller);
        }
      })();

      try {
        return await Promise.race([early, complete]);
      } catch (err) {
        if (err.name === 'AbortError') throw err;
        const shortReason = err?.status === 429 ? 'Gemini ლიმიტი ამოიწურა (429)' : String(err?.message || 'შეცდომა').slice(0, 65);
        const freeHit = await fallback(shortReason);
        if (localScope !== scopeAtStart) return null;
        if (freeHit) return freeHit;
        throw err;
      }
    }

    function storeTargetResult(parsed, { word, cleanSent, isPhrase, skipShared, cacheKey, unit, existingSentKa }) {
      // Read again: the user may have corrected the translation while the answer was on its way.
      // Only the sentence's own refresh button replaces an existing translation.
      const finalSentenceKa = getBestSavedSentenceTranslation(cleanSent)
        || parsed.sentenceTranslation.trim() || existingSentKa;

      const result = Morph.reconcile({
        word,
        baseForm: parsed.baseForm || word,
        article: parsed.article || '',
        partOfSpeech: normalizeGeorgianPos(parsed.partOfSpeech) || (isPhrase ? 'ფრაზა' : ''),
        rektion: parsed.rektion || '',
        georgianMeaning: (parsed.georgianMeaning || '').trim(),
        sentenceTranslation: finalSentenceKa,
        grammarNote: parsed.grammarNote || '',
        synonyms: Array.isArray(parsed.synonyms) ? parsed.synonyms.filter(Boolean).slice(0, 4) : [],
        companionSurface: Array.isArray(parsed.companionSurface) ? parsed.companionSurface : [],
        source: 'gemini'
      }, unit, normalizeGerman(word));

      putAiCache(cacheKey, result);
      if (finalSentenceKa) {
        putAiCache(`__sent__::${cleanSent}`, finalSentenceKa);
        let updatedSavedInSentence = false;
        Object.values(state.savedWords).forEach(w => {
          if (w && cleanSentenceKey(w.sentence) === cleanSent && w.sentenceTranslation !== finalSentenceKa) {
            w.sentenceTranslation = finalSentenceKa;
            w.updatedAt = Date.now();
            updatedSavedInSentence = true;
          }
        });
        if (updatedSavedInSentence) renderDrawerWordList();
      }
      return result;
    }

    function storeFullResult(parsed, request) {
      const { cleanSent, isPhrase } = request;
      const result = storeTargetResult(parsed, request);
      const finalSentenceKa = result.sentenceTranslation;

      const sentMap = { [cleanSent]: finalSentenceKa };
      if (Array.isArray(parsed.sentences)) {
        parsed.sentences.forEach(s => {
          if (s && s.de && s.ka) {
            const cDe = cleanSentenceKey(s.de);
            if (!state.aiCache[`__sent__::${cDe}`]) {
              sentMap[cDe] = s.ka.trim();
              putAiCache(`__sent__::${cDe}`, s.ka.trim());
            } else {
              sentMap[cDe] = state.aiCache[`__sent__::${cDe}`];
            }
          }
        });
      }

      const findSentenceKa = (hostDe) => {
        if (!hostDe) return finalSentenceKa;
        if (state.aiCache[`__sent__::${hostDe}`]) return state.aiCache[`__sent__::${hostDe}`];
        if (sentMap[hostDe]) return sentMap[hostDe];
        const prefix = hostDe.slice(0, 28).toLowerCase();
        for (const [kDe, vKa] of Object.entries(sentMap)) {
          if (kDe.toLowerCase().startsWith(prefix) || hostDe.toLowerCase().startsWith(kDe.slice(0, 28).toLowerCase())) {
            return vKa;
          }
        }
        return '';
      };

      const newlyCachedEntries = [result];

      if (!isPhrase && Array.isArray(parsed.paragraphWords)) {
        parsed.paragraphWords.forEach(pw => {
          if (!pw || !pw.surface || !pw.georgianMeaning) return;
          const hostSentence = cleanSentenceKey(pw.sentence || cleanSent);
          const normSurf = normalizeGerman(pw.surface);
          const pwKey = `${normSurf}::${hostSentence}`;
          const matchedSentKa = findSentenceKa(hostSentence);
          const hostUnit = getLexicalUnit(pw.surface, hostSentence);
          const entry = Morph.reconcile({
            word: pw.surface,
            baseForm: pw.baseForm || pw.surface,
            article: pw.article || '',
            partOfSpeech: normalizeGeorgianPos(pw.partOfSpeech) || '',
            rektion: pw.rektion || '',
            georgianMeaning: pw.georgianMeaning,
            sentenceTranslation: matchedSentKa,
            grammarNote: pw.grammarNote || '',
            synonyms: Array.isArray(pw.synonyms) ? pw.synonyms.filter(Boolean).slice(0, 4) : [],
            companionSurface: [],
            source: 'gemini-paragraph'
          }, hostUnit, normSurf);
          // Never replace a focused analysis with the shorter paragraph one.
          if (state.aiCache[pwKey]?.source === 'gemini') return;
          putAiCache(pwKey, entry);
          if (isNounEntry(entry)) putAiCache(`${normSurf}::__para__`, { ...entry, sentenceTranslation: '' });
          newlyCachedEntries.push({ ...entry, _hostSentence: hostSentence });
        });
      }

      saveState();

      if (typeof window.saveToSharedLexicon === 'function') {
        const shareable = request.cacheKey === `${normalizeGerman(request.word)}::${cleanSent}`
          ? newlyCachedEntries : newlyCachedEntries.slice(1);
        window.saveToSharedLexicon(shareable, cleanSent, isPhrase).catch(() => {});
      }

      return result;
    }

