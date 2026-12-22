    // =========================================================================
    // 9. MODALS (NEW / EDIT TEXT, GEMINI API KEY, BACKUP JSON)
    // =========================================================================
    function updateTextLimitIndicator() {
      const contentEl = document.getElementById('modalTextContent');
      const charLabel = document.getElementById('modalCharCountLabel');
      const textsLabel = document.getElementById('modalTextsCountLabel');
      if (contentEl && charLabel) {
        charLabel.textContent = `${contentEl.value.length.toLocaleString()} / ${LIMITS.MAX_CHARS_PER_TEXT.toLocaleString()}`;
      }
      if (textsLabel) {
        textsLabel.textContent = `${state.texts.length} / ${LIMITS.MAX_TEXTS}`;
      }
    }

    function openNewTextModal() {
      state.editingTextId = null;
      document.getElementById('textModalHeading').textContent = 'ახალი გერმანული ტექსტის ჩასმა';
      document.getElementById('textModalSubmitBtn').textContent = 'გახსნა და კითხვა';
      document.getElementById('sampleTextLoadBtn').classList.remove('hidden');
      document.getElementById('modalTextTitle').value = '';
      document.getElementById('modalTextContent').value = '';
      updateTextLimitIndicator();
      document.getElementById('newTextModal').classList.remove('hidden');
    }

    function openEditTextModal() {
      const active = getActiveText();
      if (!active || active.id === 'welcome-intro') return;
      state.editingTextId = active.id;
      document.getElementById('textModalHeading').textContent = 'ტექსტის რედაქტირება (პროგრესი შეინახება)';
      document.getElementById('textModalSubmitBtn').textContent = 'ცვლილებების შენახვა';
      document.getElementById('sampleTextLoadBtn').classList.add('hidden');
      document.getElementById('modalTextTitle').value = active.title;
      document.getElementById('modalTextContent').value = active.content;
      updateTextLimitIndicator();
      document.getElementById('newTextModal').classList.remove('hidden');
    }

    function closeNewTextModal() {
      state.editingTextId = null;
      document.getElementById('newTextModal').classList.add('hidden');
    }

    function loadSecondSampleText() {
      document.getElementById('modalTextTitle').value = SAMPLE_B1_B2_TEXT.title;
      document.getElementById('modalTextContent').value = SAMPLE_B1_B2_TEXT.content;
      updateTextLimitIndicator();
    }

    function migrateSavedWordsAfterTextEdit(textObj, oldContent, newContent) {
      const textWords = Object.entries(state.savedWords).filter(([, w]) => w.textId === textObj.id);
      if (textWords.length === 0) return;

      const newSentences = [];
      newContent.split(/\n\s*\n/).filter(p => p.trim().length > 0).forEach(p => {
        splitSentencesWithOffsets(p.trim()).forEach(sObj => {
          newSentences.push({
            sIdx: newSentences.length,
            text: sObj.text,
            norms: tokenizeGermanSentence(sObj.text).filter(t => t.type === 'word').map(t => normalizeGerman(t.text))
          });
        });
      });

      const options = [];
      textWords.forEach(([, w], i) => {
        const target = w.isPhrase
          ? tokenizeGermanSentence(w.word || '').filter(t => t.type === 'word').map(t => normalizeGerman(t.text))
          : [normalizeGerman(w.word)];
        if (target.length === 0) return;
        const oldStart = w.isPhrase ? w.startTokenIdx : w.tokenIdx;
        newSentences.forEach(ns => {
          for (let start = 0; start + target.length <= ns.norms.length; start++) {
            if (!target.every((n, k) => ns.norms[start + k] === n)) continue;
            const end = start + target.length - 1;
            options.push({
              i, ns, start, end,
              occId: w.isPhrase
                ? getPhraseOccurrenceId(textObj.id, ns.sIdx, start, end)
                : getOccurrenceId(textObj.id, ns.sIdx, start),
              rank: [ns.text === w.sentence ? 0 : 1, start === oldStart ? 0 : 1, Math.abs(ns.sIdx - w.sentenceIdx)]
            });
          }
        });
      });
      options.sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1] - b.rank[1] || a.rank[2] - b.rank[2]);

      const placed = new Map();
      const taken = new Set();
      options.forEach(o => {
        if (placed.has(o.i) || taken.has(o.occId)) return;
        placed.set(o.i, o);
        taken.add(o.occId);
      });

      const now = Date.now();
      const updatedMap = {};
      Object.entries(state.savedWords).forEach(([k, v]) => {
        if (v.textId !== textObj.id) updatedMap[k] = v;
      });

      textWords.forEach(([oldId, w], i) => {
        const o = placed.get(i);
        const base = { ...w, textTitle: textObj.title, updatedAt: now };
        if (o) {
          const position = w.isPhrase
            ? { tokenIdx: o.start, startTokenIdx: o.start, endTokenIdx: o.end }
            : { tokenIdx: o.start };
          updatedMap[o.occId] = { ...base, ...position, occId: o.occId, sentenceIdx: o.ns.sIdx, sentence: o.ns.text };
        } else {
          const orphanId = oldId.includes('::orphan::') ? oldId : `${textObj.id}::orphan::${now.toString(36)}_${i}`;
          updatedMap[orphanId] = { ...base, occId: orphanId, sentenceIdx: -1, tokenIdx: -1 };
        }
      });

      textWords.forEach(([oldId]) => {
        if (!updatedMap[oldId]) state.deletedWordIds[oldId] = now;
      });
      Object.keys(updatedMap).forEach(id => { delete state.deletedWordIds[id]; });

      state.savedWords = updatedMap;
    }

    function submitNewText(e) {
      e.preventDefault();
      const title = document.getElementById('modalTextTitle').value.trim();
      const content = document.getElementById('modalTextContent').value.trim();
      if (!title || !content) return;

      if (content.length > LIMITS.MAX_CHARS_PER_TEXT) {
        showToast(`ტექსტის მაქსიმალური სიგრძეა ${LIMITS.MAX_CHARS_PER_TEXT.toLocaleString()} სიმბოლო.`);
        return;
      }

      if (state.editingTextId) {
        const existing = state.texts.find(t => t.id === state.editingTextId);
        if (existing) {
          const oldContent = existing.content;
          existing.title = title;
          existing.content = content;
          existing.updatedAt = Date.now();
          migrateSavedWordsAfterTextEdit(existing, oldContent, content);
          state.activeTextId = existing.id;
          state.activeTextUpdatedAt = Date.now();
          saveState();
          closeNewTextModal();
          closePopover();
          renderReader();
          showToast('ტექსტი განახლდა პროგრესის შენარჩუნებით');
        }
        return;
      }

      if (state.texts.length >= LIMITS.MAX_TEXTS) {
        showToast(`მიღწეულია მაქსიმალური ლიმიტი (${LIMITS.MAX_TEXTS} ტექსტი). წაშალეთ ძველი ტექსტი.`);
        return;
      }

      const newObj = {
        id: 'txt_' + Date.now().toString(36),
        title,
        content,
        updatedAt: Date.now()
      };
      state.texts.push(newObj);
      state.activeTextId = newObj.id;
      state.activeTextUpdatedAt = Date.now();
      saveState();
      closeNewTextModal();
      closePopover();
      renderReader();
      showToast('ახალი ტექსტი დაემატა');
    }

    async function deleteActiveCustomText() {
      const active = getActiveText();
      if (!active || active.id === 'welcome-intro') return;
      const wordCount = Object.values(state.savedWords).filter(w => w.textId === active.id).length;
      const wordNote = wordCount ? ` და მასში შენახული ${wordCount} სიტყვა` : '';
      const ok = await showConfirmDialog(
        'ტექსტის წაშლა',
        `წაიშალოს ტექსტი „${active.title}“${wordNote}? აღდგენა შეუძლებელი იქნება.`,
        'წაშლა',
        true
      );
      if (!ok) return;
      state.texts = state.texts.filter(t => t.id !== active.id);
      state.deletedTextIds[active.id] = Date.now();
      Object.keys(state.savedWords).forEach(occId => {
        if (state.savedWords[occId].textId === active.id) {
          delete state.savedWords[occId];
          state.deletedWordIds[occId] = Date.now();
        }
      });
      state.activeTextId = state.texts[0]?.id || 'welcome-intro';
      state.activeTextUpdatedAt = Date.now();
      saveState();
      closePopover();
      renderReader();
      showToast('ტექსტი წაიშალა');
    }

    function updateApiStatusPill() {
      const dot = document.getElementById('aiStatusDot');
      if (!dot) return;
      if (getConfiguredGeminiKeys().length > 0) {
        dot.classList.remove('bg-amber-400');
        dot.classList.add('bg-emerald-500');
      } else {
        dot.classList.remove('bg-emerald-500');
        dot.classList.add('bg-amber-400');
      }
    }

    function openApiModal() {
      const input = document.getElementById('geminiApiKeyInput');
      if (input) input.value = getConfiguredGeminiKeys().join('\n');
      const box = document.getElementById('aiTestResultBox');
      if (box) box.classList.add('hidden');
      renderAiQuotaDashboard();
      document.getElementById('apiSettingsModal').classList.remove('hidden');
    }

    async function testConfiguredAiKeys() {
      const scopeAtStart = localScope;
      const rawVal = (document.getElementById('geminiApiKeyInput')?.value || '').trim();
      state.geminiKey = rawVal;
      saveState();
      updateApiStatusPill();
      renderAiQuotaDashboard();

      const box = document.getElementById('aiTestResultBox');
      const keys = getConfiguredGeminiKeys();
      if (!box) return;
      box.classList.remove('hidden');

      if (keys.length === 0) {
        box.className = 'rounded-xl p-2.5 text-xs font-medium border bg-amber-50 border-amber-200 text-amber-900';
        box.textContent = '⚠️ Gemini გასაღები არ არის ჩაწერილი. ჩასვით AIza... გასაღები.';
        return;
      }

      box.className = 'rounded-xl p-2.5 text-xs font-medium border bg-slate-50 border-slate-200 text-slate-700';
      box.textContent = '⏳ მოწმდება კავშირი Gemini AI სერვერთან...';

      const results = [];
      for (let i = 0; i < keys.length; i++) {
        if (localScope !== scopeAtStart) return;
        const k = keys[i];
        try {
          let testModel = 'gemini-helium';
          const testModelOrder = ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
          try {
            const mRes = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
              headers: { 'x-goog-api-key': k }
            });
            if (localScope !== scopeAtStart) return;
            if (mRes.ok) {
              const mJson = await mRes.json();
              if (localScope !== scopeAtStart) return;
              const found = new Set((mJson?.models || [])
                .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
                .map(m => String(m.name || '').replace(/^models\//, '').toLowerCase()));
              testModel = testModelOrder.find(name => found.has(name)) || testModel;
            }
          } catch (_) {}

          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${testModel}:generateContent`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': k
            },
            body: JSON.stringify({
              contents: [{ parts: [{ text: 'OK' }] }],
              generationConfig: /^(gemini-helium|gemini-4-hydrogen)$/i.test(testModel)
                ? { thinkingConfig: { thinkingLevel: 'MEDIUM' } }
                : {}
            })
          });
          if (localScope !== scopeAtStart) return;
          if (r.ok) {
            results.push(`✅ Gemini გასაღები #${i + 1} (${testModel}) მუშაობს იდეალურად!`);
          } else {
            const ej = await r.json().catch(() => ({}));
            results.push(`❌ Gemini გასაღები #${i + 1} (${r.status}): ${ej?.error?.message || 'ლიმიტი ამოიწურა ან არასწორი გასაღები'}`);
          }
        } catch (e) {
          results.push(`❌ Gemini გასაღები #${i + 1}: ქსელის შეცდომა`);
        }
      }

      if (localScope !== scopeAtStart) return;
      renderAiQuotaDashboard();
      const allOk = results.every(x => x.startsWith('✅'));
      box.className = allOk
        ? 'rounded-xl p-2.5 text-xs font-medium border bg-emerald-50 border-emerald-200 text-emerald-900 space-y-1'
        : 'rounded-xl p-2.5 text-xs font-medium border bg-rose-50 border-rose-200 text-rose-900 space-y-1';
      box.innerHTML = results.map(line => `<div>${escapeHtml(line)}</div>`).join('');
    }

    function closeApiModal() {
      document.getElementById('apiSettingsModal').classList.add('hidden');
    }

    function saveGeminiApiKeyFromModal() {
      const val = (document.getElementById('geminiApiKeyInput')?.value || '').trim();
      state.geminiKey = val;
      saveState();
      updateApiStatusPill();
      if (typeof updateHwGateUI === 'function') updateHwGateUI();
      closeApiModal();
      showToast(getConfiguredGeminiKeys().length > 0 ? 'Gemini AI ჩართულია' : 'API გასაღები ცარიელია');
    }

    function clearGeminiApiKey() {
      state.geminiKey = '';
      const input = document.getElementById('geminiApiKeyInput');
      if (input) input.value = '';
      saveState();
      updateApiStatusPill();
      if (typeof updateHwGateUI === 'function') updateHwGateUI();
      closeApiModal();
      showToast('Gemini AI გამოირთო');
    }

    function updateAuthUI(user) {
      const label = document.getElementById('googleAuthLabel');
      const signedOut = document.getElementById('accountSignedOut');
      const signedIn = document.getElementById('accountSignedIn');
      const nameEl = document.getElementById('accountUserName');
      const emailEl = document.getElementById('accountUserEmail');
      const photoEl = document.getElementById('accountUserPhoto');

      if (user) {
        const shortName = (user.displayName || user.email || 'ანგარიში').split(' ')[0];
        if (label) label.textContent = shortName;
        if (signedOut) signedOut.classList.add('hidden');
        if (signedIn) signedIn.classList.remove('hidden');
        if (nameEl) nameEl.textContent = user.displayName || 'Google მომხმარებელი';
        if (emailEl) emailEl.textContent = user.email || '';
        if (photoEl) {
          const safePhoto = typeof user.photoURL === 'string' && user.photoURL.startsWith('https://') ? user.photoURL : '';
          if (safePhoto) {
            photoEl.src = safePhoto;
            photoEl.classList.remove('hidden');
          } else {
            photoEl.removeAttribute('src');
            photoEl.classList.add('hidden');
          }
        }
      } else {
        if (label) label.textContent = 'Google-ით შესვლა';
        if (signedIn) signedIn.classList.add('hidden');
        if (signedOut) signedOut.classList.remove('hidden');
      }
    }

    function cleanSentenceKey(str) {
      return String(str || '').replace(/\s+/g, ' ').trim();
    }

    function exportBackupJSON() {
      const payload = {
        app: 'LerneDeutschEinfach.ge',
        version: 1,
        exportedAt: new Date().toISOString(),
        texts: state.texts,
        activeTextId: state.activeTextId,
        savedWords: state.savedWords,
        aiCache: state.aiCache,
        hwHistory: (state.hwHistory || []).slice(0, LIMITS.MAX_HW_HISTORY),
        hwHistoryUpdatedAt: state.hwHistoryUpdatedAt || 0
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LerneDeutschEinfach_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('სარეზერვო ასლი შენახულია');
    }

    function triggerImportBackup() {
      const inp = document.getElementById('backupFileInput');
      if (inp) {
        inp.value = '';
        inp.click();
      }
    }

    function handleImportBackupFile(event) {
      const file = event.target?.files?.[0];
      if (!file) return;
      if (file.size > 30 * 1024 * 1024) {
        showToast('ფაილი ზედმეტად დიდია (მაქს. 30MB)');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(String(reader.result || '{}'));
          if (!data || typeof data !== 'object' || Array.isArray(data)) {
            throw new Error('Invalid backup root');
          }

          let skippedTexts = 0;
          if (Array.isArray(data.texts)) {
            const importNow = Date.now();
            const validTexts = data.texts
              .filter(t => t && typeof t.id === 'string' && t.id.length > 0 && t.id.length <= 80 && typeof t.title === 'string' && typeof t.content === 'string')
              .slice(0, LIMITS.MAX_TEXTS)
              .map(t => ({
                id: t.id,
                title: t.title.slice(0, 200),
                content: t.content.slice(0, LIMITS.MAX_CHARS_PER_TEXT),
                updatedAt: importNow
              }));
            if (validTexts.length > 0) {
              const byId = new Map(state.texts.map(t => [t.id, t]));
              validTexts.forEach(t => {
                delete state.deletedTextIds[t.id];
                byId.set(t.id, t);
              });
              skippedTexts = Math.max(0, byId.size - LIMITS.MAX_TEXTS);
              state.texts = Array.from(byId.values()).slice(0, LIMITS.MAX_TEXTS);
              if (!state.texts.some(t => t.id === WELCOME_TEXT.id)) {
                state.texts.unshift(WELCOME_TEXT);
              }
            }
          }

          if (data.savedWords && typeof data.savedWords === 'object' && !Array.isArray(data.savedWords)) {
            const allowedColors = new Set(['yellow', 'orange', 'green']);
            const mergedWords = { ...state.savedWords };
            const wordImportNow = Date.now();
            for (const [occId, w] of Object.entries(data.savedWords)) {
              if (Object.keys(mergedWords).length >= LIMITS.MAX_SAVED_WORDS) break;
              if (!w || typeof w !== 'object' || typeof occId !== 'string' || occId.length > 300) continue;
              if (typeof w.word !== 'string' || typeof w.georgianMeaning !== 'string') continue;
              if (!allowedColors.has(w.color)) continue;
              delete state.deletedWordIds[occId];
              mergedWords[occId] = {
                occId,
                textId: typeof w.textId === 'string' ? w.textId.slice(0, 80) : '',
                textTitle: typeof w.textTitle === 'string' ? w.textTitle.slice(0, 200) : '',
                sentenceIdx: Number.isFinite(w.sentenceIdx) ? w.sentenceIdx : 0,
                tokenIdx: Number.isFinite(w.tokenIdx) ? w.tokenIdx : 0,
                startTokenIdx: Number.isFinite(w.startTokenIdx) ? w.startTokenIdx : undefined,
                endTokenIdx: Number.isFinite(w.endTokenIdx) ? w.endTokenIdx : undefined,
                isPhrase: Boolean(w.isPhrase),
                word: w.word.slice(0, 140),
                baseForm: typeof w.baseForm === 'string' ? w.baseForm.slice(0, 180) : w.word.slice(0, 140),
                article: typeof w.article === 'string' ? w.article.slice(0, 16) : '',
                partOfSpeech: typeof w.partOfSpeech === 'string' ? w.partOfSpeech.slice(0, 80) : '',
                rektion: typeof w.rektion === 'string' ? w.rektion.slice(0, 120) : '',
                georgianMeaning: w.georgianMeaning.slice(0, 300),
                sentence: typeof w.sentence === 'string' ? w.sentence.slice(0, 1000) : '',
                sentenceTranslation: typeof w.sentenceTranslation === 'string' ? w.sentenceTranslation.slice(0, 1000) : '',
                grammarNote: typeof w.grammarNote === 'string' ? w.grammarNote.slice(0, 600) : '',
                synonyms: Array.isArray(w.synonyms) ? w.synonyms.filter(s => typeof s === 'string').slice(0, 4).map(s => s.slice(0, 80)) : [],
                companionSurface: Array.isArray(w.companionSurface) ? w.companionSurface.filter(s => typeof s === 'string').slice(0, 4).map(s => s.slice(0, 80)) : [],
                color: w.color,
                updatedAt: wordImportNow
              };
            }
            state.savedWords = mergedWords;
          }

          if (Array.isArray(data.hwHistory)) {
            const importedHistory = data.hwHistory
              .filter(h => h && typeof h === 'object' && !Array.isArray(h)
                && typeof h.id === 'string' && h.id.length > 0 && h.id.length <= 100
                && Number.isFinite(Number(h.createdAt)) && h.result && typeof h.result === 'object' && !Array.isArray(h.result))
              .map(h => ({
                id: h.id,
                createdAt: Number(h.createdAt),
                level: typeof h.level === 'string' ? h.level.slice(0, 12) : 'B1',
                includeScore: Boolean(h.includeScore),
                promptText: typeof h.promptText === 'string' ? h.promptText.slice(0, LIMITS.MAX_CHARS_PER_TEXT) : '',
                answerText: typeof h.answerText === 'string' ? h.answerText.slice(0, LIMITS.MAX_CHARS_PER_TEXT) : '',
                result: h.result
              }));
            if (importedHistory.length) {
              const byId = new Map((state.hwHistory || []).map(h => [h.id, h]));
              importedHistory.forEach(h => byId.set(h.id, h));
              state.hwHistory = Array.from(byId.values())
                .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
                .slice(0, LIMITS.MAX_HW_HISTORY);
              markHomeworkHistoryChanged();
            }
          }

          if (data.aiCache && typeof data.aiCache === 'object' && !Array.isArray(data.aiCache)) {
            const entries = Object.entries(data.aiCache).slice(0, 1600);
            for (const [k, v] of entries) {
              if (typeof k !== 'string' || k.length > 300) continue;
              if (typeof v === 'string') {
                state.aiCache[k] = v.slice(0, 1000);
              } else if (v && typeof v === 'object' && typeof v.georgianMeaning === 'string' && v.source !== 'groq') {
                state.aiCache[k] = {
                  word: String(v.word || '').slice(0, 140),
                  baseForm: String(v.baseForm || '').slice(0, 180),
                  article: String(v.article || '').slice(0, 16),
                  partOfSpeech: String(v.partOfSpeech || '').slice(0, 80),
                  rektion: String(v.rektion || '').slice(0, 120),
                  georgianMeaning: v.georgianMeaning.slice(0, 300),
                  sentenceTranslation: String(v.sentenceTranslation || '').slice(0, 1000),
                  grammarNote: String(v.grammarNote || '').slice(0, 600),
                  synonyms: Array.isArray(v.synonyms) ? v.synonyms.filter(s => typeof s === 'string').slice(0, 4).map(s => s.slice(0, 80)) : [],
                  companionSurface: Array.isArray(v.companionSurface) ? v.companionSurface.filter(s => typeof s === 'string').slice(0, 4).map(s => s.slice(0, 80)) : [],
                  source: String(v.source || 'gemini').slice(0, 32)
                };
              }
            }
          }

          if (typeof data.activeTextId === 'string' && state.texts.some(t => t.id === data.activeTextId)) {
            state.activeTextId = data.activeTextId;
            state.activeTextUpdatedAt = Date.now();
          }
          saveState();
          renderReader();
          renderDrawerWordList();
          renderHwHistoryList();
          showToast(skippedTexts
            ? `ასლი აღდგა, მაგრამ ლიმიტის გამო ${skippedTexts} ტექსტი ვერ დაემატა`
            : 'სარეზერვო ასლი წარმატებით აღდგა');
        } catch (err) {
          showToast('ფაილის წაკითხვა ვერ მოხერხდა');
        }
      };
      reader.readAsText(file);
    }

    window.openAccountModal = function () {
      const modal = document.getElementById('accountModal');
      if (modal) modal.classList.remove('hidden');
    };

    window.closeAccountModal = function () {
      const modal = document.getElementById('accountModal');
      if (modal) modal.classList.add('hidden');
    };

    window.FIREBASE_CONFIG = {
      apiKey: "AIzaSyAZhZHy1RZi4qPWMb-4Pk7kR1JLf9R5mh4",
      authDomain: "liestexteeinfach.firebaseapp.com",
      projectId: "liestexteeinfach",
      storageBucket: "liestexteeinfach.firebasestorage.app",
      messagingSenderId: "278954897804",
      appId: "1:278954897804:web:b2186b3c36872de4ba26a9",
      measurementId: "G-NB3XXRJ0BG"
    };

    const cloud = {
      enabled: false,
      app: null,
      auth: null,
      db: null,
      provider: null,
      user: null,
      initialHydrated: false,
      inFlight: false,
      dirtyAfterFlight: false,
      syncTimer: null
    };

    function isFirebaseConfigured() {
      return typeof window.FIREBASE_CONFIG === 'object' &&
        window.FIREBASE_CONFIG !== null &&
        typeof window.FIREBASE_CONFIG.apiKey === 'string' &&
        window.FIREBASE_CONFIG.apiKey.length > 10;
    }

    function setSetupNotice(msg) {
      const el = document.getElementById('accountSetupNotice');
      if (!el) return;
      if (msg) {
        el.textContent = msg;
        el.classList.remove('hidden');
      } else {
        el.textContent = '';
        el.classList.add('hidden');
      }
    }

    function setSyncStatus(msg) {
      const el = document.getElementById('accountSyncStatus');
      if (el) el.textContent = msg;
    }

    function makeSharedDocId(prefix, rawKey) {
      let h1 = 0x811c9dc5;
      let h2 = 0x1b873593;
      const s = String(rawKey || '');
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        h1 ^= c;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= c;
        h2 = Math.imul(h2, 0x85ebca6b);
      }
      const slug = s.toLowerCase().replace(/[^a-z0-9äöüß]+/g, '_').replace(/^_|_$/g, '').slice(0, 28);
      return `${prefix}_${slug || 'item'}_${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
    }

    window.lookupSharedLexicon = async function (word, cleanSent, isPhrase = false) {
      if (!cloud.enabled || !cloud.db || !cloud.fs) return null;
      const { doc, getDoc } = cloud.fs;
      try {
        const normW = normalizeGerman(word);
        const wordDocId = makeSharedDocId(isPhrase ? 'phr' : 'wrd', `${normW}::${cleanSent}`);
        const snap = await getDoc(doc(cloud.db, 'sharedLexicon', wordDocId));
        if (snap.exists()) {
          const data = snap.data();
          if (data && data.georgianMeaning && data.source !== 'groq') {
            const { sentences, paragraphWords, ...clean } = validateGeminiResponse(data);
            return { ...clean, word, baseForm: clean.baseForm || word, source: 'shared-cache' };
          }
        }
      } catch (_) {}
      return null;
    };

    window.saveToSharedLexicon = async function (entries, cleanSent, isPhrase = false) {
      if (!cloud.enabled || !cloud.db || !cloud.fs || !cloud.user || !Array.isArray(entries)) return;
      const { doc, getDoc, setDoc } = cloud.fs;
      for (const item of entries) {
        if (!item || !item.word || !item.georgianMeaning) continue;
        const hostSent = cleanSentenceKey(item._hostSentence || cleanSent);
        const normW = normalizeGerman(item.word);
        const docId = makeSharedDocId(isPhrase ? 'phr' : 'wrd', `${normW}::${hostSent}`);
        const ref = doc(cloud.db, 'sharedLexicon', docId);
        try {
          const existing = await getDoc(ref);
          if (existing.exists()) continue;
          const cleanPayload = {
            word: String(item.word).slice(0, 140),
            baseForm: String(item.baseForm || item.word).slice(0, 180),
            article: String(item.article || '').slice(0, 16),
            partOfSpeech: String(item.partOfSpeech || '').slice(0, 80),
            rektion: String(item.rektion || '').slice(0, 120),
            georgianMeaning: String(item.georgianMeaning).slice(0, 300),
            sentenceTranslation: String(item.sentenceTranslation || '').slice(0, 800),
            grammarNote: String(item.grammarNote || '').slice(0, 600),
            synonyms: Array.isArray(item.synonyms) ? item.synonyms.slice(0, 4).map(s => String(s).slice(0, 80)) : [],
            companionSurface: Array.isArray(item.companionSurface) ? item.companionSurface.slice(0, 4).map(s => String(s).slice(0, 80)) : [],
            source: String(item.source || 'gemini').slice(0, 32),
            updatedAt: Date.now()
          };
          await setDoc(ref, cleanPayload);
        } catch (_) {}
      }
    };

    function mergeCloudUserData(remote) {
      if (!remote || typeof remote !== 'object') return;
      if (remote.deletedTextIds && typeof remote.deletedTextIds === 'object') {
        Object.entries(remote.deletedTextIds).forEach(([id, ts]) => {
          if (typeof ts === 'number' && ts > (state.deletedTextIds[id] || 0)) {
            state.deletedTextIds[id] = ts;
          }
        });
      }
      if (remote.deletedWordIds && typeof remote.deletedWordIds === 'object') {
        Object.entries(remote.deletedWordIds).forEach(([id, ts]) => {
          if (typeof ts === 'number' && ts > (state.deletedWordIds[id] || 0)) {
            state.deletedWordIds[id] = ts;
          }
        });
      }

      if (Array.isArray(remote.texts)) {
        const byId = new Map(
          state.texts
            .filter(t => !state.deletedTextIds[t.id] || (t.updatedAt || 0) > state.deletedTextIds[t.id])
            .map(t => [t.id, t])
        );
        remote.texts.forEach(rt => {
          if (!rt || !rt.id) return;
          const delTs = state.deletedTextIds[rt.id] || 0;
          if (delTs && (rt.updatedAt || 0) <= delTs) return;
          const local = byId.get(rt.id);
          if (!local || (rt.updatedAt || 0) >= (local.updatedAt || 0)) {
            byId.set(rt.id, rt);
          }
        });
        const merged = Array.from(byId.values());
        if (!merged.some(t => t.id === WELCOME_TEXT.id)) {
          merged.unshift(WELCOME_TEXT);
        }
        state.texts = merged;
      }

      if (remote.savedWords && typeof remote.savedWords === 'object') {
        Object.keys(state.savedWords).forEach(occId => {
          const delTs = state.deletedWordIds[occId] || 0;
          if (delTs && (state.savedWords[occId]?.updatedAt || 0) <= delTs) {
            delete state.savedWords[occId];
          }
        });
        Object.entries(remote.savedWords).forEach(([occId, rw]) => {
          if (!rw) return;
          const delTs = state.deletedWordIds[occId] || 0;
          if (delTs && (rw.updatedAt || 0) <= delTs) return;
          const lw = state.savedWords[occId];
          if (!lw || (rw.updatedAt || 0) >= (lw.updatedAt || 0)) {
            state.savedWords[occId] = rw;
          }
        });
      }

      if (remote.activeTextId && (remote.activeTextUpdatedAt || 0) > (state.activeTextUpdatedAt || 0)) {
        if (state.texts.some(t => t.id === remote.activeTextId)) {
          state.activeTextId = remote.activeTextId;
          state.activeTextUpdatedAt = remote.activeTextUpdatedAt;
        }
      }
    }

