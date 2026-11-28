import json
from collections import defaultdict
from html import escape
from pathlib import Path

root = Path(__file__).resolve().parents[1]
catalog = json.loads((root / 'test-results/site-catalog.json').read_text(encoding='utf-8'))
repository = 'https://github.com/mr-lexus/ACCOvelair'
pages = 'https://mr-lexus.github.io/ACCOvelair/'
tag = 'v0.3.0-beta.1'
download = f'{repository}/releases/download/{tag}/ACC-Ovelair_0.3.0_x64-setup.exe'
clips = ['radar', 'rpm', 'inputs', 'assist', 'map', 'dash-gt', 'builder']


def render(lang):
    t = json.loads((root / f'scripts/site-{lang}.json').read_text(encoding='utf-8'))
    prefix = '../' if lang == 'ru' else './'
    other = 'en' if lang == 'ru' else 'ru'
    sections = defaultdict(list)
    for entry in catalog[lang]:
        sections[entry['category']].append(entry)
    titles = {entry['key']: entry['title'] for entry in catalog[lang]}
    titles['builder'] = t['builder']
    groups = []
    for category, entries in sections.items():
        cards = ''.join(
            f'<li><img src="{prefix}media/{lang}-{entry["key"]}.png" alt="" loading="lazy">'
            f'<div><strong>{escape(entry["title"])}</strong><p>{escape(entry["description"])}</p></div></li>'
            for entry in entries
        )
        groups.append(f'<details><summary>{escape(category)} <span>{len(entries)}</span></summary><ul class="widgets">{cards}</ul></details>')
    videos = ''.join(
        f'<figure><video controls playsinline preload="none" poster="{prefix}media/{key}-poster.png" aria-label="{escape(titles[key])}">'
        f'<source src="{prefix}media/{key}.webm" type="video/webm"></video>'
        f'<figcaption><strong>{escape(titles[key])}</strong> {escape(caption)}</figcaption></figure>'
        for key, caption in zip(clips, t['captions'])
    )
    steps = ''.join(f'<li><h3>{escape(heading)}</h3><p>{escape(body)}</p></li>' for heading, body in t['steps'])
    requirements = ''.join(f'<li>{item}</li>' for item in t['requirements'])
    faq = ''.join(f'<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>' for q, a in t['faq'])
    gallery = ''.join(
        f'<figure><img src="{prefix}media/{lang}-{key}.png" width="1200" height="840" loading="lazy" alt="{escape(t[key])}"><figcaption>{escape(t[key])}</figcaption></figure>'
        for key in ('builder', 'calibration', 'catalog', 'inspector')
    )
    return f'''<!doctype html>
<html lang="{lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>ACC Ovelair · {escape(t['label'])}</title>
  <meta name="description" content="{escape(t['lead'])}">
  <link rel="canonical" href="{pages + ('ru/' if lang == 'ru' else '')}">
  <link rel="alternate" hreflang="en" href="{pages}">
  <link rel="alternate" hreflang="ru" href="{pages}ru/">
  <link rel="icon" href="{prefix}media/mark.png">
  <link rel="stylesheet" href="{prefix}site.css">
</head>
<body>
  <header class="site-head"><div class="wrap">
    <a class="wordmark" href="./"><img src="{prefix}media/mark.png" alt="">ACC Ovelair</a>
    <nav><a href="#start">{t['start']}</a><a href="#widgets">{t['library']}</a><a href="{t['other']}" lang="{other}" hreflang="{other}">{t['language']}</a></nav>
  </div></header>
  <main>
    <div class="hero wrap">
      <div><div class="eyebrow">{t['label']} · {tag}</div><h1>{t['hero']}</h1><p class="lead">{t['lead']}</p>
        <div class="actions"><a class="cta" href="{download}">{t['download']}</a><a href="{repository}/releases/tag/{tag}">{t['release']}</a></div>
        <p class="meta">{t['platform']}</p>
      </div>
      <figure class="hero-shot"><img src="{prefix}media/{lang}-workspace.png" width="1200" height="840" alt="{t['preview']}"><figcaption>{t['preview']}</figcaption></figure>
    </div>
    <section id="start" class="block"><div class="wrap">
      <h2>{t['start']}</h2><ol class="steps">{steps}</ol>
    </div></section>
    <section class="block demos"><div class="wrap">
      <h2>{t['demos']}</h2><p class="copy">{t['democopy']}</p><div class="videos">{videos}</div>
    </div></section>
    <section class="block"><div class="wrap">
      <h2>{t['panels']}</h2><p class="copy">{t['panelcopy']}</p><div class="gallery">{gallery}</div>
    </div></section>
    <section id="widgets" class="block library"><div class="wrap">
      <h2>{t['library']}</h2><p class="copy">{t['librarycopy']}</p>{''.join(groups)}
    </div></section>
    <section class="block"><div class="wrap usage">
      <div><h2>{t['system']}</h2><ul>{requirements}</ul></div>
      <div class="faq"><h2>{t['ontrack']}</h2>{faq}<p><a href="{repository}/issues">{t['issues']}</a></p></div>
    </div></section>
  </main>
  <footer><div class="wrap"><span>{t['footer']}</span><nav>
    <a href="{repository}">GitHub</a><a href="{repository}/blob/main/LICENSE">Apache-2.0</a>
  </nav></div></footer>
</body>
</html>
'''


(root / 'docs/index.html').write_text(render('en'), encoding='utf-8')
(root / 'docs/ru/index.html').write_text(render('ru'), encoding='utf-8')
