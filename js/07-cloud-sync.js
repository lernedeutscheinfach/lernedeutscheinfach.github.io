    // =========================================================================
    // CLOUD SYNC v2
    // =========================================================================
    const CLOUD_SCHEMA_VERSION = 3;
    const CLOUD_BATCH_SIZE = 400;
    const CLOUD_PULL_OVERLAP_MS = 2 * 60 * 1000;
    const CLOUD_TOMBSTONE_MAX_AGE_MS = 60 * 24 * 60 * 60 * 1000;
    const CLOUD_PULL_THROTTLE_MS = 60 * 1000;
    const CLOUD_PULL_INTERVAL_MS = 5 * 60 * 1000;
    const CLOUD_LAST_PULL_KEY = 'lte_cloud_last_pull_v3';
    const CLOUD_LAST_PUSH_KEY = 'lte_cloud_last_push_v2';

    function cloudLocalKey(name) { return `${name}_${cloud.user.uid}`; }
    function cloudReadNum(name) {
      try { return Number(localStorage.getItem(cloudLocalKey(name)) || '0') || 0; } catch (_) { return 0; }
    }
    function cloudWriteNum(name, value) {
      try { localStorage.setItem(cloudLocalKey(name), String(value)); } catch (_) {}
    }

    function persistLocalState() {
      try {
        writeScoped(KEYS.TEXTS, JSON.stringify(state.texts));
        writeScoped(KEYS.ACTIVE_TEXT, state.activeTextId);
        writeScoped(KEYS.SAVED_WORDS, JSON.stringify(state.savedWords));
        writeScoped(KEYS.ACTIVE_TEXT_UPDATED_AT, String(state.activeTextUpdatedAt || 0));
        writeScoped(KEYS.DELETED_TEXT_IDS, JSON.stringify(state.deletedTextIds || {}));
        writeScoped(KEYS.DELETED_WORD_IDS, JSON.stringify(state.deletedWordIds || {}));
        writeScoped(KEYS.HW_HISTORY, JSON.stringify((state.hwHistory || []).slice(0, LIMITS.MAX_HW_HISTORY)));
        writeScoped(KEYS.HW_HISTORY_UPDATED_AT, String(state.hwHistoryUpdatedAt || 0));
      } catch (_) {}
    }

    function resetLocalUserData() {
      resetWorkingState();
      state.hwHistoryUpdatedAt = Date.now();
      persistLocalState();
      renderReader();
      renderDrawerWordList();
    }

    // Retained for compatibility with the previous version's legacy cleanup helper.
    function clearLegacyUnscopedKeys() {
      [KEYS.TEXTS, KEYS.ACTIVE_TEXT, KEYS.SAVED_WORDS, KEYS.AI_CACHE, KEYS.GEMINI_KEY,
        KEYS.ACTIVE_TEXT_UPDATED_AT, KEYS.DELETED_TEXT_IDS, KEYS.DELETED_WORD_IDS].forEach(k => {
        try { localStorage.removeItem(k); } catch (_) {}
      });
    }

    function cloudStr(v, max) { return String(v == null ? '' : v).slice(0, max); }
    function cloudStrList(v, n, max) {
      return Array.isArray(v) ? v.filter(s => typeof s === 'string').slice(0, n).map(s => s.slice(0, max)) : [];
    }
    function cloudNum(v) { return Number.isFinite(v) ? v : 0; }

    function wordToCloud(w) {
      const c = {
        occId: cloudStr(w.occId, 300),
        textId: cloudStr(w.textId, 80),
        textTitle: cloudStr(w.textTitle, 200),
        sentenceIdx: cloudNum(w.sentenceIdx),
        tokenIdx: cloudNum(w.tokenIdx),
        isPhrase: Boolean(w.isPhrase),
        word: cloudStr(w.word, 140),
        baseForm: cloudStr(w.baseForm, 180),
        article: cloudStr(w.article, 16),
        partOfSpeech: cloudStr(w.partOfSpeech, 80),
        rektion: cloudStr(w.rektion, 120),
        georgianMeaning: cloudStr(w.georgianMeaning, 300),
        sentence: cloudStr(w.sentence, 1000),
        sentenceTranslation: cloudStr(w.sentenceTranslation, 1000),
        grammarNote: cloudStr(w.grammarNote, 600),
        synonyms: cloudStrList(w.synonyms, 4, 80),
        companionSurface: cloudStrList(w.companionSurface, 4, 80),
        color: w.color,
        updatedAt: cloudNum(w.updatedAt) || Date.now()
      };
      if (Number.isFinite(w.startTokenIdx)) c.startTokenIdx = w.startTokenIdx;
      if (Number.isFinite(w.endTokenIdx)) c.endTokenIdx = w.endTokenIdx;
      return c;
    }

    function wordFromCloud(r) {
      const { syncedAt, deleted, ...rest } = r;
      return rest;
    }

    async function pullFromCloud(uid) {
      const { collection, query, where, getDocs, Timestamp } = cloud.fs;
      const lastPull = cloudReadNum(CLOUD_LAST_PULL_KEY);
      const since = Timestamp.fromMillis(Math.max(0, lastPull - CLOUD_PULL_OVERLAP_MS));
      const [wSnap, tSnap] = await Promise.all([
        getDocs(query(collection(cloud.db, 'users', uid, 'words'), where('syncedAt', '>', since))),
        getDocs(query(collection(cloud.db, 'users', uid, 'texts'), where('syncedAt', '>', since)))
      ]);
      if (!cloud.user || cloud.user.uid !== uid) return false;

      cloud.pulledStamp = cloud.pulledStamp || new Map();
      let changed = false;
      let maxSynced = lastPull;
      const track = (r) => {
        const ms = r.syncedAt && r.syncedAt.toMillis ? r.syncedAt.toMillis() : 0;
        if (ms > maxSynced) maxSynced = ms;
      };

      tSnap.forEach((d) => {
        const r = d.data();
        track(r);
        const id = r.id;
        if (!id || id === WELCOME_TEXT.id) return;
        const rts = r.updatedAt || 0;
        cloud.pulledStamp.set('t:' + id, rts);
        const local = state.texts.find(t => t.id === id);
        const localDel = state.deletedTextIds[id] || 0;

        if (r.deleted) {
          if (local && (local.updatedAt || 0) <= rts) {
            state.texts = state.texts.filter(t => t.id !== id);
            changed = true;
          }
          if (rts > localDel) state.deletedTextIds[id] = rts;
          return;
        }
        if (localDel && rts <= localDel) return;
        if (!local) {
          state.texts.push({ id, title: r.title || '', content: r.content || '', updatedAt: rts });
          delete state.deletedTextIds[id];
          changed = true;
        } else if (rts > (local.updatedAt || 0)) {
          local.title = r.title || local.title;
          local.content = r.content || local.content;
          local.updatedAt = rts;
          changed = true;
        }
      });

      wSnap.forEach((d) => {
        const r = d.data();
        track(r);
        const occId = r.occId;
        if (!occId) return;
        const rts = r.updatedAt || 0;
        cloud.pulledStamp.set('w:' + occId, rts);
        const local = state.savedWords[occId];
        const localDel = state.deletedWordIds[occId] || 0;

        if (r.deleted) {
          if (local && (local.updatedAt || 0) <= rts) {
            delete state.savedWords[occId];
            changed = true;
          }
          if (rts > localDel) state.deletedWordIds[occId] = rts;
          return;
        }
        if (localDel && rts <= localDel) return;
        if (!local || rts > (local.updatedAt || 0)) {
          state.savedWords[occId] = wordFromCloud(r);
          delete state.deletedWordIds[occId];
          changed = true;
        }
      });

      cloudWriteNum(CLOUD_LAST_PULL_KEY, maxSynced);
      cloud.lastPullAt = Date.now();

      if (changed) {
        if (!state.texts.some(t => t.id === state.activeTextId)) {
          state.activeTextId = state.texts[0] ? state.texts[0].id : WELCOME_TEXT.id;
        }
        persistLocalState();
        renderReader();
        renderDrawerWordList();
      }
      return changed;
    }

    function mergeCloudMeta(data) {
      let changed = false;
      if (data && data.activeTextId &&
          (data.activeTextUpdatedAt || 0) > (state.activeTextUpdatedAt || 0) &&
          state.texts.some(t => t.id === data.activeTextId)) {
        state.activeTextId = data.activeTextId;
        state.activeTextUpdatedAt = data.activeTextUpdatedAt;
        changed = true;
      }
      if (data && Array.isArray(data.hwHistory)) {
        const remoteHistoryUpdatedAt = Number(data.hwHistoryUpdatedAt) || 0;
        if (remoteHistoryUpdatedAt > 0) {
          // A timestamped snapshot is authoritative, so deletions propagate too.
          if (remoteHistoryUpdatedAt > (state.hwHistoryUpdatedAt || 0)) {
            const localById = new Map((state.hwHistory || []).map(h => [h.id, h]));
            state.hwHistory = data.hwHistory
              .filter(h => h && typeof h.id === 'string')
              .map(h => restoreLocalDetail(h, localById))
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
              .slice(0, LIMITS.MAX_HW_HISTORY);
            state.hwHistoryUpdatedAt = remoteHistoryUpdatedAt;
            changed = true;
          }
        } else {
          // Backward-compatible merge for metadata written before schema v3.
          const byId = new Map((state.hwHistory || []).map(h => [h.id, h]));
          data.hwHistory.forEach(h => {
            if (h && h.id && !byId.has(h.id)) byId.set(h.id, h);
          });
          const merged = Array.from(byId.values())
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            .slice(0, LIMITS.MAX_HW_HISTORY);
          if (merged.length !== (state.hwHistory || []).length) changed = true;
          state.hwHistory = merged;
          state.hwHistoryUpdatedAt = Math.max(
            state.hwHistoryUpdatedAt || 0,
            ...data.hwHistory.map(h => Number(h?.createdAt) || 0)
          );
        }
      }
      return changed;
    }

    // Firestore rejects documents over 1 MiB. Only the cloud copy of older homework
    // records loses its word-by-word detail; this device keeps everything.
    const CLOUD_HISTORY_MAX_BYTES = 850000;
    function hwHistoryForCloud(history) {
      const copy = (history || []).slice(0, LIMITS.MAX_HW_HISTORY);
      const size = () => new TextEncoder().encode(JSON.stringify(copy)).length;
      for (const field of ['finalWords', 'segments']) {
        for (let i = copy.length - 1; i >= 0 && size() > CLOUD_HISTORY_MAX_BYTES; i--) {
          if (!copy[i]?.result?.[field]) continue;
          const { [field]: omitted, ...result } = copy[i].result;
          copy[i] = { ...copy[i], result };
        }
      }
      while (copy.length > 1 && size() > CLOUD_HISTORY_MAX_BYTES) copy.pop();
      return copy;
    }

    function restoreLocalDetail(remote, localById) {
      const local = localById.get(remote.id)?.result;
      if (!local || !remote.result) return remote;
      const result = { ...remote.result };
      ['finalWords', 'segments'].forEach(k => { if (!result[k] && local[k]) result[k] = local[k]; });
      return { ...remote, result };
    }

    async function pushToCloud(uid, { force = false, migrate = false } = {}) {
      const userAtStart = cloud.user;
      if (!userAtStart || userAtStart.uid !== uid) return 0;
      const { doc, setDoc, writeBatch, serverTimestamp } = cloud.fs;
      const startedAt = Date.now();
      const since = force ? -1 : cloudReadNum(CLOUD_LAST_PUSH_KEY);
      const tombFloor = startedAt - CLOUD_TOMBSTONE_MAX_AGE_MS;
      const stamp = cloud.pulledStamp || new Map();
      const ops = [];

      const wordRef = (id) => doc(cloud.db, 'users', uid, 'words', encodeURIComponent(id));
      const textRef = (id) => doc(cloud.db, 'users', uid, 'texts', encodeURIComponent(id));

      Object.values(state.savedWords).forEach((w) => {
        if (!w || !w.occId || !w.color) return;
        const ts = w.updatedAt || 0;
        if (!force && ts <= since) return;
        if (stamp.get('w:' + w.occId) === ts) return;
        ops.push({ ref: wordRef(w.occId), data: { ...wordToCloud(w), syncedAt: serverTimestamp() } });
      });

      Object.entries(state.deletedWordIds || {}).forEach(([occId, ts]) => {
        if (typeof ts !== 'number' || state.savedWords[occId]) return;
        if (force ? ts < tombFloor : ts <= since) return;
        if (stamp.get('w:' + occId) === ts) return;
        ops.push({
          ref: wordRef(occId),
          data: { occId: cloudStr(occId, 300), updatedAt: ts, syncedAt: serverTimestamp(), deleted: true }
        });
      });

      state.texts.forEach((t) => {
        if (!t || !t.id || t.id === WELCOME_TEXT.id) return;
        if (force && !t.updatedAt) t.updatedAt = startedAt;
        const ts = t.updatedAt || 0;
        if (!force && ts <= since) return;
        if (stamp.get('t:' + t.id) === ts) return;
        ops.push({
          ref: textRef(t.id),
          data: {
            id: cloudStr(t.id, 80),
            title: cloudStr(t.title, 200),
            content: cloudStr(t.content, LIMITS.MAX_CHARS_PER_TEXT),
            updatedAt: ts,
            syncedAt: serverTimestamp()
          }
        });
      });

      Object.entries(state.deletedTextIds || {}).forEach(([id, ts]) => {
        if (typeof ts !== 'number' || state.texts.some(t => t.id === id)) return;
        if (force ? ts < tombFloor : ts <= since) return;
        if (stamp.get('t:' + id) === ts) return;
        ops.push({
          ref: textRef(id),
          data: { id: cloudStr(id, 80), updatedAt: ts, syncedAt: serverTimestamp(), deleted: true }
        });
      });

      for (let i = 0; i < ops.length; i += CLOUD_BATCH_SIZE) {
        const batch = writeBatch(cloud.db);
        if (!cloud.user || cloud.user.uid !== uid) return 0;
        ops.slice(i, i + CLOUD_BATCH_SIZE).forEach(op => batch.set(op.ref, op.data));
        await batch.commit();
      }
      if (!cloud.user || cloud.user.uid !== uid) return 0;

      const metaDirty = migrate
        || (state.activeTextUpdatedAt || 0) > since
        || (state.hwHistoryUpdatedAt || 0) > since;
      if (metaDirty) {
        const meta = {
          email: userAtStart.email || '',
          displayName: userAtStart.displayName || '',
          activeTextId: state.activeTextId,
          activeTextUpdatedAt: state.activeTextUpdatedAt || 0,
          hwHistory: hwHistoryForCloud(state.hwHistory),
          hwHistoryUpdatedAt: state.hwHistoryUpdatedAt || 0,
          schemaVersion: CLOUD_SCHEMA_VERSION,
          updatedAt: startedAt
        };
        await setDoc(doc(cloud.db, 'users', uid), meta, { merge: true });
        if (!cloud.user || cloud.user.uid !== uid) return 0;
      }

      cloudWriteNum(CLOUD_LAST_PUSH_KEY, startedAt - 1);
      return ops.length;
    }

    async function syncWithCloudNow(opts = {}) {
      if (!cloud.enabled || !cloud.user || !cloud.db || !cloud.fs) return;
      if (cloud.inFlight) {
        cloud.dirtyAfterFlight = true;
        if (opts.pull) cloud.pullAfterFlight = true;
        return;
      }
      cloud.inFlight = true;
      const uid = cloud.user.uid;
      setSyncStatus('სინქრონიზაცია...');

      try {
        const { doc, getDoc } = cloud.fs;
        let migrate = false;
        let metaData = null;
        const firstHydration = !cloud.initialHydrated;
        const shouldPull = firstHydration || Boolean(opts.pull);

        if (shouldPull) {
          const snap = await getDoc(doc(cloud.db, 'users', uid));
          if (!cloud.user || cloud.user.uid !== uid) return;
          metaData = snap.exists() ? snap.data() : null;

          if (firstHydration) {
            migrate = !metaData || (metaData.schemaVersion || 0) < CLOUD_SCHEMA_VERSION;
            if (metaData && migrate) {
              mergeCloudUserData(metaData);
              persistLocalState();
              renderReader();
              renderDrawerWordList();
            }
          }
        }

        if (shouldPull) {
          await pullFromCloud(uid);
          if (!cloud.user || cloud.user.uid !== uid) return;
          if (metaData && mergeCloudMeta(metaData)) {
            persistLocalState();
            renderReader();
            renderHwHistoryList();
          }
        }

        if (!cloud.user || cloud.user.uid !== uid) return;
        await pushToCloud(uid, { force: migrate, migrate });
        if (!cloud.user || cloud.user.uid !== uid) return;
        cloud.initialHydrated = true;

        const nowTime = new Date().toLocaleTimeString('ka-GE', { hour: '2-digit', minute: '2-digit' });
        setSyncStatus(`შენახულია ღრუბელში ✓ (${nowTime})`);
      } catch (err) {
        console.warn('Cloud sync warning:', err);
        if (err && err.code === 'permission-denied') {
          setSyncStatus('წვდომა უარყოფილია (Firestore Rules) — მონაცემები ინახება ლოკალურად.');
        } else {
          setSyncStatus('ღრუბლოვანი სინქრონიზაციის შეფერხება — მონაცემები ინახება ლოკალურად.');
        }
      } finally {
        cloud.inFlight = false;
        const again = cloud.dirtyAfterFlight || cloud.pullAfterFlight;
        const wantPull = cloud.pullAfterFlight;
        cloud.dirtyAfterFlight = false;
        cloud.pullAfterFlight = false;
        if (again) setTimeout(() => syncWithCloudNow({ pull: wantPull }), 300);
      }
    }

    function scheduleCloudSync() {
      if (!cloud.enabled || !cloud.user) return;
      clearTimeout(cloud.syncTimer);
      cloud.syncTimer = setTimeout(() => { syncWithCloudNow(); }, 900);
    }

    function setupCloudTriggers() {
      if (cloud.triggersReady) return;
      cloud.triggersReady = true;
      const tryPull = () => {
        if (!cloud.user) return;
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        if (Date.now() - (cloud.lastPullAt || 0) < CLOUD_PULL_THROTTLE_MS) return;
        cloud.lastPullAt = Date.now();
        syncWithCloudNow({ pull: true });
      };
      document.addEventListener('visibilitychange', tryPull);
      window.addEventListener('online', () => { if (cloud.user) syncWithCloudNow({ pull: true }); });
      window.addEventListener('focus', tryPull);
      setInterval(tryPull, CLOUD_PULL_INTERVAL_MS);
    }

    async function offerGuestImport() {
      const texts = (readStoredJson(KEYS.TEXTS, null, Array.isArray) || [])
        .filter(t => isPlainObject(t) && t.id && t.id !== WELCOME_TEXT.id && typeof t.content === 'string');
      const words = Object.entries(readStoredJson(KEYS.SAVED_WORDS, null, isPlainObject) || {})
        .filter(([, w]) => isPlainObject(w));
      const key = readScoped(KEYS.GEMINI_KEY, null) || '';
      if (!texts.length && !words.length && !key) return;

      const keyNote = key ? ' და Gemini გასაღები' : '';
      const question = `ამ ბრაუზერში ანგარიშის გარეშე შენახულია ${texts.length} ტექსტი, ${words.length} სიტყვა${keyNote}.\n\n` +
        'გადავიტანოთ თქვენს ანგარიშში? დაეთანხმეთ მხოლოდ იმ შემთხვევაში, თუ ეს თქვენი მონაცემებია.';
      const confirmed = await showConfirmDialog('სტუმრის მონაცემების გადმოტანა', question, 'გადმოტანა', false);
      if (!confirmed) return;

      const now = Date.now();
      let skipped = 0;
      texts.forEach(t => {
        const i = state.texts.findIndex(x => x.id === t.id);
        if (i >= 0) {
          if ((t.updatedAt || 0) > (state.texts[i].updatedAt || 0)) state.texts[i] = { ...t, updatedAt: now };
        } else if (state.texts.length < LIMITS.MAX_TEXTS) {
          state.texts.push({ ...t, updatedAt: now });
          delete state.deletedTextIds[t.id];
        } else {
          skipped++;
        }
      });
      words.forEach(([id, w]) => {
        const current = state.savedWords[id];
        if (current && (current.updatedAt || 0) >= (w.updatedAt || 0)) return;
        if (!current && Object.keys(state.savedWords).length >= LIMITS.MAX_SAVED_WORDS) { skipped++; return; }
        state.savedWords[id] = { ...w, updatedAt: now };
        delete state.deletedWordIds[id];
      });
      if (!state.geminiKey) state.geminiKey = key;
      state.aiCache = { ...(readStoredJson(KEYS.AI_CACHE, null, isPlainObject) || {}), ...state.aiCache };

      const stored = saveState();
      if (stored && !skipped) {
        [KEYS.TEXTS, KEYS.ACTIVE_TEXT, KEYS.SAVED_WORDS, KEYS.AI_CACHE, KEYS.GEMINI_KEY,
          KEYS.ACTIVE_TEXT_UPDATED_AT, KEYS.DELETED_TEXT_IDS, KEYS.DELETED_WORD_IDS].forEach(k => {
          try { localStorage.removeItem(scopedStorageKey(k, null)); } catch (_) {}
        });
      }
      refreshScopeUI();
      showToast(skipped ? `ლიმიტის გამო ${skipped} ჩანაწერი ვერ გადავიდა` : 'მონაცემები ანგარიშში გადავიდა');
    }

    async function initFirebaseCloud() {
      if (!isFirebaseConfigured()) return;
      try {
        const [appMod, authMod, fsMod] = await Promise.all([
          import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
          import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),
          import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js')
        ]);
        cloud.app = appMod.initializeApp(window.FIREBASE_CONFIG);
        cloud.auth = authMod.getAuth(cloud.app);
        cloud.db = fsMod.getFirestore(cloud.app);
        cloud.provider = new authMod.GoogleAuthProvider();
        cloud.authMod = authMod;
        cloud.fs = fsMod;
        cloud.enabled = true;
        setupCloudTriggers();

        authMod.onAuthStateChanged(cloud.auth, async (user) => {
          clearTimeout(cloud.syncTimer);
          cloud.user = user || null;
          cloud.initialHydrated = false;
          cloud.pulledStamp = new Map();
          cloud.lastPullAt = 0;
          cloud.dirtyAfterFlight = false;
          cloud.pullAfterFlight = false;
          updateAuthUI(user);

          const uid = user ? user.uid : null;
          const previousUid = readSessionUid();
          migrateLegacyLocalData(uid);
          if (uid && readScoped(KEYS.TEXTS, uid) === null) cloudWriteNum(CLOUD_LAST_PULL_KEY, 0);
          if (localScope !== uid) {
            clearPrivateViews();
            loadState(uid);
          }
          writeSessionUid(uid);
          refreshScopeUI();

          if (!user) {
            setSyncStatus('');
            return;
          }
          try { localStorage.setItem(KEYS.ACCOUNT_OWNER_UID, uid); } catch (_) {}
          setSetupNotice('');
          await syncWithCloudNow();
          if (previousUid !== uid && cloud.user && cloud.user.uid === uid) await offerGuestImport();
        });
      } catch (err) {
        console.warn('Firebase init warning:', err);
      }
    }

    window.signInWithGoogle = async function () {
      if (!cloud.enabled || !cloud.auth || !cloud.authMod) {
        setSetupNotice('Firebase ჯერ იტვირთება, სცადეთ რამდენიმე წამში.');
        return;
      }
      setSetupNotice('');
      try {
        await cloud.authMod.signInWithPopup(cloud.auth, cloud.provider);
        closeAccountModal();
        showToast('წარმატებით შეხვედით Google ანგარიშით');
      } catch (err) {
        const code = err?.code || '';
        if (code === 'auth/unauthorized-domain') {
          setSetupNotice('Firebase Console → Authentication → Settings → Authorized domains-ში დაამატეთ დომენი: lernedeutscheinfach.github.io');
        } else if (code === 'auth/popup-closed-by-user') {
          setSetupNotice('');
        } else {
          setSetupNotice(`შესვლა ვერ მოხერხდა (${code || err?.message || 'შეცდომა'}). შეამოწმეთ Firebase Authentication-ში Google პროვაიდერი.`);
        }
      }
    };

    window.signOutFromApp = async function () {
      if (cloud.enabled && cloud.auth && cloud.authMod && cloud.user) {
        try {
          clearTimeout(cloud.syncTimer);
          await cloud.authMod.signOut(cloud.auth);
          closeAccountModal();
          showToast('ანგარიშიდან გამოხვედით');
        } catch (err) {
          console.warn('Sign-out failed:', err);
          showToast('ანგარიშიდან გამოსვლა ვერ მოხერხდა. სცადეთ ხელახლა.');
        }
        return;
      }
      cloud.user = null;
      cloud.initialHydrated = false;
      clearPrivateViews();
      writeSessionUid(null);
      loadState(null);
      updateAuthUI(null);
      refreshScopeUI();
      closeAccountModal();
      showToast('ანგარიშიდან გამოხვედით');
    };

    // Initialize Application & Event Listeners
    document.addEventListener('DOMContentLoaded', () => {
      migrateLegacyLocalData(null);
      loadState(readSessionUid());
      trackUniqueVisitor();

      let otherTabTimer = null;
      window.addEventListener('storage', (e) => {
        if (!e.key || !e.key.endsWith(`__${localScope || 'guest'}`)) return;
        clearTimeout(otherTabTimer);
        otherTabTimer = setTimeout(reloadFromOtherTab, 80);
      });
      updateApiStatusPill();
      renderReader();
      renderAiQuotaDashboard();
      updateHwGateUI();
      renderHwHistoryList();
      initFirebaseCloud();

      const canvas = document.getElementById('readingCanvas');
      if (canvas) {
        canvas.addEventListener('click', (e) => {
          const sel = window.getSelection();
          if (sel && !sel.isCollapsed && sel.toString().trim().length > 1) {
            return;
          }
          const tokenEl = e.target.closest('.word-token');
          if (tokenEl) {
            openWordAnalysis(tokenEl, false);
          }
        });

        canvas.addEventListener('mouseup', () => {
          setTimeout(handleTextSelectionPopover, 10);
        });

        canvas.addEventListener('touchend', () => {
          setTimeout(handleTextSelectionPopover, 30);
        });
      }

      const drawerList = document.getElementById('drawerWordsList');
      if (drawerList) {
        drawerList.addEventListener('click', (e) => {
          const btn = e.target.closest('.remove-saved-word-btn');
          if (btn && btn.dataset.removeOcc) {
            removeSavedWordFromDrawer(btn.dataset.removeOcc);
          }
        });
      }

      document.addEventListener('mousedown', (e) => {
        const pop = document.getElementById('wordPopover');
        if (!pop || pop.classList.contains('popover-hidden')) return;
        if (pop.contains(e.target) || e.target.closest('.word-token')) return;
        closePopover();
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          closePopover();
          closeManualPhraseModal();
          closeNewTextModal();
          closeApiModal();
          closeVocabDrawer();
          closeFlashcardsModal();
          closeAccountModal();
        }
      });

      window.addEventListener('resize', () => {
        if (state.activeSelection) {
          const tok = document.querySelector(`.word-token[data-occ-id="${CSS.escape(state.activeSelection.occId)}"]`);
          if (tok) positionPopoverNearRect(tok.getBoundingClientRect());
        }
      });
    });

