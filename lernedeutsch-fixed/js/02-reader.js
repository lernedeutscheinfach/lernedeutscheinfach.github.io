    // =========================================================================
    // 3. GERMAN SENTENCE & WORD TOKENIZER + INTERACTIVE READER RENDERER
    // =========================================================================
    function splitSentencesWithOffsets(text) {
      // Keep offsets in the original text: saved occurrence IDs depend on sentence order.
      const sentences = [];
      let start = 0;
      let i = 0;
      while (i < text.length) {
        if (/[.!?]/.test(text[i]) && isHomeworkSentenceBoundary(text, i, start)) {
          let end = i + 1;
          while (end < text.length && /[\"'”’»)\]}]/.test(text[end])) end++;
          const raw = text.slice(start, end);
          if (raw.trim()) sentences.push({ text: raw.trim(), start: start + raw.search(/\S/), end });
          i = end;
          while (i < text.length && /\s/.test(text[i])) i++;
          start = i;
        } else i++;
      }
      const raw = text.slice(start);
      if (raw.trim()) sentences.push({ text: raw.trim(), start: start + raw.search(/\S/), end: text.length });
      return sentences;
    }

    function tokenizeGermanSentence(sentenceText) {
      const regex = /([\p{L}][\p{L}\p{N}\-·']*)|([^\p{L}]+)/gu;
      const tokens = [];
      let match;
      let wordIdx = 0;
      while ((match = regex.exec(sentenceText)) !== null) {
        if (match[1]) {
          tokens.push({ type: 'word', text: match[1], wordIdx: wordIdx++ });
        } else {
          tokens.push({ type: 'sep', text: match[2] });
        }
      }
      return tokens;
    }

    function getActiveText() {
      return state.texts.find(t => t.id === state.activeTextId) || state.texts[0];
    }

    function renderTextSwitcher() {
      const select = document.getElementById('textSwitcherSelect');
      if (!select) return;
      select.innerHTML = state.texts.map(t =>
        `<option value="${escapeHtml(t.id)}" ${t.id === state.activeTextId ? 'selected' : ''}>${escapeHtml(t.title)}</option>`
      ).join('');

      const active = getActiveText();
      const delBtn = document.getElementById('deleteCustomTextBtn');
      const editBtn = document.getElementById('editCustomTextBtn');
      if (active && active.id !== 'welcome-intro') {
        if (delBtn) delBtn.classList.remove('hidden');
        if (editBtn) editBtn.classList.remove('hidden');
      } else {
        if (delBtn) delBtn.classList.add('hidden');
        if (editBtn) editBtn.classList.add('hidden');
      }
    }

    function switchActiveText(textId) {
      state.activeTextId = textId;
      state.activeTextUpdatedAt = Date.now();
      saveState();
      closePopover();
      renderReader();
    }

    function renderReader() {
      renderTextSwitcher();
      const active = getActiveText();
      if (!active) return;

      document.getElementById('activeTextTitle').textContent = active.title;
      const canvas = document.getElementById('readingCanvas');
      const paragraphs = active.content.split(/\n\s*\n/).filter(p => p.trim().length > 0);

      let globalSentenceIdx = 0;
      let totalWordCount = 0;

      const html = paragraphs.map((para) => {
        const sentences = splitSentencesWithOffsets(para.trim());
        const sentenceSpans = sentences.map((sObj) => {
          const sIdx = globalSentenceIdx++;
          const tokens = tokenizeGermanSentence(sObj.text);

          const phraseMarks = Object.values(state.savedWords).filter(
            w => w.isPhrase && w.textId === active.id && w.sentenceIdx === sIdx && w.color && w.color !== 'none'
          );

          const tokenHtml = tokens.map((tok) => {
            if (tok.type === 'sep') {
              return escapeHtml(tok.text);
            }
            totalWordCount++;
            const occId = getOccurrenceId(active.id, sIdx, tok.wordIdx);
            const savedEntry = state.savedWords[occId];
            let hlClass = '';

            if (savedEntry && savedEntry.color && savedEntry.color !== 'none') {
              hlClass = `hl-${savedEntry.color}`;
            } else {
              const coveringPhrase = phraseMarks.find(
                pm => tok.wordIdx >= pm.startTokenIdx && tok.wordIdx <= pm.endTokenIdx
              );
              if (coveringPhrase) {
                hlClass = `phrase-hl-${coveringPhrase.color}`;
              }
            }

            return `<span class="word-token ${hlClass}" data-occ-id="${escapeHtml(occId)}" data-s-idx="${sIdx}" data-t-idx="${tok.wordIdx}" data-word="${escapeHtml(tok.text)}" data-sentence="${escapeHtml(sObj.text)}">${escapeHtml(tok.text)}</span>`;
          }).join('');

          return `<span class="sentence-span" data-s-idx="${sIdx}">${tokenHtml}</span>`;
        }).join(' ');

        return `<p class="reading-paragraph">${sentenceSpans}</p>`;
      }).join('');

      canvas.innerHTML = html;
      document.getElementById('wordCountLabel').textContent = `${totalWordCount} სიტყვა`;
      updateSavedBadges();
    }

