    // =========================================================================
    // 7. INLINE MEANING EDITING & OCCURRENCE-ONLY HIGHLIGHTING
    // =========================================================================
    function startInlineMeaningEdit() {
      const displayRow = document.getElementById('popMeaningDisplayRow');
      const editRow = document.getElementById('popMeaningEditRow');
      const input = document.getElementById('popMeaningInput');
      if (!displayRow || !editRow || !input) return;

      const currentText = document.getElementById('popGeorgianMeaning').textContent.trim();
      input.value = currentText.startsWith('დააჭირეთ') || currentText.startsWith('მუშავდება') ? '' : currentText;
      displayRow.classList.add('hidden');
      editRow.classList.remove('hidden');
      input.focus();
    }

    function handleInlineEditKeydown(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveInlineMeaningEdit();
      } else if (e.key === 'Escape') {
        document.getElementById('popMeaningEditRow').classList.add('hidden');
        document.getElementById('popMeaningDisplayRow').classList.remove('hidden');
      }
    }

    function saveInlineMeaningEdit() {
      const input = document.getElementById('popMeaningInput');
      if (!input || !state.activeSelection || !state.currentAnalysis) return;
      const newVal = input.value.trim();
      if (!newVal) return;

      state.currentAnalysis.georgianMeaning = newVal;
      document.getElementById('popGeorgianMeaning').textContent = newVal;
      document.getElementById('popMeaningEditRow').classList.add('hidden');
      document.getElementById('popMeaningDisplayRow').classList.remove('hidden');

      const occId = state.activeSelection.occId;
      if (state.savedWords[occId]) {
        state.savedWords[occId].georgianMeaning = newVal;
        state.savedWords[occId].updatedAt = Date.now();
        saveState();
        renderDrawerWordList();
      } else {
        applyWordMark('yellow');
      }
      showToast('ქართული მნიშვნელობა განახლდა');
    }

    function applyWordMark(color) {
      if (!state.activeSelection || !state.currentAnalysis) return;
      const sel = state.activeSelection;
      const an = state.currentAnalysis;

      if (color === 'none') {
        delete state.savedWords[sel.occId];
        state.deletedWordIds[sel.occId] = Date.now();
        saveState();
        renderReader();
        renderDrawerWordList();
        showToast('მონიშვნა მოიხსნა');
        return;
      }

      const existing = state.savedWords[sel.occId];
      if (!existing && Object.keys(state.savedWords).length >= LIMITS.MAX_SAVED_WORDS) {
        showToast(`მიღწეულია მაქსიმალური ლიმიტი (${LIMITS.MAX_SAVED_WORDS} სიტყვა). წაშალეთ ნასწავლი სიტყვები.`);
        return;
      }

      delete state.deletedWordIds[sel.occId];

      // Ensure reflexive pronoun ("sich") and governed preposition from rektion are carried over
      const rektionStr = String(an.rektion || '');
      const companionSet = new Set(Array.isArray(an.companionSurface) ? an.companionSurface : []);
      const needsReflexive = /\bsich\b/i.test(rektionStr);
      if (needsReflexive) {
        const sentTokens = tokenizeGermanSentence(sel.sentence || '');
        const sichTok = sentTokens.find(t => t.type === 'word' && normalizeGerman(t.text) === 'sich');
        if (sichTok) companionSet.add(sichTok.text);
      }
      const prepMatch = rektionStr.match(/(?<!\p{L})(an|auf|aus|bei|für|gegen|in|mit|nach|über|um|unter|von|vor|zu)(?!\p{L})/iu);
      if (prepMatch) {
        const prepLower = prepMatch[1].toLowerCase();
        const sentTokens = tokenizeGermanSentence(sel.sentence || '');
        const prepTok = sentTokens.find(t => t.type === 'word' && normalizeGerman(t.text) === prepLower);
        if (prepTok) companionSet.add(prepTok.text);
      }

      let resolvedBaseForm = an.baseForm || sel.word;
      if (needsReflexive && !/\bsich\b/i.test(resolvedBaseForm)) {
        resolvedBaseForm = `sich ${resolvedBaseForm}`;
      }

      const entry = {
        occId: sel.occId,
        textId: sel.textId,
        textTitle: sel.textTitle,
        sentenceIdx: sel.sentenceIdx,
        tokenIdx: sel.tokenIdx,
        startTokenIdx: sel.startTokenIdx,
        endTokenIdx: sel.endTokenIdx,
        isPhrase: !!sel.isPhrase,
        word: sel.word,
        baseForm: resolvedBaseForm,
        article: an.article || '',
        partOfSpeech: an.partOfSpeech || '',
        rektion: rektionStr,
        georgianMeaning: an.georgianMeaning || '',
        sentence: sel.sentence,
        sentenceTranslation: an.sentenceTranslation || '',
        grammarNote: an.grammarNote || '',
        synonyms: Array.isArray(an.synonyms) ? an.synonyms : [],
        companionSurface: Array.from(companionSet),
        color,
        updatedAt: Date.now()
      };
      if (isPlaceholder(entry.georgianMeaning)) entry.georgianMeaning = '';
      if (isPlaceholder(entry.sentenceTranslation)) entry.sentenceTranslation = '';
      if (existing) {
        ['georgianMeaning', 'sentenceTranslation'].forEach(k => {
          if (!isPlaceholder(existing[k])) entry[k] = existing[k];
        });
        if (Array.isArray(existing.synonyms) && existing.synonyms.length) entry.synonyms = existing.synonyms;
        if (['fallback', 'phrase', 'heuristic'].includes(an.source)) {
          ['baseForm', 'article', 'partOfSpeech', 'rektion', 'grammarNote'].forEach(k => {
            if (existing[k]) entry[k] = existing[k];
          });
        }
      }
      state.savedWords[sel.occId] = entry;

      saveState();
      renderReader();
      renderDrawerWordList();

      document.querySelectorAll('.pop-mark-btn').forEach(btn => {
        if (btn.dataset.color === color) {
          btn.classList.add('ring-2', 'ring-indigo-600', 'scale-[1.03]');
        } else {
          btn.classList.remove('ring-2', 'ring-indigo-600', 'scale-[1.03]');
        }
      });

      const labels = { yellow: 'ახალი', orange: 'ვსწავლობ', green: 'ნასწავლი' };
      showToast(`შენახულია სტატუსით: ${labels[color]}`);
    }

    // =========================================================================
    // 8. SAVED WORDS DRAWER, SEARCH, FLASHCARDS & ANKI CSV EXPORT
    // =========================================================================
    function updateSavedBadges() {
      const count = Object.keys(state.savedWords).length;
      const badge = document.getElementById('savedCountBadge');
      if (badge) badge.textContent = count;
      const quota = document.getElementById('drawerQuotaLabel');
      if (quota) quota.textContent = `(${count} / ${LIMITS.MAX_SAVED_WORDS.toLocaleString()})`;
    }

    function openVocabDrawer() {
      document.getElementById('vocabDrawerOverlay').classList.remove('hidden');
      renderDrawerWordList();
    }

    function closeVocabDrawer() {
      document.getElementById('vocabDrawerOverlay').classList.add('hidden');
    }

    function filterDrawerWords(filter) {
      state.drawerFilter = filter;
      document.querySelectorAll('.d-filter-btn').forEach(btn => {
        if (btn.dataset.dfilter === filter) {
          btn.classList.add('ring-2', 'ring-indigo-500');
        } else {
          btn.classList.remove('ring-2', 'ring-indigo-500');
        }
      });
      renderDrawerWordList();
    }

    function removeSavedWordFromDrawer(occId) {
      delete state.savedWords[occId];
      state.deletedWordIds[occId] = Date.now();
      saveState();
      renderReader();
      renderDrawerWordList();
      showToast('სიტყვა წაიშალა ლექსიკონიდან');
    }

    function renderDrawerWordList() {
      const container = document.getElementById('drawerWordsList');
      if (!container) return;

      const query = (document.getElementById('drawerSearchInput')?.value || '').toLowerCase().trim();
      const entries = Object.values(state.savedWords)
        .filter(w => {
          if (state.drawerFilter !== 'all' && w.color !== state.drawerFilter) return false;
          if (!query) return true;
          return (
            (w.word || '').toLowerCase().includes(query) ||
            (w.baseForm || '').toLowerCase().includes(query) ||
            (w.baseForm || '').replace(/·/g, '').toLowerCase().includes(query) ||
            (w.georgianMeaning || '').toLowerCase().includes(query)
          );
        })
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

      if (entries.length === 0) {
        container.innerHTML = `<div class="text-center py-12 text-xs sm:text-sm text-slate-400">მონიშნული სიტყვები არ მოიძებნა.</div>`;
        return;
      }

      const statusBadge = {
        yellow: '<span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-yellow-100 text-yellow-900">ახალი</span>',
        orange: '<span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-orange-100 text-orange-900">ვსწავლობ</span>',
        green: '<span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-green-100 text-green-900">ნასწავლი</span>'
      };

      container.innerHTML = entries.map(w => `
        <div class="p-3.5 rounded-2xl border border-slate-200 bg-[#FAF9F6] space-y-1.5">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-1.5 flex-wrap">
                ${statusBadge[w.color] || ''}
                <span class="font-bold font-serif text-sm text-slate-900">${escapeHtml(w.baseForm || w.word)}</span>
                ${w.rektion ? `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-sky-100 text-sky-800">${escapeHtml(w.rektion)}</span>` : ''}
              </div>
              <div class="text-sm font-bold text-indigo-950 mt-1">${escapeHtml(w.georgianMeaning)}</div>
            </div>
            <button type="button" data-remove-occ="${escapeHtml(w.occId)}" class="remove-saved-word-btn p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="წაშლა">
              <svg class="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <p class="text-xs font-serif italic text-slate-600 leading-relaxed">„${escapeHtml(w.sentence)}“</p>
          <div class="text-[11px] text-slate-400">${escapeHtml(w.textTitle || '')}</div>
        </div>
      `).join('');
    }

    async function openFlashcardsModal() {
      const all = Object.values(state.savedWords);
      if (all.length === 0) {
        showToast('ჯერ მონიშნეთ მინიმუმ 1 სიტყვა ტექსტში');
        return;
      }
      await Promise.race([enrichMissingSynonymsForSavedWords(), new Promise(r => setTimeout(r, 2500))]);
      const priority = { yellow: 1, orange: 2, green: 3 };
      state.flashcards = [...Object.values(state.savedWords)].sort((a, b) => (priority[a.color] || 9) - (priority[b.color] || 9));
      state.fcIdx = 0;
      state.fcFlipped = false;
      document.getElementById('flashcardsModal').classList.remove('hidden');
      renderCurrentFlashcard();
    }

    function closeFlashcardsModal() {
      document.getElementById('flashcardsModal').classList.add('hidden');
    }

    function renderCurrentFlashcard() {
      const card = state.flashcards[state.fcIdx];
      if (!card) return;

      document.getElementById('fcProgressLabel').textContent = `${state.fcIdx + 1} / ${state.flashcards.length}`;
      document.getElementById('fcFrontGeorgian').textContent = card.georgianMeaning || '—';
      document.getElementById('fcFrontSentenceKa').textContent = card.sentenceTranslation || '';

      const baseDisplay = card.baseForm || card.word;
      document.getElementById('fcBackGermanBase').textContent = baseDisplay;

      const rekEl = document.getElementById('fcBackRektion');
      if (card.rektion) {
        rekEl.textContent = `მართვა: ${card.rektion}`;
        rekEl.classList.remove('hidden');
      } else {
        rekEl.classList.add('hidden');
      }

      document.getElementById('fcBackSentenceDe').innerHTML = formatHighlightedGermanSentence(card, false);

      const synEl = document.getElementById('fcBackSynonyms');
      const syns = Array.isArray(card.synonyms) ? card.synonyms.filter(Boolean) : [];
      if (syns.length > 0) {
        synEl.innerHTML = `<span class="font-semibold text-slate-600">Synonyme:</span> ${escapeHtml(syns.join(', '))}`;
        synEl.classList.remove('hidden');
      } else {
        synEl.classList.add('hidden');
      }

      const backView = document.getElementById('fcBackView');
      const sideInd = document.getElementById('fcSideIndicator');
      if (state.fcFlipped) {
        backView.classList.remove('hidden');
        sideInd.textContent = 'გერმანული ფორმა, წინადადება და სინონიმები';
      } else {
        backView.classList.add('hidden');
        sideInd.textContent = 'ქართული მნიშვნელობა';
      }
    }

    function formatHighlightedGermanSentence(card, forAnkiHtml = false) {
      const sentence = card.sentence || '';
      if (!sentence) return '';

      const boldOpen = forAnkiHtml
        ? '<b style="color:#1d4ed8;">'
        : '<strong class="font-bold text-blue-700">';
      const boldClose = forAnkiHtml ? '</b>' : '</strong>';

      if (card.isPhrase && card.word) {
        const escapedPhrase = card.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(${escapedPhrase})`, 'i');
        if (re.test(sentence)) {
          return escapeHtml(sentence).replace(re, `${boldOpen}$1${boldClose}`);
        }
      }

      const targets = new Set([normalizeGerman(card.word)]);
      // A phrase whose words are not adjacent in the sentence is marked word by word.
      if (card.isPhrase) {
        tokenizeGermanSentence(card.word || '').forEach(t => {
          if (t.type === 'word') targets.add(normalizeGerman(t.text));
        });
      }
      if (Array.isArray(card.companionSurface)) {
        card.companionSurface.forEach(c => {
          const n = normalizeGerman(c);
          if (n) targets.add(n);
        });
      }
      if (card.rektion) {
        const prepMatch = card.rektion.match(/(?<!\p{L})(an|auf|aus|bei|für|gegen|in|mit|nach|über|um|unter|von|vor|zu)(?!\p{L})/iu);
        if (prepMatch) targets.add(prepMatch[1].toLowerCase());
      }

      const tokens = tokenizeGermanSentence(sentence);
      return tokens.map(tok => {
        if (tok.type === 'sep') return escapeHtml(tok.text);
        if (targets.has(normalizeGerman(tok.text))) {
          return `${boldOpen}${escapeHtml(tok.text)}${boldClose}`;
        }
        return escapeHtml(tok.text);
      }).join('');
    }

    function flipFlashcard() {
      state.fcFlipped = !state.fcFlipped;
      renderCurrentFlashcard();
    }

    function gradeFlashcard(newColor) {
      const card = state.flashcards[state.fcIdx];
      if (card && state.savedWords[card.occId]) {
        state.savedWords[card.occId].color = newColor;
        state.savedWords[card.occId].updatedAt = Date.now();
        saveState();
        renderReader();
        renderDrawerWordList();
      }
      if (state.fcIdx + 1 < state.flashcards.length) {
        state.fcIdx++;
        state.fcFlipped = false;
        renderCurrentFlashcard();
      } else {
        closeFlashcardsModal();
        showToast('ბარათების სესია დასრულდა!');
      }
    }

    async function exportAnkiCSV() {
      const words = Object.values(state.savedWords);
      if (words.length === 0) {
        showToast('ექსპორტისთვის ჯერ მონიშნეთ სიტყვები');
        return;
      }
      showToast('მზადდება Anki ფაილი სინონიმებით...');
      await enrichMissingSynonymsForSavedWords();

      const escCsv = (val) => `"${String(val || '').replace(/"/g, '""')}"`;
      const rows = [];
      Object.values(state.savedWords).forEach(w => {
        const frontHtml = `<div><b>${escapeHtml(w.georgianMeaning)}</b></div><div style="margin-top:8px;color:#475569;">${escapeHtml(w.sentenceTranslation || '')}</div>`;
        const baseWithRektion = w.rektion
          ? `<b>${escapeHtml(w.baseForm || w.word)}</b> <span style="color:#0369a1;">(${escapeHtml(w.rektion)})</span>`
          : `<b>${escapeHtml(w.baseForm || w.word)}</b>`;
        const highlightedDe = formatHighlightedGermanSentence(w, true);
        const syns = Array.isArray(w.synonyms) && w.synonyms.length > 0
          ? `<div style="margin-top:10px;font-size:0.9em;color:#475569;"><b>Synonyme:</b> ${escapeHtml(w.synonyms.join(', '))}</div>`
          : '';
        const backHtml = `<div>${baseWithRektion}</div><div style="margin-top:10px;">${highlightedDe}</div>${syns}`;

        rows.push([
          escCsv(frontHtml),
          escCsv(backHtml)
        ].join(','));
      });
      const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LerneDeutschEinfach_Anki_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Anki CSV ფაილი ჩამოიტვირთა');
    }

