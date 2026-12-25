"""화면에 쓰는 글자만 골라 글꼴을 작게 만든다.  python3 tools/fonts.py <@fontsource 폴더>
글꼴: Jua, IBM Plex Sans KR (둘 다 SIL Open Font License 1.1). 결과: apps/client/src/fonts/*.woff2, fonts.css"""
import glob, os, re, subprocess, sys, tempfile
from fontTools.ttLib import TTFont
from fontTools.merge import Merger
src, root = sys.argv[1], os.path.join(os.path.dirname(__file__), '..')
text = ''.join(open(f, encoding='utf8').read() for f in glob.glob(f'{root}/apps/client/src/**/*.ts', recursive=True) + glob.glob(f'{root}/packages/shared/src/*.ts'))
need = {c for c in text if ord(c) >= 32} | set(map(chr, range(32, 127))) | set('·…“”‘’×→')
os.makedirs(f'{root}/apps/client/src/fonts', exist_ok=True); css = ['/* tools/fonts.py가 만든 파일. 직접 고치지 않는다. */']
for name, pkg, weight in (('NC Jua', 'jua', 400), ('NC Plex', 'ibm-plex-sans-kr', 600)):
    left, parts = set(need), []
    with tempfile.TemporaryDirectory() as tmp:
        for f in sorted(glob.glob(f'{src}/{pkg}/files/{pkg}-*-{weight}-normal.woff2')):
            font = TTFont(f); have = left & set(map(chr, font.getBestCmap()))
            if not have: continue
            left -= have; out = f'{tmp}/{len(parts)}.ttf'
            subprocess.run(['pyftsubset', f, f'--unicodes={",".join(f"U+{ord(c):04X}" for c in have)}', f'--output-file={out}', '--layout-features=', '--no-hinting', '--name-IDs=1,2'], check=True); parts.append(out)
        merged = Merger().merge(parts); file = f'{pkg}-{weight}.woff2'; merged.flavor = 'woff2'; merged.save(f'{root}/apps/client/src/fonts/{file}')
    css.append(f'@font-face{{font-family:"{name}";src:url("./fonts/{file}") format("woff2");font-weight:{weight};font-display:swap}}')
    print(name, len(need - left), '자,', os.path.getsize(f'{root}/apps/client/src/fonts/{file}') // 1024, 'KB, 빠진 글자:', ''.join(sorted(left))[:40])
open(f'{root}/apps/client/src/fonts.css', 'w', encoding='utf8').write('\n'.join(css) + '\n')
