// 标签元数据与有改动的正文在同一事务中更新，光标移动只需要写元数据。
const SESSION_STORE = 'editorSessions';
const DRAFT_STORE = 'draftContents';
const SESSION_WRITE_DELAY_MS = 450;
let editorDatabase;
let editorSession;
let editorSessionTimer;

function openEditorDatabase() {
  if (!editorDatabase) editorDatabase = new Promise((resolve, reject) => {
    const request = indexedDB.open('jarpatch-editor-sessions', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(SESSION_STORE);
      request.result.createObjectStore(DRAFT_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { editorDatabase = null; reject(request.error); };
  });
  return editorDatabase;
}

function sessionKey(project) {
  return [window.jarPatchAuth.getCurrentUser().id, project.id, project.workspacePath];
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function scheduleSessionWrite() {
  if (!editorSession || editorSession.loading || editorSessionTimer) return;
  editorSessionTimer = setTimeout(() => {
    editorSessionTimer = null;
    writeEditorSession();
  }, SESSION_WRITE_DELAY_MS);
}

function writeEditorSession(discard = false) {
  const session = editorSession;
  if (!session || session.loading) return;
  const tx = session.db.transaction([SESSION_STORE, DRAFT_STORE], 'readwrite');
  const drafts = tx.objectStore(DRAFT_STORE);
  const tabs = new Map(session.pending);
  const versions = new Map();
  for (const tab of state.openTabs) {
    // 尚未处理的冲突草稿继续保留到下次进入项目。
    const navigation = { pinned: tab.pinned, lastVisit: tab.lastVisit };
    if (tabs.has(tab.path) && !tabIsDirty(tab)) {
      tabs.set(tab.path, { ...tabs.get(tab.path), ...navigation });
      continue;
    }
    session.pending.delete(tab.path);
    const dirty = !discard && tabIsDirty(tab);
    const view = tab === activeTab() ? elements.editor.saveViewState() : tab.viewState;
    tabs.set(tab.path, { path: tab.path, kind: tab.kind, encoding: tab.encoding, hash: tab.hash, view, dirty, ...navigation });
    if (dirty) {
      const version = tab.model.getVersionId();
      const previous = session.versions.get(tab.path);
      if (previous?.model !== tab.model || previous.version !== version) {
        drafts.put(tab.model.getValue(), [...session.key, tab.path]);
      }
      versions.set(tab.path, { model: tab.model, version });
    }
  }
  for (const path of session.dirtyPaths) {
    if (!tabs.get(path)?.dirty) drafts.delete([...session.key, path]);
  }
  tx.objectStore(SESSION_STORE).put({
    tabs: Array.from(tabs.values()), active: state.currentFilePath, bookmarks: projectBookmarks
  }, session.key);
  session.versions = versions;
  session.dirtyPaths = new Set([...tabs.values()].filter(tab => tab.dirty).map(tab => tab.path));
  tx.onabort = () => {
    session.versions.clear();
    if (!session.writeFailed) notify('本地草稿保存失败：' + (tx.error?.message || '存储事务中断'), NOTICE_TYPE_ERROR);
    session.writeFailed = true;
  };
  tx.oncomplete = () => { session.writeFailed = false; };
}

function endEditorSession(discard = false) {
  clearTimeout(editorSessionTimer);
  editorSessionTimer = null;
  writeEditorSession(discard);
  editorSession = null;
}

async function restoreEditorSession(project, id) {
  const key = sessionKey(project);
  try {
    const db = await openEditorDatabase();
    if (id !== state.projectSessionId) return;
    const saved = await requestResult(db.transaction(SESSION_STORE).objectStore(SESSION_STORE).get(key));
    if (id !== state.projectSessionId) return;
    const entries = saved?.tabs || [];
    const session = { db, key, loading: true, versions: new Map(),
      pending: new Map(entries.filter(entry => entry.dirty).map(entry => [entry.path, entry])),
      dirtyPaths: new Set(entries.filter(entry => entry.dirty).map(entry => entry.path)) };
    editorSession = session;
    restoreBookmarks(saved?.bookmarks);
    for (const entry of entries) {
      if (id !== state.projectSessionId) return;
      if (!await openFile(entry, entry.encoding)) continue;
      const tab = activeTab();
      if (id !== state.projectSessionId || tab?.path !== entry.path) return;
      if (Number.isSafeInteger(entry.lastVisit) && entry.lastVisit > 0) {
        tab.lastVisit = entry.lastVisit;
        state.tabVisitSequence = Math.max(state.tabVisitSequence, tab.lastVisit);
      }
      if (entry.dirty) {
        const content = await requestResult(db.transaction(DRAFT_STORE).objectStore(DRAFT_STORE).get([...key, entry.path]));
        if (id !== state.projectSessionId || activeTab() !== tab) return;
        if (typeof content !== 'string' || tab.readOnly) {
          notify('无法恢复草稿，已保留本地记录：' + entry.path, NOTICE_TYPE_ERROR);
          continue;
        }
        if (content !== tab.model.getValue()) {
          const choice = tab.hash === entry.hash ? 'draft' : await compareText('磁盘内容已变化 · ' + entry.path, {
            path: entry.path, originalContent: tab.model.getValue(), currentContent: content,
            originalLabel: '当前磁盘版本', currentLabel: '本地草稿'
          }, 'recovery');
          if (id !== state.projectSessionId || activeTab() !== tab) return;
          if (choice === 'draft') elements.editor.replaceContentUndoable(content);
          else if (choice !== 'disk') continue;
        }
        session.pending.delete(entry.path);
      }
      if (entry.view) elements.editor.editor.restoreViewState(entry.view);
    }
    const active = state.openTabs.find(tab => tab.path === saved?.active);
    if (active && id === state.projectSessionId) await openFile(active);
  } catch (error) {
    if (id === state.projectSessionId) notify('本地编辑会话读取失败：' + error.message, NOTICE_TYPE_ERROR);
  } finally {
    if (id === state.projectSessionId && editorSession) {
      editorSession.loading = false;
      renderBookmarks();
      scheduleSessionWrite();
    }
  }
}

async function eraseEditorSession(project) {
  const key = sessionKey(project);
  if (editorSession && editorSession.key.every((part, index) => part === key[index])) {
    clearTimeout(editorSessionTimer);
    editorSessionTimer = null;
    editorSession = null;
  }
  try {
    await removeSessionRecords(key);
  } catch (error) {
    notify('本地草稿记录清理失败：' + error.message, NOTICE_TYPE_ERROR);
  }
}

async function removeSessionRecords(key) {
  const db = await openEditorDatabase();
  const tx = db.transaction([SESSION_STORE, DRAFT_STORE], 'readwrite');
  tx.objectStore(SESSION_STORE).delete(key);
  tx.objectStore(DRAFT_STORE).delete(IDBKeyRange.bound(key, [...key, []]));
  await new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
}
