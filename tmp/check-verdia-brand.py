
from pathlib import Path
from zipfile import ZipFile
from pypdf import PdfReader
from PIL import Image, ImageDraw
import pypdfium2 as pdfium
import xml.etree.ElementTree as ET
root=Path('output/pdf')
pdf=root/'Verdia_Libro_de_Marca_Borrador_Visual.pdf'
zpath=root/'Verdia_Laminas_para_Figma.zip'
r=PdfReader(pdf)
d=pdfium.PdfDocument(pdf)
assert len(r.pages)==14
out=Path('tmp/pdfs/verdia-brand')
with ZipFile(zpath) as z:
    assert z.testzip() is None
    names=[x for x in z.namelist() if x.endswith('.svg')]
    assert len(names)==len(r.pages)
    for x in names:
        s=ET.fromstring(z.read(x))
        assert s.attrib['viewBox']=='0 0 1280 720'
for start in range(0,len(d),4):
    n=min(4,len(d)-start)
    sheet=Image.new('RGB',(1300, 395*((n+1)//2)),'#dde6de')
    for j in range(n):
        i=start+j
        page=r.pages[i]
        assert tuple(page.mediabox)[2:]==(960,540)
        print(i+1, len(page.extract_text()), len(page.get('/Resources',{}).get('/Font',{})))
        full=d[i].render(scale=1.33).to_pil().convert('RGB')
        full.save(out/f'pagina-{i+1:02}.png')
        full.thumbnail((630,355))
        x=10+(j%2)*650
        y=10+(j//2)*395
        sheet.paste(full,(x,y))
        ImageDraw.Draw(sheet).text((x,y+360),f'{i+1:02}',fill='#205840')
    sheet.save(out/f'proof-{start//4}.png')

