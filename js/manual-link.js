// ゲームの説明ページに「説明書を読む」のリンクを足す (記事作成ツールでページを書きかえても自動で付く)
(() => {
  // ★ 説明書を増やすときは、ここに ゲーム名: '説明書の場所' を足します
  const MANUALS = {
    oreno: 'games/oreno-chuubou/manual.html',
    ice: 'games/ice-cream/manual.html',
  };
  Object.entries(MANUALS).forEach(([id, href]) => {
    const actions = document.querySelector(`#game-${id} .actions`);
    if (!actions) return;
    const link = document.createElement('a');
    link.className = 'manual-link';
    link.href = href;
    link.textContent = '📖 説明書を読む';
    actions.before(link);
  });
})();
