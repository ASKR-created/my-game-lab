// ゲームの共有: 「いいね！」の横に紙飛行機の共有ボタンを付け、押すとリンクのコピーと SNS への投稿ができる
(() => {
  const SITE = 'https://askr-created.github.io/my-game-lab/';
  // share/名前.html があるゲームは、SNS にゲームの画像が出る。ないゲームはサイトの説明ページを直接共有する
  const SHARE_PAGES = ['oreno', 'ice'];
  const PLANE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 11 22 2l-5 19-6-5-3 5-1-7z"/><path class="fold" d="m7 14 15-12-11 14"/></svg>';

  const dialog = document.getElementById('share');
  if (!dialog) return;
  const $ = id => document.getElementById(id);

  const urlOf = id => SHARE_PAGES.includes(id) ? `${SITE}share/${id}.html` : `${SITE}#game-${id}`;
  const titleOf = id => document.querySelector(`#game-${id} h2`)?.textContent.trim() || 'MintenboOnline のゲーム';

  function open(id) {
    const url = urlOf(id), title = titleOf(id), text = `「${title}」 - MintenboOnline`;
    const u = encodeURIComponent(url), t = encodeURIComponent(text);
    $('share-title').textContent = `「${title}」を共有`;
    $('share-url').value = url;
    $('share-x').href = `https://twitter.com/intent/tweet?text=${t}&url=${u}`;
    $('share-line').href = `https://social-plugins.line.me/lineit/share?url=${u}`;
    $('share-facebook').href = `https://www.facebook.com/sharer/sharer.php?u=${u}`;
    $('share-other').hidden = !navigator.share;
    $('share-other').onclick = () => navigator.share({ title: text, url }).catch(() => {});
    $('share-status').textContent = '';
    dialog.showModal();
  }

  async function copy() {
    const input = $('share-url');
    let done = false;
    try {
      await navigator.clipboard.writeText(input.value);
      done = true;
    } catch (e) {
      input.select();
      try { done = document.execCommand('copy'); } catch (error) {}
    }
    $('share-status').textContent = done ? 'リンクをコピーしました。' : 'コピーできませんでした。上の欄を選んでコピーしてください。';
  }

  // 一覧と説明ページの「いいね！」の横にボタンを足す (記事作成ツールでページを書きかえても自動で付く)
  document.querySelectorAll('.like').forEach(like => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'share';
    button.innerHTML = PLANE + '<span>共有</span>';
    button.setAttribute('aria-label', `${titleOf(like.dataset.like)}を共有`);
    button.addEventListener('click', () => open(like.dataset.like));
    like.after(' ', button);
  });

  $('share-copy').addEventListener('click', copy);
  $('share-url').addEventListener('focus', event => event.target.select());
  $('share-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  addEventListener('hashchange', () => { if (dialog.open) dialog.close(); });
})();
