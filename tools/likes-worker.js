// いいねの数を数える中継役 (Cloudflare Workers + D1 データベースに設置して使います。手順は likes-setup.md)
//   GET  → { ゲーム名: { total: 合計, week: 直近7日間 } }
//   POST { game, on, voter } → いいねを付ける/取り消して、同じ形の集計を返す
//
// 設定する値:
//   DB             D1 データベース (バインディング名)
//   ALLOWED_ORIGIN 例: https://askr-created.github.io  (最後の / は付けない)
//   GAMES          数えるゲーム名をカンマで区切る。例: oreno,ice

const WEEK = 7 * 24 * 3600 * 1000;

export default {
  async fetch(request, env) {
    const headers = { 'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN, 'Cache-Control': 'no-store' };
    if (request.headers.get('Origin') !== env.ALLOWED_ORIGIN) return new Response('Forbidden', { status: 403 });

    const games = String(env.GAMES || '').split(',').map(s => s.trim()).filter(Boolean);

    if (request.method === 'POST') {
      let data;
      try {
        const body = await request.text();
        if (body.length > 200) return new Response('Too large', { status: 413, headers });
        data = JSON.parse(body);
      } catch (e) {
        return new Response('Bad request', { status: 400, headers });
      }
      if (!data || !games.includes(data.game) || !/^[a-f0-9]{16}$/.test(data.voter) || typeof data.on !== 'boolean') {
        return new Response('Bad request', { status: 400, headers });
      }
      // 1つのブラウザにつき、1ゲーム1票
      const query = data.on
        ? env.DB.prepare('INSERT OR IGNORE INTO likes (game, voter, at) VALUES (?, ?, ?)').bind(data.game, data.voter, Date.now())
        : env.DB.prepare('DELETE FROM likes WHERE game = ? AND voter = ?').bind(data.game, data.voter);
      await query.run();
    } else if (request.method !== 'GET') {
      return new Response('Not found', { status: 404, headers });
    }

    const { results } = await env.DB
      .prepare('SELECT game, COUNT(*) AS total, SUM(at > ?) AS week FROM likes GROUP BY game')
      .bind(Date.now() - WEEK).all();
    const counts = Object.fromEntries(games.map(g => [g, { total: 0, week: 0 }]));
    for (const row of results) if (counts[row.game]) counts[row.game] = { total: row.total, week: row.week };
    return Response.json(counts, { headers });
  },
};
