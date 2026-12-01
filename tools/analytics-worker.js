// 訪問記録の中継役 (Cloudflare Workers に貼り付けて使います。手順は analytics-setup.md)
// ブログから届いた訪問を、GitHub の非公開リポジトリの visits/日付.jsonl に1行ずつ追記します。
//
// Worker の「変数とシークレット」に設定する値:
//   GITHUB_TOKEN   (シークレット) 記録用リポジトリだけを読み書きできるトークン
//   GITHUB_REPO    例: ASKR-created/blog-visits
//   ALLOWED_ORIGIN 例: https://askr-created.github.io  (最後の / は付けない)

const MAX_FILE = 900 * 1024; // 1日分の上限。いたずらの大量送信で膨らまないようにする

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'POST') return new Response('Not found', { status: 404 });
    if (request.headers.get('Origin') !== env.ALLOWED_ORIGIN) return new Response('Forbidden', { status: 403 });

    let data;
    try {
      const body = await request.text();
      if (body.length > 1000) return new Response('Too large', { status: 413 });
      data = JSON.parse(body);
    } catch (e) {
      return new Response('Bad request', { status: 400 });
    }

    const ua = request.headers.get('User-Agent') || '';
    if (/bot|crawl|spider|slurp|preview|headless/i.test(ua)) return new Response(null, { status: 204 });

    const ok = (value, pattern) => typeof value === 'string' && pattern.test(value);
    if (!data || !ok(data.v, /^[a-z0-9]{8,32}$/) || !ok(data.p, /^[a-z0-9:_-]{1,40}$/)) {
      return new Response('Bad request', { status: 400 });
    }

    // IPアドレスや User-Agent の全文は保存しない
    const record = {
      t: new Date().toISOString(),
      v: data.v,
      new: data.new === true,
      p: data.p,
      r: ok(data.r, /^[a-z0-9.-]{1,100}$/) ? data.r : '',
      d: /iPad|Tablet/i.test(ua) ? 'tablet' : /Mobi|iPhone|Android/i.test(ua) ? 'mobile' : 'pc',
      b: /Edg\//.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'その他',
      c: ok(request.cf?.country, /^[A-Z0-9]{2}$/) ? request.cf.country : '',
    };

    // 返事は先に返して、書き込みは裏で行う (ブログの表示を待たせない)
    ctx.waitUntil(save(env, record).catch(error => console.error(error.message)));
    return new Response(null, { status: 204 });
  },
};

function github(env, path, options = {}) {
  return fetch(`https://api.github.com/repos/${env.GITHUB_REPO}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'visit-recorder',
    },
  });
}

async function save(env, record) {
  // まちがって公開リポジトリを指定していたら、書き込まない
  const repo = await github(env, '');
  if (!repo.ok) throw new Error(`リポジトリを開けません (${repo.status})`);
  if ((await repo.json()).private !== true) throw new Error('公開リポジトリには記録しません');

  // 日本時間の日付でファイルを分ける
  const day = new Date(Date.parse(record.t) + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const path = `/contents/visits/${day}.jsonl`;

  // 同時に訪問があると書き込みがぶつかるので、少し待ってやり直す
  for (let attempt = 0; attempt < 6; attempt++) {
    const current = await github(env, path);
    let text = '', sha;
    if (current.ok) {
      const file = await current.json();
      if (file.size > MAX_FILE) throw new Error(`${day} の記録が上限に達しました`);
      text = new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\n/g, '')), c => c.charCodeAt(0)));
      sha = file.sha;
    } else if (current.status !== 404) {
      throw new Error(`読み込みに失敗しました (${current.status})`);
    }

    const bytes = new TextEncoder().encode(text + JSON.stringify(record) + '\n');
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);

    const result = await github(env, path, {
      method: 'PUT',
      body: JSON.stringify({ message: `visit ${day}`, content: btoa(binary), sha }),
    });
    if (result.ok) return;
    if (result.status !== 409 && result.status !== 422) throw new Error(`書き込みに失敗しました (${result.status})`);
    await new Promise(done => setTimeout(done, 300 * (attempt + 1) + Math.random() * 500));
  }
  throw new Error('書き込みがぶつかり続けたため、記録できませんでした');
}
