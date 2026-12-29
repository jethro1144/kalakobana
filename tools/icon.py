# The icon: a letter on squared paper, ringed with the red pen, on the green cover. -> web/icon-*.png
import base64, pathlib
from playwright.sync_api import sync_playwright
F = base64.b64encode(pathlib.Path('node_modules/@fontsource-variable/noto-sans-georgian/files/noto-sans-georgian-georgian-standard-normal.woff2').read_bytes()).decode()
H = f"""<style>@font-face{{font-family:N;font-weight:100 900;font-stretch:62.5% 100%;src:url(data:font/woff2;base64,{F})}}*{{margin:0}}body{{width:512px;height:512px;background:#1d7a5f;display:grid;place-items:center;overflow:hidden}}
div{{width:372px;height:372px;border-radius:10px;background:linear-gradient(#cfe0f0 2px,transparent 2px) 0 -1px/46.5px 46.5px,linear-gradient(90deg,#cfe0f0 2px,transparent 2px) -1px 0/46.5px 46.5px,#fcfdff;display:grid;place-items:center;position:relative}}b{{font:800 216px/1 N;font-stretch:80%;color:#2a3cc0;translate:0 -4%}}svg{{position:absolute;inset:16px;fill:none;stroke:#cf1f2b;stroke-width:5;stroke-linecap:round;overflow:visible}}</style><div><b>ქ</b><svg viewBox="0 0 100 100"><path d="M66 7C40-2 8 14 5 47c-3 32 21 50 47 49 28-1 46-22 44-49C94 21 74 5 45 8"/></svg></div>"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for n in (180, 192, 512): pg = b.new_page(viewport={'width': 512, 'height': 512}, device_scale_factor=n / 512); pg.set_content(H); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(300); pg.screenshot(path=f'web/icon-{n}.png'); pg.close()
    b.close()
