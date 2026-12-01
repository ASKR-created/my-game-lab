# 訪問記録の設定手順

## しくみ

ブログ (`js/track.js`) → 中継役 (Cloudflare Workers) → 非公開リポジトリ (`visits/日付.jsonl`) → 管理ページ (`tools/admin.html`)

- 記録するもの: 日時、見たページ、来た場所のサイト名、端末とブラウザの種類、国、ブラウザごとのランダムなID
- 記録しないもの: IPアドレス、名前などの個人情報
- 管理ページ自体は誰でも開けますが、トークンがないと記録は1件も見えません

## 1. 記録用の非公開リポジトリを作る

1. GitHub の右上の「+」→「New repository」
2. 名前は例えば `blog-visits`
3. **Private** を選ぶ
4. 「Add a README file」にチェックを入れて作成する (空のままにしない)

## 2. トークンを2つ作る

GitHub の「Settings」→「Developer settings」→「Personal access tokens」→「Fine-grained tokens」→「Generate new token」

どちらも「Repository access」は **Only select repositories** で `blog-visits` だけを選びます。

| 名前の例 | Repository permissions の Contents | 使う場所 |
| --- | --- | --- |
| visits-write | **Read and write** | Cloudflare の中継役 |
| visits-read | **Read-only** | 管理ページ |

- トークンは作成直後にしか表示されません。パスワード管理ソフトなどに保管してください
- ブログのファイルやこのリポジトリには、絶対に書き込まないでください
- 期限が切れると記録や表示ができなくなります。期限の日をメモしておいてください

## 3. 中継役を作る (Cloudflare)

1. <https://dash.cloudflare.com/> でアカウントを作る (無料プランで足ります)
2. 「Workers & Pages」で Worker を新しく作る (「Hello World」のひな形)。名前は例えば `blog-visits`
3. 「Edit code」を開き、中身を `tools/analytics-worker.js` の内容に丸ごと置きかえて「Deploy」
4. Worker の「Settings」→「Variables and Secrets」に次の3つを追加して「Deploy」

| 名前 | 種類 | 値 |
| --- | --- | --- |
| `GITHUB_TOKEN` | Secret | visits-write のトークン |
| `GITHUB_REPO` | Text | `ASKR-created/blog-visits` |
| `ALLOWED_ORIGIN` | Text | ブログのアドレスの先頭部分。例 `https://askr-created.github.io` (小文字、最後の `/` なし) |

5. Worker の URL (`https://blog-visits.〇〇.workers.dev`) を控える

画面の項目名は変わることがあります。

## 4. ブログにつなぐ

1. `js/track.js` の `const ENDPOINT = '';` に Worker の URL を入れる
2. コミットして GitHub に公開する

## 5. 確認する

1. 公開されたブログを開く
2. 1分ほど待って、`blog-visits` リポジトリに `visits` フォルダができていることを確認する
3. 公開サイトの `tools/admin.html` を開き、`blog-visits` の名前と visits-read のトークンを入力する
4. 自分の訪問を数えたくないときは、管理ページの一番下の「このブラウザで自分がブログを見ても記録しない」にチェックする (公開サイト上の管理ページで行います)

記録されないときは、Cloudflare の Worker の「Logs」でエラーの内容を確認できます。

## 注意

- 訪問1回の表示ごとに、記録用リポジトリに1回コミットされます。個人ブログ向けの作りです
- 同じ瞬間にたくさんの訪問があると、一部が記録されないことがあります
- 公開サイトのアドレスを知っている人は、うその記録を送ることができます。おおよその傾向を見るためのものと考えてください
- 1日の記録は約900KB (数千件) で打ち切ります
