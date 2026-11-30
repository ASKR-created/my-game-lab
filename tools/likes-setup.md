# いいねの数を表示する設定手順

## しくみ

ブログ → 中継役 (Cloudflare Workers) → データベース (Cloudflare D1)

- 保存するもの: ゲーム名、ブラウザごとのランダムな番号、押した日時
- 保存しないもの: 名前、IPアドレス
- 「一番人気」は合計が最も多いゲーム、「急上昇」は直近7日間が最も多いゲーム

## 手順

1. <https://dash.cloudflare.com/> でアカウントを作る (無料プランで試せます)
2. 「D1」でデータベースを作る。名前は例えば `blog-likes`
3. データベースの「Console」で次を実行する

```sql
CREATE TABLE likes (game TEXT NOT NULL, voter TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (game, voter));
```

4. 「Workers & Pages」で Worker を作る。名前は例えば `blog-likes`
5. 「Edit code」で中身を `tools/likes-worker.js` に丸ごと置きかえて「Deploy」
6. Worker の「Settings」で次を設定して「Deploy」

| 名前 | 種類 | 値 |
| --- | --- | --- |
| `DB` | D1 database binding | 手順2のデータベース |
| `ALLOWED_ORIGIN` | Text | `https://askr-created.github.io` |
| `GAMES` | Text | `oreno,ice` |

7. Worker の URL を、`index.html` の `const LIKES_API = '';` に入れる
8. 一覧の下の説明文を「いいね！は1つのブラウザにつき1回です。数は全員の合計です。」などに直して公開する

画面の項目名は変わることがあります。

## 注意

- ゲームを増やしたら `GAMES` にも名前を足してください
- ブラウザの記録を消すと、もう一度投票できます。うその投票を完全には防げないため、目安として扱ってください
