    // =========================================================================
    // 5. POPOVER INTERACTION (SINGLE WORD CLICK & MULTI-WORD SELECTION)
    // =========================================================================
    function clearActiveWordHighlights() {
      document.querySelectorAll('.word-active-primary, .word-active-companion').forEach(el => {
        el.classList.remove('word-active-primary', 'word-active-companion');
      });
      document.querySelectorAll('.sentence-active').forEach(el => {
        el.classList.remove('sentence-active');
      });
    }

    function highlightCompanionTokens(sentenceIdx, primaryTokenIdx, companionSurfaceList) {
      if (!Array.isArray(companionSurfaceList) || companionSurfaceList.length === 0) return;
      const targets = companionSurfaceList.map(w => normalizeGerman(w)).filter(Boolean);
      const sentSpan = document.querySelector(`.sentence-span[data-s-idx="${sentenceIdx}"]`);
      if (!sentSpan) return;

      sentSpan.querySelectorAll('.word-token').forEach(tok => {
        const tIdx = Number(tok.dataset.tIdx);
        if (tIdx === primaryTokenIdx) return;
        const wNorm = normalizeGerman(tok.dataset.word);
        if (targets.includes(wNorm)) {
          tok.classList.add('word-active-companion');
        }
      });
    }

    function positionPopoverNearRect(targetRect) {
      const pop = document.getElementById('wordPopover');
      const arrow = document.getElementById('popoverArrow');
      if (!pop) return;

      pop.classList.remove('popover-hidden');
      pop.classList.add('popover-visible');

      const popRect = pop.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const margin = 12;

      let left = targetRect.left + (targetRect.width / 2) - (popRect.width / 2);
      left = Math.max(margin, Math.min(vw - popRect.width - margin, left));

      let top = targetRect.bottom + 10;
      let placement = 'bottom';

      if (top + popRect.height > vh - margin && targetRect.top - popRect.height - 10 > margin) {
        top = targetRect.top - popRect.height - 10;
        placement = 'top';
      }

      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
      pop.dataset.placement = placement;

      if (arrow) {
        const arrowLeft = Math.max(18, Math.min(popRect.width - 26, (targetRect.left + targetRect.width / 2) - left - 6));
        arrow.style.left = `${Math.round(arrowLeft)}px`;
      }
    }

    function isPlaceholder(value) {
      const v = String(value || '').trim();
      return !v || v === '—' || v.startsWith('მუშავდება AI') || v.startsWith('დააჭირეთ „✎')
        || v.startsWith('წინადადების დეტალური');
    }

    function backfillSavedEntry(occId, analysis) {
      const saved = state.savedWords[occId];
      if (!saved) return;
      let changed = false;
      if (isPlaceholder(saved.georgianMeaning) && !isPlaceholder(analysis.georgianMeaning)) {
        saved.georgianMeaning = analysis.georgianMeaning;
        ['baseForm', 'article', 'partOfSpeech', 'rektion', 'grammarNote'].forEach(k => {
          if (analysis[k]) saved[k] = analysis[k];
        });
        if (Array.isArray(analysis.synonyms) && analysis.synonyms.length) saved.synonyms = analysis.synonyms;
        if (Array.isArray(analysis.companionSurface)) saved.companionSurface = analysis.companionSurface;
        changed = true;
      }
      if (isPlaceholder(saved.sentenceTranslation) && !isPlaceholder(analysis.sentenceTranslation)) {
        saved.sentenceTranslation = analysis.sentenceTranslation;
        changed = true;
      }
      if (changed) {
        saved.updatedAt = Date.now();
        saveState();
        renderDrawerWordList();
      }
    }

    function closeSentenceEdit() {
      document.getElementById('popSentenceEditRow').classList.add('hidden');
      document.getElementById('popSentenceTranslation').classList.remove('hidden');
    }

    function startSentenceEdit() {
      if (!state.activeSelection) return;
      const row = document.getElementById('popSentenceEditRow');
      const input = document.getElementById('popSentenceInput');
      const shown = document.getElementById('popSentenceTranslation');
      const text = shown.textContent.trim();
      row.dataset.sentence = cleanSentenceKey(state.activeSelection.sentence);
      input.value = isPlaceholder(text) || text.startsWith('წინადადების დეტალური') ? '' : text;
      shown.classList.add('hidden');
      row.classList.remove('hidden');
      input.focus();
    }

    function saveSentenceEdit() {
      const sentence = document.getElementById('popSentenceEditRow').dataset.sentence;
      const value = document.getElementById('popSentenceInput').value.trim();
      if (!sentence || !value) return closeSentenceEdit();

      putAiCache(`__sentedit__::${sentence}`, value);
      putAiCache(`__sent__::${sentence}`, value);
      Object.values(state.savedWords).forEach(w => {
        if (w && cleanSentenceKey(w.sentence) === sentence) {
          w.sentenceTranslation = value;
          w.updatedAt = Date.now();
        }
      });
      if (cleanSentenceKey(state.activeSelection?.sentence || '') === sentence) {
        if (state.currentAnalysis) state.currentAnalysis.sentenceTranslation = value;
        document.getElementById('popSentenceTranslation').textContent = value;
      }
      closeSentenceEdit();
      saveState();
      renderDrawerWordList();
      showToast('წინადადების თარგმანი განახლდა');
    }

    function renderPopoverContent(analysis, savedEntry) {
      // An answer arriving for the same sentence must not close an open editor.
      if (document.getElementById('popSentenceEditRow').dataset.sentence !== cleanSentenceKey(state.activeSelection?.sentence || '')) {
        closeSentenceEdit();
      }
      document.getElementById('popLoadingState').classList.add('hidden');
      document.getElementById('popMainBody').classList.remove('hidden');

      const artChip = document.getElementById('popArticleChip');
      const artInfo = getArticleBadgeInfo(analysis.article);
      if (artInfo) {
        artChip.textContent = artInfo.label;
        artChip.className = `px-2 py-0.5 rounded-md text-[11px] font-bold ${artInfo.cls}`;
        artChip.classList.remove('hidden');
      } else {
        artChip.classList.add('hidden');
      }

      const posChip = document.getElementById('popPosChip');
      if (analysis.partOfSpeech) {
        posChip.textContent = analysis.partOfSpeech;
        posChip.classList.remove('hidden');
      } else {
        posChip.classList.add('hidden');
      }

      const rekBadge = document.getElementById('popRektionBadge');
      if (analysis.rektion) {
        rekBadge.textContent = analysis.rektion;
        rekBadge.classList.remove('hidden');
      } else {
        rekBadge.classList.add('hidden');
      }

      const srcBadge = document.getElementById('popSourceBadge');
      if (srcBadge) {
        const src = analysis.source || '';
        if (src === 'gemini' || src === 'gemini-paragraph' || src === 'shared-cache') {
          srcBadge.textContent = '✨ Gemini AI';
          srcBadge.className = 'px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200';
          srcBadge.classList.remove('hidden');
        } else if (src === 'wiktionary-free') {
          srcBadge.textContent = analysis.fallbackReason
            ? `📖 Wiktionary (${analysis.fallbackReason})`
            : '📖 Wiktionary + Translate';
          srcBadge.className = 'px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-100 text-teal-900 border border-teal-200';
          srcBadge.classList.remove('hidden');
        } else if (src === 'free-translate') {
          srcBadge.textContent = analysis.fallbackReason
            ? `🌐 Translate (${analysis.fallbackReason})`
            : '🌐 Google Translate';
          srcBadge.className = 'px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200';
          srcBadge.classList.remove('hidden');
        } else if (src === 'saved') {
          srcBadge.textContent = '💾 შენახული';
          srcBadge.className = 'px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800';
          srcBadge.classList.remove('hidden');
        } else if (src === 'builtin') {
          srcBadge.textContent = '📘 ლექსიკონი';
          srcBadge.className = 'px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800';
          srcBadge.classList.remove('hidden');
        } else {
          srcBadge.classList.add('hidden');
        }
      }

      document.getElementById('popBaseForm').textContent = analysis.baseForm || analysis.word;

      const meaning = (savedEntry && !isPlaceholder(savedEntry.georgianMeaning))
        ? savedEntry.georgianMeaning
        : (analysis.georgianMeaning || '—');

      document.getElementById('popGeorgianMeaning').textContent = meaning;
      document.getElementById('popMeaningDisplayRow').classList.remove('hidden');
      document.getElementById('popMeaningEditRow').classList.add('hidden');

      const canonicalSentKa = (state.activeSelection?.sentence ? getBestSavedSentenceTranslation(state.activeSelection.sentence) : '')
        || (!isPlaceholder(analysis.sentenceTranslation) ? analysis.sentenceTranslation : '')
        || (savedEntry && !isPlaceholder(savedEntry.sentenceTranslation) ? savedEntry.sentenceTranslation : '')
        || '—';
      document.getElementById('popSentenceTranslation').textContent = canonicalSentKa;

      const synInfo = document.getElementById('popSynonymsInfo');
      const syns = (savedEntry && Array.isArray(savedEntry.synonyms) && savedEntry.synonyms.length > 0)
        ? savedEntry.synonyms
        : (Array.isArray(analysis.synonyms) ? analysis.synonyms.filter(Boolean) : []);
      if (synInfo) {
        if (syns.length > 0) {
          synInfo.innerHTML = `<span class="font-semibold text-slate-500">Synonyme:</span> <span class="font-serif text-slate-800">${escapeHtml(syns.join(', '))}</span>`;
          synInfo.classList.remove('hidden');
        } else {
          synInfo.classList.add('hidden');
        }
      }

      const compInfo = document.getElementById('popCompanionInfo');
      if (Array.isArray(analysis.companionSurface) && analysis.companionSurface.length > 0) {
        compInfo.textContent = `დაკავშირებული ნაწილი წინადადებაში: ${analysis.companionSurface.join(', ')}`;
        compInfo.classList.remove('hidden');
      } else {
        compInfo.classList.add('hidden');
      }

      const gramPanel = document.getElementById('popGrammarPanel');
      gramPanel.textContent = analysis.grammarNote || 'დამატებითი გრამატიკული შენიშვნა არ არის.';

      const activeColor = savedEntry ? savedEntry.color : 'none';
      document.querySelectorAll('.pop-mark-btn').forEach(btn => {
        if (btn.dataset.color === activeColor) {
          btn.classList.add('ring-2', 'ring-indigo-600', 'scale-[1.03]');
        } else {
          btn.classList.remove('ring-2', 'ring-indigo-600', 'scale-[1.03]');
        }
      });
    }

    // A complete saved entry for exactly this occurrence needs no new request.
    function getReusableSavedEntry(occId, word, sentence, isPhrase, tokenIdx) {
      const saved = state.savedWords[occId];
      if (!saved || !saved.baseForm || isPlaceholder(saved.georgianMeaning) || isPlaceholder(saved.sentenceTranslation)) return null;
      if (normalizeGerman(saved.word) !== normalizeGerman(word)) return null;
      if (cleanSentenceKey(saved.sentence) !== cleanSentenceKey(sentence)) return null;
      const unit = getLexicalUnit(word, cleanSentenceKey(sentence), isPhrase, tokenIdx);
      if (Morph.conflicts(unit, saved.baseForm)) return null;
      return { ...saved, source: 'saved' };
    }

    async function openWordAnalysis(tokenEl, forceAiRefresh = false) {
      const active = getActiveText();
      if (!active) return;

      // A click on any part of a saved unit opens the whole unit.
      const owner = state.savedWords[tokenEl.dataset.owner];
      if (owner?.isPhrase) {
        return openPhraseAnalysis(owner.word, tokenEl.dataset.sentence, Number(tokenEl.dataset.sIdx),
          owner.startTokenIdx, owner.endTokenIdx, tokenEl.getBoundingClientRect(), forceAiRefresh);
      }
      if (owner) {
        tokenEl = document.querySelector(`.word-token[data-occ-id="${CSS.escape(owner.occId)}"]`) || tokenEl;
      }

      const occId = tokenEl.dataset.occId;
      const sIdx = Number(tokenEl.dataset.sIdx);
      const tIdx = Number(tokenEl.dataset.tIdx);
      const word = tokenEl.dataset.word;
      const sentence = tokenEl.dataset.sentence;

      clearActiveWordHighlights();
      tokenEl.classList.add('word-active-primary');
      const sentSpan = tokenEl.closest('.sentence-span');
      if (sentSpan) sentSpan.classList.add('sentence-active');

      state.activeSelection = {
        occId,
        textId: active.id,
        textTitle: active.title,
        sentenceIdx: sIdx,
        tokenIdx: tIdx,
        word,
        sentence,
        isPhrase: false
      };

      const sentenceTokens = tokenizeGermanSentence(sentence);
      const savedAnalysis = forceAiRefresh ? null : getReusableSavedEntry(occId, word, sentence, false, tIdx);
      const localAnalysis = savedAnalysis || analyzeLocally(word, sentence, sentenceTokens, tIdx);
      state.currentAnalysis = localAnalysis;

      const savedEntry = state.savedWords[occId];
      renderPopoverContent(localAnalysis, savedEntry);
      highlightCompanionTokens(sIdx, tIdx, localAnalysis.companionSurface);
      positionPopoverNearRect(tokenEl.getBoundingClientRect());

      if (savedAnalysis) {
        document.getElementById('popLoadingState').classList.add('hidden');
        return;
      }

      const paraEl = tokenEl.closest('.reading-paragraph');
      const paragraphText = paraEl ? paraEl.textContent.trim() : sentence;
      const cleanSent = cleanSentenceKey(sentence);

      // A forced refresh keeps the old cache entry until a new answer replaces it.
      if (forceAiRefresh || !lookupLocalCache(word, cleanSent, { tokenIdx: tIdx })) {
        document.getElementById('popLoadingState').classList.remove('hidden');
      }

      try {
        const aiAnalysis = await fetchGeminiAnalysis(word, cleanSent, false, paragraphText, forceAiRefresh, { tokenIdx: tIdx });
        if (aiAnalysis) {
          if (!aiAnalysis.sentenceTranslation) {
            aiAnalysis.sentenceTranslation = await translateSentenceQuickly(cleanSent);
          }
          backfillSavedEntry(occId, aiAnalysis);
          if (state.activeSelection && state.activeSelection.occId === occId) {
            state.currentAnalysis = aiAnalysis;
            renderPopoverContent(aiAnalysis, state.savedWords[occId]);
            const tok = document.querySelector(`.word-token[data-occ-id="${CSS.escape(occId)}"]`);
            if (tok) {
              clearActiveWordHighlights();
              tok.classList.add('word-active-primary');
              const span = tok.closest('.sentence-span');
              if (span) span.classList.add('sentence-active');
              highlightCompanionTokens(sIdx, tIdx, aiAnalysis.companionSurface);
              positionPopoverNearRect(tok.getBoundingClientRect());
            }
          }
        } else if (state.activeSelection && state.activeSelection.occId === occId) {
          showAnalysisUnavailable();
        }
      } catch (err) {
        if (state.activeSelection && state.activeSelection.occId === occId) showAnalysisUnavailable();
        console.warn('Enrichment fallback:', err);
      }
    }

    function showAnalysisUnavailable() {
      document.getElementById('popLoadingState').classList.add('hidden');
      const meaning = document.getElementById('popGeorgianMeaning');
      if (meaning.textContent.startsWith('მუშავდება')) meaning.textContent = 'დააჭირეთ „✎ შეცვლა“-ს ან სცადეთ ↻';
    }

    async function openPhraseAnalysis(phraseText, sentence, sentenceIdx, startTokenIdx, endTokenIdx, rangeRect, forceAiRefresh = false) {
      const active = getActiveText();
      if (!active) return;

      const occId = getPhraseOccurrenceId(active.id, sentenceIdx, startTokenIdx, endTokenIdx);

      clearActiveWordHighlights();
      const sentSpan = document.querySelector(`.sentence-span[data-s-idx="${sentenceIdx}"]`);
      if (sentSpan) {
        sentSpan.classList.add('sentence-active');
        sentSpan.querySelectorAll('.word-token').forEach(tok => {
          const idx = Number(tok.dataset.tIdx);
          if (idx >= startTokenIdx && idx <= endTokenIdx) {
            tok.classList.add('word-active-primary');
          }
        });
      }

      state.activeSelection = {
        occId,
        textId: active.id,
        textTitle: active.title,
        sentenceIdx,
        tokenIdx: startTokenIdx,
        startTokenIdx,
        endTokenIdx,
        word: phraseText,
        sentence,
        isPhrase: true
      };

      const sentTranslation = BUILTIN_SENTENCES[sentence.trim()] || 'წინადადების დეტალური თარგმანისთვის დააკავშირეთ Gemini AI.';
      // Only a certain dictionary form is shown; otherwise the selection stays as written.
      const found = Morph.analyzePhrase(phraseText, sentence);
      const unit = found?.confidence === 'high' ? found : null;
      const localPhraseAnalysis = {
        word: phraseText,
        baseForm: unit?.baseForm || phraseText,
        article: '',
        partOfSpeech: 'მონიშნული ფრაზა',
        rektion: unit?.rektion || '',
        georgianMeaning: getConfiguredGeminiKeys().length > 0 ? 'მუშავდება AI-ით...' : 'დააჭირეთ „✎ შეცვლა“-ს ან ჩართეთ AI',
        sentenceTranslation: sentTranslation,
        grammarNote: 'მონიშნული რამდენიმე სიტყვა / გამოთქმა. შეგიძლიათ მოუსმინოთ (🔊) ან შეინახოთ ლექსიკონში.',
        companionSurface: [],
        source: 'phrase'
      };

      const savedAnalysis = forceAiRefresh ? null : getReusableSavedEntry(occId, phraseText, sentence, true);
      state.currentAnalysis = savedAnalysis || localPhraseAnalysis;
      const savedEntry = state.savedWords[occId];
      renderPopoverContent(state.currentAnalysis, savedEntry);
      positionPopoverNearRect(rangeRect);
      if (savedAnalysis) {
        document.getElementById('popLoadingState').classList.add('hidden');
        return;
      }

      if (getConfiguredGeminiKeys().length > 0) {
        document.getElementById('popLoadingState').classList.remove('hidden');
      }
      try {
        const aiAnalysis = await fetchGeminiAnalysis(phraseText, sentence, true, sentence, forceAiRefresh);
        if (aiAnalysis) backfillSavedEntry(occId, aiAnalysis);
        if (state.activeSelection && state.activeSelection.occId === occId) {
          if (aiAnalysis) {
            state.currentAnalysis = aiAnalysis;
            renderPopoverContent(aiAnalysis, state.savedWords[occId]);
            positionPopoverNearRect(rangeRect);
          } else {
            showAnalysisUnavailable();
          }
        }
      } catch (err) {
        if (state.activeSelection && state.activeSelection.occId === occId) {
          document.getElementById('popLoadingState').classList.add('hidden');
          if (err?.name !== 'AbortError' && getConfiguredGeminiKeys().length > 0) {
            document.getElementById('popGeorgianMeaning').textContent = '⚠️ AI დროებით დაკავებულია — სცადეთ ↻';
          }
        }
      }
    }

    function handleTextSelectionPopover() {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;

      const selectedText = sel.toString().trim();
      if (!selectedText || selectedText.length < 2) return;

      const range = sel.getRangeAt(0);
      const canvas = document.getElementById('readingCanvas');
      if (!canvas || !canvas.contains(range.commonAncestorContainer)) return;

      const allTokens = Array.from(canvas.querySelectorAll('.word-token'));
      const intersected = allTokens.filter(tok => {
        try {
          if (!range.intersectsNode(tok)) return false;
          // Ignore neighbours the selection only touches at their edge.
          const tokRange = document.createRange();
          // Boundaries inside the text node, so touching an edge compares as equal.
          tokRange.setStart(tok.firstChild, 0);
          tokRange.setEnd(tok.firstChild, tok.firstChild.textContent.length);
          return range.compareBoundaryPoints(Range.START_TO_END, tokRange) > 0
            && range.compareBoundaryPoints(Range.END_TO_START, tokRange) < 0;
        } catch (e) {
          return false;
        }
      });

      if (intersected.length === 1) {
        const singleTok = intersected[0];
        const fullWord = String(singleTok.dataset.word || '').trim();
        const cleanSub = selectedText.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').trim();
        if (cleanSub.length >= 3 && cleanSub.toLowerCase() !== fullWord.toLowerCase() && fullWord.toLowerCase().includes(cleanSub.toLowerCase())) {
          const sIdx = Number(singleTok.dataset.sIdx);
          const tIdx = Number(singleTok.dataset.tIdx);
          const sentence = singleTok.dataset.sentence;
          const rect = range.getBoundingClientRect();
          openSubwordAnalysis(cleanSub, fullWord, sentence, sIdx, tIdx, rect);
        }
        return;
      }

      if (intersected.length < 1) return;

      const firstTok = intersected[0];
      const sIdx = Number(firstTok.dataset.sIdx);
      const sameSentenceTokens = intersected.filter(t => Number(t.dataset.sIdx) === sIdx);
      if (sameSentenceTokens.length <= 1) return;

      const startTIdx = Number(sameSentenceTokens[0].dataset.tIdx);
      const endTIdx = Number(sameSentenceTokens[sameSentenceTokens.length - 1].dataset.tIdx);
      const cleanPhrase = sameSentenceTokens.map(t => t.dataset.word).join(' ');
      const sentence = firstTok.dataset.sentence;
      const rect = range.getBoundingClientRect();

      openPhraseAnalysis(cleanPhrase, sentence, sIdx, startTIdx, endTIdx, rect);
    }

    async function openSubwordAnalysis(subword, fullWord, sentence, sentenceIdx, tokenIdx, rangeRect) {
      const active = getActiveText();
      if (!active) return;

      const normSub = normalizeGerman(subword);
      const hasLocalHit = Boolean(BUILTIN_LEXICON[normSub] || lookupLocalCache(subword, cleanSentenceKey(sentence)));

      // Free validation check via Wiktionary before spending any Gemini API quota
      let wikiHit = null;
      if (!hasLocalHit) {
        showToast(`მოწმდება „${subword}“...`);
        wikiHit = await fetchWiktionaryGrammar(subword);
        if (!wikiHit) {
          showToast(`„${subword}“ ცალკე სიტყვად ვერ მოიძებნა`);
          return;
        }
      }

      const occId = `sub::${active.id}::s${sentenceIdx}::t${tokenIdx}::${normSub}`;
      clearActiveWordHighlights();
      const sentSpan = document.querySelector(`.sentence-span[data-s-idx="${sentenceIdx}"]`);
      if (sentSpan) sentSpan.classList.add('sentence-active');
      const hostTok = document.querySelector(`.word-token[data-occ-id="${CSS.escape(getOccurrenceId(active.id, sentenceIdx, tokenIdx))}"]`);
      if (hostTok) hostTok.classList.add('word-active-primary');

      state.activeSelection = {
        occId,
        textId: active.id,
        textTitle: active.title,
        sentenceIdx,
        tokenIdx,
        word: wikiHit?.baseForm ? wikiHit.baseForm.replace(/^(der|die|das)\s+/i, '').split('(')[0].trim() : subword,
        sentence,
        isPhrase: true
      };

      const sentTranslation = getBestSavedSentenceTranslation(cleanSentenceKey(sentence))
        || BUILTIN_SENTENCES[sentence.trim()]
        || 'წინადადების დეტალური თარგმანისთვის დააკავშირეთ Gemini AI.';

      const initialAnalysis = {
        word: subword,
        baseForm: wikiHit?.baseForm || subword,
        article: wikiHit?.article || '',
        partOfSpeech: wikiHit?.partOfSpeech || 'სიტყვის ნაწილი',
        rektion: '',
        georgianMeaning: getConfiguredGeminiKeys().length > 0 ? 'მუშავდება AI-ით...' : 'დააჭირეთ „✎ შეცვლა“-ს ან ჩართეთ AI',
        sentenceTranslation: sentTranslation,
        grammarNote: wikiHit?.grammarNote
          ? `სიტყვიდან „${fullWord}“. ${wikiHit.grammarNote}`
          : `გამოყოფილია სიტყვიდან „${fullWord}“.`,
        companionSurface: [],
        source: wikiHit ? 'wiktionary-free' : 'fallback'
      };

      state.currentAnalysis = initialAnalysis;
      renderPopoverContent(initialAnalysis, state.savedWords[occId]);
      positionPopoverNearRect(rangeRect);

      if (getConfiguredGeminiKeys().length > 0) {
        document.getElementById('popLoadingState').classList.remove('hidden');
      }
      try {
        const aiAnalysis = await fetchGeminiAnalysis(subword, sentence, false, sentence, false, { tokenIdx: -1 });
        if (aiAnalysis && state.activeSelection && state.activeSelection.occId === occId) {
          state.currentAnalysis = aiAnalysis;
          renderPopoverContent(aiAnalysis, state.savedWords[occId]);
          positionPopoverNearRect(rangeRect);
        } else {
          document.getElementById('popLoadingState').classList.add('hidden');
        }
      } catch (_) {
        document.getElementById('popLoadingState').classList.add('hidden');
      }
    }

    function closePopover() {
      closeSentenceEdit();
      const pop = document.getElementById('wordPopover');
      if (pop) {
        pop.classList.remove('popover-visible');
        pop.classList.add('popover-hidden');
      }
      clearActiveWordHighlights();
      state.activeSelection = null;
      state.currentAnalysis = null;
    }

    function togglePopoverGrammar() {
      const panel = document.getElementById('popGrammarPanel');
      const chev = document.getElementById('popGrammarChevron');
      if (!panel) return;
      const isHidden = panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !isHidden);
      if (chev) chev.textContent = isHidden ? '▴' : '▾';
    }

    async function forceReanalyzeCurrentWord() {
      if (!state.activeSelection) return;
      if (getConfiguredGeminiKeys().length === 0) {
        openApiModal();
        return;
      }
      const selection = state.activeSelection;
      const hasTokenRange = Number.isInteger(selection.startTokenIdx) && selection.startTokenIdx >= 0;
      if (selection.isPhrase && !hasTokenRange) {
        // Part of a word or a manually added phrase: there are no tokens to reopen.
        document.getElementById('popLoadingState').classList.remove('hidden');
        try {
          const aiAnalysis = await fetchGeminiAnalysis(selection.word, selection.sentence,
            !selection.occId.startsWith('sub::'), selection.sentence, true, { tokenIdx: -1 });
          if (aiAnalysis && state.activeSelection === selection) {
            state.currentAnalysis = aiAnalysis;
            renderPopoverContent(aiAnalysis, state.savedWords[selection.occId]);
          }
        } catch (_) {
          if (state.activeSelection === selection) showAnalysisUnavailable();
        }
      } else if (selection.isPhrase) {
        const popRect = document.getElementById('wordPopover').getBoundingClientRect();
        await openPhraseAnalysis(
          state.activeSelection.word,
          state.activeSelection.sentence,
          state.activeSelection.sentenceIdx,
          state.activeSelection.startTokenIdx,
          state.activeSelection.endTokenIdx,
          popRect,
          true
        );
      } else {
        const tok = document.querySelector(`.word-token[data-occ-id="${CSS.escape(state.activeSelection.occId)}"]`);
        if (tok) await openWordAnalysis(tok, true);
      }
    }

    function pronounceWord() {
      let text = '';
      if (state.activeSelection && state.activeSelection.isPhrase) {
        text = state.activeSelection.word;
      } else {
        text = (state.currentAnalysis && state.currentAnalysis.baseForm)
          ? state.currentAnalysis.baseForm.replace(/·/g, '').split('(')[0].trim()
          : (state.activeSelection ? state.activeSelection.word : '');
      }
      if (!text || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'de-DE';
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    }

    async function retranslateCurrentSentence() {
      const scopeAtStart = localScope;
      if (!state.activeSelection || !state.activeSelection.sentence) return;
      const cleanSent = cleanSentenceKey(state.activeSelection.sentence);
      if (!cleanSent) return;

      const sentEl = document.getElementById('popSentenceTranslation');
      const btn = document.getElementById('popRetranslateSentBtn');
      const prevText = sentEl ? sentEl.textContent : '';
      // The popover may show another sentence by the time the answer arrives.
      const isStillShown = () => cleanSentenceKey(state.activeSelection?.sentence || '') === cleanSent;
      if (sentEl) sentEl.textContent = 'ითარგმნება თავიდან...';
      if (btn) btn.disabled = true;

      try {
        let newKa = '';
        const geminiKeys = getConfiguredGeminiKeys();
        if (geminiKeys.length > 0) {
          // Extract minimal paragraph context so pronouns & separable verbs resolve accurately
          let contextText = cleanSent;
          const activeTok = document.querySelector(`.word-token[data-occ-id="${CSS.escape(state.activeSelection.occId)}"]`);
          const paraEl = activeTok ? activeTok.closest('.reading-paragraph') : null;
          if (paraEl && paraEl.textContent) {
            contextText = cleanSentenceKey(paraEl.textContent).slice(0, 900);
          }

          const prompt = `Translate the TARGET German sentence into natural, accurate Georgian.
Rules:
- Pay close attention to separable verbs (e.g. "hole ... ab" = "abholen" = მოყვანა/გამოყვანა, NOT "დაბრუნება").
- Pay close attention to pronouns/objects (e.g. "ihn", "sie", "es") so the Georgian verb reflects WHO the action is done to.
- Do NOT add explanations, notes, or alternatives in parentheses.

Paragraph context (for understanding only): "${contextText}"
TARGET sentence to translate: "${cleanSent}"

Return ONLY valid JSON: {"georgianTranslation": "..."}`;

          for (let kOffset = 0; kOffset < geminiKeys.length && !newKa; kOffset++) {
            const apiKey = geminiKeys[(activeKeyRoundRobin + kOffset) % geminiKeys.length];
            for (const model of pickAvailableGeminiModels(apiKey, GEMINI_MODELS)) {
              const controller = new AbortController();
              const timer = setTimeout(() => controller.abort(), GEMINI_ATTEMPT_TIMEOUT_MS);
              activeAnalysisControllers.add(controller);
              try {
                const res = await postGemini(apiKey, model, [{ text: prompt }], controller.signal);
                if (localScope !== scopeAtStart) return;
                if (res.ok) {
                  const data = await res.json();
                  if (localScope !== scopeAtStart) return;
                  const parsed = JSON.parse(geminiText(data) || '{}');
                  recordAiUsage('gemini', false);
                  if (parsed && typeof parsed.georgianTranslation === 'string' && parsed.georgianTranslation.trim()) {
                    newKa = parsed.georgianTranslation.trim();
                    break;
                  }
                } else {
                  recordAiUsage('gemini', res.status === 429, `HTTP ${res.status}`);
                  await blockGeminiModelAfterError(apiKey, model, res.clone());
                }
              } catch (_) {
              } finally {
                clearTimeout(timer);
                activeAnalysisControllers.delete(controller);
              }
            }
          }
        }
        if (localScope !== scopeAtStart) return;
        if (!newKa) {
          const u = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=de&tl=ka&dt=t&q=${encodeURIComponent(cleanSent)}`;
          const r = await fetchWithTimeout(u);
          if (localScope !== scopeAtStart) return;
          if (r.ok) {
            const d = await r.json();
            if (localScope !== scopeAtStart) return;
            if (Array.isArray(d?.[0])) {
              newKa = d[0].map(part => part?.[0] || '').join('').trim();
            }
          }
        }
        if (!newKa) {
          if (sentEl && isStillShown()) sentEl.textContent = prevText;
          showToast('თარგმნის განახლება ვერ მოხერხდა');
          return;
        }

        // Update sentence cache and every cached word belonging to this sentence
        state.aiCache[`__sent__::${cleanSent}`] = newKa;
        const suffix = `::${cleanSent}`;
        Object.keys(state.aiCache).forEach(k => {
          if (k.endsWith(suffix) && state.aiCache[k] && typeof state.aiCache[k] === 'object') {
            state.aiCache[k].sentenceTranslation = newKa;
          }
        });

        // Update every saved word belonging to this sentence
        let updatedSaved = false;
        Object.values(state.savedWords).forEach(w => {
          if (w && cleanSentenceKey(w.sentence) === cleanSent) {
            w.sentenceTranslation = newKa;
            w.updatedAt = Date.now();
            updatedSaved = true;
          }
        });

        delete state.aiCache[`__sentedit__::${cleanSent}`];
        if (isStillShown()) {
          if (state.currentAnalysis) state.currentAnalysis.sentenceTranslation = newKa;
          if (sentEl) sentEl.textContent = newKa;
        }
        saveState();
        if (updatedSaved) renderDrawerWordList();
        showToast('წინადადების თარგმანი განახლდა');
      } catch (err) {
        if (localScope === scopeAtStart) {
          if (sentEl && isStillShown()) sentEl.textContent = prevText;
          showToast('წინადადების თარგმნის შეცდომა — სცადეთ ხელახლა');
        }
      } finally {
        if (localScope === scopeAtStart && btn) btn.disabled = false;
      }
    }

