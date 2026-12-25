    // =========================================================================
    // 10. TAB NAVIGATION & AI HOMEWORK CHECKER (LerneDeutschEinfach.ge)
    // =========================================================================
    function switchAppTab(tab) {
      state.activeTab = tab === 'homework' ? 'homework' : 'reader';
      const readerSec = document.getElementById('readerTabSection');
      const hwSec = document.getElementById('homeworkTabSection');
      const btnReader = document.getElementById('tabBtnReader');
      const btnHw = document.getElementById('tabBtnHomework');
      const newTextBtn = document.getElementById('newTextHeaderBtn');

      if (state.activeTab === 'homework') {
        closePopover();
        if (readerSec) readerSec.classList.add('hidden');
        if (hwSec) hwSec.classList.remove('hidden');
        if (newTextBtn) newTextBtn.classList.add('hidden');
        if (btnHw) btnHw.className = 'px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-white text-indigo-700 shadow-2xs transition-all';
        if (btnReader) btnReader.className = 'px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900 transition-all';
        updateHwGateUI();
        renderHwHistoryList();
      } else {
        if (hwSec) hwSec.classList.add('hidden');
        if (readerSec) readerSec.classList.remove('hidden');
        if (newTextBtn) newTextBtn.classList.remove('hidden');
        if (btnReader) btnReader.className = 'px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-white text-indigo-700 shadow-2xs transition-all';
        if (btnHw) btnHw.className = 'px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900 transition-all';
      }
    }

    function updateHwGateUI() {
      const hasKey = getConfiguredGeminiKeys().length > 0;
      const banner = document.getElementById('hwNoKeyBanner');
      const ws = document.getElementById('hwWorkspace');
      if (banner) banner.classList.toggle('hidden', hasKey);
      if (ws) ws.classList.toggle('hidden', !hasKey);
    }

    function compressImageFileToBase64(file, maxDim = 1280, quality = 0.78) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('ფაილის წაკითხვა ვერ მოხერხდა'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('სურათის ფორმატი ვერ წაიკითხა'));
          img.onload = () => {
            let { width, height } = img;
            if (width > maxDim || height > maxDim) {
              const scale = Math.min(maxDim / width, maxDim / height);
              width = Math.round(width * scale);
              height = Math.round(height * scale);
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            const base64 = dataUrl.split(',')[1];
            resolve({ mimeType: 'image/jpeg', data: base64, previewUrl: dataUrl });
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }

    async function handleHwImageUpload(event, target) {
      const files = Array.from(event.target?.files || []);
      event.target.value = '';
      if (!files.length) return;
      const listKey = target === 'prompt' ? 'hwPromptImages' : 'hwAnswerImages';
      const remaining = LIMITS.MAX_HW_IMAGES - state[listKey].length;
      if (remaining <= 0) {
        showToast(`მაქსიმუმ ${LIMITS.MAX_HW_IMAGES} ფოტო`);
        return;
      }
      for (const file of files.slice(0, remaining)) {
        try {
          const compressed = await compressImageFileToBase64(file);
          state[listKey].push(compressed);
        } catch (err) {
          showToast(err.message || 'ფოტოს დამუშავება ვერ მოხერხდა');
        }
      }
      renderHwImageThumbs();
    }

    function removeHwImage(target, idx) {
      const listKey = target === 'prompt' ? 'hwPromptImages' : 'hwAnswerImages';
      state[listKey].splice(idx, 1);
      renderHwImageThumbs();
    }

    function renderHwImageThumbs() {
      const render = (elId, arr, target) => {
        const el = document.getElementById(elId);
        if (!el) return;
        el.innerHTML = arr.map((img, i) => `
          <div class="relative w-16 h-16 rounded-xl overflow-hidden border border-stone-200 shadow-2xs">
            <img src="${img.previewUrl}" alt="" class="w-full h-full object-cover" />
            <button type="button" onclick="removeHwImage('${target}', ${i})" class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-slate-900/75 text-white text-[10px] font-bold flex items-center justify-center hover:bg-rose-600">✕</button>
          </div>
        `).join('');
      };
      render('hwPromptThumbs', state.hwPromptImages, 'prompt');
      render('hwAnswerThumbs', state.hwAnswerImages, 'answer');
    }

    function resetHwForm() {
      state.hwPromptImages = [];
      state.hwAnswerImages = [];
      state.lastHwResult = null;
      const pEl = document.getElementById('hwPromptText');
      const aEl = document.getElementById('hwAnswerText');
      if (pEl) pEl.value = '';
      if (aEl) aEl.value = '';
      renderHwImageThumbs();
      document.getElementById('hwConfirmCard')?.classList.add('hidden');
      document.getElementById('hwResultCard')?.classList.add('hidden');
    }

    // Homework jobs replace each other; word lookups run beside them and never cancel them.
    async function callGeminiMultimodalJson(parts, { wordLookup = false } = {}) {
      const scopeAtStart = localScope;
      const keys = getConfiguredGeminiKeys();
      if (!keys.length) throw new Error('Gemini API გასაღები არ წერია');
      const models = ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
      let lastErr = null;
      const job = new AbortController();
      if (wordLookup) activeAnalysisControllers.add(job);
      else {
        activeHomeworkController?.abort();
        activeHomeworkController = job;
      }
      const signal = job.signal;

      for (let k = 0; k < keys.length; k++) {
        const apiKey = keys[(activeKeyRoundRobin + k) % keys.length];
        for (const model of pickAvailableGeminiModels(apiKey, models)) {
          const attempt = new AbortController();
          const cancel = () => attempt.abort();
          signal.addEventListener('abort', cancel);
          const timer = setTimeout(cancel, wordLookup ? GEMINI_ATTEMPT_TIMEOUT_MS : 120000);
          try {
            const res = await postGemini(apiKey, model, parts, attempt.signal);
            if (res.ok) {
              const data = await res.json();
              if (localScope !== scopeAtStart || signal.aborted) return null;
              activeKeyRoundRobin = (activeKeyRoundRobin + k + 1) % keys.length;
              const text = geminiText(data) || '{}';
              recordAiUsage('gemini', false);
              return JSON.parse(text);
            }
            recordAiUsage('gemini', res.status === 429, `HTTP ${res.status}`);
            await blockGeminiModelAfterError(apiKey, model, res.clone());
            lastErr = new Error(`Gemini HTTP ${res.status}`);
          } catch (e) {
            if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
            lastErr = e;
          } finally {
            clearTimeout(timer);
            signal.removeEventListener('abort', cancel);
          }
        }
      }
      if (localScope !== scopeAtStart || signal.aborted) return null;
      throw lastErr || new Error('Gemini AI მიუწვდომელია');
    }

    function setHwLoading(show, text = 'მუშავდება AI-ით...') {
      const card = document.getElementById('hwLoadingCard');
      const label = document.getElementById('hwLoadingText');
      if (label) label.textContent = text;
      if (card) card.classList.toggle('hidden', !show);
    }

    let homeworkRunId = 0;

    async function startHomeworkCheck() {
      const scopeAtStart = localScope;
      if (getConfiguredGeminiKeys().length === 0) {
        updateHwGateUI();
        return;
      }
      const promptText = (document.getElementById('hwPromptText')?.value || '').trim();
      const answerText = (document.getElementById('hwAnswerText')?.value || '').trim();
      const hasImages = state.hwPromptImages.length > 0 || state.hwAnswerImages.length > 0;

      if (!answerText && state.hwAnswerImages.length === 0) {
        showToast('გთხოვ, ჩაწერე ან ატვირთე შესრულებული დავალება');
        return;
      }

      document.getElementById('hwResultCard')?.classList.add('hidden');
      document.getElementById('hwConfirmCard')?.classList.add('hidden');

      if (!hasImages) {
        await runHomeworkGrading(promptText, answerText);
        return;
      }

      const runId = ++homeworkRunId;
      setHwLoading(true, 'ვკითხულობ ფოტოებს და ვამზადებ დაბეჭდილ ვერსიას...');
      try {
        const parts = [{
          text: `You are an accurate OCR reader for Georgian and German homework images.
Extract text from the provided images verbatim. Preserve blanks like "___" where the student left a gap.
If prompt images are present, return them in "promptText". Return student's written answer in "answerText".
Existing typed prompt: "${promptText}"
Existing typed answer: "${answerText}"
Return ONLY valid JSON: {"promptText": "...", "answerText": "..."}`
        }];
        state.hwPromptImages.forEach(img => parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } }));
        state.hwAnswerImages.forEach(img => parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } }));

        const ocr = await callGeminiMultimodalJson(parts);
        if (localScope !== scopeAtStart || !ocr) return;
        document.getElementById('hwConfirmPrompt').value = (ocr.promptText || promptText || '').trim();
        document.getElementById('hwConfirmAnswer').value = (ocr.answerText || answerText || '').trim();
        document.getElementById('hwConfirmCard')?.classList.remove('hidden');
        document.getElementById('hwConfirmCard')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (err) {
        if (localScope === scopeAtStart && err?.name !== 'AbortError') {
          showToast('ფოტოების წაკითხვა ვერ მოხერხდა — სცადე ხელახლა');
        }
      } finally {
        if (localScope === scopeAtStart && runId === homeworkRunId) setHwLoading(false);
      }
    }

    function cancelHwConfirm() {
      document.getElementById('hwConfirmCard')?.classList.add('hidden');
    }

    async function confirmAndGradeHomework() {
      const promptText = (document.getElementById('hwConfirmPrompt')?.value || '').trim();
      const answerText = (document.getElementById('hwConfirmAnswer')?.value || '').trim();
      if (!answerText) {
        showToast('შესრულებული დავალება ცარიელია');
        return;
      }
      document.getElementById('hwConfirmCard')?.classList.add('hidden');
      await runHomeworkGrading(promptText, answerText);
    }

    async function runHomeworkGrading(promptText, answerText) {
      const scopeAtStart = localScope;
      const level = document.getElementById('hwLevelSelect')?.value || 'B1';
      const includeScore = !!document.getElementById('hwIncludeScoreToggle')?.checked;

      const runId = ++homeworkRunId;
      setHwLoading(true, 'ვასწორებ დავალებას მასწავლებელივით...');
      try {
        const prompt = `Act as a warm, thorough, real German teacher explaining everything to a Georgian-speaking student at CEFR level ${level}.
Task / Prompt (optional): "${promptText}"
Student's answer: "${answerText}"

Important rules:
1. Distinguish REAL MISTAKES from BLANK GAPS ("___" or obvious missing word slots). Blanks mean the student did not know the word — put them into "missingWords" so we teach them gently, not as harsh mistakes.
2. Provide inline markup segments in "segments" where each item is:
  - {"type":"ok","text":"..."} for unchanged text
  - {"type":"fix","wrong":"...","correct":"..."} for a corrected mistake
  - {"type":"gap","correct":"..."} for a filled blank ("___")
3. In "mistakes", explain ONLY grammar, word order, case, verb government, and word-choice mistakes. Group explanations by sentence. Do NOT put spelling/typing errors here.
4. Put ALL spelling/orthographic errors from the entire answer into ONE separate array "spellingMistakes". Each item must contain only "wrong" and "correct". Do not repeat the same misspelling multiple times; list each distinct correction once.
5. List missing/unknown words in "missingWords" with German baseForm (including article der/die/das for nouns), Georgian meaning, and short usage note in Georgian.
6. For the final corrected text, keep the learner's approximate CEFR level and prefer familiar vocabulary. Do not unnecessarily replace simple correct words with advanced synonyms. Include a word-by-word dictionary-ready analysis in "finalWords" for the corrected text: surface, baseForm, partOfSpeech in Georgian, article for nouns, Georgian meaning, and 1-3 simple German synonyms where natural. Avoid inventing synonyms for function words or where no good synonym exists.
7. ${includeScore ? 'Provide a fair score out of 10 in "score" (e.g. "8 / 10").' : 'Return empty string "" for "score".'}

Return ONLY valid JSON:
{
  "score": "8 / 10",
  "summary": "encouraging summary in Georgian",
  "correctedText": "clean final correct German text",
  "segments": [{"type":"ok","text":"..."}],
  "mistakes": [{"sentence": 1, "wrong":"...","correct":"...","explanation":"Georgian explanation"}],
  "spellingMistakes": [{"wrong":"...","correct":"..."}],
  "missingWords": [{"word":"...","baseForm":"der/die/das ... or infinitive","article":"der/die/das or empty","georgianMeaning":"...","note":"short Georgian note"}],
  "finalWords": [{"surface":"...","baseForm":"...","partOfSpeech":"არსებითი სახელი / ზმნა / ზედსართავი სახელი / ...","article":"der/die/das or empty","georgianMeaning":"...","synonyms":["..."]}]
}`;
        const result = await callGeminiMultimodalJson([{ text: prompt }]);
        if (localScope !== scopeAtStart || !result) return;
        const record = {
          id: 'hw_' + Date.now().toString(36),
          createdAt: Date.now(),
          level,
          includeScore,
          promptText,
          answerText,
          result
        };
        state.lastHwResult = record;
        state.hwHistory.unshift(record);
        state.hwHistory = state.hwHistory.slice(0, LIMITS.MAX_HW_HISTORY);
        markHomeworkHistoryChanged();
        saveState();
        renderHwResult(record);
        renderHwHistoryList();
      } catch (err) {
        if (localScope === scopeAtStart && err?.name !== 'AbortError') {
          showToast('დავალების გასწორება ვერ მოხერხდა — შეამოწმე API გასაღები');
        }
      } finally {
        if (localScope === scopeAtStart && runId === homeworkRunId) setHwLoading(false);
      }
    }

    function isHomeworkSentenceBoundary(source, punctuationIndex, segmentStart = 0) {
      const ch = source[punctuationIndex];
      if (!/[.!?]/.test(ch || '')) return false;

      const before = source.slice(segmentStart, punctuationIndex);
      const after = source.slice(punctuationIndex + 1);
      if (ch === '.') {
        // Decimal values such as 2.5 are not sentence boundaries.
        if (/\d$/.test(before) && /^\d/.test(after)) return false;
        // Numbered-list markers (1. First..., 2. Second...) stay attached to their item.
        if (/(?:^|\s)\d{1,2}$/.test(before) && /^\s/.test(after)) return false;
        // Common German abbreviations should not split a sentence.
        const tail = source.slice(Math.max(segmentStart, punctuationIndex - 12), punctuationIndex + 1).toLowerCase();
        const abbreviations = ['z.b.', 'u.a.', 'bzw.', 'ca.', 'dr.', 'prof.', 'usw.', 'etc.', 'd.h.', 'evtl.', 'nr.', 'vgl.', 'bspw.', 'mio.', 'str.'];
        if (abbreviations.some(abbr => tail.endsWith(abbr))) return false;
      }

      let nextIndex = punctuationIndex + 1;
      while (nextIndex < source.length && /[\"'”’»)\]}]/.test(source[nextIndex])) nextIndex++;
      return nextIndex >= source.length || /\s/.test(source[nextIndex]);
    }

    function getHomeworkSentenceRanges(sourceText) {
      const source = String(sourceText || '').replace(/\r\n?/g, '\n').trim();
      if (!source) return [];
      const ranges = [];
      let start = 0;
      let i = 0;
      while (i < source.length) {
        const ch = source[i];
        if (/[.!?]/.test(ch) && isHomeworkSentenceBoundary(source, i, start)) {
          let end = i + 1;
          while (end < source.length && /[\"'”’»)\]}]/.test(source[end])) end++;
          if (source.slice(start, end).trim()) ranges.push({ start, end });
          i = end;
          while (i < source.length && /\s/.test(source[i])) i++;
          start = i;
          continue;
        }
        if (ch === '\n') {
          const line = source.slice(start, i).trim();
          // A number-only line such as "1." belongs with the sentence below it.
          if (!/^\d{1,2}\.$/.test(line)) {
            if (line) ranges.push({ start, end: i });
            i++;
            while (i < source.length && /\s/.test(source[i])) i++;
            start = i;
            continue;
          }
        }
        i++;
      }
      if (source.slice(start).trim()) ranges.push({ start, end: source.length });
      return ranges;
    }

    function splitHomeworkSentences(text) {
      const source = String(text || '').replace(/\r\n?/g, '\n').trim();
      return getHomeworkSentenceRanges(source).map(range => source.slice(range.start, range.end).trim()).filter(Boolean);
    }

    function stripHtmlTags(html) {
      return String(html || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    }

    function renderHomeworkDiffList(segments, fallbackText) {
      const chunks = [];
      const addChunk = (text, className = '') => {
        const value = String(text || '');
        if (value) chunks.push({ text: value, className });
      };

      (Array.isArray(segments) ? segments : []).forEach(seg => {
        if (!seg || typeof seg !== 'object') return;
        if (seg.type === 'fix') {
          if (seg.wrong) addChunk(seg.wrong, 'line-through text-rose-600 bg-rose-50/80 rounded');
          if (seg.wrong && seg.correct) addChunk(' ');
          if (seg.correct) addChunk(seg.correct, 'text-emerald-700 font-bold bg-emerald-50/80 rounded');
        } else if (seg.type === 'gap') {
          if (seg.correct) addChunk(seg.correct, 'text-indigo-700 font-semibold bg-indigo-50/80 rounded');
        } else {
          addChunk(seg.text || '');
        }
      });

      const fullText = chunks.map(chunk => chunk.text).join('');
      if (!fullText.trim()) return splitHomeworkSentences(fallbackText).map(escapeHtml);

      const ranges = getHomeworkSentenceRanges(fullText);
      if (!ranges.length) return [escapeHtml(fullText)];

      return ranges.map(range => {
        let offset = 0;
        let html = '';
        chunks.forEach(chunk => {
          const chunkStart = offset;
          const chunkEnd = offset + chunk.text.length;
          offset = chunkEnd;
          const overlapStart = Math.max(range.start, chunkStart);
          const overlapEnd = Math.min(range.end, chunkEnd);
          if (overlapStart >= overlapEnd) return;
          const piece = escapeHtml(chunk.text.slice(overlapStart - chunkStart, overlapEnd - chunkStart));
          html += chunk.className ? `<span class=\"${chunk.className}\">${piece}</span>` : piece;
        });
        return html.trim();
      }).filter(Boolean);
    }

    function renderFinalWordButtons(text, finalWords) {
      const lookup = new Map();
      (Array.isArray(finalWords) ? finalWords : []).forEach(item => {
        if (item && item.surface) lookup.set(normalizeGerman(item.surface), item);
      });
      let cursor = 0;
      let html = '';
      const re = /\p{L}[\p{L}\p{M}'’\-]*/gu;
      let m;
      while ((m = re.exec(String(text || ''))) !== null) {
        html += escapeHtml(String(text).slice(cursor, m.index));
        const word = m[0];
        const info = lookup.get(normalizeGerman(word)) || null;
        const payload = info ? JSON.stringify(info) : '';
        html += `<button type="button" class="hw-final-word underline decoration-dotted decoration-emerald-500 underline-offset-4 hover:bg-emerald-100 rounded px-0.5" data-word="${escapeHtml(word)}" data-info="${escapeHtml(payload)}" aria-label="${escapeHtml(word)} — სიტყვის განმარტება">${escapeHtml(word)}</button>`;
        cursor = m.index + word.length;
      }
      html += escapeHtml(String(text || '').slice(cursor));
      return html;
    }
function findExplanationsForSentence(sentenceHtml, mistakes) {
  if (!Array.isArray(mistakes) || !mistakes.length) return [];

  const plainSentence = stripHtmlTags(sentenceHtml).toLowerCase();
  const numMatch = plainSentence.match(/^(\d{1,2})\.\s/);
  const sentenceNum = numMatch ? Number(numMatch[1]) : null;

  return mistakes.filter(m => {
    if (!m || !m.explanation) return false;

    if (sentenceNum && Number(m.sentence) === sentenceNum) {
      return true;
    }

    const wrongNorm = String(m.wrong || '').trim().toLowerCase();
    const corrNorm = String(m.correct || '').trim().toLowerCase();

    return (wrongNorm && plainSentence.includes(wrongNorm)) ||
           (corrNorm && plainSentence.includes(corrNorm));
  });
}
    function renderHwResult(record) {
      const card = document.getElementById('hwResultCard');
      if (!card || !record?.result) return;
      const r = record.result;
      document.getElementById('hwResultSummary').textContent = r.summary || '';
      const scoreBadge = document.getElementById('hwScoreBadge');
      if (record.includeScore && r.score) { scoreBadge.textContent = r.score; scoreBadge.classList.remove('hidden'); }
      else scoreBadge.classList.add('hidden');

      const mistakes = Array.isArray(r.mistakes) ? r.mistakes : [];
      const matchedExplanations = new Set();
      const diffEl = document.getElementById('hwInlineDiff');
      const diffItems = renderHomeworkDiffList(r.segments, r.correctedText || record.answerText);

      diffEl.innerHTML = diffItems.map(item => {
        const itemExplanations = findExplanationsForSentence(item, mistakes);
        itemExplanations.forEach(exp => matchedExplanations.add(exp));

        const hasRedCorrection = /text-rose-600|line-through/.test(item);
        const hasMissingGap = /text-indigo-700/.test(item);
        const isCorrectSentence = itemExplanations.length === 0 && !hasRedCorrection && !hasMissingGap;

        const correctBadgeHtml = isCorrectSentence
          ? `<span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold shrink-0" title="წინადადება სწორად არის დაწერილი" aria-label="სწორი წინადადება">✓</span>`
          : '';

        const explanationHtml = itemExplanations.length
          ? `<details class="mt-2 rounded-xl border border-stone-200/80 bg-[#FAF9F6] px-3.5 py-2 text-xs sm:text-sm font-sans">
              <summary class="cursor-pointer font-medium text-slate-600 hover:text-slate-900 select-none">ახსნა (${itemExplanations.length})</summary>
              <div class="mt-2 space-y-2 border-t border-stone-200/70 pt-2 text-slate-600 leading-relaxed">
                ${itemExplanations.map(exp => `<p>${escapeHtml(exp.explanation || '')}</p>`).join('')}
              </div>
            </details>`
          : '';

        return `<div class="border-b border-stone-200/70 last:border-0 pb-2.5 last:pb-0"><div class="flex items-start justify-between gap-2.5"><div class="min-w-0 flex-1">${item}</div>${correctBadgeHtml}</div>${explanationHtml}</div>`;
      }).join('');

      const leftoverExplanations = mistakes.filter(m => m && m.explanation && !matchedExplanations.has(m));
      if (leftoverExplanations.length) {
        diffEl.insertAdjacentHTML('beforeend', `
          <details class="pt-2 border-t border-stone-200/70 rounded-xl bg-white px-3.5 py-2 text-xs sm:text-sm font-sans">
            <summary class="cursor-pointer font-semibold text-indigo-700 hover:text-indigo-900 select-none">დამატებითი ახსნები (${leftoverExplanations.length})</summary>
            <div class="mt-2 space-y-2 border-t border-stone-100 pt-2 text-slate-600 leading-relaxed">
              ${leftoverExplanations.map(exp => `<p>${escapeHtml(exp.explanation || '')}</p>`).join('')}
            </div>
          </details>
        `);
      }

      const spelling = Array.isArray(r.spellingMistakes) ? r.spellingMistakes : [];
      const spellingSection = document.getElementById('hwSpellingSection');
      const spellingList = document.getElementById('hwSpellingList');
      if (spelling.length) {
        spellingSection.classList.remove('hidden');
        const unique = new Map();
        spelling.forEach(x => { if (x?.wrong && x?.correct) unique.set(`${x.wrong}=>${x.correct}`, x); });
        spellingList.innerHTML = Array.from(unique.values()).map(x => `<div class="flex flex-wrap items-center gap-2"><span class="line-through text-rose-700">${escapeHtml(x.wrong)}</span><span class="text-slate-400">→</span><strong class="text-emerald-800">${escapeHtml(x.correct)}</strong></div>`).join('');
      } else { spellingSection.classList.add('hidden'); spellingList.innerHTML = ''; }

      const gSec = document.getElementById('hwMissingSection');
      const gList = document.getElementById('hwMissingList');
      if (Array.isArray(r.missingWords) && r.missingWords.length) {
        gSec.classList.remove('hidden');
        gList.innerHTML = r.missingWords.map((mw, idx) => `
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-2xl border border-indigo-100 bg-indigo-50/40">
            <div class="text-xs sm:text-sm space-y-0.5"><div class="font-bold font-serif text-indigo-950">${escapeHtml(mw.baseForm || mw.word || '')} <span class="font-sans font-semibold text-slate-700">— ${escapeHtml(mw.georgianMeaning || '')}</span></div>${mw.note ? `<div class="text-xs text-slate-600">${escapeHtml(mw.note)}</div>` : ''}</div>
            <button type="button" onclick="addHwWordToDictionary(${idx})" class="px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-600 hover:text-white text-indigo-700 border border-indigo-200 text-xs font-semibold shrink-0 transition-colors">+ ლექსიკონში დამატება</button>
          </div>`).join('');
      } else { gSec.classList.add('hidden'); gList.innerHTML = ''; }

      const clean = document.getElementById('hwCleanCorrected');
      const sentences = splitHomeworkSentences(r.correctedText || record.answerText || '');
      clean.innerHTML = sentences.map(sentence => `<div class="border-b border-emerald-200/70 last:border-0 pb-2 last:pb-0">${renderFinalWordButtons(sentence, r.finalWords)}</div>`).join('');
      document.getElementById('hwFinalVersionDetails').open = false;
      card.classList.remove('hidden');
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    const homeworkWordCache = new Map();
    const homeworkWordPending = new Map();
    let homeworkWordClickId = 0;
    async function openHomeworkWord(button) {
      const clickId = ++homeworkWordClickId;
      const scopeAtStart = localScope;
      const word = button.dataset.word || button.textContent.trim();
      const card = button.closest('#hwCleanCorrected > div');
      const context = card ? card.textContent.trim() : word;
      let info = null;
      try { info = button.dataset.info ? JSON.parse(button.dataset.info) : null; } catch (_) {}
      if (!info || !info.georgianMeaning || !info.baseForm || !info.partOfSpeech) {
        const key = normalizeGerman(word) + '::' + context;
        info = homeworkWordCache.get(key) || null;
        if (!info) {
          if (!getConfiguredGeminiKeys().length) { showToast('სიტყვის განმარტებისთვის ჯერ Gemini API გასაღები დაამატე'); return; }
          showToast(`მუშავდება სიტყვის „${word}“ განმარტება...`);
          const prompt = `You are a German-Georgian vocabulary teacher. Analyze the German word exactly as used in this context: "${word}". Context: "${context}". Return ONLY JSON with surface, baseForm (for nouns include der/die/das; for verbs infinitive; adjectives dictionary form), partOfSpeech in Georgian, article (der/die/das or empty), georgianMeaning in Georgian, and synonyms (0-3 simple German synonyms; empty array if none). Be accurate; do not invent. JSON schema: {"surface":"","baseForm":"","partOfSpeech":"","article":"","georgianMeaning":"","synonyms":[]}`;
          try {
            let pending = homeworkWordPending.get(key);
            if (!pending) {
              pending = callGeminiMultimodalJson([{ text: prompt }], { wordLookup: true })
                .finally(() => homeworkWordPending.delete(key));
              homeworkWordPending.set(key, pending);
            }
            info = await pending;
            if (localScope !== scopeAtStart || !info) return;
            if (Array.isArray(info)) info = info[0];
            if (info && typeof info === 'object') homeworkWordCache.set(key, info);
          } catch (e) {
            if (localScope === scopeAtStart && e?.name !== 'AbortError') {
              showToast('სიტყვის განმარტება ვერ ჩაიტვირთა. სცადე ხელახლა.');
            }
            return;
          }
        }
      }
      if (localScope !== scopeAtStart || clickId !== homeworkWordClickId || !info || typeof info !== 'object') return;
      const lines = [
        `<div class="flex flex-wrap gap-2 mb-2"><span class="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">${escapeHtml(info.partOfSpeech || 'სიტყვა')}</span>${info.article ? `<span class="px-2 py-1 rounded-lg bg-indigo-100 text-indigo-800 text-xs font-bold">${escapeHtml(info.article)}</span>` : ''}</div>`,
        `<div class="font-serif text-lg font-bold text-slate-900">${escapeHtml(info.baseForm || word)}</div>`,
        `<div class="text-base font-semibold text-indigo-900 mt-1">${escapeHtml(info.georgianMeaning || 'თარგმანი მიუწვდომელია')}</div>`,
        Array.isArray(info.synonyms) && info.synonyms.length ? `<div class="text-sm text-slate-600 mt-2"><strong>სინონიმები:</strong> ${escapeHtml(info.synonyms.join(', '))}</div>` : ''
      ].join('');
      let panel = document.getElementById('hwWordInfoPopover');
      if (!panel) {
        panel = document.createElement('div'); panel.id = 'hwWordInfoPopover';
        panel.className = 'fixed z-[80] max-w-[min(360px,calc(100vw-24px))] p-4 rounded-2xl bg-white border border-emerald-200 shadow-xl text-sm';
        panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'გერმანული სიტყვის განმარტება');
        document.body.appendChild(panel);
      }
      panel.innerHTML = `${lines}<button type="button" class="mt-3 px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-xs font-semibold" onclick="document.getElementById('hwWordInfoPopover')?.remove()">დახურვა</button>`;
      const rect = button.getBoundingClientRect();
      const left = Math.max(12, Math.min(window.innerWidth - panel.offsetWidth - 12, rect.left));
      const top = rect.bottom + panel.offsetHeight + 16 < window.innerHeight ? rect.bottom + 8 : Math.max(12, rect.top - panel.offsetHeight - 8);
      panel.style.left = `${left}px`; panel.style.top = `${top}px`;
    }

    document.addEventListener('click', event => {
      const wordButton = event.target.closest('.hw-final-word');
      if (wordButton) { event.preventDefault(); openHomeworkWord(wordButton); return; }
      if (!event.target.closest('#hwWordInfoPopover')) document.getElementById('hwWordInfoPopover')?.remove();
    });

    function addHwWordToDictionary(idx) {
      const mw = state.lastHwResult?.result?.missingWords?.[idx];
      if (!mw) return;
      if (Object.keys(state.savedWords).length >= LIMITS.MAX_SAVED_WORDS) {
        showToast('ლექსიკონის ლიმიტი ამოიწურა');
        return;
      }
      const wanted = mw.baseForm || mw.word || '';
      if (Object.values(state.savedWords).some(w => w.textId === 'homework' && w.baseForm === wanted)) {
        showToast('ეს სიტყვა უკვე ლექსიკონშია');
        return;
      }
      const occId = `hw::${Date.now().toString(36)}_${idx}`;
      state.savedWords[occId] = {
        occId,
        textId: 'homework',
        textTitle: 'დავალების შემოწმება',
        sentenceIdx: -1,
        tokenIdx: -1,
        isPhrase: false,
        word: mw.word || mw.baseForm || '',
        baseForm: mw.baseForm || mw.word || '',
        article: mw.article || '',
        partOfSpeech: '',
        rektion: '',
        georgianMeaning: mw.georgianMeaning || '',
        sentence: state.lastHwResult?.result?.correctedText?.slice(0, 220) || '',
        sentenceTranslation: '',
        grammarNote: mw.note || '',
        synonyms: [],
        companionSurface: [],
        color: 'yellow',
        updatedAt: Date.now()
      };
      saveState();
      updateSavedBadges();
      renderDrawerWordList();
      showToast('დაემატა ლექსიკონში ✓');
    }

    function toggleHwHistoryPanel() {
      const panel = document.getElementById('hwHistoryPanel');
      if (!panel) return;
      panel.classList.toggle('hidden');
      renderHwHistoryList();
    }

    function markHomeworkHistoryChanged() {
      state.hwHistoryUpdatedAt = Math.max(Date.now(), (Number(state.hwHistoryUpdatedAt) || 0) + 1);
    }

    function renderHwHistoryList() {
      const badge = document.getElementById('hwHistoryCountBadge');
      if (badge) badge.textContent = (state.hwHistory || []).length;
      const list = document.getElementById('hwHistoryList');
      if (!list) return;
      if (!state.hwHistory || state.hwHistory.length === 0) {
        list.innerHTML = `<div class="text-xs text-slate-400 text-center py-6">შემოწმებული დავალებები ჯერ არ არის.</div>`;
        return;
      }
      list.innerHTML = state.hwHistory.map((h, i) => `
        <div class="flex items-center justify-between gap-3 p-3 rounded-xl border border-stone-200 bg-[#FAF9F6] hover:bg-stone-100/70 transition-colors">
          <button type="button" onclick="openHwHistoryItem(${i})" class="text-left min-w-0 flex-1">
            <div class="flex items-center gap-2 text-xs font-bold text-slate-800">
              <span class="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800">${escapeHtml(h.level || '')}</span>
              <span class="truncate">${escapeHtml((h.answerText || '').slice(0, 55))}</span>
            </div>
            <div class="text-[11px] text-slate-400 mt-0.5">${new Date(h.createdAt).toLocaleString('ka-GE')}</div>
          </button>
          <button type="button" onclick="deleteHwHistoryItem(${i})" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 text-xs" title="წაშლა">✕</button>
        </div>
      `).join('');
    }

    function openHwHistoryItem(idx) {
      const item = state.hwHistory[idx];
      if (!item) return;
      state.lastHwResult = item;
      renderHwResult(item);
    }

    function deleteHwHistoryItem(idx) {
      const removed = state.hwHistory.splice(idx, 1)[0];
      if (removed && state.lastHwResult?.id === removed.id) {
        state.lastHwResult = null;
        document.getElementById('hwResultCard')?.classList.add('hidden');
      }
      markHomeworkHistoryChanged();
      saveState();
      renderHwHistoryList();
    }

    // =========================================================================
    // 11. MANUAL PHRASE / IDIOM SEARCH & SAVE
    // =========================================================================
    function openManualPhraseModal() {
      const modal = document.getElementById('manualPhraseModal');
      const input = document.getElementById('manualPhraseInput');
      if (!modal || !input) return;
      input.value = '';
      modal.classList.remove('hidden');
      setTimeout(() => input.focus(), 50);
    }

    function closeManualPhraseModal() {
      const modal = document.getElementById('manualPhraseModal');
      if (modal) modal.classList.add('hidden');
    }

    function findPhraseInActiveText(phrase) {
      const active = getActiveText();
      if (!active) return null;
      const phraseTokens = tokenizeGermanSentence(phrase)
        .filter(t => t.type === 'word')
        .map(t => normalizeGerman(t.text))
        .filter(Boolean);
      if (phraseTokens.length === 0) return null;

      const sentenceSpans = Array.from(document.querySelectorAll('#readingCanvas .sentence-span'));

      // 1. The same words next to each other in one sentence.
      for (const span of sentenceSpans) {
        const tokens = Array.from(span.querySelectorAll('.word-token'));
        const norms = tokens.map(t => normalizeGerman(t.dataset.word));
        const start = norms.findIndex((_, i) => phraseTokens.every((p, j) => norms[i + j] === p));
        if (start < 0) continue;
        const first = tokens[start];
        return {
          sentence: first.dataset.sentence,
          sentenceIdx: Number(span.dataset.sIdx),
          startTokenIdx: Number(first.dataset.tIdx),
          endTokenIdx: Number(tokens[start + phraseTokens.length - 1].dataset.tIdx),
          rect: first.getBoundingClientRect(),
          element: first
        };
      }

      // 2. Fallback: find sentence with highest overlap of meaningful phrase words
      const stopWords = new Set(['zu', 'in', 'an', 'auf', 'mit', 'für', 'von', 'bei', 'nach', 'über', 'um', 'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer', 'und', 'oder', 'sich', 'es', 'haben', 'sein', 'werden']);
      const keyWords = phraseTokens.filter(w => w.length >= 3 && !stopWords.has(w));
      const searchPool = keyWords.length > 0 ? keyWords : phraseTokens;

      let bestMatch = null;
      let bestScore = 0;

      for (const span of sentenceSpans) {
        const sIdx = Number(span.dataset.sIdx);
        const tokens = Array.from(span.querySelectorAll('.word-token'));
        const tokenNorms = tokens.map(t => normalizeGerman(t.dataset.word));
        let score = 0;
        const hitIndices = [];

        searchPool.forEach(kw => {
          const idx = tokenNorms.findIndex(tn => tn === kw || (kw.length >= 4 && tn.startsWith(kw.slice(0, 4))));
          if (idx !== -1) {
            score++;
            hitIndices.push(idx);
          }
        });

        if (score > bestScore && score >= Math.min(2, searchPool.length)) {
          bestScore = score;
          hitIndices.sort((a, b) => a - b);
          const first = tokens[hitIndices[0]];
          const last = tokens[hitIndices[hitIndices.length - 1]];
          bestMatch = {
            sentence: first.dataset.sentence,
            sentenceIdx: sIdx,
            startTokenIdx: Number(first.dataset.tIdx),
            endTokenIdx: Number(last.dataset.tIdx),
            rect: first.getBoundingClientRect(),
            element: first
          };
        }
      }

      return bestMatch;
    }

    async function submitManualPhrase(e) {
      e.preventDefault();
      const input = document.getElementById('manualPhraseInput');
      const phrase = (input?.value || '').trim();
      if (!phrase) return;

      closeManualPhraseModal();
      const active = getActiveText();
      const match = findPhraseInActiveText(phrase);

      if (match) {
        match.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => {
          openPhraseAnalysis(
            phrase,
            match.sentence,
            match.sentenceIdx,
            match.startTokenIdx,
            match.endTokenIdx,
            match.element.getBoundingClientRect()
          );
        }, 180);
        showToast('ფრაზა ნაპოვნია ტექსტში!');
      } else {
        const fakeRect = document.getElementById('activeTextTitle')?.getBoundingClientRect() || {
          left: window.innerWidth / 2,
          right: window.innerWidth / 2,
          top: 160,
          bottom: 200,
          width: 0,
          height: 40
        };
        const occId = `manual::${active?.id || 'custom'}::${Date.now().toString(36)}`;
        state.activeSelection = {
          occId,
          textId: active?.id || 'custom',
          textTitle: active?.title || 'ხელით დამატებული',
          sentenceIdx: -1,
          tokenIdx: -1,
          word: phrase,
          sentence: phrase,
          isPhrase: true
        };
        const localPhrase = {
          word: phrase,
          baseForm: phrase,
          article: '',
          partOfSpeech: 'ფრაზა / გამოთქმა',
          rektion: Morph.analyzePhrase(phrase, phrase)?.rektion || '',
          georgianMeaning: getConfiguredGeminiKeys().length > 0 ? 'მუშავდება AI-ით...' : 'დააჭირეთ „✎ შეცვლა“-ს ან ჩართეთ AI',
          sentenceTranslation: '—',
          grammarNote: 'ხელით დამატებული ფრაზა / იდიომა.',
          companionSurface: [],
          source: 'phrase'
        };
        state.currentAnalysis = localPhrase;
        renderPopoverContent(localPhrase, null);
        positionPopoverNearRect(fakeRect);
        showToast('ტექსტში ზუსტად არ მოიძებნა — ემატება ხელით');

        if (getConfiguredGeminiKeys().length > 0) {
          document.getElementById('popLoadingState').classList.remove('hidden');
        }
        try {
          const aiAnalysis = await fetchGeminiAnalysis(phrase, phrase, true, phrase, false);
          if (aiAnalysis && state.activeSelection?.occId === occId) {
            state.currentAnalysis = aiAnalysis;
            renderPopoverContent(aiAnalysis, state.savedWords[occId]);
            positionPopoverNearRect(fakeRect);
          }
        } catch (_) {
          document.getElementById('popLoadingState').classList.add('hidden');
        }
      }
    }
  