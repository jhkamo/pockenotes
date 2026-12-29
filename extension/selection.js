var __pockenotesSel = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/selection.js
  var selection_exports = {};
  __export(selection_exports, {
    default: () => selection_default
  });

  // src/boxes.js
  var SCAN = "div,section,article,aside,figure,li,a,span";
  var NOT_BOX = 'pre,code,table,blockquote,button,.katex,.katex-display,[data-math],code-block,table-block,[data-testid*="citation"],sup';
  var ARROW = /^[\s→←↑↓⇒⇐⇑⇓➜➔⟶⟵▼▶▲◀]+$/;
  var ctx;
  var cache = /* @__PURE__ */ new Map();
  function rgba(s) {
    if (cache.has(s)) return cache.get(s);
    ctx ||= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#0000";
    ctx.fillStyle = s;
    ctx.fillRect(0, 0, 1, 1);
    const c = [...ctx.getImageData(0, 0, 1, 1).data];
    cache.set(s, c);
    return c;
  }
  var drawn = (color) => rgba(color)[3] > 8;
  function findBoxes(root) {
    const out = /* @__PURE__ */ new Map();
    if (!root.isConnected || !root.getBoundingClientRect().width) return out;
    const shown = (el) => {
      const r = el.getBoundingClientRect();
      return r.width >= 60 && r.height >= 24;
    };
    const words = (el) => el.textContent.replace(/\s+/g, " ").trim();
    const behind = (el) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const b = getComputedStyle(p).backgroundColor;
        if (rgba(b)[3] > 8) return rgba(b);
      }
      return [255, 255, 255, 255];
    };
    for (const el of root.querySelectorAll(SCAN)) {
      if (el.closest(NOT_BOX) || !shown(el)) continue;
      const text = words(el);
      if (!text || ARROW.test(text)) continue;
      const cs = getComputedStyle(el);
      if ((el.tagName === "A" || cs.display.startsWith("inline")) && el.getBoundingClientRect().height < 48) continue;
      if (cs.display.startsWith("inline") && cs.display !== "inline-flex" && cs.display !== "inline-block" && cs.display !== "inline-grid") continue;
      const sides = ["Top", "Right", "Bottom", "Left"].filter((s) => parseFloat(cs[`border${s}Width`]) >= 0.5 && !/none|hidden/.test(cs[`border${s}Style`]) && drawn(cs[`border${s}Color`])).length;
      const ring = /(?:^|\)\s*|,\s*)0px 0px 0px (?:0\.5|1|1\.5|2)px/.test(cs.boxShadow) && drawn(cs.boxShadow.match(/^(?:[a-z-]+\([^)]*\)|\S+)/)[0]);
      let fill = false, tone = "";
      const bg = rgba(cs.backgroundColor);
      if (bg[3] > 8) {
        const b = behind(el), a = bg[3] / 255, seen = [0, 1, 2].map((i) => bg[i] * a + b[i] * (1 - a));
        fill = parseFloat(cs.borderTopLeftRadius) >= 4 && Math.max(...seen.map((v, i) => Math.abs(v - b[i]))) >= 4;
        const [r, g, bl] = seen, hi = Math.max(...seen), lo = Math.min(...seen);
        if (hi - lo >= 5) tone = hi === g && g - r >= 3 ? "green" : hi === bl ? "blue" : r - g < (r - bl) * 0.55 ? "yellow" : "red";
      }
      if (sides < 3 && !ring && !fill) continue;
      const only = el.querySelector("pre,table,img,.katex-display,canvas");
      if (only && words(only) === text) continue;
      out.set(el, { ...firstLine(el), tone, row: false });
    }
    for (const [el] of [...out]) {
      const p = [...out.keys()].find((o) => o !== el && o.contains(el) && words(o) === words(el) && !between(o, el));
      if (p) {
        if (!out.get(p).tone) out.get(p).tone = out.get(el).tone;
        out.delete(el);
      }
    }
    for (const [el, b] of out) {
      const k = [...out.keys()].filter((o) => o !== el && el.contains(o) && ![...out.keys()].some((m) => m !== el && m !== o && el.contains(m) && m.contains(o)));
      if (b.center && k.some((o) => o.contains(firstText(el)))) b.center = false;
      if (k.length > 1) b.row = Math.abs(k[0].getBoundingClientRect().top - k[1].getBoundingClientRect().top) < 8;
    }
    return out;
  }
  var between = (outer, inner) => !!outer.querySelector("svg,img") && ![...outer.querySelectorAll("svg,img")].every((s) => inner.contains(s));
  function firstText(el) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) if (w.currentNode.nodeValue.trim()) return w.currentNode;
    return null;
  }
  function firstLine(el) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while (n = w.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const a = r.getBoundingClientRect(), b = el.getBoundingClientRect();
      if (!a.width) continue;
      return { center: Math.abs(a.left + a.width / 2 - (b.left + b.width / 2)) < 4 && a.left - b.left > 20, bold: parseInt(getComputedStyle(n.parentElement).fontWeight, 10) >= 600 };
    }
    return { center: false, bold: false };
  }
  function arrowBetween(n, boxes) {
    if (!boxes.size || n.textContent.trim()) return "";
    const r = n.getBoundingClientRect();
    if (!r.width && !r.height) return "";
    const pic = n.matches("svg,img") ? n : n.querySelector("svg,img");
    if (!pic || pic.getBoundingClientRect().width > 64 || pic.getBoundingClientRect().height > 64) return "";
    const near = (dir) => {
      for (let s = n[dir]; s; s = s[dir]) {
        if (!s.textContent.trim()) continue;
        return boxes.has(s) ? s : [...boxes.keys()].find((b2) => s.contains(b2)) || null;
      }
      return null;
    };
    const a = near("previousElementSibling"), b = near("nextElementSibling");
    if (!a || !b) return "";
    const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    return q.top >= p.bottom - 2 ? "↓" : q.left >= p.right - 2 ? "→" : "";
  }
  function boxMarkdown(info, parts) {
    const meta = [info.center && "center", info.row && "row", info.tone].filter(Boolean).join(" ");
    let title = "";
    const first = parts[0] || "", strong = /^\*\*((?:(?!\*\*).)+)\*\*$/.exec(first);
    if ((strong || info.bold) && first.length <= 160 && !/\n|^(?:[>|#$`]|[-*] |\d+[.)] |!\[)/.test(first) && !ARROW.test(first)) {
      title = strong ? strong[1] : first;
      parts = parts.slice(1);
    }
    const body = parts.join("\n\n");
    return `[!box${meta ? "|" + meta : ""}]${title ? " " + title : ""}${body ? "\n" + (title ? "" : "\n") + body : ""}`.split("\n").map((l) => l ? "> " + l : ">").join("\n");
  }

  // src/html2md.js
  var BLOCK = new Set("P DIV SECTION ARTICLE MAIN HEADER FOOTER UL OL LI PRE BLOCKQUOTE TABLE H1 H2 H3 H4 H5 H6 HR DL DT DD FIGURE FIGCAPTION DETAILS SUMMARY CODE-BLOCK RESPONSE-ELEMENT TABLE-BLOCK".split(" "));
  var BLOCK_SEL = "p,div,section,article,ul,ol,pre,blockquote,table,h1,h2,h3,h4,h5,h6,hr,dl,figure,details,code-block,table-block,.katex-display,.math-block";
  var SKIP = 'button,svg,style,script,noscript,template,select,textarea,.sr-only,.cdk-visually-hidden,[data-cds="TurnStatus"],[data-cds="MessageActions"],[data-testid="message-actions"],message-actions,model-thoughts,.cm-gutters,.linenumber,.react-syntax-highlighter-line-number,.table-footer,.citation-nbsp,sources-carousel-inline,.pockenotes-skip';
  var LANGS = new Set("python py javascript js typescript ts jsx tsx java c cpp c++ c# csharp go rust ruby php swift kotlin scala r matlab julia fortran sql html xml css scss json yaml yml toml ini bash sh shell zsh powershell console terminal text plaintext txt plain markdown md latex tex makefile dockerfile docker diff lua perl haskell mathematica wolfram verilog vhdl assembly asm graphql mermaid csv http nginx vim arduino cmake objective-c dart elixir clojure lisp ocaml".split(" ").concat(["plain text"]));
  var LANG_FIX = { "c++": "cpp", "c#": "csharp", "plain text": "text", plaintext: "text", 코드: "" };
  function htmlToMarkdown(root) {
    const stats = { mathLost: 0, sourcesLost: 0 };
    const doc = root.ownerDocument;
    const boxes = findBoxes(root);
    const isEl = (n) => n.nodeType === 1;
    const live = root.isConnected;
    root.dispatchEvent(new CustomEvent("pockenotes-sources", { bubbles: true }));
    const CHIP = "[data-pockenotes-sources]";
    const inlineLink = (a) => !!a && !boxes.has(a) && !a.querySelector("p,ul,ol,pre,table,blockquote,h1,h2,h3,h4,h5,h6,.katex-display");
    const hasBlock = (n) => [...n.querySelectorAll(BLOCK_SEL)].some((b) => {
      const a = b.closest("a[href]," + CHIP);
      return !(a && root.contains(a) && inlineLink(a));
    });
    const sizeOf = (n) => {
      const r = live ? n.getBoundingClientRect() : null;
      return r && r.width ? [r.width, r.height] : [parseFloat(n.getAttribute("width")) || 0, parseFloat(n.getAttribute("height")) || 0];
    };
    const skip = (n) => isEl(n) && !n.closest(".katex") && n.matches(SKIP);
    function texOf(el) {
      const holder = el.matches("[data-math]") ? el : el.closest("[data-math]") || el.querySelector("[data-math]");
      if (holder) return holder.getAttribute("data-math");
      const ann = el.querySelector('annotation[encoding="application/x-tex"], annotation');
      if (ann && ann.textContent.trim()) return ann.textContent;
      const alt = el.matches("math[alttext]") ? el : el.querySelector("math[alttext]");
      if (alt) return alt.getAttribute("alttext");
      const other = el.closest("[data-tex],[data-latex]") || el.querySelector("[data-tex],[data-latex]");
      if (other) return other.getAttribute("data-tex") || other.getAttribute("data-latex");
      return null;
    }
    const isDisplayMath = (el) => isEl(el) && el.matches('.katex-display, .math-block, div[data-math], math[display="block"], mjx-container[display="true"]');
    const isInlineMath = (el) => isEl(el) && el.matches(".katex, .math-inline, span[data-math], math, mjx-container");
    function math(el, display) {
      let tex = texOf(el);
      if (tex == null || !tex.trim()) {
        stats.mathLost++;
        const h = el.querySelector(".katex-html") || el;
        return "`" + (h.textContent || "formula").replace(/[\u200b\s]+/g, " ").replace(/`/g, "").trim() + "`";
      }
      tex = tex.trim();
      return display ? "$$\n" + tex.replace(/\s*\n\s*/g, "\n") + "\n$$" : "$" + tex.replace(/\s*\n\s*/g, " ") + "$";
    }
    function esc(s) {
      return s.replace(/\\(?=[\\`*_{}\[\]()#+\-.!$|<>~])/g, "\\\\").replace(/([*`$])/g, "\\$1").replace(/(^|[^\p{L}\p{N}])_|_(?=[^\p{L}\p{N}]|$)/gu, (m, a) => (a !== void 0 ? a : "") + "\\_").replace(/~~/g, "\\~~").replace(/\[(?=[^\]]*\]\()/g, "\\[").replace(/<(?=[a-zA-Z/!?])/g, "\\<");
    }
    const escLineStart = (s) => s.replace(/^(\s*)(#{1,6}\s|[-+]\s|>|={3,}|-{3,})/, "$1\\$2").replace(/^(\s*\d+)([.)]\s)/, "$1\\$2");
    function wrap(mark, s) {
      const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
      return m[2] ? m[1] + mark + m[2] + mark + m[3] : s;
    }
    function codeSpan(t) {
      const run = Math.max(0, ...(t.match(/`+/g) || []).map((x) => x.length));
      const f = "`".repeat(run + 1);
      const pad = /^`|`$/.test(t) ? " " : "";
      return f + pad + t + pad + f;
    }
    function inline(node, ctx2 = {}) {
      let out = "";
      for (const n of node.childNodes) out += inlineOne(n, ctx2);
      return out;
    }
    const cleanUrl = (h) => {
      try {
        const u = new URL(h, doc.baseURI);
        if (/chatgpt\.com/.test(u.searchParams.get("utm_source") || "")) {
          u.searchParams.delete("utm_source");
          return u.href.replace(/\?$/, "");
        }
        return u.href;
      } catch {
        return h;
      }
    };
    const site = (u) => {
      try {
        return new URL(u).hostname.replace(/^www\./, "");
      } catch {
        return "source";
      }
    };
    function chip(n) {
      let list2 = [];
      try {
        list2 = JSON.parse(n.getAttribute("data-pockenotes-sources"));
      } catch {
      }
      const l = list2.map((s) => `[${esc(s.label || site(s.url)).replace(/[\[\]]/g, "")}](${url(cleanUrl(s.url))}${s.title ? ` "${s.title.replace(/["\\]/g, "’").replace(/\s+/g, " ")}"` : ""})`);
      return l.length ? ` (${l.join(", ")})` : "";
    }
    function drawing(n) {
      const [w, h] = sizeOf(n);
      if (!live || w < 80 || h < 40) return "";
      if (n.tagName === "CANVAS") {
        try {
          return `![](${n.toDataURL("image/png")})`;
        } catch {
          return "";
        }
      }
      const all = [n, ...n.querySelectorAll("*")];
      if (all.length > 4e3) return "*[image]*";
      const c = n.cloneNode(true), copy = [c, ...c.querySelectorAll("*")];
      const KEEP = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "stroke-opacity", "opacity", "font-family", "font-size", "font-weight", "font-style", "text-anchor", "dominant-baseline", "visibility", "display"];
      all.forEach((e, i) => {
        if (/^(style|script|defs|title|desc)$/i.test(e.tagName)) return;
        const cs = getComputedStyle(e);
        copy[i].setAttribute("style", KEEP.map((k) => `${k}:${cs.getPropertyValue(k)}`).join(";"));
        copy[i].removeAttribute("class");
      });
      c.style.color = getComputedStyle(n).color;
      c.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      if (!c.getAttribute("viewBox")) c.setAttribute("viewBox", `0 0 ${w} ${h}`);
      c.setAttribute("width", Math.round(w));
      c.setAttribute("height", Math.round(h));
      return `![](data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(c)).replace(/[()']/g, (x) => "%" + x.charCodeAt(0).toString(16))})`;
    }
    const isDrawing = (n) => isEl(n) && /^(svg|canvas)$/i.test(n.tagName) && !n.closest(".katex,button,a[href],mjx-container");
    function inlineOne(n, ctx2) {
      if (isEl(n) && n.matches(CHIP)) return chip(n);
      if (isDrawing(n)) return ctx2.cell ? "" : drawing(n);
      if (n.nodeType === 3) return esc(n.nodeValue.replace(/[\u200b\ufeff]/g, "").replace(/\s+/g, " "));
      if (!isEl(n) || skip(n)) return "";
      if (isDisplayMath(n)) return math(n, false);
      if (isInlineMath(n)) return math(n, false);
      if (n.hasAttribute("data-pplx-citation-url")) {
        const u = n.getAttribute("data-pplx-citation-url");
        return /^https?:/.test(u) ? `[${esc(n.textContent.trim() || "source")}](${url(u)})` : "";
      }
      switch (n.tagName) {
        case "BR":
          return ctx2.cell ? "<br>" : "  \n";
        case "STRONG":
        case "B":
          return ctx2.bold ? inline(n, ctx2) : wrap("**", inline(n, { ...ctx2, bold: true }));
        case "EM":
        case "I":
          return ctx2.em ? inline(n, ctx2) : wrap("*", inline(n, { ...ctx2, em: true }));
        case "DEL":
        case "S":
          return wrap("~~", inline(n, ctx2));
        case "CODE":
        case "KBD":
        case "SAMP":
          return n.textContent ? codeSpan(n.textContent.replace(/\s+/g, " ")) : "";
        case "SUB":
        case "SUP": {
          const t = n.tagName.toLowerCase(), c = inline(n, ctx2).trim();
          return !c ? "" : /^\[.*\]\(.*\)$/.test(c) ? c : `<${t}>${c}</${t}>`;
        }
        case "A": {
          const h = n.getAttribute("href") || "", t = inline(n, ctx2).trim();
          if (!t) return "";
          if (!h || /^(#|javascript:)/i.test(h)) return t;
          const more = /^(.*\S)\s*\+\d+$/.exec(t);
          if (more && n.matches('[data-testid*="citation"]')) {
            stats.sourcesLost++;
            return ` ([${more[1]}](${url(cleanUrl(h))}))`;
          }
          return `[${t.replace(/\s*\n\s*/g, " ")}](${url(cleanUrl(h))})`;
        }
        case "IMG": {
          const s = n.currentSrc || n.src || "", [w, h] = sizeOf(n);
          const icon = /favicon/i.test(s) || w > 0 && w <= 40 && h <= 40;
          if (icon) return n.alt && new RegExp("\\p{Extended_Pictographic}", "u").test(n.alt) ? n.alt : "";
          if (!/^(https?:|blob:|data:image)/.test(s)) return n.alt ? `*[image: ${esc(n.alt)}]*` : "*[image]*";
          return `![${(n.alt || "").replace(/[\[\]\n]/g, " ")}](${url(s).replace(/'/g, "%27")})`;
        }
        case "INPUT":
          return n.type === "checkbox" ? n.checked || n.hasAttribute("checked") ? "[x] " : "[ ] " : "";
        default: {
          const s = inline(n, ctx2);
          return BLOCK.has(n.tagName) && s && ctx2.cell ? s + "<br>" : s;
        }
      }
    }
    const url = (u) => u.replace(/\(/g, "%28").replace(/\)/g, "%29").replace(/\s/g, "%20");
    function codeText(el) {
      let out = "";
      const walk = (n) => {
        if (n.nodeType === 3) {
          out += n.nodeValue;
          return;
        }
        if (!isEl(n) || n.matches("button,svg,style,.cm-gutters,.linenumber,.react-syntax-highlighter-line-number,.sr-only")) return;
        if (n.tagName === "BR") {
          if (!(n.parentElement.matches(".cm-line") && n.parentElement.childNodes.length === 1)) out += "\n";
          return;
        }
        const line = n.matches(".cm-line, div, tr, li") || live && n.isConnected && /^(block|flex|grid|table-row|list-item)$/.test(getComputedStyle(n).display);
        if (line && out && !out.endsWith("\n")) out += "\n";
        const before = out.length;
        n.childNodes.forEach(walk);
        if (line && (out.length === before || !out.endsWith("\n"))) out += "\n";
      };
      el.childNodes.forEach(walk);
      return out.replace(/\u00a0/g, " ").replace(/[\u200b\ufeff]/g, "").replace(/\n+$/, "");
    }
    const langName = (s) => {
      const l = s.trim().toLowerCase();
      return LANGS.has(l) ? LANG_FIX[l] ?? l : null;
    };
    function leftover(el, pre) {
      let t = "";
      const walk = (n) => {
        if (n === pre) return;
        if (n.nodeType === 3) t += n.nodeValue + " ";
        else if (isEl(n) && !n.matches("button,svg,style,script,.sr-only")) n.childNodes.forEach(walk);
      };
      el.childNodes.forEach(walk);
      return t.replace(/\s+/g, " ").trim();
    }
    const codeOwner = /* @__PURE__ */ new Map();
    function standsAlone(c) {
      if (c.closest("pre,.katex") || c.parentElement.closest("code") || !c.textContent.trim()) return false;
      if (/\n/.test(c.textContent.trim())) return !live || /^(pre|break-spaces)/.test(getComputedStyle(c).whiteSpace);
      if (!live) return false;
      const cs = getComputedStyle(c);
      if (!/^(pre|break-spaces)/.test(cs.whiteSpace)) return false;
      return !cs.display.startsWith("inline") || !!c.querySelector("br") || [...c.children].some((k) => /^(block|flex|grid)$/.test(getComputedStyle(k).display));
    }
    function planCode() {
      const roots = [...root.querySelectorAll("pre"), ...[...root.querySelectorAll("code")].filter(standsAlone)];
      const inside = (p) => roots.filter((x) => p.contains(x)).length;
      for (const pre of roots) {
        if (pre.closest(".katex") || pre.parentElement.closest("pre")) continue;
        const inner = pre.querySelector(".cm-content") || pre.querySelector("code") || pre;
        const cls = [inner, pre, ...pre.querySelectorAll("code")].map((e) => (e.getAttribute("class") || "") + " " + (e.getAttribute("data-language") ? "language-" + e.getAttribute("data-language") : "")).join(" ");
        let lang = (cls.match(/(?:language|lang)-([\w+#.-]+)/) || [])[1] || "";
        if (!lang && inner !== pre) lang = langName(leftover(pre, inner)) || "";
        let owner = pre;
        for (let p = pre.parentElement; p && p !== root && root.contains(p); p = p.parentElement) {
          if (/^(LI|BLOCKQUOTE|P|TD|TH|UL|OL)$/.test(p.tagName) || inside(p) !== 1) break;
          const rest = leftover(p, pre);
          if (rest && langName(rest) == null && !p.matches("code-block")) break;
          if (rest && !lang) lang = langName(rest) || "";
          owner = p;
        }
        codeOwner.set(owner, { inner, lang: LANG_FIX[lang.toLowerCase()] ?? lang.toLowerCase() });
      }
      for (const b of [...boxes.keys()]) if ([...codeOwner.keys()].some((o) => o.contains(b))) boxes.delete(b);
      for (const cb of root.querySelectorAll("code-block")) {
        if (cb.querySelector("pre") || codeOwner.has(cb)) continue;
        const inner = cb.querySelector("code");
        if (inner) codeOwner.set(cb, { inner, lang: langName(leftover(cb, inner)) || "" });
      }
    }
    function fence({ inner, lang }) {
      const t = codeText(inner);
      const run = Math.max(2, ...(t.match(/^\s*`{3,}/gm) || []).map((x) => x.trim().length));
      const f = "`".repeat(run + 1);
      return f + lang + "\n" + t + "\n" + f;
    }
    function cell(td) {
      return inline(td, { cell: true }).replace(/(<br>)+\s*$/, "").replace(/\s*\n\s*/g, " ").trim().replace(/(?<!\\)\$((?:\\.|[^$\\])+)\$/g, (_, t) => "$" + t.replace(/\\\|/g, "\\Vert ").replace(/\|/g, "\\vert ") + "$").replace(/(?<!\\)\|/g, "\\|");
    }
    function table(t) {
      const rows = [...t.rows].filter((r) => r.closest("table") === t).map((r) => [...r.cells]);
      if (!rows.length) return "";
      const w = Math.max(...rows.map((r) => r.length));
      const line = (c) => "| " + Array.from({ length: w }, (_, i) => c[i] ?? "").join(" | ") + " |";
      const al = Array.from({ length: w }, (_, i) => {
        const c = rows[0][i];
        const a = c && (c.style.textAlign || c.getAttribute("align") || "");
        return a === "right" ? "---:" : a === "center" ? ":---:" : "---";
      });
      const body = rows.map((r) => line(r.map(cell)));
      return [body[0], line(al), ...body.slice(1)].join("\n");
    }
    const softDiv = (n) => /^(DIV|SECTION)$/.test(n.tagName) && live && n.isConnected && /^(inline|contents)/.test(getComputedStyle(n).display) && !hasBlock(n);
    const isBlock = (n) => isEl(n) && !n.matches(CHIP) && !(n.tagName === "A" && n.hasAttribute("href") && inlineLink(n)) && !(!boxes.has(n) && !codeOwner.has(n) && !isDisplayMath(n) && softDiv(n)) && !(n.closest(".katex") && !isDisplayMath(n)) && (boxes.has(n) || codeOwner.has(n) || isDisplayMath(n) || BLOCK.has(n.tagName) || !isInlineMath(n) && hasBlock(n));
    function blocks(node) {
      const out = [];
      let run = "";
      const flush = () => {
        const s = run.replace(/^(\s|\\\n)+|\s+$/g, "").replace(/^(\[[ x]\])\s+/, "$1 ").replace(/[ \t]+\n(?=[ \t]*\n)/g, "\n").replace(/\n[ \t]+/g, "\n");
        if (s) out.push(s.split("\n").map(escLineStart).join("\n"));
        run = "";
      };
      for (const n of node.childNodes) {
        const arrow = isEl(n) && arrowBetween(n, boxes);
        if (arrow) {
          flush();
          out.push(arrow);
          continue;
        }
        if (isDrawing(n)) {
          const d = drawing(n);
          if (d) {
            flush();
            out.push(d);
          }
          continue;
        }
        if (isEl(n) && !n.matches(CHIP) && skip(n)) continue;
        if (isBlock(n)) {
          flush();
          const b = block(n);
          if (b) out.push(...Array.isArray(b) ? b : [b]);
        } else run += inlineOne(n, {});
      }
      flush();
      return out;
    }
    function list(el) {
      const ordered = el.tagName === "OL";
      let i = parseInt(el.getAttribute("start") || "1", 10);
      const items = [];
      let loose = false;
      for (const li of el.children) {
        if (skip(li)) continue;
        if (li.tagName !== "LI") {
          const b = blocks(li);
          if (b.length) items.push(b.join("\n\n"));
          continue;
        }
        const mark = ordered ? `${li.value > 0 ? i = li.value : i}. ` : "- ";
        i++;
        const bs = blocks(li);
        const pad = " ".repeat(mark.length);
        let s = bs[0] ?? "";
        for (let k = 1; k < bs.length; k++) {
          const tight = /^([-*] |\d+[.)] )/.test(bs[k]);
          if (!tight) loose = true;
          s += (tight ? "\n" : "\n\n") + bs[k];
        }
        items.push(mark + s.split("\n").map((l, k) => k && l ? pad + l : l).join("\n"));
      }
      return items.join(loose ? "\n\n" : "\n");
    }
    function block(el) {
      if (boxes.has(el)) {
        const parts = blocks(el);
        return parts.length ? boxMarkdown(boxes.get(el), parts) : "";
      }
      if (codeOwner.has(el)) return fence(codeOwner.get(el));
      if (isDisplayMath(el)) return math(el, true);
      const h = /^H([1-6])$/.exec(el.tagName);
      if (h) {
        const t = inline(el).replace(/\s*\n\s*/g, " ").trim();
        return t && "#".repeat(+h[1]) + " " + t;
      }
      switch (el.tagName) {
        case "HR":
          return "---";
        case "UL":
        case "OL":
          return [...el.children].some((li) => boxes.has(li)) ? blocks(el) : list(el);
        case "TABLE":
          return table(el);
        case "BLOCKQUOTE":
          return blocks(el).join("\n\n").split("\n").map((l) => l ? "> " + l : ">").join("\n");
        default:
          return blocks(el);
      }
    }
    planCode();
    let md;
    if (codeOwner.has(root)) md = fence(codeOwner.get(root));
    else if (/^(PRE|UL|OL|TABLE|BLOCKQUOTE|H[1-6])$/.test(root.tagName)) md = [].concat(block(root)).join("\n\n");
    else md = blocks(root).join("\n\n");
    root.querySelectorAll(CHIP).forEach((n) => n.removeAttribute("data-pockenotes-sources"));
    return { md: md.trim().replace(/[ \t]+(?= \(\[)/g, ""), mathLost: stats.mathLost, sourcesLost: stats.sourcesLost };
  }

  // src/sites.js
  var SITES = [
    {
      id: "chatgpt",
      name: "ChatGPT",
      host: /(^|\.)(chatgpt\.com|chat\.openai\.com)$/,
      units: [
        '[data-chatgpt-search-message-ids]:has([data-markdown-text-style="assistant-message"])',
        '[data-markdown-text-style="assistant-message"]',
        '[data-message-author-role="assistant"]'
      ],
      body: '[data-markdown-text-style="assistant-message"], .markdown',
      user: '[data-user-message-bubble], [data-message-author-role="user"] .whitespace-pre-wrap, [data-content-search-unit-key$=":user"]:not(:has([data-user-message-bubble])), [data-chatgpt-search-unit-key$=":user"]:not(:has([data-user-message-bubble]))'
    },
    {
      id: "claude",
      name: "Claude",
      host: /(^|\.)claude\.ai$/,
      units: ['[data-testid="assistant-message"]', '[data-cds="AssistantMessage"]', ".font-claude-response:not(.font-claude-response .font-claude-response)", "[data-is-streaming]"],
      body: ".standard-markdown, .progressive-markdown",
      user: '[data-testid="user-message"]'
    },
    {
      id: "gemini",
      name: "Gemini",
      host: /(^|\.)gemini\.google\.com$/,
      units: ["model-response"],
      body: ".markdown-main-panel, message-content .markdown",
      user: "user-query .query-text, user-query .query-content"
    },
    {
      id: "perplexity",
      name: "Perplexity",
      host: /(^|\.)perplexity\.ai$/,
      units: [".prose.inline", '.prose[data-renderer="lm"]', '[id^="markdown-content-"]'],
      body: null,
      user: '[class*="group/user-bubble"] [data-renderer="lm"], h1 .select-text, span.select-text'
    },
    {
      id: "grok",
      name: "Grok",
      host: /(^|\.)grok\.com$/,
      units: ['[id^="response-"]:has(.response-content-markdown):not(.items-end)', ".response-content-markdown"],
      body: ".response-content-markdown",
      user: ".items-end .response-content-markdown, .items-end .whitespace-pre-wrap"
    },
    {
      id: "deepseek",
      name: "DeepSeek",
      host: /(^|\.)chat\.deepseek\.com$/,
      units: [".ds-message:has(.ds-markdown)", ".ds-markdown"],
      body: ".ds-markdown",
      user: ".ds-message:not(:has(.ds-markdown))"
    }
  ];
  var siteFor = (hostname) => SITES.find((s) => s.host.test(hostname)) || null;
  function unitFrom(site, el) {
    if (!el || !el.closest) return null;
    for (const sel of site.units) {
      const u = el.closest(sel);
      if (u) {
        if (site.id === "perplexity" && u.closest('[class*="group/user-bubble"]')) return null;
        return u;
      }
    }
    return null;
  }
  function questionFor(site, unit) {
    const users = [...document.querySelectorAll(site.user)];
    let last = null;
    for (const u of users) {
      if (u.compareDocumentPosition(unit) & Node.DOCUMENT_POSITION_FOLLOWING && !u.contains(unit)) last = u;
    }
    if (!last) return "";
    const c = last.cloneNode(true);
    c.querySelectorAll(".cdk-visually-hidden, .sr-only, button, svg, style, script").forEach((n) => n.remove());
    c.querySelectorAll("p, br, li, div").forEach((n) => n.append("\n"));
    return c.textContent.replace(/[ \t\u00a0]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  }

  // src/selection.js
  var selection_default = (() => {
    const s = getSelection();
    if (!s || !s.rangeCount) return null;
    const r = s.getRangeAt(0).cloneRange();
    const el = (n) => n.nodeType === 1 ? n : n.parentElement;
    const a = el(r.startContainer).closest("[data-math], .katex-display, .katex"), b = el(r.endContainer).closest("[data-math], .katex-display, .katex");
    if (a) r.setStartBefore(a);
    if (b) r.setEndAfter(b);
    const scope = el(r.commonAncestorContainer);
    scope.dispatchEvent(new CustomEvent("pockenotes-sources", { bubbles: true }));
    const box = document.createElement("div");
    const pre = el(r.commonAncestorContainer).closest("pre");
    if (pre) {
      const p = document.createElement("pre");
      p.append(r.cloneContents());
      box.append(p);
    } else {
      const li = el(r.commonAncestorContainer).closest("ul,ol");
      const inner = li ? document.createElement(li.tagName) : box;
      inner.append(r.cloneContents());
      if (inner !== box) box.append(inner);
    }
    scope.querySelectorAll("[data-pockenotes-sources]").forEach((n) => n.removeAttribute("data-pockenotes-sources"));
    const site = siteFor(location.hostname);
    const unit = site && unitFrom(site, el(r.startContainer));
    return { md: htmlToMarkdown(box).md, source: site ? site.name : document.title.slice(0, 40), question: unit ? questionFor(site, unit) : "" };
  })();
  return __toCommonJS(selection_exports);
})();
__pockenotesSel.default
