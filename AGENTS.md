先读 caoguozhu/ai-rules 仓库的 RULES.md

# 本仓库的规矩
- 这是“单词书包”（人教版英语背单词，2.0 以前叫“小狐单词岛”），源码由安装包 1.3.1 还原，经过见 `docs/HANDOFF.md`。
- `web/` 是网页本体，直接打开 `web/index.html` 就能用，不需要安装依赖；作者在 Windows 上双击 `双击启动.bat`。
- 界面、图片、文案里不要出现狐狸和“小狐”（作者明确要求）；只有词库里的单词 fox 和内部编号（代码包名、`window.Fox`、存档键）保留。
- 不加花哨功能（星星、小游戏、日历之类）；学习流程在 `web/js/study.js`，复习日期表是 `web/js/lessons.js` 的 `REVIEWS`。
- `android/` 是安卓外壳，只认单个 index.html。`tools/build_html.py` 负责把 `web/` 拼成一个文件；`web/index.html` 里增减脚本时要同步改它。图片和字体放 `web/art/`，用 `art/文件名` 引用，打包时会自动写进单文件。
- 测试：`node tests/e2e.test.js`（需要 Playwright）。正式包：GitHub 的 Actions →“打正式安装包”（钥匙在 Secrets 的 `SIGNING_KEY`，原件在作者电脑的“文档\单词书包钥匙”，由 `制作签名钥匙.bat` 生成，绝不能换）。云端试打包：`bash android/build.sh`；给作者试用：`TRIAL=1 bash android/build.sh`（另一个包名，不碰已装的正式版）。
- 样式要照顾没更新过网页组件的旧手机：不要用 `inset`（Chrome 87 以下不认，弹窗会显示不出来），不要用 flex 的 `gap`（Chrome 84 以下不认）。
- 发新版要把 `android/AndroidManifest.xml` 的 versionCode 加 1。
- 不要改虚拟网址 `https://island.invalid/index.html` 和存档键 `fox.pep.v1`，否则旧学习记录读不到。
- 改词库（`web/data/words.js`）：每个词最后一项是固定编号，学习记录靠它认词。可以插词、删词、换顺序、改中文；已有编号不能改，删掉的编号不能再给别的词用。新词用新编号（如 `6b_n1`），并在 `web/data/word-ids.txt` 末尾登记，测试会检查。
- 存档的读、写、备份都在 `web/js/storage.js`。改存档结构时要让 `tidy()` 继续认得旧存档，并在 `tests/storage.test.js` 加一条。
- 导入的备份是外来文件，内容会显示在页面上，新增字段必须在 `tidy()` 里校验。
- 仓库是公开的：签名钥匙、密码、令牌、学生信息不进仓库。`安装包/` 不进仓库。
