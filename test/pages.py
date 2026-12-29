"""Stand-in pages that repeat the element structure of each site (no content or styling of the sites themselves)."""
STYLE = '<style>body{margin:0;font:15px sans-serif}[data-turn-key],[data-index],.turn{max-width:680px;margin:0 auto}.katex-html{display:none}</style>'

def shell(body, title='demo'):
    return f'<!doctype html><meta charset=utf8><title>{title}</title>{STYLE}{body}'

def chatgpt(turns):
    out = ''
    for i, (q, a) in enumerate(turns):
        out += f'''<div data-turn-key="k{i}"><div data-chatgpt-search-message-ids="k{i}"><div data-user-message-bubble="true"><div class="whitespace-pre-wrap">{q}</div></div></div>
        <div data-chatgpt-search-message-ids="a{i} a{i}"><h4 class="sr-only" data-conversation-role="assistant">said:</h4><div data-markdown-text-style="assistant-message">{a}</div></div></div>'''
    return shell('<main>' + out + '</main>')

def claude(turns):
    out = ''
    for i, (q, a) in enumerate(turns):
        out += f'''<div data-index="{i}"><div data-testid="user-message"><p class="whitespace-pre-wrap">{q}</p></div></div>
        <div data-index="{i}b"><div data-testid="assistant-message" data-is-streaming="false"><div data-cds="TurnStatus"><div class="standard-markdown"><p>hidden thinking</p></div></div>
        <div data-cds="Prose"><div class="standard-markdown">{a}</div></div><div data-testid="message-actions"><button>Copy</button></div></div></div>'''
    return shell(out)

def gemini(turns):
    out = ''
    for q, a in turns:
        out += f'''<div class="turn"><user-query><div class="query-text"><span class="cdk-visually-hidden">You said</span><p>{q}</p></div></user-query>
        <model-response><model-thoughts><div class="markdown">hidden thinking</div></model-thoughts><message-content><div class="markdown markdown-main-panel">{a}</div></message-content></model-response></div>'''
    return shell(out)
