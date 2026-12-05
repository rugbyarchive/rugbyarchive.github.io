"""Native phone navigation is present before scripts execute; desktop links stay put."""
from pathlib import Path
import re

def build(site):
    for p in list(site.glob('*.html'))+list((site/'team').glob('*.html'))+list((site/'rivalry').glob('*.html')):
        text=p.read_text(encoding='utf-8')
        text=re.sub(r'<details class="mobile-menu static-menu">.*?</details>\s*','',text,flags=re.S)
        nav=re.search(r'<nav class="mainnav"[^>]*>.*?</nav>',text,re.S)
        if not nav:continue
        mobile=nav[0].replace('class="mainnav"','class="mobile-nav"').replace('aria-label="Main navigation"','aria-label="Mobile navigation"')
        text=text[:nav.start()]+'<details class="mobile-menu static-menu"><summary>Menu</summary>'+mobile+'</details>\n'+text[nav.start():]
        p.write_text(text,encoding='utf-8',newline='\n')

if __name__=='__main__':build(Path(__file__).resolve().parents[1])
