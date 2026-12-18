import base64
import json
import pathlib
import subprocess
import sys

root = pathlib.Path(__file__).resolve().parent
src = root / 'src'


def read(name):
    return (src / name).read_text(encoding='utf-8').strip('\n')


script = "(function () {\n'use strict';\n\n" + '\n\n'.join(
    path.read_text(encoding='utf-8').strip('\n') for path in sorted((src / 'js').glob('*.js'))
) + '\n})();'

portraits = json.dumps({p.stem: 'data:image/webp;base64,' + base64.b64encode(p.read_bytes()).decode() for p in sorted((src / 'portraits').glob('*.webp'))})
script = script.replace('{{PORTRAITS}}', portraits)

check = root / '.build-check.js'
check.write_text(script, encoding='utf-8')
result = subprocess.run(['node', '--check', str(check)], capture_output=True, text=True)
check.unlink()
if result.returncode:
    sys.exit(result.stderr)

logo = 'data:image/webp;base64,' + base64.b64encode((src / 'logo.webp').read_bytes()).decode()
page = '\n'.join([
    read('head.html'),
    '<style>', read('font.css'), read('style.css'), '</style>',
    '</head>', '<body>',
    read('sprite.html'), read('loader_div.html'), read('loader_block.html'),
    read('body.html').replace('{{LOGO}}', logo),
    '<script>', script, '</script>',
    '</body>', '</html>', ''
])
(root / 'index.html').write_text(page, encoding='utf-8')
print(len(page))
