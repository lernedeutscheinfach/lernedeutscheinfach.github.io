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

    function detectSeparableVerbCompanion(word, sentenceTokens) {
      const lower = normalizeGerman(word);
      if (!SEPARABLE_PREFIXES.includes(lower) || !Array.isArray(sentenceTokens)) return null;
      const words = sentenceTokens.filter(t => t.type === 'word');
      if (words.length < 2) return null;
      // Conservative: only a clause-final prefix with a known verb form.
      // This is a heuristic, not a complete German parser.
      const idx = words.findIndex(t => normalizeGerman(t.text) === lower);
      if (idx < 1) return null;
      const target = words[idx];
      const pos = sentenceTokens.indexOf(target);
      const after = sentenceTokens.slice(pos + 1);
      if (after.some(t => t.type === 'word' && !/^(und|oder|aber|denn)$/i.test(t.text))) return null;
      if (after.length && !/^[\s.!?,;:»”"'’\])}]*$/.test(after[0].text || '')) return null;
      const before = sentenceTokens.slice(0, pos);
      let clauseStart = 0;
      for (let i = 0; i < before.length; i++) {
        if (before[i].type === 'sep' && /[,;.!?]/.test(before[i].text)) clauseStart = i + 1;
      }
      const clauseWords = before.slice(clauseStart).filter(t => t.type === 'word');
      // Explicit pairs avoid treating a preposition as a prefix merely because it occurs.
      const pairs = {
        auf: ['steht','stehe','stehst','stehen','stand','standen','macht','mache','machst','machen','ruft','rufe','rufst','rufen','wacht','wache','wachen','hört','höre','hören'],
        vor: ['stellt','stelle','stellst','stellen','kommt','komme','kommst','kommen','liest','lese','lesen','schlägt','schlage','schlagen'],
        nach: ['fragt','frage','fragst','fragen','denkt','denke','denken','sieht','sehe','sehen'],
        an: ['kommt','komme','kommst','kommen','ruft','rufe','rufen','fängt','fange','fangen','zieht','ziehe','ziehen'],
        aus: ['geht','gehe','gehst','gehen','macht','mache','machen','steigt','steige','steigen','sieht','sehe','sehen'],
        ein: ['kauft','kaufe','kaufen','steigt','steige','steigen','lädt','lade','laden','schläft','schlafe','schlafen'],
        mit: ['kommt','komme','kommst','kommen','macht','mache','machen','nimmt','nehme','nehmen'],
        zurück: ['kommt','komme','kommst','kommen','geht','gehe','gehen','fährt','fahre','fahren'],
        weg: ['geht','gehe','gehst','gehen','fährt','fahre','fahren','nimmt','nehme','nehmen'],
        zu: ['hört','höre','hörst','hören','macht','mache','machen','sieht','sehe','sehen'],
        teil: ['nimmt','nehme','nehmen'], statt: ['findet','finde','finden']
      };
      const forms = pairs[lower];
      if (!forms) return null;
      const verb = clauseWords.find(t => forms.includes(normalizeGerman(t.text)));
      if (!verb) return null;
      const verbNorm = normalizeGerman(verb.text);
      return { companionWords: [verb.text], reconstructedBase: `${lower}·${verbNorm}`,
        note: `შესაძლო მოცილებული თავსართი: ${lower}·${verbNorm}. გადაამოწმეთ კონტექსტში.` };
    }

    function analyzeLocally(word, sentence, sentenceTokens) {
      const norm = normalizeGerman(word);
      const builtin = BUILTIN_LEXICON[norm];
      const sentTranslation = BUILTIN_SENTENCES[sentence.trim()] || 'წინადადების დეტალური თარგმანისთვის დააკავშირეთ Gemini AI ან შეცვალეთ მნიშვნელობა ხელით.';

      if (builtin) {
        return {
          word,
          baseForm: builtin.baseForm,
          article: builtin.article || '',
          partOfSpeech: builtin.partOfSpeech || '',
          rektion: builtin.rektion || '',
          georgianMeaning: builtin.georgianMeaning,
          sentenceTranslation: sentTranslation,
          grammarNote: builtin.grammarNote || '',
          companionSurface: builtin.companionSurface || [],
          source: 'builtin'
        };
      }

      const sep = detectSeparableVerbCompanion(word, sentenceTokens);
      if (sep) {
        return {
          word,
          baseForm: sep.reconstructedBase,
          article: '',
          partOfSpeech: 'თავსართმოცილებადი ზმნა',
          rektion: '',
          georgianMeaning: 'მოცილებული ზმნის თავსართი',
          sentenceTranslation: sentTranslation,
          grammarNote: sep.note,
          companionSurface: sep.companionWords,
          source: 'heuristic'
        };
      }

      const rektionRule = VERB_REKTION_RULES.find(r => norm.startsWith(r.stem));
      if (rektionRule) {
        const prepTok = rektionRule.prep
          ? sentenceTokens.find(t => t.type === 'word' && normalizeGerman(t.text) === rektionRule.prep)
          : null;
        return {
          word,
          baseForm: rektionRule.formula.split(' ')[0],
          article: '',
          partOfSpeech: 'ზმნა მართვით',
          rektion: rektionRule.formula,
          georgianMeaning: rektionRule.meaning,
          sentenceTranslation: sentTranslation,
          grammarNote: `ზმნის მართვა: ${rektionRule.formula}.`,
          companionSurface: prepTok ? [prepTok.text] : [],
          source: 'heuristic'
        };
      }

      const isCapitalized = /^[A-ZÄÖÜ]/.test(word) && sentenceTokens.find(t => t.type === 'word')?.text !== word;
      let guessedArticle = '';
      if (isCapitalized) {
        if (/(ung|heit|keit|schaft|tät|ion|ik|ur)$/.test(norm)) guessedArticle = 'die';
        else if (/(chen|lein|ment|um|tum)$/.test(norm)) guessedArticle = 'das';
        else if (/(ling|ismus|er)$/.test(norm)) guessedArticle = 'der';
      }

      return {
        word,
        baseForm: guessedArticle ? `${guessedArticle} ${word}` : word,
        article: guessedArticle,
        partOfSpeech: isCapitalized ? 'არსებითი სახელი / სახელი' : 'სიტყვა',
        rektion: '',
        georgianMeaning: getConfiguredGeminiKeys().length > 0 ? 'მუშავდება AI-ით...' : 'დააჭირეთ „✎ შეცვლა“-ს ან ჩართეთ AI',
        sentenceTranslation: sentTranslation,
        grammarNote: isCapitalized
          ? 'გერმანულში ყველა არსებითი სახელი იწყება დიდი ასოთი.'
          : 'კონტექსტური გრამატიკული გარჩევისთვის დააკავშირეთ Gemini AI.',
        companionSurface: [],
        source: 'fallback'
      };
    }

    let activeFetchController = null;
    let activeHomeworkController = null;
    let activeKeyRoundRobin = 0;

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
      if (BUILTIN_SENTENCES[cleanS]) return BUILTIN_SENTENCES[cleanS];
      if (state.aiCache[`__sent__::${cleanS}`]) return state.aiCache[`__sent__::${cleanS}`];

      for (const w of Object.values(state.savedWords)) {
        if (w && cleanSentenceKey(w.sentence) === cleanS && w.sentenceTranslation && !w.sentenceTranslation.startsWith('წინადადების დეტალური')) {
          state.aiCache[`__sent__::${cleanS}`] = w.sentenceTranslation;
          return w.sentenceTranslation;
        }
      }
      const suffix = `::${cleanS}`;
      for (const [k, entry] of Object.entries(state.aiCache)) {
        if (k.endsWith(suffix) && entry && typeof entry === 'object' && entry.sentenceTranslation) {
          state.aiCache[`__sent__::${cleanS}`] = entry.sentenceTranslation;
          return entry.sentenceTranslation;
        }
      }
      return '';
    }

    function lookupLocalCache(word, sentence) {
      const normW = normalizeGerman(word);
      const cleanS = cleanSentenceKey(sentence);
      const exactKey = `${normW}::${cleanS}`;
      const existingSentKa = getBestSavedSentenceTranslation(cleanS);

      if (state.aiCache[exactKey] && state.aiCache[exactKey].source !== 'free-translate' && state.aiCache[exactKey].source !== 'groq') {
        const hit = { ...state.aiCache[exactKey] };
        if (existingSentKa) {
          hit.sentenceTranslation = existingSentKa;
        }
        return hit;
      }

      const paraFallbackKey = `${normW}::__para__`;
      if (state.aiCache[paraFallbackKey] && state.aiCache[paraFallbackKey].source !== 'free-translate' && state.aiCache[paraFallbackKey].source !== 'groq') {
        const hit = state.aiCache[paraFallbackKey];
        return { ...hit, sentenceTranslation: existingSentKa };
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
          const res = await fetch(url);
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
        const r = await fetch(u);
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
      if (!res || (res.status !== 429 && res.status !== 404)) return;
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

    async function callGeminiWithFallbackModels(prompt, signal) {
      const geminiKeys = getConfiguredGeminiKeys();
      if (geminiKeys.length === 0) throw new Error('No Gemini API key');

      let lastError = null;
      const models = [
        'gemini-helium',
        'gemini-4-hydrogen',
        'gemini-3.8-flash',
        'gemini-3.5-flash-lite',
        'gemini-3.1-flash-lite'
      ];
      const preferredModelOrder = models.map(name => name.toLowerCase());
      const modelRank = name => {
        const index = preferredModelOrder.indexOf(String(name || '').toLowerCase());
        return index === -1 ? 0 : preferredModelOrder.length - index;
      };

      for (let kOffset = 0; kOffset < geminiKeys.length; kOffset++) {
        const apiKey = geminiKeys[(activeKeyRoundRobin + kOffset) % geminiKeys.length];
        const candidateModels = [...models];
        const keyFingerprint = apiKey.slice(-8);

        let cachedModels = null;
        try {
          const rawM = localStorage.getItem(KEYS.GEMINI_MODELS_CACHE);
          const parsedM = rawM ? JSON.parse(rawM) : {};
          if (parsedM[keyFingerprint] && (Date.now() - parsedM[keyFingerprint].ts) < 24 * 60 * 60 * 1000) {
            cachedModels = parsedM[keyFingerprint].list;
          }
        } catch (_) {}

        if (Array.isArray(cachedModels) && cachedModels.length > 0) {
          cachedModels
            .filter(n => typeof n === 'string' && modelRank(n) > 0)
            .sort((a, b) => modelRank(b) - modelRank(a))
            .forEach(n => { if (!candidateModels.includes(n)) candidateModels.push(n); });
        } else {
          try {
            const listRes = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
              headers: { 'x-goog-api-key': apiKey },
              signal
            });
            if (listRes.ok) {
              const listJson = await listRes.json();
              const supported = (listJson?.models || [])
                .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
                .map(m => String(m.name || '').replace(/^models\//, ''))
                .filter(name => modelRank(name) > 0);
              if (supported.length > 0) {
                supported.sort((a, b) => modelRank(b) - modelRank(a));
                const orderedCandidates = [...supported, ...candidateModels];
                candidateModels.splice(0, candidateModels.length, ...new Set(orderedCandidates));
                try {
                  const rawM = localStorage.getItem(KEYS.GEMINI_MODELS_CACHE);
                  const parsedM = rawM ? JSON.parse(rawM) : {};
                  parsedM[keyFingerprint] = { ts: Date.now(), list: supported };
                  localStorage.setItem(KEYS.GEMINI_MODELS_CACHE, JSON.stringify(parsedM));
                } catch (_) {}
              }
            }
          } catch (_) {}
        }

        const tryModels = pickAvailableGeminiModels(apiKey, candidateModels);
        for (let mIdx = 0; mIdx < tryModels.length; mIdx++) {
          const model = tryModels[mIdx];
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

          try {
            const genConfig = { responseMimeType: 'application/json' };
            if (/^(gemini-helium|gemini-4-hydrogen)$/i.test(model)) {
              // Helium and Hydrogen use thinkingLevel; neither should receive thinkingBudget.
              genConfig.thinkingConfig = { thinkingLevel: 'MEDIUM' };
            } else {
              genConfig.temperature = 0.2;
              if (model.includes('gemini-3') || model.includes('2.5')) {
                genConfig.thinkingConfig = { thinkingBudget: 0 };
              }
            }

            const res = await fetch(url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey
              },
              signal,
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: genConfig
              })
            });

            if (res.ok) {
              activeKeyRoundRobin = (activeKeyRoundRobin + kOffset + 1) % Math.max(1, geminiKeys.length);
              const data = await res.json();
              const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
              const parsedObj = JSON.parse(rawText);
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

            if (res.status === 429 || res.status === 404 || res.status === 400 || res.status === 403) {
              continue;
            }
          } catch (err) {
            if (err.name === 'AbortError') throw err;
            if (!lastError) lastError = err;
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

    async function fetchFreeFallbackTranslation(word, cleanSent, isPhrase = false, reasonNote = '') {
      const scopeAtStart = localScope;
      try {
        const knownSentKa = getBestSavedSentenceTranslation(cleanSent);
        const [wordRes, sentKa, syns, wikiData] = await Promise.all([
          fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=de&tl=ka&dt=t&q=${encodeURIComponent(word)}`),
          knownSentKa ? Promise.resolve(knownSentKa) : translateSentenceQuickly(cleanSent),
          isPhrase ? Promise.resolve([]) : fetchGermanSynonymsFree(word),
          isPhrase ? Promise.resolve(null) : fetchWiktionaryGrammar(word)
        ]);
        let wordKa = '';
        if (wordRes.ok) {
          const wd = await wordRes.json();
          if (Array.isArray(wd?.[0])) {
            wordKa = wd[0].map(p => p?.[0] || '').join('').trim();
          }
        }
        const sentenceTokens = tokenizeGermanSentence(cleanSent);
        const localBase = isPhrase
          ? { baseForm: word, article: '', partOfSpeech: 'მონიშნული ფრაზა', rektion: '', grammarNote: '', companionSurface: [] }
          : analyzeLocally(word, cleanSent, sentenceTokens);

        const resolvedBase = wikiData?.baseForm || localBase.baseForm || word;
        const resolvedArticle = wikiData?.article || localBase.article || '';
        const resolvedPos = wikiData?.partOfSpeech || localBase.partOfSpeech || '';
        const combinedNote = [
          reasonNote ? `[${reasonNote}]` : '',
          wikiData?.grammarNote || '',
          localBase.grammarNote || ''
        ].filter(Boolean).join(' ');

        if (localScope !== scopeAtStart) return null;
        return {
          word,
          baseForm: resolvedBase,
          article: resolvedArticle,
          partOfSpeech: resolvedPos,
          rektion: localBase.rektion || '',
          georgianMeaning: wordKa || localBase.georgianMeaning || '—',
          sentenceTranslation: sentKa || localBase.sentenceTranslation || '—',
          grammarNote: combinedNote,
          synonyms: syns,
          companionSurface: localBase.companionSurface || [],
          fallbackReason: reasonNote || '',
          source: wikiData ? 'wiktionary-free' : 'free-translate'
        };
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

    async function fetchGeminiAnalysis(word, sentence, isPhrase = false, paragraphText = '', skipShared = false) {
      const scopeAtStart = localScope;
      const geminiKeys = getConfiguredGeminiKeys();
      const cleanSent = cleanSentenceKey(sentence);
      const cacheKey = `${normalizeGerman(word)}::${cleanSent}`;

      const existingSentKa = getBestSavedSentenceTranslation(cleanSent);

      const localCached = lookupLocalCache(word, cleanSent);
      if (localCached) {
        if (existingSentKa) localCached.sentenceTranslation = existingSentKa;
        return localCached;
      }

      if (!skipShared && typeof window.lookupSharedLexicon === 'function') {
        try {
          const sharedHit = await window.lookupSharedLexicon(word, cleanSent, isPhrase);
          if (localScope !== scopeAtStart) return null;
          if (sharedHit && sharedHit.source !== 'groq') {
            if (existingSentKa) sharedHit.sentenceTranslation = existingSentKa;
            else if (sharedHit.sentenceTranslation) {
              state.aiCache[`__sent__::${cleanSent}`] = sharedHit.sentenceTranslation;
            }
            state.aiCache[cacheKey] = sharedHit;
            saveState();
            return sharedHit;
          }
        } catch (_) {}
      }

      if (activeFetchController) {
        try { activeFetchController.abort(); } catch (_) {}
      }
      activeFetchController = new AbortController();
      const signal = activeFetchController.signal;

      if (geminiKeys.length === 0) {
        const freeHit = await fetchFreeFallbackTranslation(word, cleanSent, isPhrase, 'Gemini გასაღები არ წერია');
        if (localScope !== scopeAtStart) return null;
        return freeHit;
      }

      const trimmedParagraph = cleanSentenceKey(paragraphText || cleanSent).slice(0, 1200);
      const sentInstruction = 'natural, idiomatic Georgian translation of the full German sentence';

      const prompt = isPhrase
        ? `Analyze the German phrase "${word}" in: "${cleanSent}".
Return ONLY valid JSON:
{
  "baseForm": "dictionary base form of phrase",
  "article": "",
  "partOfSpeech": "ფრაზა / გამოთქმა",
  "rektion": "case/preposition if any, else empty",
  "georgianMeaning": "Georgian meaning in context",
  "sentenceTranslation": "${sentInstruction}",
  "grammarNote": "short grammar note in Georgian",
  "synonyms": ["1-3 German synonyms or equivalent expressions"],
  "companionSurface": []
}`
        : `Analyze "${word}" in this German sentence AND pre-translate all sentences and content words across the whole paragraph in ONE response so subsequent clicks need 0 API calls.
Target word: "${word}"
Target sentence: "${cleanSent}"
Paragraph context: "${trimmedParagraph}"
Return ONLY valid JSON (all explanations in natural Georgian):
{
  "baseForm": "dictionary base form (e.g. 'das Haus', 'ein·kaufen')",
  "article": "der, die, das, or empty",
  "partOfSpeech": "part of speech in Georgian (e.g. არსებითი სახელი, ზმნა, ზედსართავი სახელი)",
  "rektion": "government if any (e.g. 'warten auf + Akkusativ'), else empty",
  "georgianMeaning": "Georgian meaning in this context",
  "sentenceTranslation": "${sentInstruction}",
  "grammarNote": "short grammar note in Georgian",
  "synonyms": ["2-3 German synonyms in base form"],
  "companionSurface": ["companion words in target sentence if separable/preposition, else []"],
  "sentences": [
    {"de": "exact German sentence from paragraph", "ka": "Georgian translation"}
  ],
  "paragraphWords": [
    {"surface": "word in paragraph", "sentence": "exact German sentence containing this word", "baseForm": "base form", "article": "", "partOfSpeech": "POS in Georgian", "rektion": "", "georgianMeaning": "Georgian meaning", "synonyms": ["1-2 German synonyms"], "grammarNote": "short note"}
  ]
}`;

      let parsed;
      try {
        const rawParsed = await callGeminiWithFallbackModels(prompt, signal);
        if (localScope !== scopeAtStart) return null;
        parsed = validateGeminiResponse(rawParsed);
      } catch (err) {
        if (err.name === 'AbortError') throw err;
        const rawMsg = err?.message || 'შეცდომა';
        const shortReason = (err?.status === 429)
          ? 'Gemini ლიმიტი ამოიწურა (429)'
          : rawMsg.slice(0, 65);
        const freeHit = await fetchFreeFallbackTranslation(word, cleanSent, isPhrase, shortReason);
        if (localScope !== scopeAtStart) return null;
        if (freeHit) {
          return freeHit;
        }
        throw err;
      }
      const finalSentenceKa = (existingSentKa && !skipShared)
        ? existingSentKa
        : (parsed.sentenceTranslation.trim() || existingSentKa);

      const result = {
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
      };

      const putCache = (k, val) => {
        const cacheKeys = Object.keys(state.aiCache);
        if (cacheKeys.length >= 1600) delete state.aiCache[cacheKeys[0]];
        state.aiCache[k] = val;
      };

      putCache(cacheKey, result);
      if (finalSentenceKa) {
        putCache(`__sent__::${cleanSent}`, finalSentenceKa);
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

      const sentMap = { [cleanSent]: finalSentenceKa };
      if (Array.isArray(parsed.sentences)) {
        parsed.sentences.forEach(s => {
          if (s && s.de && s.ka) {
            const cDe = cleanSentenceKey(s.de);
            if (!state.aiCache[`__sent__::${cDe}`]) {
              sentMap[cDe] = s.ka.trim();
              putCache(`__sent__::${cDe}`, s.ka.trim());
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
          const entry = {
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
          };
          putCache(pwKey, entry);
          putCache(`${normSurf}::__para__`, { ...entry, sentenceTranslation: '' });
          newlyCachedEntries.push({ ...entry, _hostSentence: hostSentence });
        });
      }

      saveState();

      if (typeof window.saveToSharedLexicon === 'function') {
        window.saveToSharedLexicon(newlyCachedEntries, cleanSent, isPhrase).catch(() => {});
      }

      return result;
    }

