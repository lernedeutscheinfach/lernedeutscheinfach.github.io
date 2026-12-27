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

    // Which saved unit each word belongs to: a saved phrase covering it, or a saved word
    // (e.g. a separable verb) that lists it as one of its other parts.
    function findUnitOwners(textId, sentenceIdx, sentence, tokens) {
      const words = tokens.filter(t => t.type === 'word');
      const saved = Object.values(state.savedWords).filter(
        w => w.textId === textId && w.sentenceIdx === sentenceIdx && w.color && w.color !== 'none'
      );
      const owners = new Map();
      // Shorter phrases first, so that the longest one covering a word wins.
      const phrases = saved.filter(w => w.isPhrase && Number.isInteger(w.startTokenIdx) && Number.isInteger(w.endTokenIdx))
        .sort((a, b) => (a.endTokenIdx - a.startTokenIdx) - (b.endTokenIdx - b.startTokenIdx));
      phrases.forEach(w => {
        for (let i = w.startTokenIdx; i <= w.endTokenIdx; i++) owners.set(i, w);
      });
      saved.forEach(w => {
        const isWord = !w.isPhrase && w.occId === getOccurrenceId(textId, sentenceIdx, w.tokenIdx);
        if (!isWord && !phrases.includes(w)) return;
        // Stored positions are only trusted while the sentence is unchanged.
        if (cleanSentenceKey(w.sentence) !== cleanSentenceKey(sentence)) return;
        const head = isWord ? w.tokenIdx : w.startTokenIdx;
        (w.companionSurface || []).flatMap(c => tokenizeGermanSentence(String(c)))
          .filter(t => t.type === 'word').forEach(part => {
            const norm = normalizeGerman(part.text);
            const nearest = words
              .filter(t => normalizeGerman(t.text) === norm && t.wordIdx !== head && !owners.has(t.wordIdx)
                && !saved.some(s => s.occId === getOccurrenceId(textId, sentenceIdx, t.wordIdx)))
              .sort((a, b) => Math.abs(a.wordIdx - head) - Math.abs(b.wordIdx - head))[0];
            if (nearest) owners.set(nearest.wordIdx, w);
          });
      });
      return owners;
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

          const owners = findUnitOwners(active.id, sIdx, sObj.text, tokens);

          const tokenHtml = tokens.map((tok) => {
            if (tok.type === 'sep') {
              return escapeHtml(tok.text);
            }
            totalWordCount++;
            const occId = getOccurrenceId(active.id, sIdx, tok.wordIdx);
            const savedEntry = state.savedWords[occId];
            const owner = owners.get(tok.wordIdx);
            let hlClass = '';

            if (owner && owner.isPhrase) {
              hlClass = `phrase-hl-${owner.color}`;
            } else if (savedEntry && savedEntry.color && savedEntry.color !== 'none') {
              hlClass = `hl-${savedEntry.color}`;
            } else if (owner) {
              hlClass = `hl-${owner.color}`;
            }
            const ownerAttr = owner ? ` data-owner="${escapeHtml(owner.occId)}"` : '';

            return `<span class="word-token ${hlClass}"${ownerAttr} data-occ-id="${escapeHtml(occId)}" data-s-idx="${sIdx}" data-t-idx="${tok.wordIdx}" data-word="${escapeHtml(tok.text)}" data-sentence="${escapeHtml(sObj.text)}">${escapeHtml(tok.text)}</span>`;
          }).join('');

          return `<span class="sentence-span" data-s-idx="${sIdx}">${tokenHtml}</span>`;
        }).join(' ');

        return `<p class="reading-paragraph">${sentenceSpans}</p>`;
      }).join('');

      canvas.innerHTML = html;
      document.getElementById('wordCountLabel').textContent = `${totalWordCount} სიტყვა`;
      updateSavedBadges();
    }

