// 本棚に保存（My Discover）
// ボタンを押すと、開いているページの URL・タイトル・本文を、あなたの非公開リポジトリ（データ用）の
// 郵便受け（inbox/）に1ファイルとして投げ込む。本棚の未読へ移すのは My Discover のアプリ（と、使っていれば Mac 側の同期）。
// データ用リポジトリの名前とトークンは、拡張機能のオプション画面で入れる（この Chrome の中にだけ保存される）。

function b64(str) {
  let bin = '';
  new TextEncoder().encode(str).forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin);
}

function badge(tabId, text, color, title) {
  chrome.action.setBadgeText({ tabId, text });
  chrome.action.setBadgeBackgroundColor({ tabId, color });
  if (title) chrome.action.setTitle({ tabId, title });
  if (text !== '…') setTimeout(() => {
    chrome.action.setBadgeText({ tabId, text: '' });
    chrome.action.setTitle({ tabId, title: '本棚に保存' });
  }, 5000);
}

// ページの中で動く：タイトル・サイト名・本文を取る
function grabPage() {
  const meta = (p) => document.querySelector(`meta[property="${p}"], meta[name="${p}"]`)?.content || '';
  let el = null;
  if (/(^|\.)(x|twitter)\.com$/.test(location.hostname)) el = document.querySelector('article[data-testid="tweet"]');
  el = el || document.querySelector('article') || document.querySelector('main') || document.body;
  const text = (el?.innerText || '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 8000);
  return {
    title: meta('og:title') || document.title,
    source: meta('og:site_name') || location.hostname.replace(/^www\./, ''),
    text
  };
}

chrome.action.onClicked.addListener(async (tab) => {
  const { token, repo } = await chrome.storage.local.get(['token', 'repo']);
  if (!token || !repo) { chrome.runtime.openOptionsPage(); return; }
  if (!/^https?:\/\//.test(tab.url || '')) { badge(tab.id, '×', '#d93025', 'このページは保存できません'); return; }

  badge(tab.id, '…', '#5f6368', '保存中…');
  let page = { title: tab.title || '', source: '', text: '' };
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: grabPage });
    if (r?.result) page = { ...page, ...r.result };
  } catch (e) { /* 本文が取れないページでも URL だけは送る */ }

  const url = tab.url.split('#')[0];
  const item = { url, title: page.title || url, source: page.source, text: page.text, via: 'chrome', savedAt: new Date().toISOString() };
  const name = `chrome-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/contents/inbox/${name}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: JSON.stringify({ message: 'Chrome から保存', content: b64(JSON.stringify(item)) })
    });
    if (res.ok) badge(tab.id, '✓', '#188038', '本棚に保存しました');
    else badge(tab.id, '!', '#d93025', res.status === 401 ? 'トークンが無効か期限切れです（拡張機能のオプションで貼り直す）' : `保存できませんでした（${res.status}）`);
  } catch (e) {
    badge(tab.id, '!', '#d93025', '通信できませんでした');
  }
});
