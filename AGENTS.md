先读 caoguozhu/ai-rules 仓库的 RULES.md

# 本仓库的规矩
- 这是“小狐单词岛”（人教版英语背单词），源码由安装包 1.3.1 还原，经过见 `docs/HANDOFF.md`。
- `web/` 是网页本体，直接打开 `web/index.html` 就能用，不需要安装依赖；作者在 Windows 上双击 `双击启动.bat`。
- `android/` 是安卓外壳，只认单个 index.html。`tools/build_html.py` 负责把 `web/` 拼成一个文件；`web/index.html` 里增减脚本时要同步改它。
- 测试：`node tests/e2e.test.js`（需要 Playwright）。打包：`bash android/build.sh`。
- 发新版要把 `android/AndroidManifest.xml` 的 versionCode 加 1。
- 不要改虚拟网址 `https://island.invalid/index.html` 和存档键 `fox.pep.v1`，否则旧学习记录读不到。
- `web/data/words.js` 里不要插词、删词、换顺序：学习记录是按位置认词的，先做完固定编号再改词库。
- 签名钥匙和密码不进仓库。`安装包/` 不进仓库。
