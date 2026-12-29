"""Takes the README screenshots with a real browser window and made-up sample conversations.
Run under a display:  xvfb-run -s "-screen 0 2880x1800x24" python3 docs/screenshots.py   (needs playwright and ImageMagick)
"""
import os, sys, pathlib, shutil, subprocess, tempfile
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent; ROOT = HERE.parent; OUT = HERE / 'images'; EXT = str(ROOT / 'extension')
FINESSE = r'''The **finesse** counts how sharply a cavity selects light. For two mirrors of reflectivity $R$,

$$
\mathcal{F} = \frac{\pi\sqrt{R}}{1-R}, \qquad \nu_{\mathrm{FSR}} = \frac{c}{2L}, \qquad \delta\nu = \frac{\nu_{\mathrm{FSR}}}{\mathcal{F}}
$$

So a longer cavity is narrower even with the same mirrors. For $\mathcal{F} = 10^4$:

| Length $L$ | Free spectral range | Linewidth $\delta\nu$ |
| --- | ---: | ---: |
| 10 cm | 1.5 GHz | 150 kHz |
| 1 m | 150 MHz | 15 kHz |
| 10 m | 15 MHz | 1.5 kHz |
'''
LIFETIME = r'''A photon leaves the cavity after a **lifetime** $\tau$, and the linewidth is its Fourier partner:

$$
\tau = \frac{1}{2\pi\,\delta\nu} = \frac{L\,\mathcal{F}}{\pi c}
$$

A quick check in Python:

```python
from math import pi

c = 299_792_458  # m/s

def lifetime(length, finesse):
    return length * finesse / (pi * c)

print(f"{lifetime(1.0, 1e4) * 1e6:.1f} µs")  # 10.6 µs
```

- A 1 m cavity with $\mathcal{F}=10^4$ stores light for about **10.6 µs**.
- Doubling the length doubles $\tau$.
'''
LONGER = r'''Because the resonance follows the mirror spacing,

$$
\frac{\delta\nu}{\nu} = -\frac{\delta L}{L}
$$

1. The same mirror motion $\delta L$ matters less when $L$ is larger.
2. The linewidth is narrower, so the lock point is sharper.
3. The price is size: a long spacer is harder to isolate from vibration and temperature.
'''
def ask(q, a): return f'<section><div class="q"><div data-user-message-bubble="true"><div class="whitespace-pre-wrap">{q}</div></div></div><div data-chatgpt-search-message-ids="x"><div data-markdown-text-style="assistant-message">{a}</div></div></section>'
def page(kind, turns, css):
    if kind == 'claude': body = ''.join(f'<section><div class="q"><div data-testid="user-message">{q}</div></div><div data-testid="assistant-message"><div class="standard-markdown">{a}</div></div></section>' for q, a in turns)
    elif kind == 'gemini': body = ''.join(f'<section><div class="q"><user-query><div class="query-text">{q}</div></user-query></div><model-response><message-content><div class="markdown">{a}</div></message-content></model-response></section>' for q, a in turns)
    else: body = ''.join(ask(q, a) for q, a in turns)
    return f'''<!doctype html><meta charset=utf8><title>Demo conversation</title><style>{css}
      body{{margin:0;font:16px/1.7 "Inter","Helvetica Neue",Arial,sans-serif;color:#222;background:#fff}} header{{padding:14px 28px;border-bottom:1px solid #e4e4e4;color:#777;font-size:14px}}
      main{{max-width:660px;margin:0 auto;padding:14px 30px 200px}} .q{{display:flex;justify-content:flex-end;margin:26px 0 18px}} .q>*{{background:#f0f0ee;border-radius:16px;padding:9px 16px}} model-response,message-content,user-query{{display:block}}
      table{{border-collapse:collapse}} td,th{{border-bottom:1px solid #ddd;padding:7px 22px 7px 0;text-align:left}} pre{{background:#f6f6f4;padding:14px;border-radius:8px;overflow:auto}} figure{{margin:0}} figcaption{{display:none}}</style><header>Demo conversation</header><main>{body}</main>'''
prof = tempfile.mkdtemp(); exe = os.environ.get('CHROMIUM'); opts = {'executable_path': exe} if exe else {'channel': 'chromium'}
args = [f'--disable-extensions-except={EXT}', f'--load-extension={EXT}']
def convert(*a): subprocess.run(['convert', *map(str, a)], check=True)
with sync_playwright() as p:
    def start(**k):
        c = p.chromium.launch_persistent_context(prof, ignore_default_args=['--disable-extensions', '--enable-automation'], locale='en-US', timezone_id='America/Denver', **opts, **k)
        sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker'); return c, sw.url.split('/')[2]
    # 1. a real window: save from three sites
    c, eid = start(headless=False, no_viewport=True, args=args + ['--force-device-scale-factor=2', '--window-position=0,0', '--window-size=1440,900', '--no-first-run', '--test-type'])
    app = c.new_page(); app.goto(f'chrome-extension://{eid}/app.html?wide'); app.wait_for_selector('.empty')
    app.evaluate('''async()=>{const {db}=__pockenotes; const f=await db.addFolder('Optical cavities'); const k=await db.addFolder('Kyoto trip'); const y=await db.addFolder('Python');
      await db.addDoc({md:'## Three slow days\\n\\n1. Day 1: Fushimi Inari early in the morning\\n2. Day 2: Arashiyama, then the river walk\\n3. Day 3: Nishiki Market and Gion',title:'A slow 3-day plan for Kyoto',source:'Gemini',url:'https://gemini.google.com/app/1',folder:k.id});
      await db.addDoc({md:'Use a virtual environment per project:\\n\\n```bash\\npython3 -m venv .venv\\nsource .venv/bin/activate\\n```',title:'When do I need a virtual environment?',source:'ChatGPT',url:'https://chatgpt.com/c/2',folder:y.id});
      await chrome.storage.local.set({folder:f.id})}''')
    def html(md):
        i = app.evaluate("async(md)=>{const {doc}=await __pockenotes.db.addDoc({md,title:'tmp'});location.hash=doc.id;return doc.id}", md); app.reload(); app.wait_for_selector('.blk')
        h = app.evaluate("()=>[...document.querySelectorAll('.blk')].map(b=>{const k=b.cloneNode(true);k.querySelector('.pen').remove();return k.innerHTML}).join('')"); app.evaluate('(i)=>__pockenotes.db.removeRaw(i)', i); return h
    A, B, C = html(FINESSE), html(LIFETIME), html(LONGER); app.evaluate('()=>localStorage.clear()')
    css = (pathlib.Path(EXT) / 'katex/katex.min.css').read_text().replace('url(fonts/', 'url(https://chatgpt.com/fonts/')
    def serve(body):
        def f(r):
            u = r.request.url
            if '/fonts/' in u: r.fulfill(path=EXT + '/katex/fonts/' + u.split('/')[-1], headers={'Access-Control-Allow-Origin': '*'})
            elif r.request.resource_type == 'document': r.fulfill(body=body, content_type='text/html; charset=utf-8')
            else: r.abort()
        return f
    c.route('https://claude.ai/**', serve(page('claude', [('How long does a photon stay in the cavity?', B)], css))); c.route('https://gemini.google.com/**', serve(page('gemini', [('Why use a longer cavity as a frequency reference?', C)], css)))
    c.route('https://chatgpt.com/**', serve(page('chatgpt', [('How does finesse relate to linewidth?', A), ('And what sets the photon lifetime?', B)], css)))
    bar = 'pockenotes-button '; pg = c.new_page()
    for url, sel in [('https://gemini.google.com/app/1', 'model-response p'), ('https://claude.ai/chat/1', '[data-testid=assistant-message] p')]:
        pg.goto(url); pg.hover(sel + ' >> nth=0'); pg.wait_for_timeout(300); app.evaluate("()=>chrome.storage.local.set({openPanel:false})"); pg.wait_for_timeout(200); pg.click(bar + '.save'); pg.wait_for_timeout(900)
    pg.goto('https://chatgpt.com/c/1'); app.evaluate("()=>chrome.storage.local.set({openPanel:true})"); pg.wait_for_timeout(600)
    pg.hover('[data-markdown-text-style] p >> nth=0'); pg.wait_for_timeout(300); pg.click(bar + '.more'); pg.wait_for_timeout(400); pg.hover(bar + '.menu button:has-text("Optical")'); pg.wait_for_timeout(200)
    r = pg.evaluate("()=>{const r=document.querySelector('section').getBoundingClientRect();return [r.left,r.top,r.width]}"); pg.screenshot(path=str(OUT / 'save-button.png'), clip={'x': r[0] - 20, 'y': 50, 'width': r[2] + 330, 'height': 430})
    pg.click(bar + '.menu button:has-text("Optical")'); pg.wait_for_timeout(1800); pg.mouse.move(400, 300); pg.wait_for_timeout(3000)
    pg.hover('[data-markdown-text-style] p >> nth=0'); pg.wait_for_timeout(500)
    subprocess.run(['import', '-window', 'root', '/tmp/root.png'], check=True); c.close()
    # 2. the notepad itself
    c, eid = start(headless=True, viewport={'width': 1200, 'height': 780}, device_scale_factor=2, args=args)
    a = c.new_page(); a.goto(f'chrome-extension://{eid}/app.html?wide'); a.wait_for_selector('.row')
    a.evaluate('''async()=>{const {db}=__pockenotes,now=Date.now(),H=36e5; const when={'How does finesse':[3,2.9],'How long does':[27,26],'Why use a longer':[74,26.2],'A slow 3-day':[200,120],'When do I need':[300,299]}; // sample times
      for(const n of await db.all())for(const [k,[x,y]] of Object.entries(when))if(n.title.startsWith(k))await db.patch(n.id,{answered:now-x*H,created:now-y*H})}'''); a.reload(); a.wait_for_selector('.row')
    a.evaluate("()=>document.querySelectorAll('.row.folder .name').forEach(b=>b.getAttribute('aria-expanded')!=='true'&&b.click())"); a.wait_for_timeout(200)
    a.evaluate("()=>document.querySelectorAll('.row.folder').forEach(()=>{const b=[...document.querySelectorAll('.row.folder .name')].find(b=>b.getAttribute('aria-expanded')!=='true');b&&b.click()})")
    shot = lambda n, **k: (a.wait_for_timeout(350), a.screenshot(path=str(OUT / n), **k))
    a.click('.row.doc >> text=photon stay'); a.mouse.move(900, 740); shot('notepad.png')
    b = a.locator('.blk').last; b.hover(); b.locator('.pen').click(); a.keyboard.press('Enter'); a.keyboard.type('- The loss per round trip is mk')
    for k in ['Tab', 'frac', 'Tab', '2\\pi', 'Tab', '\\mathcal{F}', 'Tab', 'Tab', '.']: a.keyboard.press(k) if k == 'Tab' else a.keyboard.type(k)
    a.evaluate("()=>document.querySelector('#page').scrollTop=9999"); shot('edit.png', clip={'x': 272, 'y': 230, 'width': 928, 'height': 550}); a.keyboard.press('Escape'); a.wait_for_timeout(300)
    a.select_option('#sort', 'answered'); shot('sort.png', clip={'x': 0, 'y': 0, 'width': 760, 'height': 430}); a.select_option('#sort', 'created')
    a.fill('#q', 'linewidth'); a.wait_for_timeout(200); a.locator('.hit').first.click(); shot('search.png', clip={'x': 0, 'y': 0, 'width': 1200, 'height': 520}); a.fill('#q', '')
    a.evaluate("async()=>{const r=await navigator.storage.getDirectory(); await __pockenotes.useRoot(await r.getDirectoryHandle('My notes',{create:true}))}"); a.wait_for_timeout(4000); a.click('.row.doc >> text=photon stay')
    a.add_style_tag(content='#settings{border-radius:0!important}')
    for l in ['en', 'ko', 'ja', 'zh']:
        a.evaluate('(l)=>chrome.storage.local.set({lang:l})', l); a.wait_for_timeout(400); a.evaluate("()=>document.querySelector('#settings').open||document.querySelector('#open-settings').click()"); a.wait_for_timeout(250); a.locator('#settings').screenshot(path=f'/tmp/lang-{l}.png')
    a.evaluate("()=>chrome.storage.local.set({lang:'en'})"); a.click('#close-settings'); a.mouse.move(900, 740); a.wait_for_timeout(1200); a.emulate_media(color_scheme='dark'); shot('dark.png'); c.close()
convert('/tmp/root.png', '-crop', '2880x1624+0+168', '+repage', '-resize', '1800x', OUT / 'side-by-side.png')  # without the address bar
subprocess.run(['montage', *[f'/tmp/lang-{l}.png' for l in ['en', 'ko', 'ja', 'zh']], '-tile', '2x2', '-geometry', '+24+24', '-gravity', 'north', '-background', '#e9eeec', str(OUT / 'languages.png')], check=True)
for n in ['notepad', 'edit', 'search', 'dark', 'save-button', 'sort']: convert(OUT / f'{n}.png', '-resize', '1800x>', OUT / f'{n}.png')
shutil.rmtree(prof, ignore_errors=True)
