"""Build the same single HTML for desktop, offline use and Sites."""
from base64 import b64encode
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parent
src = root / 'src'
dist = root / 'dist'
dist.mkdir(exist_ok=True)
page = (src/'index.html').read_text(encoding='utf-8')
css = (src/'style.css').read_text(encoding='utf-8')
logo = b64encode((src/'smart-portion-logo.webp').read_bytes()).decode('ascii')
page = page.replace('src="smart-portion-logo.webp"', f'src="data:image/webp;base64,{logo}"')
page = page.replace('<link rel="stylesheet" href="style.css">', '<style>\n'+css+'</style>')
def inline(match):
    code = (src/match[1]).read_text(encoding='utf-8')
    return '<script>\n'+code+'</script>'
scripts = re.findall(r'<script defer src="([^"]+)"></script>', page)
code = '\n'.join(inline(match) for match in re.finditer(r'<script defer src="([^"]+)"></script>', page))
page = re.sub(r'<script defer src="[^"]+"></script>\n?', '', page).replace('</body>', code+'\n</body>')
assert scripts == ['config.js', 'model.js', 'app.js']
(dist/'index.html').write_text(page, encoding='utf-8')
for leftover in ('app.js','model.js','style.css','sentetik-ogunler.csv'):
    (dist/leftover).unlink(missing_ok=True)
with ZipFile(dist/'smart-portion.zip','w',ZIP_DEFLATED) as archive:
    archive.writestr('smart-portion/dist/index.html', page)
    for file in ('README.md', 'requirements.txt', 'train.py', 'build.py',
                 '.vscode/tasks.json', 'data/sentetik-ogunler.csv', 'data/evaluation.json',
                 'src/index.html', 'src/config.js', 'src/model.js', 'src/app.js', 'src/style.css', 'src/smart-portion-logo.webp'):
        archive.write(root/file, 'smart-portion/'+file)
assert 'Sentetik veri' not in page and 'Yarışma prototipi' not in page
