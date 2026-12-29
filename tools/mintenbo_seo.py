"""Generate static article pages from MintenboOnline's index.html (Python 3.10+)."""
import csv
import datetime as dt
import io
import html
import json
import re
from pathlib import Path
from urllib.parse import urljoin

BASE = 'https://askr-created.github.io/my-game-lab/'
esc = html.escape
LABELS = {'diary': '日記', 'blender': 'Blender', 'game': 'ゲーム制作'}

def plain(fragment):
    return ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', fragment)).split())

def relative(fragment):
    # Only rewrite HTML attributes. Leave script code, fragment-based SVG filters and CSS alone.
    def fix(m):
        url = m[3]
        if re.match(r'^(?:[a-zA-Z][\w+.-]*:|/)', url):
            return m[0]
        return m[1] + m[2] + ('../index.html' if url.startswith('#') else '../') + url + m[2]
    return re.sub(r'''(\s(?:src|href|poster)=)(["'])([^"']+)\2''', fix, fragment)

def meta(title, desc, url, site, post=None):
    kind = 'article' if post else 'website'
    obj = {'@context':'https://schema.org', '@type':'BlogPosting' if post else 'WebSite',
           'url':url, 'description':desc, 'inLanguage':'ja'}
    if post:
        obj.update(headline=post['title'],datePublished=post['date'],mainEntityOfPage=url,
                   isPartOf={'@type':'Blog','name':site,'url':BASE})
    else:
        obj['name'] = site
    tags = [f'<title>{esc(title)}</title>', f'<meta name="description" content="{esc(desc)}">',
            f'<link rel="canonical" href="{url}">']
    for k,v in [('type',kind),('url',url),('title',title),('description',desc),('site_name',site),('locale','ja_JP')]:
        tags.append(f'<meta property="og:{k}" content="{esc(v)}">')
    if post and post['image']:
        tags.append(f'<meta property="og:image" content="{esc(post["image"])}">')
        obj['image'] = post['image']
    data = json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    tags.append(f'<script type="application/ld+json">{data}</script>')
    return '<!-- SEO:start -->\n  '+'\n  '.join(tags)+'\n  <!-- SEO:end -->'

def generate(s):
    site = plain(re.search(r'<h1\b[^>]*>(.*?)</h1>',s,re.S)[1])
    desc = 'ブラウザで遊べる「俺の厨房」「くるくるアイス店 3D」と、Windows体験版「NEON OVERDRIVE（夜間疾走）」を公開。Blenderを使ったゲーム制作の記録や、懐かしいゲームの思い出も綴ります。'
    head = meta(site+'｜自作ゲーム・Blender制作ブログ',desc,BASE,site)
    if '<!-- SEO:start -->' not in s:
        s = re.sub(r'<meta name="description"[^>]*>', '',s,count=1)
        s = re.sub(r'<title>.*?</title>',lambda m:head,s,count=1)
    else:
        s = re.sub('<!-- SEO:start -->.*?<!-- SEO:end -->',lambda m:head,s,count=1,flags=re.S)
    blog = s[s.index('<section id="blog"'):s.index('</section>',s.index('<section id="blog"'))]
    articles = list(re.finditer(r'<article\b[^>]*>.*?</article>',blog,re.S))
    if not articles: raise ValueError('制作記事の構造を確認してください')
    posts, counts = [], {}
    for m in reversed(articles):
        raw = m[0]
        date = dt.datetime.strptime(plain(re.search(r'<p class="meta">(.*?)</p>',raw,re.S)[1]),'%Y年%m月%d日').date()
        day = date.strftime('%Y%m%d')
        counts[day] = counts.get(day,0)+1
        slug = day+'-'+str(counts[day])
        title = plain(re.search(r'<h3>(.*?)</h3>',raw,re.S)[1])
        body = raw.split('</h3>',1)[1].rsplit('</article>',1)[0].strip()
        summary = plain(body)
        if len(summary)>120: summary=summary[:119]+'…'
        if slug=='20261226-1' and 'クラッシュ・バンディクー' in summary+body:
            summary='初代『クラッシュ・バンディクー』のダイヤを全部集めた思い出。クリアしたステージに戻ると新しい道が開く楽しさと、自分でも作ってみたいゲームについて書きました。'
        series = re.search(r'data-series="([^"]+)"',raw)
        img = re.search(r'<img\b[^>]*\bsrc="((?:img/|https://)[^"]+)"',body)
        posts.insert(0,dict(slug=slug,path='blog/'+slug+'.html',title=title,date=date.isoformat(),
                            body=body,series=series[1] if series else '',desc=summary or title,
                            image=urljoin(BASE,html.unescape(img[1])) if img else ''))
    # Keep links in the raw HTML too. The original #post- URLs still work.
    for m,p in zip(reversed(articles),reversed(posts)):
        raw = re.sub(r'<h3>.*?</h3>',lambda _:f'<h3><a href="{p["path"]}">{esc(p["title"])}</a></h3>',m[0],count=1,flags=re.S)
        blog=blog[:m.start()]+raw+blog[m.end():]
    start=s.index('<section id="blog"')
    s=s[:start]+blog+s[s.index('</section>',start):]
    # Articles without a generated link retain the original in-page fallback.
    s=s.replace("a.href = '#' + post.id;", "a.href = post.url || '#' + post.id;")
    s=s.replace('posts.unshift({ id:', '''posts.unshift({ url: head.querySelector('a[href^="blog/"]')?.getAttribute('href'), id:''')
    offset=s.index('<article',s.index('<h2>最新の記事</h2>'))
    latest=s[offset:s.index('</article>',offset)]
    if plain(re.search('<h3>(.*?)</h3>',latest,re.S)[1])==posts[0]['title']:
        latest=re.sub('<h3>.*?</h3>',lambda _:f'<h3><a href="{posts[0]["path"]}">{esc(posts[0]["title"])}</a></h3>',latest,count=1,flags=re.S)
        s=s[:offset]+latest+s[s.index('</article>',offset):]
    # Public titles only. Prefix text so spreadsheet imports preserve numeric and formula-like titles.
    feed = io.StringIO(newline='')
    writer = csv.writer(feed, lineterminator='\n')
    for post in posts:
        writer.writerow(['post-'+post['slug'], 'title:'+post['title']])
    files={'index.html':s, 'blog/posts.csv':feed.getvalue()}
    pre=s[:s.index('<main>')].replace(head,'<!-- POSTMETA -->')
    tail=s[s.index('</main>'):]
    tail=tail[:tail.index('<dialog id="share"')]+tail[tail.index('<script>',tail.index('</dialog>',tail.index('<dialog id="viewer"'))):]
    tail=tail[:tail.index('    // 記事のシリーズ分け')]+tail[tail.index('  </script>',tail.index('    // 記事のシリーズ分け')):]
    tail=tail.replace("$('history').append(p);","$('history')?.append(p);")
    tail=re.sub(r'<script src="js/(?:share|marmot|manual-link)\.js"></script>','',tail)
    pre=relative(pre)
    tail=relative(tail)
    for i,p in enumerate(posts):
        link=BASE+p['path']
        header=pre.replace('<!-- POSTMETA -->',meta(p['title']+'｜'+site,p['desc'],link,site,p))
        d=dt.date.fromisoformat(p['date'])
        cat=p['series']
        badge=f'<span class="series-label" data-series="{esc(cat)}">{LABELS[cat]}</span>' if cat in LABELS else ''
        links=[]
        for pos,label,cls in [(i+1,'≪ 前の記事: ',''),(i-1,'次の記事: ','newer')]:
            if 0<=pos<len(posts):
                other=posts[pos]
                links.append(f'<a class="{cls}" href="{other["slug"]}.html">{label}{esc(other["title"])}{" ≫" if cls else ""}</a>')
        nav='<div class="post-nav">'+''.join(links)+'</div>' if links else ''
        files[p['path']]=header+f'''<main>
      <section class="box post-page">
        <h2>制作記事</h2>
        <article data-series="{esc(cat)}">
          <p class="meta"><time datetime="{d}">{d.year}年{d.month}月{d.day}日</time>{badge}</p>
          <h3>{esc(p["title"])}</h3>
          {relative(p["body"])}
        </article>
        {nav}
        <a class="back" href="../index.html#blog">≪ 記事一覧へもどる</a>
      </section>
    '''+tail
    urls=['']+[p['path'] for p in posts]+['games/neon-overdrive/','games/oreno-chuubou/manual.html','games/ice-cream/manual.html']
    files['sitemap.xml']='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(f'  <url><loc>{BASE}{path}</loc></url>\n' for path in urls)+'</urlset>\n'
    return {k:v.encode('utf8') for k,v in files.items()}

if __name__=='__main__':
    root=Path.cwd()
    for name,data in generate((root/'index.html').read_text('utf8')).items():
        dest=root/name
        dest.parent.mkdir(parents=True,exist_ok=True)
        if not dest.exists() or dest.read_bytes()!=data: dest.write_bytes(data)
