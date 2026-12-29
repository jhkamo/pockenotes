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

    print('-- code blocks without <pre>')
    ART = 'Memory strength\n\n N = 5            N = 20\n\n    ┌───┐             ┌┐\n   /     \\           /  \\\n  /       \\         /    \\\n──────────────   ──────────────\n             Measurement configuration'
    lines = ''.join(f'<span class=ln>{l}</span>' for l in ART.split('\n'))
    card = lambda head, code: f'<div class=card><div class=hd><svg width=16 height=16><path d="M0 0L9 9"/></svg><span>{head}</span><button>Copy</button></div><div class=sc>{code}</div></div>'
    figure = ('<style>body{background:#000;color:#eee}.card{border:1px solid #333;background:#1c1c1c;border-radius:24px;padding:16px}.hd{display:flex}code{font-family:monospace;white-space:pre-wrap}.sc{overflow:auto}.w{white-space:pre}.ln{display:block;min-height:1em}</style>'
      f'<p>A</p>{card("Plain text", f"<code class=w>{ART}</code>")}<p>B with <code>in  line</code> code</p>{card("Plain text", f"<div><code class=w>{lines}</code></div>")}<p>C</p>{card("Python", "<code class=w style=display:block>x = 1</code>")}<p>D</p>')
    c.unroute('https://chatgpt.com/**'); c.route('https://chatgpt.com/**', serve(chatgpt([('Ascii art', figure)]))); pg.goto('https://chatgpt.com/c/11'); pg.hover('[data-markdown-text-style] p >> nth=0'); pg.wait_for_timeout(200); pg.click(bar + '.save'); pg.wait_for_timeout(500)
    d = [x for x in docs() if x['meta']['question'] == 'Ascii art'][0]; F = '```text\n' + ART + '\n```'
    ok('spaces and line breaks survive', d['md'] == f'A\n\n{F}\n\nB with `in line` code\n\n{F}\n\nC\n\n```python\nx = 1\n```\n\nD', d['md'])
    if os.environ.get('SHOTS'): a.evaluate("(id)=>{location.hash=id}", d['id']); a.emulate_media(color_scheme='dark'); a.reload(); a.wait_for_selector('.code'); a.wait_for_timeout(200); a.screenshot(path=os.environ['SHOTS'] + '/ascii.png'); a.emulate_media(color_scheme='light')
    a.evaluate("(id)=>{location.hash='';return __pockenotes.db.removeRaw(id)}", d['id'])

    print('-- time of the answer, and sorting')
    import json as J
    iso = lambda ms: __import__('datetime').datetime.fromtimestamp(ms / 1000, __import__('datetime').timezone.utc).isoformat()
    day = 864e5; now = a.evaluate('()=>Date.now()'); T = lambda n: int(now - n * day)
    def fiber(js): return f"<script>document.querySelectorAll('[data-markdown-text-style]').forEach((e,i)=>{{{js}}})</script>"
    two = chatgpt([('First question here', '<p>Oldest answer of all</p>'), ('Second question here', '<p>A newer answer</p>')])
    tree = fiber(f"const map={{a0:{{id:'a0',message:{{id:'a0',author:{{role:'assistant'}},create_time:{T(9) / 1000}}}}},k0:{{message:{{id:'a0',author:{{role:'user'}},create_time:{T(1) / 1000}}}}}}};e['__reactFiber$q']={{memoizedProps:{{}},return:i?{{memoizedProps:{{entry:{{turn:{{items:[{{type:'user-message',messageId:'k1',sentAtMs:{T(2)}}},{{type:'assistant-message',messageId:'a1',sentAtMs:{T(3)}}}]}}}}}}}}:{{memoizedProps:{{}},memoizedState:{{memoizedState:null,next:{{memoizedState:[{{renderedConversation:{{mapping:map}},renderedTurns:[]}}]}}}}}}}}")
    c.unroute('https://chatgpt.com/**'); c.route('https://chatgpt.com/**', serve(two + tree)); pg.goto('https://chatgpt.com/c/12')
    def pocket(sel): pg.mouse.move(5, 5); pg.hover(sel); pg.wait_for_timeout(200); pg.click(bar + '.save'); pg.wait_for_timeout(900)
    pocket('[data-turn-key=k1] [data-markdown-text-style] p'); pocket('[data-turn-key=k0] [data-markdown-text-style] p')
    by = lambda s: [x for x in docs() if x['md'].startswith(s)][0]
    ok('ChatGPT answer times, both page forms', abs((by('Oldest')['answered'] or 0) - T(9)) < 5 and by('A newer')['answered'] == T(3), (by('Oldest')['answered'], by('A newer')['answered'], T(9), T(3)))
    chat = {'chat_messages': [{'sender': 'human', 'created_at': iso(T(1)), 'content': [{'type': 'text', 'text': 'From Claude, with x'}]}, {'sender': 'assistant', 'created_at': iso(T(8)), 'content': [{'type': 'text', 'text': 'Another reply'}]}, {'sender': 'assistant', 'created_at': iso(T(6)), 'content': [{'type': 'thinking', 'thinking': 'x'}, {'type': 'text', 'text': '**From Claude**, with $x^2$ and more'}]}]}
    c.unroute('https://claude.ai/**'); c.route('https://claude.ai/**', serve(claude([('Hello there Claude', '<p><strong>From Claude</strong>, with <span class=katex><span class=katex-mathml><math><semantics><mi>x</mi><annotation encoding="application/x-tex">x^2</annotation></semantics></math></span></span> and more</p>')])))
    c.route('https://claude.ai/api/organizations', lambda r: r.fulfill(body=J.dumps([{'uuid': 'o1', 'capabilities': ['chat']}]), content_type='application/json')); c.route('https://claude.ai/api/organizations/o1/**', lambda r: r.fulfill(body=J.dumps(chat), content_type='application/json'))
    pg.goto('https://claude.ai/chat/11111111-2222-3333-4444-555555555555'); pocket('[data-testid=assistant-message] .standard-markdown strong'); ok('Claude answer time', abs((by('**From')['answered'] or 0) - T(6)) < 1000, by('**From'))
    c.unroute('https://gemini.google.com/**'); c.route('https://gemini.google.com/**', serve(gemini([('Old one for Gemini', '<p>Was already here</p>')])))
    pg.goto('https://gemini.google.com/app/2'); pocket('model-response p'); ok('unknown stays unknown', by('Was already')['answered'] is None)
    pg.evaluate("()=>{const m=document.querySelector('.turn').cloneNode(true);m.querySelector('.markdown-main-panel').innerHTML='<p>Live </p>';document.body.append(m);let i=0;window.h=setInterval(()=>{if(i++>6)clearInterval(window.h);else m.querySelector('.markdown-main-panel p').append('word ')},700)}"); pg.wait_for_timeout(6000); pocket('.turn:last-of-type model-response p'); x = by('Live'); ok('an answer written while watching gets its time', x['answered'] and 0 < x['created'] - x['answered'] < 9000, x)
    a.bring_to_front(); a.reload(); a.wait_for_selector('.row.doc'); mine = ['Oldest', 'A newer', '**From', 'Was already', 'Live']; ids = {by(m)['id']: m for m in mine}
    order = lambda: [ids[i] for i in a.evaluate("()=>[...document.querySelectorAll('.row.doc')].map(r=>r.dataset.id)") if i in ids]
    ok('sorted by time added', order() == ['Live', 'Was already', '**From', 'Oldest', 'A newer'] and a.inner_text('#dir') == 'Newest first', order())
    a.select_option('#sort', 'answered'); ok('sorted by time answered', order() == ['Live', 'Was already', 'A newer', '**From', 'Oldest'] or order() == ['Was already', 'Live', 'A newer', '**From', 'Oldest'], order())
    a.click('#dir'); ok('oldest first', order()[:3] == ['Oldest', '**From', 'A newer'] and a.inner_text('#dir') == 'Oldest first', order())
    row = lambda m: a.inner_text(f'.row[data-id="{by(m)["id"]}"] .sub'); ok('rows show the time in use', 'Added' in row('Was already') and 'Added' not in row('Oldest') and row('Oldest').startswith('ChatGPT · '), (row('Was already'), row('Oldest')))
    if os.environ.get('SHOTS'): a.click(f'.row[data-id="{by("Oldest")["id"]}"] .name'); a.wait_for_timeout(300); a.screenshot(path=os.environ['SHOTS'] + '/sort.png')
    a.reload(); a.wait_for_selector('.row.doc'); ok('the choice is remembered', order()[0] == 'Oldest'); a.click(f'.row[data-id="{by("Oldest")["id"]}"] .name'); a.wait_for_timeout(200); ok('both times in the note', re.search(r'Answered .+Added ', a.inner_text('.info').replace('\n', ' ')), a.inner_text('.info'))
    a.evaluate("(id)=>__pockenotes.db.patch(id,{answered:null})", by('A newer')['id']); pg.goto('https://chatgpt.com/c/12'); pocket('[data-turn-key=k1] [data-markdown-text-style] p'); ok('saving again fills in a missing time', by('A newer')['answered'] == T(3))
    ser = a.evaluate("async(id)=>{const r=await (await navigator.storage.getDirectory()).getDirectoryHandle('t',{create:true});await __pockenotes.useRoot(r);const o=[];const go=async d=>{for await(const h of d.values())h.kind==='file'?o.push(await (await h.getFile()).text()):await go(h)};await go(r);return o.find(x=>x.includes(id))}", by('Oldest')['id']); a.wait_for_timeout(1500); a.click('#disk'); a.click('#menu >> text=Disconnect'); a.wait_for_timeout(500); ok('both times in the file', re.search(r'\nanswered: \d{4}-\d\d-\d\dT\d\d:\d\d\nsaved: ', ser), ser)
    a.evaluate("async(ids)=>{for(const i of ids)await __pockenotes.db.removeRaw(i);localStorage.removeItem('sort');localStorage.removeItem('sort-back')}", list(ids)); a.reload(); a.wait_for_timeout(300)

    print('-- sources and pictures')
    from urllib.parse import quote
    SVG = '<svg fill="currentColor" style="color:rgb(237, 237, 237)" viewBox="0 0 340 150" width="100%" xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script><rect x="275" y="18" width="12" height="114" rx="2" fill="#94a3b8"/><circle cx="75" cy="75" r="14" fill="#111a22" stroke="#5b7fb8" stroke-width="2"/><path d="M95 55 Q105 40 115 55 T135 55 T155 55 T175 55 T195 55 H265" stroke="#64748b" stroke-width="2" fill="none"/><path d="M265 92 Q255 77 245 92 T225 92 T205 92 T185 92 T165 92 H97" stroke="#cf7f2b" stroke-width="2" fill="none"/><text x="160" y="34" font-size="11" text-anchor="middle">Emission</text><text x="180" y="116" font-size="11" text-anchor="middle" fill="#cf7f2b">Delayed feedback</text><text x="75" y="112" font-size="11" text-anchor="middle">Atom</text></svg>'
    DATA = 'data:image/svg+xml;charset=utf-8,' + quote(SVG, safe='')
    PNG = __import__('base64').b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
    icon = '<img src="https://www.google.com/s2/favicons?domain=x&sz=32" width="32" height="32" style="width:16px;height:16px">'
    rich = ('<style>body{background:#000;color:#eee}.chip{display:inline-flex;gap:4px;background:#333;border-radius:12px;padding:2px 8px}.pic{color:#eee}.k{stroke:red}</style>'
      f'<p>Three papers.<span class="ms-1"><a id=c1 class=chip data-testid="chatgpt-citation" href="https://eg.bucknell.edu/a.pdf?utm_source=chatgpt.com">{icon}<span>eg.bucknell.edu+2</span></a></span></p>'
      f'<p>One paper.<span><a id=c2 class=chip data-testid="chatgpt-citation" href="https://arxiv.org/abs/1?utm_source=chatgpt.com"><i class=dv>{icon}</i><i class=dv>arxiv.org</i></a></span> And on.</p>'
      f'<p>Hidden.<a class=chip data-testid="chatgpt-citation" href="https://nature.com/z"><i class=dv>nature.com+1</i></a></p>'
      f'<p>The meaning is clear.</p><div><img src="{DATA}" style="width:100%"></div>'
      '<div><svg id=live class=pic width=200 height=100 viewBox="0 0 200 100"><path class=k d="M0 0L200 100"/><text x=20 y=50>Mirror</text></svg></div>'
      '<p><img alt="photo" src="https://chatgpt.com/img.png" width=200 height=100></p>'
      "<script>document.querySelectorAll('.dv').forEach(i=>{const d=document.createElement('div');d.append(...i.childNodes);i.replaceWith(d)});/* as React nests it */const f=(id,sources)=>{document.getElementById(id)['__reactFiber$x']={memoizedProps:{},return:{memoizedProps:{sources},return:null}}};"
      "f('c1',[{label:'Bucknell',title:'Decay (exact) \"model\"',url:'https://eg.bucknell.edu/a.pdf?utm_source=chatgpt.com'},{label:'Phys. Rev. Lett.',title:'B',url:'https://journals.aps.org/b'},{label:'arXiv',title:'C',url:'https://arxiv.org/abs/3'},{label:'bad',url:'javascript:alert(1)'}]);f('c2',[{label:'arXiv',title:'One',url:'https://arxiv.org/abs/1'}])</script>")
    page = chatgpt([('Q', rich)]).replace('<div class="whitespace-pre-wrap">Q</div>', '<p>A question with a file</p>')
    def rserve(r): r.fulfill(body=PNG, content_type='image/png') if 'img.png' in r.request.url else serve(page)(r)
    c.unroute('https://chatgpt.com/**'); c.route('https://chatgpt.com/**', rserve); pg.goto('https://chatgpt.com/c/10')
    pg.hover('[data-markdown-text-style] p >> nth=3'); pg.wait_for_timeout(200)
    if os.environ.get('SHOTS'): pg.screenshot(path=os.environ['SHOTS'] + '/rich-page.png')
    pg.click(bar + '.save'); pg.wait_for_timeout(900); d = [x for x in docs() if x['meta']['url'].endswith('/c/10')][0]; md = d['md']
    ok('every source behind a chip becomes a link', md.startswith('Three papers. ([Bucknell](https://eg.bucknell.edu/a.pdf "Decay (exact) ’model’"), [Phys. Rev. Lett.](https://journals.aps.org/b "B"), [arXiv](https://arxiv.org/abs/3 "C"))\n\nOne paper. ([arXiv](https://arxiv.org/abs/1 "One")) And on.\n\nHidden. ([nature.com](https://nature.com/z))\n\nThe meaning'), md)
    pics = re.findall(r'!\[([^\]]*)\]\(pocket:\w+\.(\w+)\)', md); ok('drawings and photos are stored', pics == [('Emission, Delayed feedback, Atom', 'svg'), ('Mirror', 'svg'), ('photo', 'png')] and 'data:' not in md and 'http' not in md.split('clear.')[1], md)
    ok('question found without its usual markup', d['meta']['question'] == 'A question with a file', d['meta'])
    svgs = a.evaluate("async()=>{const o=[];for(const i of await __pockenotes.db.assetIds())o.push((await __pockenotes.db.getAsset(i)).text||'');return o}"); ok('drawings keep their colors and lose scripts', any('rgb(255, 0, 0)' in t for t in svgs) and not any('<script' in t or 'onload' in t for t in svgs))
    n = len(docs()); a.evaluate("async([id])=>{const {db}=__pockenotes;const d=await db.get(id);const md='Three papers. ![](x)eg\\n\\n'+d.md.slice(d.md.indexOf('One paper'));await db.patch(id,{md,key:db.hash('ChatGPT\\n'+md),mid:'a0'})}", [d['id']])
    pg.mouse.move(5, 5); pg.hover('[data-markdown-text-style] p >> nth=3'); pg.wait_for_timeout(200); pg.click(bar + '.save'); pg.wait_for_timeout(900); ok('saving again refreshes the note', len(docs()) == n and [x for x in docs() if x['id'] == d['id']][0]['md'] == md, docs())
    ok('says when some links stayed hidden', '1 source' in pg.locator(bar + '.toast').text_content())
    a.evaluate("async(id)=>__pockenotes.db.patch(id,{md:'My own edit'})", d['id']); pg.mouse.move(5, 5); pg.hover('[data-markdown-text-style] p >> nth=3'); pg.wait_for_timeout(200); pg.click(bar + '.save'); pg.wait_for_timeout(900); ok('an edited note is never replaced', len(docs()) == n and any(x['md'] == 'My own edit' for x in docs())); a.evaluate("async([id,md])=>__pockenotes.db.patch(id,{md})", [d['id'], md])
    old = a.evaluate("async(md)=>{const {db}=__pockenotes;const id='brokennote';await db.putRaw({id,type:'doc',parent:null,title:'Broken before 1.2',md,meta:{source:'ChatGPT',url:'',question:''},key:db.hash('ChatGPT\\n'+md),created:Date.now(),updated:Date.now()});location.hash=id;return id}", f'Clear.\n\n![]({DATA})\n\nEnd'); a.reload(); a.wait_for_selector('.body .pic'); a.wait_for_timeout(300)
    ok('notes saved broken are repaired', [x for x in docs() if x['id'] == old][0]['md'].startswith('Clear.\n\n![Emission, Delayed feedback, Atom](pocket:') and a.evaluate("()=>{const i=document.querySelector('.pic');return i.naturalWidth>0&&i.classList.contains('on-dark')}"))
    if os.environ.get('SHOTS'):
        i = [x['id'] for x in docs() if x['md'] == md][0]; a.evaluate("(id)=>{location.hash=id}", i)
        for s in ['dark', 'light']: a.emulate_media(color_scheme=s); a.reload(); a.wait_for_selector('.pic'); a.wait_for_timeout(300); a.screenshot(path=os.environ['SHOTS'] + f'/rich-{s}.png')
    a.evaluate("async()=>{for(const n of await __pockenotes.db.all())if(n.meta?.url?.endsWith('/c/10')||n.id==='brokennote')await __pockenotes.db.removeRaw(n.id);location.hash=''}"); c.unroute('https://chatgpt.com/**'); c.route('https://chatgpt.com/**', serve(chatgpt([('What is non-Markovian decay?', html), ('The second question', '<p>Short answer <strong>two</strong></p>')])))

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
    a.evaluate("async(md)=>{const {db}=__pockenotes;const f=(await db.all()).find(n=>n.type==='folder'&&n.title==='Physics/Optics');await db.addDoc({md,title:'With picture',folder:f.id})}", f'![]({DATA})'); sync(); f = files(); k = [x for x in f if x.startswith('Pockenotes/_files/')]
    ok('pictures become files next to the notes', len(k) >= 1 and '![Emission, Delayed feedback, Atom](../_files/' in f['Pockenotes/Physics Optics/With picture.md'] and any('background:#171b1a' in f[x] for x in k), (k, f.get('Pockenotes/Physics Optics/With picture.md')))
    before = files(); sync(); ok('and stay put', files() == before)
    a.evaluate("async()=>{const {db}=__pockenotes;for(const i of await db.assetIds())await db.removeAsset(i);for(const n of await db.all())if(n.title==='With picture')await db.removeRaw(n.id)}"); sync(); x = D('With picture'); ok('a folder brings its pictures back', x and 'pocket:' in x[0]['md'] and len(a.evaluate('()=>__pockenotes.db.assetIds()')) >= 1, x)
    n = len([x for x in docs() if not x.get('trashed')]); a.evaluate("async()=>{const r=await H.root();await r.removeEntry('Pockenotes',{recursive:true});await r.getDirectoryHandle('Pockenotes',{create:true})}"); sync(); ok('an emptied folder never wipes notes', len([x for x in docs() if not x.get('trashed')]) == n and len(files()) >= n)
    n = sorted(x['title'] for x in docs() if not x.get('trashed')); f = files(); a.click('#disk'); a.click('#menu >> text=Disconnect'); a.wait_for_timeout(500); a.evaluate("async()=>{const r=await navigator.storage.getDirectory();await __pockenotes.useRoot(await r.getDirectoryHandle('vault'))}"); sync()
    ok('connecting the same folder again makes no doubles', sorted(x['title'] for x in docs() if not x.get('trashed')) == n and set(files()) == set(f), (n, sorted(x['title'] for x in docs()), set(files()) ^ set(f)))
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
