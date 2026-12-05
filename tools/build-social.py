"""Static share metadata; URL fragments are client-only and cannot have unique cards."""
from pathlib import Path
from html import escape, unescape
import re

ORIGIN='https://rugbyarchive.github.io/'
IMAGE=ORIGIN+'assets/share-card.png'
ALT="Nuck's Rugby Archive. Rugby history, match by match, since 1871."

def build(site):
    pages=list(site.glob('*.html'))+list((site/'team').glob('*.html'))+list((site/'rivalry').glob('*.html'))
    for p in pages:
        text=p.read_text(encoding='utf-8')
        title=re.search(r'<title>(.*?)</title>',text,re.S)
        if not title or p.name=='404.html':continue
        title=unescape(title[1])
        # Attribute whitespace varies in hand-maintained pages. Do not depend on formatting.
        description=re.search(r'<meta\s+name="description"\s+content="([^"]*)"\s*/?>',text,re.S)
        if not description:raise ValueError('Missing page description: '+str(p))
        desc=unescape(description[1])
        if p.name=='index.html':
            desc='Explore recorded men’s rugby results since 1871, with filters for teams, dates, venues and scores. Coverage and individual match details remain incomplete.'
            text=text[:description.start()]+f'<meta name="description" content="{escape(desc,quote=True)}" />'+text[description.end():]
        filename=p.relative_to(site).as_posix()
        url=ORIGIN+('' if filename=='index.html' else filename)
        canonical=re.search(r'<link\s+rel="canonical"\s+href="([^"]*)"',text)
        if canonical and unescape(canonical[1])!=url:raise ValueError('Canonical differs: '+filename)
        # Rebuild one coherent set; inherited About tags must not survive on generated pages.
        text=re.sub(r'\s*<meta\s+(?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>', '',text,flags=re.S)
        tags={'og:type':'website','og:site_name':"Nuck's Rugby Archive",'og:title':title,'og:description':desc,'og:url':url,'og:image':IMAGE,'og:image:type':'image/png','og:image:width':'1200','og:image:height':'630','og:image:alt':ALT}
        block='\n'.join(f'<meta property="{k}" content="{escape(v,quote=True)}" />' for k,v in tags.items())
        twitter={'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':desc,'twitter:image':IMAGE,'twitter:image:alt':ALT}
        block+='\n'+'\n'.join(f'<meta name="{k}" content="{escape(v,quote=True)}" />' for k,v in twitter.items())
        text=text.replace('</head>',block+'\n</head>')
        p.write_text(text,encoding='utf-8',newline='\n')

if __name__=='__main__':build(Path(__file__).resolve().parents[1])
