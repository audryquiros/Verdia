from pathlib import Path
from zipfile import ZipFile
from io import BytesIO
from PIL import Image,ImageDraw
from pypdf import PdfReader
import pypdfium2 as pdfium
base=Path.home()/'Downloads'
out=Path('tmp/pdfs/verdia-brand'); out.mkdir(parents=True,exist_ok=True)
src=next(base.glob('Libro_de_Marca_Verdia_Borrador_Visual_v2*.pdf'))
with ZipFile(base/'Verdia.zip') as z:
    inputs=[('borrador',src.read_bytes())]+[(n,z.read(n)) for n in z.namelist()]
canvases=[]
for name,data in inputs:
    reader=PdfReader(BytesIO(data))
    doc=pdfium.PdfDocument(data)
    print(f'===== {name} ({len(reader.pages)}) =====')
    for i,p in enumerate(reader.pages):
        print((p.extract_text() or '[sin texto]')[:5500])
        img=doc[i].render(scale=0.75).to_pil().convert('RGB')
        img.thumbnail((360,240))
        tile=Image.new('RGB',(380,270),'#e2e9e3')
        tile.paste(img,((380-img.width)//2,4))
        ImageDraw.Draw(tile).text((12,248),f'{name} / {i+1}', fill='black')
        canvases.append(tile)
for start in range(0,len(canvases),12):
    group=canvases[start:start+12]
    sheet=Image.new('RGB',(380*3,270*((len(group)+2)//3)),'white')
    for i,img in enumerate(group):
        sheet.paste(img,(380*(i%3),270*(i//3)))
    sheet.save(out/f'ref-{start//12}.png')

