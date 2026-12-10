
from pathlib import Path
from functools import lru_cache
from io import BytesIO
from zipfile import ZipFile, ZIP_DEFLATED
from html import escape
from base64 import b64encode
from PIL import Image, ImageFont
import re, unicodedata

root=Path.cwd()
work=root/'tmp/pdfs/verdia-brand'
out=root/'output/pdf'
out.mkdir(parents=True,exist_ok=True)
W,H=1280,720
F,G,C,S,D,B='#285E45','#A9D29A','#F3F6EF','#E4EDE1','#26342B','#FFFFFF'
ink='#486356'
A=root/'frontend/src/assets'
pages=[]
names=[]

def svg_content(path):
    return path.read_text(encoding='utf-8').split('>',1)[1].rsplit('</svg>',1)[0]

leaf=svg_content(A/'brand/leaves/hoja.svg')
logo=svg_content(A/'brand/logos/logo.svg')
branches=[svg_content(A/f'brand/botanical/group-{n}.svg') for n in [9,10]]
word=re.sub(r'fill="#[A-Fa-f0-9]{6}"',lambda m:m[0],logo)

@lru_cache
def font(family,sz,weight):
    file='Outfit.ttf' if family=='Outfit' else 'NunitoSans.ttf'
    ft=ImageFont.truetype(str(work/'fonts'/file),sz)
    axes=ft.get_variation_axes()
    ft.set_variation_by_axes([weight if a['name']==b'Weight' else a['default'] for a in axes])
    return ft

class Page:
    def __init__(self,title,bg=C,dark=False):
        self.title=title
        self.items=[]
        self.n=len(pages)+1
        self.rect(0,0,W,H,bg)
        self.bg=bg
        self.dark=dark
        pages.append(self)
        names.append(title)
    def add(self,s): self.items.append(s)
    def rect(self,x,y,w,h,fill=B,r=0,stroke=None):
        st=f' stroke="{stroke}"' if stroke else ''
        self.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"{st}/>')
    def line(self,x1,y1,x2,y2,stroke=S,sw=1):
        self.add(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" stroke-width="{sw}"/>')
    def circle(self,x,y,r,fill):
        self.add(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}"/>')
    def txt(self,x,y,s,sz=22,fill=None,weight=400,family='Nunito Sans',width=None,lead=None,track=0):
        fill=fill or (C if self.dark else D)
        step=lead or round(sz*1.29)
        for phrase in s.split('\n'):
            lines=[phrase]
            if width:
                last=''
                lines=[]
                for chunk in phrase.split():
                    test=f'{last} {chunk}'.strip()
                    ft=font(family,sz,weight)
                    if last and ft.getlength(test)+track*len(test)>width:
                        lines.append(last)
                        last=chunk
                    else:
                        last=test
                if last: lines.append(last)
            for ln in lines:
                last=font(family,sz,weight).getlength(ln)+len(ln)*track
                if x+last>W+2 or y>H: raise ValueError((self.title,x,y,ln,last))
                self.add(f'<text x="{x}" y="{y}" fill="{fill}" font-family="{family}" font-weight="{weight}" font-size="{sz}" letter-spacing="{track}">{escape(ln)}</text>')
                y+=step
        return y
    def title_at(self,x,y,s,sz=50,**kw):
        return self.txt(x,y,s,sz,weight=650,family='Outfit',**kw)
    def label(self,x,y,s,fill=None,sz=14):
        return self.txt(x,y,s,sz,fill or (G if self.dark else F),weight=800,track=1.5)
    def graphic(self,data,x,y,scale=1,opacity=1):
        self.add(f'<g transform="translate({x} {y}) scale({scale})" opacity="{opacity}">{data}</g>')
    def logo(self,x,y,w,light=False):
        data=logo
        if light:
            data=re.sub(r'fill="#[a-fA-F0-9]{6}"',f'fill="{C}"',data)
        self.graphic(data,x,y,w/1790)
    def wordmark(self,x,y,w,light=False):
        data=re.sub(r'fill="#[a-fA-F0-9]{6}"',f'fill="{C}"',word) if light else word
        self.add(f'<g transform="translate({x} {y}) scale({w/1305})"><g transform="translate(-483 0)">{data.split("<path",1)[0]}'+''.join('<path'+z for z in data.split('<path')[1:] if not any(part in z for part in ['M212.233','M206.439','M196.756','M104.689','M225.415','M212.928']))+'</g></g>')
    def img(self,path,x,y,w,h,bg=None):
        a=Image.open(path).convert('RGBA')
        if bg: a=Image.alpha_composite(Image.new('RGBA',a.size,bg),a)
        a.thumbnail((int(w*1.4),int(h*1.4)))
        sink=BytesIO()
        if bg:
            a.convert('RGB').save(sink,format='JPEG',quality=87,optimize=True)
            mime='jpeg'
        else:
            a.save(sink,format='PNG',optimize=True)
            mime='png'
        uri=b64encode(sink.getvalue()).decode()
        self.add(f'<image x="{x}" y="{y}" width="{w}" height="{h}" xlink:href="data:image/{mime};base64,{uri}"/>')
    def header(self,section,subtitle=None):
        self.label(72,62,section.upper())
        self.title_at(72,127,self.title,54)
        if subtitle: self.txt(74,163,subtitle,20,fill=C if self.dark else ink,width=1126)
    def footer(self):
        col=G if self.dark else F
        self.line(72,655,1208,655,col,0.8)
        self.label(72,686,'VERDIA  /  LIBRO DE MARCA',col,11)
        self.label(1090,686,f'2026    /    {self.n:02}',col,11)
    def export(self):
        return f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img"><title>{escape(self.title)}</title>'+''.join(self.items)+'</svg>'

p=Page('Libro de marca')
p.graphic(branches[0],-164,420,.56,.48)
p.rect(776,0,504,720,S)
p.graphic(branches[1],1065,-145,.68,.4)
p.logo(74,63,166)
p.label(76,212,'PRIMERA EDICIÓN  /  2026')
p.title_at(71,320,'Libro',112,fill=F)
p.title_at(71,419,'de marca',112,fill=F)
p.txt(77,484,'Identidad visual y experiencia de producto',23,fill=ink)
p.txt(77,621,'Borrador visual',18,fill=F,weight=800)
p.graphic(leaf,839,236,.77)
p.txt(835,592,'Tu dinero, tus decisiones,',26,fill=F,family='Outfit',weight=600)
p.txt(835,625,'más tranquilidad.',26,fill=F,family='Outfit',weight=600)

p=Page('Índice')
p.header('Libro de marca','De la esencia de Verdia a su aplicación en el producto.')
for i,(name,page) in enumerate([
    ('Propósito y personalidad','03'),('Logo y usos','04'),('Paleta de marca','05'),
    ('Color en el producto','06'),('Tipografía','07'),('Lenguaje gráfico','08'),
    ('Vera','09'),('Sistema de interfaz','10'),('Aplicaciones de marca','11'),
    ('Experiencia y accesibilidad','12'),('Voz de marca','13'),('Cierre y pendientes','14')]):
    x=74+579*(i//6); y=214+(i%6)*65
    p.line(x,y+42,x+550,y+42,'#C6DAC7')
    p.label(x,y+22,page)
    p.title_at(x+56,y+25,name,27)
p.footer()

p=Page('Propósito y personalidad')
p.header('Fundamentos','Verdia reúne ingresos, gastos, presupuestos, deudas y metas en un mismo espacio.')
p.rect(72,214,512,391,F,25)
p.title_at(104,290,'Entender tu dinero',45,fill=C)
p.title_at(104,344,'con más calma.',45,fill=C)
p.txt(105,402,'Para personas que quieren organizar sus finanzas y prefieren una experiencia clara, sencilla y cercana.',23,fill=C,width=420)
p.line(104,498,553,498,G)
p.txt(105,548,'Tú decides qué hacer con tu dinero.',22,fill=G,weight=800)
for i,(t,b) in enumerate([('Claridad','Explicamos la información con palabras cotidianas.'),('Tranquilidad','Mostramos contexto con un tono sereno.'),('Control','La persona decide y confirma cada acción importante.'),('Progreso','Hacemos visibles los avances pequeños y constantes.')]):
    x=610+(i%2)*305; y=214+(i//2)*204
    p.rect(x,y,293,187,S,21)
    p.title_at(x+23,y+59,t,31,fill=F)
    p.txt(x+24,y+104,b,20,width=239)
p.footer()

p=Page('Logo y usos')
p.header('Identidad visual','El isotipo de hojas y el logotipo son los elementos de firma de Verdia.')
p.rect(72,210,727,237,B,24)
p.label(100,245,'FIRMA DEL PRODUCTO')
p.logo(132,296,470)
p.rect(820,210,388,237,S,24)
p.label(848,245,'ISOTIPO')
p.graphic(leaf,958,268,.30)
p.txt(848,419,'Icono de app y favicon',18,fill=ink)
p.rect(72,467,544,132,S,19)
p.title_at(94,507,'Uso',26,fill=F)
p.txt(94,544,'Mantén la proporción y el contraste. Deja aire alrededor de la firma y utiliza el archivo de marca.',18,width=485)
p.rect(636,467,572,132,B,19)
p.title_at(658,507,'Por aprobar',26,fill=F)
p.txt(658,544,'Retícula, área de protección, tamaño mínimo y artes claro y monocromático.',18,width=515)
p.footer()

p=Page('Paleta de marca')
p.header('Identidad visual','Seis colores con funciones definidas para marca e interfaz.')
for i,(name,color,role) in enumerate([
    ('Verde bosque',F,'Acciones principales'),('Verde suave',G,'Progreso y acentos'),('Crema',C,'Fondos'),
    ('Grafito',D,'Texto principal'),('Salvia',S,'Superficies secundarias'),('Blanco',B,'Tarjetas y contraste')]):
    x=72+383*(i%3); y=210+191*(i//3)
    p.rect(x,y,370,170,color,20,'#CCDACE')
    tc=C if color in (F,D) else D
    p.title_at(x+24,y+55,name,31,fill=tc)
    p.txt(x+25,y+91,color,22,fill=tc,weight=800)
    p.txt(x+25,y+135,role,20,fill=tc)
p.txt(73,618,'En modo oscuro, conserva los roles y revisa el contraste de textos, controles y estados.',18,fill=ink)
p.footer()

p=Page('Color en el producto')
p.header('Identidad visual','El mismo concepto conserva su color y se reconoce también por su etiqueta o icono.')
expenses=[('Alimentación','#D96845'),('Servicios','#D49A24'),('Transporte','#7658C7'),('Entretenimiento','#D9788E'),('Salud','#4F8FC4'),('Hogar','#B87945'),('Salario','#5876A8'),('Viajes','#E28A3B'),('Tecnología','#5876C9'),('Educación','#A65BB8'),('Emergencias','#D45C5C'),('Préstamos','#9A6247'),('Tarjetas','#5B7895'),('Vivienda','#8068B8'),('Otros','#7A7D85')]
goals=[('Viajes','#5B9BD5'),('Emergencias','#6FAF7A'),('Vivienda','#3E9B8F'),('Educación','#8B72D8'),('Tecnología','#6574C4'),('Vehículo','#E49A52'),('Bienestar / Salud','#D96B6B'),('Otros','#8FAF9A')]
for x,w,cols,entries,title in [(72,725,3,expenses,'Categorías de movimientos'),(817,391,2,goals,'Categorías de metas')]:
    p.rect(x,205,w,366,B,23)
    p.title_at(x+24,251,title,27,fill=F)
    rows=(len(entries)+cols-1)//cols
    for i,(name,hexcode) in enumerate(entries):
        px=x+24+((w-30)//cols)*(i//rows); py=296+55*(i%rows)
        p.circle(px+8,py-6,8,hexcode)
        p.txt(px+25,py,name,16,weight=800)
        p.txt(px+25,py+18,hexcode,13,fill=ink)
p.txt(73,612,'Deudas: usa el color de la categoría asociada. Reserva el verde suave para el progreso general.',18,fill=ink)
p.footer()

p=Page('Tipografía')
p.header('Identidad visual','Outfit marca la jerarquía. Nunito Sans sostiene la lectura y la interacción.')
for x,fill,t,role,fam in [(72,S,'Outfit','Títulos y cifras destacadas','Outfit'),(650,B,'Nunito Sans','Interfaz y contenido','Nunito Sans')]:
    p.rect(x,210,558,308,fill,24)
    p.label(x+28,250,role.upper())
    p.txt(x+25,326,t,61,F,650 if fam=='Outfit' else 700,fam)
    p.txt(x+29,393,'Aa Bb Cc  0123456789',37,D,600,fam)
    p.txt(x+29,462,'¿Cuánto tienes disponible?',25,D,600,fam)
p.rect(72,543,1136,73,F,16)
p.txt(96,588,'Jerarquía de ejemplo',20,C,800)
p.txt(328,588,'Título 54 px    /    Subtítulo 27 px    /    Cuerpo 20 px    /    Etiqueta 14 px',18,C,600)
p.footer()

p=Page('Lenguaje gráfico')
p.header('Identidad visual','Las formas orgánicas acompañan la composición y dejan el foco en el contenido.')
p.rect(72,207,565,402,S,23)
p.graphic(branches[1],365,255,.40,.62)
p.graphic(leaf,151,276,.38)
p.title_at(102,552,'Formas orgánicas',32,fill=F)
p.txt(103,584,'Recursos botánicos de Verdia',18,fill=ink)
for i,(label,body) in enumerate([
    ('Superficies','Combina crema, salvia y blanco. Usa radios suaves y sombras discretas.'),
    ('Iconografía','Emplea trazos simples y acompaña los íconos con etiquetas cuando comuniquen estados.'),
    ('Datos y gráficos','Da prioridad a cifras, unidades y leyendas. Usa color y texto para distinguir categorías.')]):
    y=207+139*i
    p.rect(660,y,548,125,B,20)
    p.title_at(684,y+39,label,26,fill=F)
    p.txt(685,y+70,body,18,width=478)
p.footer()

p=Page('Vera')
p.header('Asistente financiero','Acompaña con explicaciones claras y pide confirmación antes de registrar cambios.')
for i,(name,label,file,line) in enumerate([
    ('Saludo','Inicio de conversación','vera-robot-saludando.png','¿Qué te gustaría revisar hoy?'),
    ('Reflexión','Ayuda para explorar','Vera-robot-pensando.png','Podemos revisar tus gastos del mes.'),
    ('Análisis','Procesamiento de datos','Vera-robot-analizando.png','Estoy revisando tus movimientos.')]):
    x=72+382*i
    p.rect(x,207,371,400,S if i==0 else B,22)
    p.label(x+24,243,label.upper(),sz=12)
    p.img(root/'frontend/public'/file,x+60,256,251,230)
    p.title_at(x+24,533,name,30,fill=F)
    p.txt(x+24,571,line,18,width=321)
p.footer()

p=Page('Sistema de interfaz')
p.header('Producto','Ejemplos de cómo la marca organiza acciones, cifras y estados.')
p.rect(72,209,512,401,S,21)
p.label(99,252,'ACCIONES Y FORMULARIO')
p.txt(100,304,'Monto',20,weight=800)
p.rect(98,320,459,57,B,11,'#B4CABA')
p.txt(120,357,'8 500 CRC',22)
p.txt(99,407,'Ingresa el monto en colones.',16,fill=ink)
p.rect(99,436,211,55,F,12)
p.txt(119,471,'Guardar movimiento',18,C,800)
p.rect(323,436,128,55,S,12,F)
p.txt(348,471,'Cancelar',18,F,800)
p.txt(99,554,'Identifica cada campo y usa verbos que',18)
p.txt(99,580,'describan el resultado de la acción.',18)
p.rect(607,209,601,401,B,21)
p.label(634,252,'TARJETAS Y ESTADOS')
p.title_at(633,303,'Meta en curso',33,fill=F)
p.txt(634,350,'Fondo de emergencia',23,weight=800)
p.txt(635,392,'60 000 CRC de 100 000 CRC',21)
p.rect(634,413,544,13,S,6)
p.rect(634,413,326,13,G,6)
p.txt(635,455,'60% de la meta',18,fill=F,weight=800)
p.line(634,480,1182,480,S)
p.rect(634,503,164,43,S,21)
p.txt(650,531,'✓  Confirmado',17,F,800)
p.rect(808,503,147,43,C,21,'#C5D7C8')
p.txt(824,531,'◷  Pendiente',17,D,800)
p.txt(634,580,'Ejemplo con datos ficticios.',16,fill=ink)
p.footer()

p=Page('Aplicaciones de marca')
p.header('Producto','El dashboard muestra cómo conviven la identidad visual y la información financiera.')
for i,(mode,desc) in enumerate([('light','Modo claro'),('dark','Modo oscuro')]):
    x=72+581*i
    p.rect(x,212,554,330,S if i==0 else D,23)
    p.img(A/f'landing/hero/landing-dashboard-{mode}.png',x+13,223,528,306,None)
    p.title_at(x+1,581,desc,26,fill=F)
p.txt(74,621,'Desktop: navegación lateral y módulos.  /  Móvil: lectura apilada y acciones al alcance del pulgar.',18,fill=ink)
p.footer()

p=Page('Experiencia y accesibilidad')
p.header('Producto','Presenta primero lo que la persona necesita para decidir.')
p.rect(72,209,536,388,F,22)
p.label(100,250,'MODO SIMPLIFICADO',G)
p.title_at(98,319,'Te quedan',42,fill=C)
p.title_at(96,398,'85 000 CRC',73,fill=C)
p.title_at(99,449,'disponibles.',39,fill=C)
p.rect(99,493,159,54,C,12)
p.txt(119,526,'Ver detalle',19,F,800)
p.txt(100,574,'Ejemplo con datos ficticios.',16,fill=C)
checks=[
    ('Cifras con contexto','Muestra la moneda y distingue disponible, reservado, planificado y deuda.'),
    ('Información legible','Usa texto e iconos junto al color. Etiqueta gráficos y revisa el contraste.'),
    ('Interacción predecible','Verifica foco, teclado y áreas táctiles. Describe el error y cómo corregirlo.')]
for i,(n,b) in enumerate(checks):
    x=630; y=209+i*135
    p.rect(x,y,578,119,B,18)
    p.title_at(x+23,y+35,n,26,fill=F)
    p.txt(x+24,y+65,b,18,width=519)
p.footer()

p=Page('Voz de marca')
p.header('Comunicación','Cercana, clara y serena. Habla del siguiente paso con palabras cotidianas.')
for i,(role,quote,desc) in enumerate([
    ('INFORMAR','Te quedan 85 000 CRC disponibles.','Nombra el dato y la moneda.'),
    ('DAR CONTEXTO','Usaste el 90% de tu presupuesto de Alimentación.','Muestra cuánto se ha usado y de qué categoría.'),
    ('PEDIR CONFIRMACIÓN','¿Quieres guardar este movimiento?','Explica qué acción se realizará.'),
    ('AYUDAR A CORREGIR','Revisa el monto antes de guardar.','Indica qué revisar para continuar.')]):
    x=72+580*(i%2); y=209+201*(i//2)
    p.rect(x,y,556,179,S if i in (0,3) else B,21)
    p.label(x+23,y+39,role)
    p.title_at(x+23,y+81,quote,28,width=490,lead=33)
    p.txt(x+24,y+150,desc,17,fill=ink,width=495)
p.footer()

p=Page('Cierre y pendientes',F,True)
p.graphic(branches[1],988,324,.54,.21)
p.label(73,64,'LIBRO DE MARCA  /  BORRADOR VISUAL')
p.title_at(68,204,'Tu dinero,',83,fill=C)
p.title_at(68,294,'tus decisiones,',83,fill=C)
p.title_at(68,384,'más tranquilidad.',83,fill=G)
p.title_at(75,465,'Por cerrar antes de publicar',30,fill=C)
for i,line in enumerate([
    'Aprobar áreas de protección, tamaño mínimo y variantes del logo.',
    'Completar los estados visuales de Vera y de los componentes.',
    'Incorporar ejemplos móviles y validar contraste en ambos modos.']):
    yy=510+i*36
    p.circle(81,yy-7,4,G)
    p.txt(97,yy,line,20,C)
p.footer()

def slug(s):
    return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()).strip('-')

slides=[p.export() for p in pages]
fontcss=''
for family,filename in [('Outfit','Outfit.ttf'),('Nunito Sans','NunitoSans.ttf')]:
    data=b64encode((work/'fonts'/filename).read_bytes()).decode()
    fontcss+=f"@font-face{{font-family:'{family}';src:url(data:font/ttf;base64,{data}) format('truetype');font-weight:100 900;}}"

html='<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Verdia | Libro de marca</title><style>'+fontcss+'@page{size:1280px 720px;margin:0}*{box-sizing:border-box}html,body{margin:0}section{width:1280px;height:720px;break-after:page;overflow:hidden}section:last-child{break-after:auto}svg{display:block}</style></head><body>'+''.join('<section>'+s+'</section>' for s in slides)+'</body></html>'
(work/'libro.html').write_text(html,encoding='utf-8')
with ZipFile(out/'Verdia_Laminas_para_Figma.zip','w',ZIP_DEFLATED) as z:
    for i,(n,svg) in enumerate(zip(names,slides),1):
        z.writestr(f'laminas/{i:02d}-{slug(n)}.svg',svg)
    z.writestr('LEEME.txt','''VERDIA — LIBRO DE MARCA

14 láminas de 1280 × 720 px.
Importa los SVG en Figma Design como referencia visual y usa la numeración para ordenar las láminas.
Las familias indicadas en los SVG son Outfit y Nunito Sans. Usa el PDF como referencia fiel de tipografía y composición. Si Figma no conserva una capa de texto al importar, copia ese texto del PDF y vuelve a aplicarle su estilo.
Las fichas de interfaz y los ejemplos con montos son ilustrativos. Las dos vistas de dashboard proceden de los recursos del producto.
''')
print(len(slides),'slides')

