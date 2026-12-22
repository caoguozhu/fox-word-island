#!/usr/bin/env python3
"""把 web/ 里拆开的网页拼成安卓包用的单个 index.html（外壳只认这一个文件）。
用法：python3 tools/build_html.py 输出文件
"""
import json, re, sys
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent / 'web'
STRICT = "'use strict';\n"


def read(name):
    return (WEB / name).read_text(encoding='utf-8').replace('\r\n', '\n').removesuffix('\n')


def build():
    page = read('index.html')
    page = page.replace('<link rel="stylesheet" href="css/app.css">',
                        '<style>' + read('css/app.css') + '\n</style>')
    # 词库去掉注释和换行，压成一行
    src = read('data/words.js')
    books = json.loads(src[src.index('const bookData=') + len('const bookData='):].rstrip(';'))
    data = 'const bookData=' + json.dumps(books, ensure_ascii=False, separators=(',', ':')) + ';'
    app = [read('js/' + n) for n in ('storage.js', 'app.js', 'progress.js', 'parent-push.js', 'parent-qr.js', 'start.js')]
    # 拼成一段后，严格模式声明只留最前面那一句
    app = [app[0]] + [t[len(STRICT):] if t.startswith(STRICT) else t for t in app[1:]]
    code = ('<script>' + data + '\n' + read('js/lessons.js') + '\n</script><script>' + read('js/art.js')
            + '\n</script><script>' + '\n'.join(app) + '\n</script>')
    tags = re.search(r'(<script src="[^"]+"></script>\n?)+', page)
    names = re.findall(r'src="([^"]+)"', tags.group())
    want = ['data/words.js', 'js/lessons.js', 'js/art.js', 'js/storage.js', 'js/app.js', 'js/progress.js',
            'js/parent-push.js', 'js/parent-qr.js', 'js/start.js']
    if names != want:
        sys.exit('web/index.html 里的脚本清单变了，请同步改 tools/build_html.py：' + str(names))
    page = page[:tags.start()] + code + '\n' + page[tags.end():]
    return (page + '\n').replace('\n', '\r\n').encode('utf-8')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    Path(sys.argv[1]).write_bytes(build())
