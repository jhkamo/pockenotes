<p align="center"><img src="icons/icon.svg" width="112" alt="A green pocket with a note peeking out"></p>
<h1 align="center">pockénotes</h1>
<p align="center">A pocket for AI answers. Save one answer at a time, from any AI, into one light notepad.</p>

## Why I made this

I move between several AIs while working on the same subject. That left me with three problems.

- **One subject ended up in many places.** Part of what I had learned was in ChatGPT, part in Claude, part in Gemini. To find something, I first had to remember which one I had asked.
- **Good answers got buried.** Each platform keeps conversations, not answers. Going back to one answer meant opening a long thread and scrolling up until I found it.
- **Long threads are heavy.** These are web apps, and keeping several long conversations open slowed my computer down.

What I wanted to keep was rarely the whole thread. It was one answer. So I made a small notepad that works **answer by answer**: press a button on the answer you want, and it goes into your notes. It doesn't matter which AI wrote it. Everything about one subject can sit in one folder.

The name is *pocket* + *notes*: something small you keep in your pocket and jot things into while you talk to an AI.

The idea and direction are mine, and I built it with [Claude](https://claude.ai), which wrote the code.

## How to install

It takes about a minute, and you don't need to build anything. You need Chrome 116 or later on a computer. Safari and Firefox are not supported.

1. **Download.** On this page, press the green **Code** button, then **Download ZIP**, and unzip it.
2. **Put it somewhere permanent**, such as your Documents folder. Chrome reads the extension from there, so it stops working if the folder is deleted.
3. **Open the extensions page.** Type `chrome://extensions` in Chrome's address bar and turn on **Developer mode** at the top right.
4. **Load it.** Press **Load unpacked** and choose the `extension` folder inside the unzipped folder.
5. **Reload your AI tabs.** Hover over any answer, and **Pocket it** appears.

To keep the notepad one click away, press the puzzle icon in Chrome's toolbar and pin pockénotes.

**Before you save much, connect a folder.** Press *Connect a folder on this computer* at the bottom left of the notepad. Your notes are then also kept as files, which stay even if you remove the extension.

**To update,** download the ZIP again, replace the `extension` folder, and press the reload icon on the pockénotes card in `chrome://extensions`. Your notes stay.

## What it does

### Pocket a single answer

Hover over an answer and press **Pocket it**. Use ▾ to choose a folder. In a long answer the button follows you as you scroll, so you never have to go back to the top.

![The "Pocket it" button beside an answer, with the folder menu open](docs/images/save-button.png)

### Read it beside the conversation

The saved answer opens in Chrome's side panel. You can keep asking questions while the answer you need stays in view. Your question and a link to the original chat are saved with it.

![A conversation on the left and the saved answer in the side panel on the right](docs/images/side-by-side.png)

### Keep every AI in one place

Answers from different AIs live in the same folders, each marked with where it came from. Math, code and tables are restored from their source, so they look right and stay editable. Drawings, photos, boxes and simple flow diagrams come along too, and a ChatGPT source chip such as "arXiv +2" becomes a link to every source behind it. Drag notes to move them, and deleted notes wait in the trash.

![The notepad with one folder holding answers from ChatGPT, Claude and Gemini](docs/images/notepad.png)

### Know when, and sort by it

Every note remembers two times: when you **got the answer** and when you **added it** to your notes. Sort the list by either one, or by title, in both directions.

![The list sorted by the time each answer was given](docs/images/sort.png)

ChatGPT and Claude know the exact time of every answer. Other sites do not tell, so there the time is kept only for answers written while the page is open; otherwise the note shows just the time it was added.

### Search titles, questions and text

Search looks through every note at once and takes you to the first match. `⌘/Ctrl + K` jumps to the search box.

![Search results for "linewidth" from three different AIs](docs/images/search.png)

### Edit only the part you want

Hover over a paragraph and press **Edit** to change just that part, with a live preview. Type a short word and press `Tab` for a formula template: `frac`, `sqrt`, `sum`, `int`, `ket`, `pmat`, `align`, `mk` (inline math), `dm` (block math) and [more](src/editor.js). `⌘/Ctrl + E` opens the whole source.

![Editing one list inside a note, with the rendered preview underneath](docs/images/edit.png)

### Save from desktop apps and other sites

- **Desktop apps:** press the copy button on an answer, then `⌘⇧8` (`Ctrl+Shift+8` on Windows and Linux). It works from any app while Chrome is running.
- **Any other website:** select the text, right-click, and choose **Save selection to pockénotes**.

### Keep your notes as real files

Connect a folder and every note is also kept as a Markdown file, synced both ways. If a note changed in both places, both versions are kept. If you pick an Obsidian vault, only a `Pockenotes` subfolder inside it is used.

```
My notes/
├── _files/                 pictures used in the notes
├── Optical cavities/
│   ├── How does finesse relate to linewidth.md
│   ├── How long does a photon stay in the cavity.md
│   └── Why use a longer cavity as a frequency reference.md
└── Python/
    └── When do I need a virtual environment.md
```

> [!IMPORTANT]
> Without a connected folder, notes live only inside the extension, and **removing the extension deletes them**. Connecting a folder is worth doing first.

### Four languages

English by default. Choose English, 한국어, 日本語 or 简体中文 in **Settings**.

![The settings window in English, Korean, Japanese and Chinese](docs/images/languages.png)

### Dark mode

It follows your system setting.

![The notepad in dark mode](docs/images/dark.png)

<sub>The conversations in these screenshots are samples written for this page, shown on a plain demo page.</sub>

## Supported sites

| Site | "Pocket it" button |
| --- | --- |
| ChatGPT, Claude, Gemini | Tested on pages that repeat each site's structure |
| Perplexity, Grok, DeepSeek | Included, but not covered by the tests |
| Everything else | Copy, or select and right-click |

These sites change often. If the button stops appearing, the rules to fix are in [`src/sites.js`](src/sites.js), and copying or selecting still works. Pictures are copied into the note when the site allows it; otherwise a link is kept, which may stop working later.

## Privacy

There is no server, no account and no tracking. Notes are stored in your browser and, if you connect one, in your folder. The only thing loaded from the web is a picture that could not be copied into the note, from its original address. To learn when a Claude answer was given, the extension asks claude.ai for the conversation you are in, just as the page itself does. The extension runs only on the sites listed above, or on a page where you use the right-click menu.

## Development

```bash
npm install
npm run build        # writes extension/
npm test             # needs: pip install playwright && playwright install chromium
```

There is no framework: plain JavaScript in `src/`, bundled with esbuild. To add a language, add a dictionary to [`src/i18n.js`](src/i18n.js); the tests check that no text is missing. Issues and pull requests are welcome.

## Credits

Built with [markdown-it](https://github.com/markdown-it/markdown-it), [markdown-it-cjk-friendly](https://github.com/tats-u/markdown-cjk-friendly), [KaTeX](https://katex.org) and [highlight.js](https://highlightjs.org). The site rules were informed by the page-structure notes in [obsidian-AI-exporter](https://github.com/sho7650/obsidian-AI-exporter), and the reading of source chips by [chat-on-steroids](https://github.com/totec448-spec/chat-on-steroids). Finding the time of an answer was informed by [chatgpt-timestamp-extension](https://github.com/Hangzhi/chatgpt-timestamp-extension) and [ChatStamp](https://github.com/vikask-iitg/chatstamp-timestamps-for-ai-chats-chrome-extension).

ChatGPT, Claude, Gemini and the other names belong to their owners. pockénotes is an independent project and is not affiliated with any of them.

## License

[MIT](LICENSE)
