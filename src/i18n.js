// All user-facing text. English is the default; the choice is stored in chrome.storage.local as `lang`.
// To add a language: add it to LANGS and add a column-complete dictionary below (npm test checks the keys).
export const LANGS = { en: 'English', ko: '한국어', ja: '日本語', zh: '简体中文' };
export const LOCALE = { en: 'en-US', ko: 'ko-KR', ja: 'ja-JP', zh: 'zh-CN' };

export const DICT = {
  en: {
    pocket: 'Pocket it', pocketed: 'Pocketed ✓', pocketTip: 'Save this answer to pockénotes', pickFolder: 'Choose a folder', saveTo: 'Save to', topLevel: 'Top level',
    saved: 'Saved', updated: 'Updated the saved note', sourcesLost: 'Saved, but {n} source chip(s) hide more links than could be read.', already: 'Already in your notes', reloadPage: 'The extension was updated. Please reload this page.',
    readFail: 'Could not read this answer. Select the text, right-click, and choose "Save selection to pockénotes".', nothing: 'There is no text to save in this answer.', saveFail: 'Could not save: {e}',
    mathLost: 'Saved, but the source of {n} formula(s) was not found. For this answer, use the site\'s copy button and then Paste in pockénotes.', partial: 'This answer is still being written, so only the part so far was saved.',
    ctxSave: 'Save selection to pockénotes', clipEmpty: 'The clipboard is empty', clipEmptyMsg: 'Press the copy button on an answer first.', clipSaved: 'Saved to pockénotes', clipboard: 'Clipboard',
    notesList: 'Notes', close: 'Close', search: 'Search titles and text', newNote: 'New note', newFolder: 'New folder', paste: 'Paste', pasteTip: 'Turn a copied answer into a new note', list: 'Notes', edit: 'Edit', done: 'Done', editTip: 'Edit the whole Markdown source (⌘/Ctrl+E)', copy: 'Copy', copied: 'Copied', copyTip: 'Copy as Markdown', popout: 'Window', popoutTip: 'Open in its own window', settings: 'Settings',
    noNotes: 'No notes yet. Hover over an AI answer and press "Pocket it".', trash: 'Trash {n}', restore: 'Restore', wipe: 'Delete forever', wipeAll: 'Empty trash ({n})', wipeAsk: 'Delete {n} note(s) forever? This cannot be undone.', name: 'Name', menuFor: 'Menu for {t}', here: 'Saving here',
    setHere: 'Save new answers here', setHereDone: 'New answers now go to "{t}"', unsetHere: 'Stop saving here', newNoteIn: 'New note inside', newFolderIn: 'New folder inside', rename: 'Rename', move: 'Move to folder', del: 'Delete', noFolders: 'There is no other folder. Create one first.', trashed: 'Moved "{t}" to the trash', undo: 'Undo', noHits: 'No notes contain "{q}".',
    title: 'Title', openChat: 'Open the original chat', myQuestion: 'My question: ', addMemo: 'Add your own note here', startWriting: 'Click here to start writing', fix: 'Edit', fixThis: 'Edit this part', source: 'Markdown source', tabHint: 'Type frac, ket or mk, then Tab, for a formula template', copiedMd: 'Copied as Markdown',
    emptyTitle: 'Answers you pocket will show up here', empty1: 'On ChatGPT, Claude or Gemini, hover over an answer and press <b>Pocket it</b>. Use ▾ to choose a folder.', empty2: 'In a desktop app, press the answer\'s <b>copy</b> button, then {k}. It works from any app while Chrome is running.', empty3: 'On any other site, select the text, right-click, and choose <b>Save selection to pockénotes</b>.',
    clipDenied: 'Could not read the clipboard. Click this window once and try again.', clipNone: 'The clipboard has no text. Press the copy button on an answer first.',
    diskNone: 'Connect a folder on this computer', diskNoneSub: 'Keep every note as a .md file too. The files stay even if you remove the extension, and they open in Obsidian.', diskAsk: 'Allow the folder again', diskAskSub: 'Please allow access to "{f}".', diskOk: 'Folder: {f}', diskOkSub: 'Connected', diskErr: 'Folder sync problem', synced: 'Synced at {t}', syncNow: 'Sync now', changeFolder: 'Use another folder', unlink: 'Disconnect (files stay where they are)', linkedVault: 'Connected to the "{f}" folder inside your Obsidian vault', linked: 'Connected to the "{f}" folder', conflicts: '{n} note(s) changed in both places. The other version was kept as "disk copy".', folderGone: 'The folder was not found. Check whether it was moved or renamed.', whichFolder: 'Where should your notes be kept?', choose: 'Choose folder', diskCopy: 'disk copy', tooMany: 'This folder has more than 5,000 Markdown files. Please choose a smaller one.', untitled: 'Untitled',
    sortBy: 'Sort notes by', sortAdded: 'Time added', sortAnswered: 'Time answered', sortTitle: 'Title', dirNew: 'Newest first', dirOld: 'Oldest first', dirAz: 'A to Z', dirZa: 'Z to A', answeredAt: 'Answered {t}', addedAt: 'Added {t}',
    language: 'Language', optPanel: 'Open the side panel when I save an answer', shortcut: 'Shortcut for desktop apps', shortcutSub: 'Copy an answer in any app, then press {k} to save it.', shortcutNone: 'No shortcut is set.', change: 'Change', about: 'pockénotes is open source. Your notes stay on this computer.',
  },
  ko: {
    pocket: '담기', pocketed: '담음 ✓', pocketTip: '이 답변을 pockénotes에 저장', pickFolder: '폴더 고르기', saveTo: '저장할 폴더', topLevel: '맨 위',
    saved: '저장했어요', updated: '저장된 노트를 새로 고쳤어요', sourcesLost: '저장했지만 출처 {n}곳은 숨은 링크를 다 읽지 못했어요.', already: '이미 저장된 답변이에요', reloadPage: '확장 프로그램이 업데이트됐어요. 이 페이지를 새로고침해 주세요.',
    readFail: '이 답변을 읽지 못했어요. 글을 드래그한 뒤 오른쪽 클릭 → "선택한 부분을 pockénotes에 저장"을 써 주세요.', nothing: '저장할 글이 없는 답변이에요.', saveFail: '저장하지 못했어요: {e}',
    mathLost: '저장했지만 수식 {n}개는 원문을 찾지 못했어요. 이 답변은 사이트의 복사 버튼을 누른 뒤 pockénotes의 "붙여넣기"를 쓰는 편이 정확해요.', partial: '아직 작성 중인 답변이라 지금까지 나온 부분만 저장했어요.',
    ctxSave: '선택한 부분을 pockénotes에 저장', clipEmpty: '클립보드가 비어 있어요', clipEmptyMsg: '답변의 복사 버튼을 먼저 눌러 주세요.', clipSaved: 'pockénotes에 저장했어요', clipboard: '클립보드',
    notesList: '노트 목록', close: '닫기', search: '제목·본문 검색', newNote: '새 노트', newFolder: '새 폴더', paste: '붙여넣기', pasteTip: '복사한 답변을 새 노트로', list: '목록', edit: '편집', done: '완료', editTip: '원문 전체 편집 (⌘/Ctrl+E)', copy: '복사', copied: '복사됨', copyTip: 'Markdown으로 복사', popout: '창으로', popoutTip: '별도 창으로 열기', settings: '설정',
    noNotes: '아직 노트가 없어요. AI 답변 위에 마우스를 올리고 "담기"를 눌러 보세요.', trash: '휴지통 {n}', restore: '되돌리기', wipe: '완전히 삭제', wipeAll: '휴지통 비우기 ({n}개)', wipeAsk: '노트 {n}개를 완전히 삭제할까요? 되돌릴 수 없어요.', name: '이름', menuFor: '{t} 메뉴', here: '저장 위치',
    setHere: '여기를 저장 위치로', setHereDone: '이제 답변이 "{t}"에 저장돼요', unsetHere: '저장 위치 해제', newNoteIn: '이 안에 새 노트', newFolderIn: '이 안에 새 폴더', rename: '이름 바꾸기', move: '다른 폴더로 옮기기', del: '삭제', noFolders: '옮길 폴더가 없어요. 새 폴더를 먼저 만들어 주세요.', trashed: '"{t}" 노트를 휴지통으로 옮겼어요', undo: '되돌리기', noHits: '"{q}" 검색 결과가 없어요.',
    title: '제목', openChat: '원래 대화 열기', myQuestion: '내 질문: ', addMemo: '여기에 메모 이어 쓰기', startWriting: '여기를 눌러 쓰기 시작', fix: '수정', fixThis: '이 부분 수정', source: 'Markdown 원문', tabHint: 'frac, ket, mk 등을 치고 Tab → 수식 틀', copiedMd: 'Markdown으로 복사했어요',
    emptyTitle: '답변을 담으면 여기에 나타나요', empty1: 'ChatGPT, Claude, Gemini에서 답변 위에 마우스를 올리고 <b>담기</b>를 누르세요. ▾를 누르면 폴더를 고를 수 있어요.', empty2: '데스크톱 앱에서는 답변의 <b>복사</b> 버튼을 누른 뒤 {k}을 누르세요. Chrome이 켜져 있으면 어느 앱에서든 저장돼요.', empty3: '그 밖의 사이트에서는 글을 드래그하고 오른쪽 클릭 → <b>선택한 부분을 pockénotes에 저장</b>을 쓰세요.',
    clipDenied: '클립보드를 읽지 못했어요. 이 창을 한 번 클릭한 뒤 다시 눌러 주세요.', clipNone: '클립보드에 글이 없어요. 답변의 복사 버튼을 먼저 눌러 주세요.',
    diskNone: '내 컴퓨터 폴더에 연결', diskNoneSub: '노트를 .md 파일로도 보관해요. 확장을 지워도 남고 Obsidian에서도 열려요.', diskAsk: '폴더 연결 다시 허용', diskAskSub: '"{f}" 폴더 접근을 허용해 주세요.', diskOk: '폴더: {f}', diskOkSub: '연결됨', diskErr: '폴더 동기화 문제', synced: '{t} 동기화됨', syncNow: '지금 동기화', changeFolder: '다른 폴더로 바꾸기', unlink: '연결 끊기 (파일은 그대로 남음)', linkedVault: 'Obsidian 보관함 안의 "{f}" 폴더에 연결했어요', linked: '"{f}" 폴더에 연결했어요', conflicts: '양쪽에서 고친 노트 {n}개는 "디스크 사본"으로 따로 남겼어요', folderGone: '폴더를 찾을 수 없어요. 옮겼거나 이름이 바뀌었는지 확인해 주세요.', whichFolder: '어느 폴더에 보관할까요?', choose: '폴더 고르기', diskCopy: '디스크 사본', tooMany: '폴더에 Markdown 파일이 5,000개를 넘어요. 더 작은 폴더를 골라 주세요.', untitled: '제목 없음',
    sortBy: '노트 정렬 기준', sortAdded: '추가한 시간', sortAnswered: '답변받은 시간', sortTitle: '제목', dirNew: '최신순', dirOld: '오래된순', dirAz: '가나다순', dirZa: '가나다 역순', answeredAt: '답변 {t}', addedAt: '추가 {t}',
    language: '언어', optPanel: '답변을 저장하면 옆 패널 열기', shortcut: '데스크톱 앱용 단축키', shortcutSub: '어느 앱에서든 답변을 복사한 뒤 {k}을 누르면 저장돼요.', shortcutNone: '지정된 단축키가 없어요.', change: '바꾸기', about: 'pockénotes는 오픈소스예요. 노트는 이 컴퓨터에만 저장돼요.',
  },
  ja: {
    pocket: 'ポケットへ', pocketed: '保存済み ✓', pocketTip: 'この回答を pockénotes に保存', pickFolder: 'フォルダを選ぶ', saveTo: '保存先', topLevel: '一番上',
    saved: '保存しました', updated: '保存済みのノートを更新しました', sourcesLost: '保存しましたが、出典 {n} か所は隠れたリンクをすべて読み取れませんでした。', already: 'すでに保存済みです', reloadPage: '拡張機能が更新されました。このページを再読み込みしてください。',
    readFail: 'この回答を読み取れませんでした。文章を選択し、右クリックから「選択部分を pockénotes に保存」を使ってください。', nothing: 'この回答には保存できる文章がありません。', saveFail: '保存できませんでした: {e}',
    mathLost: '保存しましたが、数式 {n} 個の元データが見つかりませんでした。この回答は、サイトのコピーボタンを押してから pockénotes の「貼り付け」を使うと正確です。', partial: '回答がまだ生成中のため、ここまでの部分だけを保存しました。',
    ctxSave: '選択部分を pockénotes に保存', clipEmpty: 'クリップボードが空です', clipEmptyMsg: '先に回答のコピーボタンを押してください。', clipSaved: 'pockénotes に保存しました', clipboard: 'クリップボード',
    notesList: 'ノート一覧', close: '閉じる', search: 'タイトルと本文を検索', newNote: '新規ノート', newFolder: '新規フォルダ', paste: '貼り付け', pasteTip: 'コピーした回答を新しいノートにする', list: '一覧', edit: '編集', done: '完了', editTip: 'Markdown 全体を編集 (⌘/Ctrl+E)', copy: 'コピー', copied: 'コピー済み', copyTip: 'Markdown としてコピー', popout: '別窓', popoutTip: '別のウィンドウで開く', settings: '設定',
    noNotes: 'まだノートがありません。AI の回答にマウスを重ねて「ポケットへ」を押してください。', trash: 'ゴミ箱 {n}', restore: '元に戻す', wipe: '完全に削除', wipeAll: 'ゴミ箱を空にする ({n} 件)', wipeAsk: 'ノート {n} 件を完全に削除しますか？元に戻せません。', name: '名前', menuFor: '{t} のメニュー', here: '保存先',
    setHere: 'ここを保存先にする', setHereDone: '今後の回答は「{t}」に保存されます', unsetHere: '保存先を解除', newNoteIn: 'この中に新規ノート', newFolderIn: 'この中に新規フォルダ', rename: '名前を変更', move: 'フォルダへ移動', del: '削除', noFolders: '移動先のフォルダがありません。先にフォルダを作ってください。', trashed: '「{t}」をゴミ箱に移しました', undo: '元に戻す', noHits: '「{q}」を含むノートはありません。',
    title: 'タイトル', openChat: '元のチャットを開く', myQuestion: '自分の質問: ', addMemo: 'ここにメモを追加', startWriting: 'ここをクリックして書き始める', fix: '編集', fixThis: 'この部分を編集', source: 'Markdown ソース', tabHint: 'frac, ket, mk などを入力して Tab → 数式のひな形', copiedMd: 'Markdown としてコピーしました',
    emptyTitle: '保存した回答がここに表示されます', empty1: 'ChatGPT、Claude、Gemini で回答にマウスを重ね、<b>ポケットへ</b>を押します。▾ でフォルダを選べます。', empty2: 'デスクトップアプリでは、回答の<b>コピー</b>ボタンを押してから {k} を押します。Chrome が起動していれば、どのアプリからでも保存できます。', empty3: 'その他のサイトでは、文章を選択し、右クリックから<b>選択部分を pockénotes に保存</b>を選びます。',
    clipDenied: 'クリップボードを読み取れませんでした。このウィンドウを一度クリックしてから、もう一度お試しください。', clipNone: 'クリップボードに文章がありません。先に回答のコピーボタンを押してください。',
    diskNone: 'パソコンのフォルダに接続', diskNoneSub: 'ノートを .md ファイルとしても保管します。拡張機能を削除しても残り、Obsidian でも開けます。', diskAsk: 'フォルダを再度許可', diskAskSub: '「{f}」へのアクセスを許可してください。', diskOk: 'フォルダ: {f}', diskOkSub: '接続済み', diskErr: 'フォルダ同期の問題', synced: '{t} に同期しました', syncNow: '今すぐ同期', changeFolder: '別のフォルダにする', unlink: '接続を解除（ファイルは残ります）', linkedVault: 'Obsidian の保管庫内の「{f}」フォルダに接続しました', linked: '「{f}」フォルダに接続しました', conflicts: '両方で変更されたノート {n} 件は「ディスク版」として別に残しました', folderGone: 'フォルダが見つかりません。移動や名前の変更がないか確認してください。', whichFolder: 'ノートをどこに保管しますか？', choose: 'フォルダを選ぶ', diskCopy: 'ディスク版', tooMany: 'このフォルダには Markdown ファイルが 5,000 個以上あります。より小さいフォルダを選んでください。', untitled: '無題',
    sortBy: '並べ替え', sortAdded: '追加した日時', sortAnswered: '回答の日時', sortTitle: 'タイトル', dirNew: '新しい順', dirOld: '古い順', dirAz: '昇順', dirZa: '降順', answeredAt: '回答 {t}', addedAt: '追加 {t}',
    language: '言語', optPanel: '回答を保存したらサイドパネルを開く', shortcut: 'デスクトップアプリ用ショートカット', shortcutSub: 'どのアプリでも、回答をコピーして {k} を押すと保存されます。', shortcutNone: 'ショートカットが設定されていません。', change: '変更', about: 'pockénotes はオープンソースです。ノートはこのパソコンにのみ保存されます。',
  },
  zh: {
    pocket: '收进口袋', pocketed: '已收好 ✓', pocketTip: '将此回答保存到 pockénotes', pickFolder: '选择文件夹', saveTo: '保存到', topLevel: '最上层',
    saved: '已保存', updated: '已更新保存过的笔记', sourcesLost: '已保存，但有 {n} 处来源的隐藏链接未能全部读取。', already: '这条回答已经保存过了', reloadPage: '扩展已更新，请刷新此页面。',
    readFail: '无法读取这条回答。请选中文字，点击右键，选择"将所选内容保存到 pockénotes"。', nothing: '这条回答没有可保存的文字。', saveFail: '保存失败：{e}',
    mathLost: '已保存，但有 {n} 个公式找不到源代码。对于这条回答，先点网站的复制按钮，再用 pockénotes 的"粘贴"会更准确。', partial: '这条回答还在生成中，只保存了目前的部分。',
    ctxSave: '将所选内容保存到 pockénotes', clipEmpty: '剪贴板是空的', clipEmptyMsg: '请先点击回答的复制按钮。', clipSaved: '已保存到 pockénotes', clipboard: '剪贴板',
    notesList: '笔记列表', close: '关闭', search: '搜索标题和正文', newNote: '新笔记', newFolder: '新文件夹', paste: '粘贴', pasteTip: '把复制的回答变成新笔记', list: '列表', edit: '编辑', done: '完成', editTip: '编辑全部 Markdown 源文本 (⌘/Ctrl+E)', copy: '复制', copied: '已复制', copyTip: '复制为 Markdown', popout: '新窗口', popoutTip: '在单独窗口中打开', settings: '设置',
    noNotes: '还没有笔记。把鼠标移到 AI 回答上，点击"收进口袋"。', trash: '回收站 {n}', restore: '恢复', wipe: '永久删除', wipeAll: '清空回收站 ({n})', wipeAsk: '要永久删除 {n} 条笔记吗？此操作无法撤销。', name: '名称', menuFor: '{t} 的菜单', here: '保存位置',
    setHere: '将新回答保存到这里', setHereDone: '新回答将保存到"{t}"', unsetHere: '取消保存位置', newNoteIn: '在此新建笔记', newFolderIn: '在此新建文件夹', rename: '重命名', move: '移动到文件夹', del: '删除', noFolders: '没有其他文件夹，请先新建一个。', trashed: '已将"{t}"移到回收站', undo: '撤销', noHits: '没有包含"{q}"的笔记。',
    title: '标题', openChat: '打开原对话', myQuestion: '我的问题：', addMemo: '在这里添加自己的笔记', startWriting: '点击这里开始书写', fix: '编辑', fixThis: '编辑这一部分', source: 'Markdown 源文本', tabHint: '输入 frac、ket、mk 等再按 Tab → 公式模板', copiedMd: '已复制为 Markdown',
    emptyTitle: '收好的回答会显示在这里', empty1: '在 ChatGPT、Claude 或 Gemini 中，把鼠标移到回答上，点击<b>收进口袋</b>。点 ▾ 可以选择文件夹。', empty2: '在桌面应用中，先点回答的<b>复制</b>按钮，再按 {k}。只要 Chrome 在运行，任何应用都可以使用。', empty3: '在其他网站，选中文字，点击右键，选择<b>将所选内容保存到 pockénotes</b>。',
    clipDenied: '无法读取剪贴板。请先点一下此窗口，然后重试。', clipNone: '剪贴板中没有文字。请先点击回答的复制按钮。',
    diskNone: '连接电脑上的文件夹', diskNoneSub: '同时把每条笔记保存为 .md 文件。即使删除扩展，文件也会保留，还能用 Obsidian 打开。', diskAsk: '重新允许访问文件夹', diskAskSub: '请允许访问"{f}"。', diskOk: '文件夹：{f}', diskOkSub: '已连接', diskErr: '文件夹同步出现问题', synced: '已于 {t} 同步', syncNow: '立即同步', changeFolder: '换一个文件夹', unlink: '断开连接（文件会保留）', linkedVault: '已连接到 Obsidian 仓库中的"{f}"文件夹', linked: '已连接到"{f}"文件夹', conflicts: '有 {n} 条笔记在两边都被修改，另一版本已另存为"磁盘副本"', folderGone: '找不到文件夹。请检查它是否被移动或重命名。', whichFolder: '笔记要保存在哪里？', choose: '选择文件夹', diskCopy: '磁盘副本', tooMany: '此文件夹中的 Markdown 文件超过 5,000 个，请选择较小的文件夹。', untitled: '无标题',
    sortBy: '排序方式', sortAdded: '添加时间', sortAnswered: '回答时间', sortTitle: '标题', dirNew: '最新在前', dirOld: '最早在前', dirAz: '升序', dirZa: '降序', answeredAt: '回答于 {t}', addedAt: '添加于 {t}',
    language: '语言', optPanel: '保存回答时打开侧边栏', shortcut: '桌面应用快捷键', shortcutSub: '在任何应用中复制回答，然后按 {k} 即可保存。', shortcutNone: '尚未设置快捷键。', change: '更改', about: 'pockénotes 是开源软件。笔记只保存在这台电脑上。',
  },
};

let lang = 'en';
export const getLang = () => lang;
export const setLang = (l) => { lang = DICT[l] ? l : 'en'; };
export const locale = () => LOCALE[lang];
export const t = (key, vars = {}) => (DICT[lang][key] ?? DICT.en[key] ?? key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
/** Load the saved language and keep it current; `onSwitch` runs whenever the user picks another one. */
export async function initLang(onSwitch) {
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.lang) { setLang(c.lang.newValue); onSwitch?.(); } });
  setLang((await chrome.storage.local.get({ lang: 'en' })).lang);
}
