import { fromClipboard } from './html2md.js';
chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (m.type !== 'read-clipboard') return;
  const box = document.getElementById('box'); let got = { text: '', html: '' };
  box.addEventListener('paste', (e) => { got = { text: e.clipboardData.getData('text/plain'), html: e.clipboardData.getData('text/html') }; e.preventDefault(); }, { once: true });
  box.focus(); document.execCommand('paste');
  reply(fromClipboard(got));
});
