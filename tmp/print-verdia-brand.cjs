
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-sandbox']});
try {
 const p=await b.newPage({viewport:{width:1280,height:720}});
 await p.goto(pathToFileURL(path.resolve('tmp/pdfs/verdia-brand/libro.html')).href);
 await p.evaluate(async()=>await document.fonts.ready);
 console.log(await p.evaluate(()=>({fontStatus:[...document.fonts].map(f=>[f.family,f.status]),slides:document.querySelectorAll('section').length})));
 await p.pdf({path:'output/pdf/Verdia_Libro_de_Marca_Borrador_Visual.pdf',printBackground:true,preferCSSPageSize:true,tagged:true});
} finally {await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});

