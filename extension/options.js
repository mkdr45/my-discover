const $ = (id) => document.getElementById(id);

function show(text, ok) {
  $('status').textContent = text;
  $('status').className = ok ? 'ok' : 'ng';
}

async function check(token, REPO) {
  // 非公開リポジトリに書き込めるかを確かめる（読むだけ。何も変えない）
  const res = await fetch(`https://api.github.com/repos/${REPO}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' }
  });
  if (res.status === 401) return [false, 'トークンが無効か、期限切れです'];
  if (res.status === 404) return [false, `トークンの対象に ${REPO} が入っていません`];
  if (!res.ok) return [false, `確かめられませんでした（${res.status}）`];
  const j = await res.json();
  return j.permissions?.push === false ? [false, '書き込み権限がありません（Contents を Read and write に）'] : [true, '✓ 設定済み。保存できます'];
}

$('save').addEventListener('click', async () => {
  // トークン欄が空なら、保存済みのトークンを使う（リポジトリ名だけ直したいとき）
  const token = $('token').value.trim() || (await chrome.storage.local.get('token')).token || '';
  const repo =$('repo').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { show('データ用リポジトリは「ユーザー名/リポジトリ名」の形で入れてください', false); return; }
  if (!token) { show('トークンを貼り付けてください', false); return; }
  show('確かめています…', true);
  try {
    const [ok, msg] = await check(token, repo);
    if (ok) { await chrome.storage.local.set({ token, repo }); $('token').value = ''; }
    show(msg, ok);
  } catch (e) {
    show('通信できませんでした', false);
  }
});

chrome.storage.local.get(['token', 'repo']).then(({ token, repo }) => {
  if (repo) $('repo').value = repo;
  if (token && repo) show(`✓ 設定済み：${repo}（貼り直すときは、新しいトークンを入れて保存）`, true);
});
