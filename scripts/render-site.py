import json
from html import escape
from pathlib import Path

root = Path(__file__).resolve().parents[1]
catalog = json.loads((root / 'test-results/site-catalog.json').read_text(encoding='utf-8'))
repository = 'https://github.com/mr-lexus/ACCOvelair'
pages = 'https://mr-lexus.github.io/ACCOvelair/'
tag = 'v0.4.1-beta.1'
installer_version = tag.removeprefix('v').split('-', 1)[0]
download = f'{repository}/releases/download/{tag}/ACC-Ovelair_{installer_version}_x64-setup.exe'
first_widgets = ('dash-formula', 'dash-analog', 'dash-gt-elite', 'dash-lcd')


def render(lang):
    t = json.loads((root / f'scripts/site-{lang}.json').read_text(encoding='utf-8'))
    prefix = '../' if lang == 'ru' else './'
    other = 'en' if lang == 'ru' else 'ru'
    categories = dict.fromkeys((entry['category'], entry['categoryName']) for entry in catalog[lang])
    filter_options = ''.join(
        f'<option value="{escape(category)}">{escape(name)}</option>'
        for category, name in categories
    )
    cards = []
    priority = {key: rank for rank, key in enumerate(first_widgets)}
    for entry in sorted(catalog[lang], key=lambda widget: priority.get(widget['key'], len(priority))):
        stem = f'media/widgets/{lang}-{entry["key"]}'
        for extension in ('mp4', 'jpg'):
            if not (root / 'docs' / f'{stem}.{extension}').is_file():
                raise FileNotFoundError(f'{stem}.{extension}')
        title = escape(entry['title'])
        cards.append(
            f'<li class="widget" data-key="{entry["key"]}" data-category="{escape(entry["category"])}">\n'
            f'  <button class="widget-visual" type="button" disabled aria-pressed="false" aria-label="{escape(t["animate"])} · {title}">\n'
            f'    <img src="{prefix}{stem}.jpg" width="400" height="232" alt="" loading="lazy" decoding="async">\n'
            f'    <video data-src="{prefix}{stem}.mp4" width="400" height="232" muted loop playsinline preload="none" aria-hidden="true"></video>\n'
            f'    <span class="preview-icon" aria-hidden="true"></span>\n'
            f'  </button>\n'
            f'  <div class="widget-text"><h3>{title}</h3><p>{escape(entry["description"])}</p></div>\n'
            f'</li>'
        )
    steps = ''.join(f'<li><h3>{escape(heading)}</h3><p>{escape(body)}</p></li>' for heading, body in t['steps'])
    faq = ''.join(f'<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>' for q, a in t['faq'])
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
  <script type="module" src="{prefix}catalog.js"></script>
</head>
<body>
  <header class="site-head"><div class="wrap">
    <a class="wordmark" href="./"><img src="{prefix}media/mark.png" width="32" height="32" alt="">ACC Ovelair</a>
    <nav aria-label="{t['nav']}">
      <a href="#widgets">{t['library']}</a><a href="#start">{t['help']}</a>
      <a class="language" href="{t['other']}" lang="{other}" hreflang="{other}">{t['language']}</a>
    </nav>
  </div></header>
  <main>
    <div class="hero wrap">
      <div class="hero-copy">
        <h1>ACC Ovelair</h1><p>{t['lead']}</p>
        <a class="download" href="{download}">{t['download']} <span aria-hidden="true">↓</span></a>
        <p class="platform">x64 · <a href="{repository}/releases/tag/{tag}">{tag.removeprefix('v')}</a></p>
      </div>
      <img class="hero-shot" src="{prefix}media/{lang}-workspace.jpg" width="1120" height="750" alt="{t['preview']}" fetchpriority="high">
    </div>
    <section id="widgets" class="catalog-section" aria-labelledby="catalog-heading"><div class="wrap">
      <div class="catalog-head">
        <h2 id="catalog-heading">{t['library']}</h2>
        <div class="filters" hidden>
          <label><span class="sr-only">{t['search']}</span><input type="search" id="widget-search" placeholder="{t['search']}" autocomplete="off" aria-controls="widget-list"></label>
          <label><span class="sr-only">{t['category']}</span><select id="widget-category" aria-controls="widget-list"><option value="">{t['all']}</option>{filter_options}</select></label>
          <button class="reset" type="button" id="reset-filters" disabled>{t['reset']}</button>
          <output id="widget-count" aria-live="polite" for="widget-search widget-category">{len(cards)}</output>
        </div>
      </div>
      <p id="empty-results" hidden>{t['empty']}</p>
      <ul id="widget-list" class="widget-list">{chr(10).join(cards)}</ul>
    </div></section>
    <section id="start" class="help-section"><div class="wrap help-grid">
      <div><h2>{t['start']}</h2><ol class="steps">{steps}</ol></div>
      <div class="faq"><h2>{t['faqTitle']}</h2>{faq}
        <p><a href="{repository}/issues">{t['issues']}</a></p>
      </div>
    </div></section>
  </main>
  <footer><div class="wrap"><span>ACC Ovelair</span><nav aria-label="{t['project']}">
    <a href="{repository}">GitHub</a><a href="{repository}/blob/main/LICENSE">Apache-2.0</a>
  </nav></div></footer>
</body>
</html>
'''


for language, path in [('en', 'docs/index.html'), ('ru', 'docs/ru/index.html')]:
    (root / path).write_text(render(language), encoding='utf-8')
