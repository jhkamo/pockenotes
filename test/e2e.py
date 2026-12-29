"""End-to-end test: installs the built extension in Chromium and uses it.
Needs `pip install playwright`. Set CHROMIUM to use a specific browser binary.
"""
import os, re, sys, shutil, tempfile, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent; sys.path.insert(0, str(HERE))
from pages import chatgpt, claude, gemini, shell
EXT = str(HERE.parent / 'extension'); SRC = (HERE / 'torture.md').read_text().strip()
failed = []
def ok(name, cond, info=''):
    print(('PASS ' if cond else 'FAIL ') + name, '' if cond else info)
    if not cond: failed.append(name)
norm = lambda s: re.sub(r'\n+', '\n', s)
profile = tempfile.mkdtemp()
opts = {'executable_path': os.environ['CHROMIUM']} if os.environ.get('CHROMIUM') else {'channel': 'chromium'}
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(profile, headless=True, viewport={'width': 1180, 'height': 860}, args=[f'--disable-extensions-except={EXT}', f'--load-extension={EXT}'], ignore_default_args=['--disable-extensions'], **opts)
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker'); eid = sw.url.split('/')[2]
    a = c.new_page(); errs = []
    a.on('pageerror', lambda e: errs.append(str(e))); a.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); a.on('dialog', lambda d: d.accept())
    a.goto(f'chrome-extension://{eid}/app.html?wide'); a.wait_for_selector('.empty')
    allnodes = lambda: a.evaluate('()=>__pockenotes.db.all()'); docs = lambda: [n for n in allnodes() if n['type'] == 'doc']
    # the renderer turns the sample into HTML with real KaTeX markup, as the sites do
    did = a.evaluate("async(md)=>(await __pockenotes.db.addDoc({md,title:'tmp'})).doc.id", SRC); a.goto(f'chrome-extension://{eid}/app.html?wide#{did}'); a.reload(); a.wait_for_selector('.blk')
    html = a.evaluate("()=>[...document.querySelectorAll('.blk')].map(b=>{const k=b.cloneNode(true);k.querySelector('.pen').remove();return k.innerHTML}).join('')")
    a.evaluate("async(id)=>{await __pockenotes.db.removeRaw(id)}", did); a.evaluate("()=>localStorage.clear()"); a.goto(f'chrome-extension://{eid}/app.html?wide&x'); a.wait_for_selector('.empty')
    ghtml = re.sub(r'(?s)<div class="math">.*?<annotation[^>]*>(.*?)</annotation>.*?</div>\s*(?=<|$)', lambda m: f'<div class="math-block" data-math="{m[1].strip()}">x</div>', '<div class="math"><annotation encoding="x">E = mc^2</annotation></div>') + '<p>inline <span class="math-inline" data-math="\\alpha">a</span></p>'
    def serve(body):
        return lambda r: r.fulfill(body=body, content_type='text/html; charset=utf-8') if r.request.resource_type == 'document' else r.abort()
    for host, body in {'chatgpt.com': chatgpt([('What is non-Markovian decay?\nIn detail', html), ('The second question', '<p>Short answer <strong>two</strong></p>')]), 'claude.ai': claude([('A question for Claude', html)]), 'gemini.google.com': gemini([('A question for Gemini', ghtml)])}.items():
        c.route(f'https://{host}/**', serve(body))

    print('-- saving from pages')
    a.click('#new-folder'); a.wait_for_selector('#tree input'); a.keyboard.type('Cavity QED'); a.keyboard.press('Enter'); a.wait_for_timeout(300)
    pg = c.new_page(); pg.goto('https://chatgpt.com/c/1'); bar = 'pockenotes-button '
    pg.hover('[data-turn-key=k0] [data-markdown-text-style] p >> nth=0'); pg.wait_for_timeout(200); ok('button in English', pg.inner_text(bar + '.save') == 'Pocket it')
    pg.click(bar + '.more'); pg.wait_for_timeout(300); pg.click(bar + '.menu button:has-text("Cavity QED")'); pg.wait_for_timeout(700)
    ok('side panel opens', 'SIDE_PANEL' in sw.evaluate('async()=>(await chrome.runtime.getContexts({})).map(x=>x.contextType)'))
    d = docs()[0]; ok('answer survives unchanged', norm(d['md']) == norm(SRC), d['md']); ok('question and folder kept', d['meta']['question'].startswith('What is non') and d['parent'])
    pg.mouse.move(5, 5); pg.hover('[data-turn-key=k0] [data-markdown-text-style] p >> nth=0'); pg.wait_for_timeout(200)
    pg.click(bar + '.save'); pg.wait_for_timeout(400); ok('no duplicates', len(docs()) == 1)
    pg.hover('[data-turn-key=k1] [data-markdown-text-style]'); pg.wait_for_timeout(200); pg.click(bar + '.save'); pg.wait_for_timeout(400)
    ok('second answer with its own question', any(x['meta']['question'] == 'The second question' and x['md'] == 'Short answer **two**' for x in docs()))
    pg.goto('https://claude.ai/chat/1'); pg.hover('[data-testid=assistant-message] h2 >> nth=0'); pg.wait_for_timeout(200); pg.click(bar + '.save'); pg.wait_for_timeout(500)
    x = [x for x in docs() if x['meta']['source'] == 'Claude']; ok('Claude answer, thinking left out', x and norm(x[0]['md']) == norm(SRC))
    pg.goto('https://gemini.google.com/app/1'); pg.hover('model-response .math-inline'); pg.wait_for_timeout(200); pg.click(bar + '.save'); pg.wait_for_timeout(500)
    x = [x for x in docs() if x['meta']['source'] == 'Gemini']; ok('Gemini answer', x and x[0]['md'] == '$$\nE = mc^2\n$$\n\ninline $\\alpha$' and x[0]['meta']['question'] == 'A question for Gemini', x)

    print('-- boxes and diagrams')
    svg = '<div class=ar><svg width=20 height=20 viewBox="0 0 20 20"><path d="M10 2v14M5 11l5 5 5-5" stroke="currentColor" fill="none"/></svg></div>'
    box = lambda t, s='', c='b': f'<div class="{c}"><div class=t>{t}</div>' + (f'<div class=s>{s}</div>' if s else '') + '</div>'
    figure = ('<style>:root{color-scheme:dark}body{background:#000;color:#eee}.o{border:1px solid oklch(0.4 0 0);background:#1c1c1c;border-radius:20px;padding:16px;display:flex;flex-direction:column;gap:10px;align-items:stretch}.b,.g{border:1px solid #444;border-radius:8px;padding:14px;text-align:center}.g{border-color:transparent;background:rgb(32,38,32)}.t{font-weight:600}.ar{display:flex;justify-content:center}.r{display:flex;gap:12px;align-items:center}.r .b{flex:1}</style>'
      '<p>Before</p><div class=o>' + box('Short bath correlation time', 'The kernel is <strong>narrow</strong>: $5') + svg + box('Markov approximation') + svg + box('Markovian dynamics', 'GKSL evolution', 'g') + '</div><p>After</p>'
      '<div class="o r" style="flex-direction:row">' + box('Left') + svg + box('Right') + '</div><p>Plain text with <code style="border:1px solid #888;border-radius:4px;display:inline-block;padding:20px 40px">code</code></p><div class=o><pre><code class="language-python">x = 1</code></pre></div>')
    c.unroute('https://chatgpt.com/**'); c.route('https://chatgpt.com/**', serve(chatgpt([('Boxes please', figure)]))); pg.goto('https://chatgpt.com/c/9'); pg.hover('[data-markdown-text-style] p >> nth=0'); pg.wait_for_timeout(200)
    if os.environ.get('SHOTS'): pg.screenshot(path=os.environ['SHOTS'] + '/box-page.png')
    pg.click(bar + '.save'); pg.wait_for_timeout(500); d = [x for x in docs() if x['meta']['question'] == 'Boxes please'][0]
    ok('boxes, arrows and colors are kept', d['md'].startswith('Before\n\n> [!box]\n>\n> > [!box|center] Short bath correlation time\n> > The kernel is **narrow**: \\$5\n>\n> ↓\n>\n> > [!box|center] Markov approximation\n>\n> ↓\n>\n> > [!box|center green] Markovian dynamics\n> > GKSL evolution\n\nAfter\n\n> [!box|row]\n>\n> > [!box|center] Left\n>\n> →\n>\n> > [!box|center] Right\n\nPlain text with `code`\n\n```python\nx = 1\n```'), d['md'])
    a.evaluate("(id)=>{location.hash=id}", d['id']); a.reload(); a.wait_for_selector('.callout'); ok('boxes are drawn in the note', a.locator('.callout.box').count() == 7 and a.locator('.callout.green').count() == 1 and a.locator('.arrow').count() == 3 and '[!' not in a.inner_text('.body'), a.inner_html('.body')[:1500])
    if os.environ.get('SHOTS'): a.emulate_media(color_scheme='dark'); a.wait_for_timeout(200); a.screenshot(path=os.environ['SHOTS'] + '/box-note.png'); a.emulate_media(color_scheme='light')
    a.evaluate("(id)=>__pockenotes.db.removeRaw(id)", d['id']); a.evaluate("()=>{location.hash=''}"); c.unroute('https://chatgpt.com/**'); c.route('https://chatgpt.com/**', serve(chatgpt([('What is non-Markovian decay?', html), ('The second question', '<p>Short answer <strong>two</strong></p>')])))

    print('-- reading and editing')
    a.bring_to_front(); a.reload(); a.wait_for_selector('.doc'); a.evaluate("()=>{const r=document.querySelector('.row.folder .name'); if(r.getAttribute('aria-expanded')!=='true') r.click()}"); a.click('.row.doc >> text=non-Markovian'); a.wait_for_timeout(400)
    ok('math renders', a.locator('.tex-error').count() == 0 and a.locator('.body .katex').count() == 7); ok('bold before Korean particles', a.locator('.body strong').first.inner_text() == '메모리 커널(memory kernel)')
    b = a.locator('.blk').nth(1); b.hover(); b.locator('.pen').click(); a.keyboard.type(' more mk')
    for k in ['Tab', 'frac', 'Tab', 'a', 'Tab', 'b', 'Tab']: a.keyboard.press(k) if k == 'Tab' else a.keyboard.type(k)
    a.keyboard.press('Escape'); a.wait_for_timeout(400); ok('edit in place with snippets', any('more $\\frac{a}{b}$' in x['md'] for x in docs()))
    a.fill('#q', 'memory kernel'); a.wait_for_timeout(200); ok('search', a.locator('.hit').count() == 2); a.fill('#q', '')
    a.click('#new-doc'); a.wait_for_selector('.ed textarea'); a.keyboard.type('Shopping list'); a.keyboard.press('Control+Enter'); a.wait_for_timeout(400); ok('new note named after its text', any(x['title'] == 'Shopping list' for x in docs()))

    print('-- languages')
    a.click('#open-settings'); ok('English by default', a.locator('#lang').input_value() == 'en' and a.inner_text('#set-title') == 'Settings')
    pg.goto('https://chatgpt.com/c/1'); pg.hover('[data-turn-key=k1] [data-markdown-text-style]'); pg.wait_for_timeout(200); a.bring_to_front()
    for l, word, btn in [('ko', '설정', '담기'), ('ja', '設定', 'ポケットへ'), ('zh', '设置', '收进口袋')]:
        a.select_option('#lang', l); a.wait_for_timeout(300)
        ok(f'switch to {l}', a.inner_text('#set-title') == word and pg.locator(bar + '.save').text_content() == btn and a.inner_text('#new-doc') != 'New note', (a.inner_text('#set-title'), pg.locator(bar + '.save').text_content()))
    a.reload(); a.wait_for_selector('.doc'); ok('language is remembered', a.inner_text('#open-settings') == '设置')
    a.click('#open-settings'); a.select_option('#lang', 'en'); a.click('#close-settings'); a.wait_for_timeout(200)

    print('-- folder on disk')
    a.evaluate("""()=>{window.H={
      async list(d,p=''){const o={};for await(const [n,h] of d.entries()){if(h.kind=='directory')Object.assign(o,await H.list(h,p+n+'/'));else o[p+n]=await (await h.getFile()).text()}return o},
      async dir(path){let d=await H.root();for(const s of path.split('/').filter(Boolean))d=await d.getDirectoryHandle(s,{create:true});return d},
      async root(){return (await navigator.storage.getDirectory()).getDirectoryHandle('vault',{create:true})},
      async write(p,t){const i=p.lastIndexOf('/');const d=await H.dir(i<0?'':p.slice(0,i));const h=await d.getFileHandle(p.slice(i+1),{create:true});const w=await h.createWritable();await w.write(t);await w.close()},
      async rm(p){const i=p.lastIndexOf('/');await (await H.dir(i<0?'':p.slice(0,i))).removeEntry(p.slice(i+1))}}}""")
    files = lambda: a.evaluate('async()=>H.list(await H.root())'); write = lambda path, text: a.evaluate('async([p,t])=>H.write(p,t)', [path, text])
    sync = lambda: (a.wait_for_timeout(1200), a.evaluate('()=>__pockenotes.runSync()'), a.wait_for_timeout(300)); D = lambda s: [x for x in docs() if x['title'].startswith(s)]
    for x in docs(): a.evaluate('(id)=>__pockenotes.db.removeRaw(id)', x['id'])
    a.evaluate("""async()=>{const {db}=__pockenotes;const f=await db.addFolder('Physics/Optics');
      await db.addDoc({md:'one $x$',title:'First: A/B?',source:'ChatGPT',url:'https://chatgpt.com/c/1',question:'a "quoted"\\nsecond line',folder:f.id});
      await db.addDoc({md:'two',title:'Same',source:'Claude'}); await db.addDoc({md:'three',title:'Same',source:'Gemini'});}""")
    write('.obsidian/app.json', '{}'); write('diary.md', 'do not touch'); a.evaluate('async()=>__pockenotes.useRoot(await H.root())'); a.wait_for_timeout(500)
    P = 'Pockenotes/Physics Optics/First A B.md'; f = files(); ok('in a vault, only our own subfolder', f['diary.md'] == 'do not touch' and P in f and 'Pockenotes/Same.md' in f and 'Pockenotes/Same 2.md' in f and len(docs()) == 3, list(f))
    sync(); ok('stable when nothing changes', files() == f)
    write(P, f[P].replace('one', 'edited outside')); sync(); d = D('First')[0]; ok('outside edit comes in', d['md'] == 'edited outside $x$' and d['meta']['question'] == 'a "quoted"\nsecond line', d)
    a.evaluate("(id)=>__pockenotes.db.patch(id,{md:'edited inside'})", d['id']); sync(); ok('inside edit goes out', files()[P].endswith('edited inside\n'))
    write(P, files()[P].replace('edited inside', 'disk side')); a.evaluate("(id)=>__pockenotes.db.patch(id,{md:'app side'})", d['id']); sync(); f = files(); ok('conflict keeps both', any('app side' in v for v in f.values()) and any('disk side' in v for v in f.values()))
    write('Pockenotes/New/Renamed.md', f['Pockenotes/Same 2.md']); a.evaluate("()=>H.rm('Pockenotes/Same 2.md')"); sync(); ok('outside move is followed', len(D('Renamed')) == 1 and len(docs()) == 4)
    a.evaluate("()=>H.rm('Pockenotes/Same.md')"); sync(); ok('outside deletion goes to the trash', D('Same')[0].get('trashed'))
    write('Pockenotes/old.md', '---\nsource: Claude\nquestion: "예전 질문"\nsaved: 2026-12-28T21:38\ndapji_id: old123\n---\n\n예전 노트\n'); sync(); x = D('old'); ok('notes from version 1.0 are imported', x and x[0]['id'] == 'old123' and x[0]['meta']['question'] == '예전 질문' and x[0]['md'] == '예전 노트', x)
    a.locator('.row', has_text='old').first.hover(); a.locator('.row', has_text='old').locator('.dots').first.click(); a.click('#menu >> text=Delete'); sync(); f = files(); ok('inside deletion moves the file to .trash', 'Pockenotes/old.md' not in f and any('.trash/' in k and 'old' in k for k in f))
    n = len([x for x in docs() if not x.get('trashed')]); a.evaluate("async()=>{const r=await H.root();await r.removeEntry('Pockenotes',{recursive:true});await r.getDirectoryHandle('Pockenotes',{create:true})}"); sync(); ok('an emptied folder never wipes notes', len([x for x in docs() if not x.get('trashed')]) == n and len(files()) >= n)
    a.reload(); a.wait_for_timeout(800); ok('folder is remembered', 'Folder: Pockenotes' in a.inner_text('#disk'), a.inner_text('#disk'))

    print('-- clipboard, selection, safety')
    c.grant_permissions(['clipboard-read', 'clipboard-write']); a.bring_to_front()
    a.evaluate("(t)=>navigator.clipboard.writeText(t)", '## Copied\n\ninline \\(E=mc^2\\) and\n\\[\n a\n= b\n\\]\nfrom $5 to $10\n\n| ket | n |\n|---|---|\n| $|\\psi\\rangle$ | 1 |\n'); a.click('#paste'); a.wait_for_selector('.blk'); a.wait_for_timeout(400)
    ok('paste: all math styles, prices, kets in tables', a.locator('.body .katex').count() == 3 and a.locator('.body td').count() == 2 and 'from $5 to $10' in a.inner_text('.body') and a.locator('.tex-error').count() == 0, a.inner_text('.body'))
    k = len(docs()); a.evaluate("()=>navigator.clipboard.writeText('saved by **shortcut**')"); sw.evaluate("()=>{chrome.commands.onCommand.dispatch('save-clipboard')}"); a.wait_for_timeout(1500); ok('global shortcut', len(docs()) == k + 1)
    a.evaluate("async()=>{const {doc}=await __pockenotes.db.addDoc({md:'<img src=x onerror=alert(1)> [x](javascript:alert(1)) <script>1</script>',title:'xss'});location.hash=doc.id}"); a.reload(); a.wait_for_selector('.blk'); ok('HTML in answers stays text', a.locator('.body img,.body script,.body a').count() == 0)
    s = c.new_page(); s.route('https://example.org/**', serve(shell('<div id=x><p>before <b>bold</b></p><p>formula <span class=katex><span class=katex-mathml><math><semantics><mi>q</mi><annotation encoding="application/x-tex">q^2</annotation></semantics></math></span><span class=katex-html>q2</span></span> after</p></div>'))); s.goto('https://example.org/')
    s.evaluate("()=>{const r=document.createRange();r.setStart(document.querySelector('#x p').firstChild,0);r.setEnd(document.querySelector('.katex-html').firstChild,1);getSelection().addRange(r)}"); r = s.evaluate('(c)=>(0,eval)(c)', (pathlib.Path(EXT) / 'selection.js').read_text()); ok('selection never cuts a formula', r and r['md'] == 'before **bold**\n\nformula $q^2$', r)
    ok('no console errors', not errs, errs); c.close()
shutil.rmtree(profile, ignore_errors=True)
print(f'{len(failed)} failed' if failed else 'all passed'); sys.exit(bool(failed))
