import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Eye, ArrowRight, CreditCard, Pencil, Trash2, ChevronDown, ChevronUp, Check, X, ExternalLink, Paperclip, ImagePlus } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import ViewSwitcher from '../../components/ViewSwitcher/ViewSwitcher.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import { formatMoney, useFinanceData } from '../../context/FinanceDataContext.jsx';
import { fetchCardCatalog } from '../../services/cardCatalog.js';
import './Cards.css';
import { CARD_CATALOG } from './cardCatalog.js';
import MoneyInput from '../../components/MoneyInput/MoneyInput.jsx';

const BANK_OPTIONS=['BAC','Banco Nacional','Banco de Costa Rica','Banco Popular','Scotiabank','Promerica','Davivienda','LAFISE','Cathay','BCT','Coopenae','Banco General','Otro'];
const BRAND_OPTIONS=[
  {value:'VISA',label:'Visa',logo:'/card-brands/visa.svg'},
  {value:'MASTERCARD',label:'Mastercard',logo:'/card-brands/mastercard.svg'},
  {value:'AMERICAN_EXPRESS',label:'American Express',logo:'/card-brands/amex.svg'},
  {value:'DISCOVER',label:'Discover',logo:'/card-brands/discover.svg'},
  {value:'UNIONPAY',label:'UnionPay',logo:'/card-brands/unionpay.svg'},
  {value:'JCB',label:'JCB',logo:'/card-brands/jcb.svg'},
  {value:'DINERS_CLUB',label:'Diners Club',logo:'/card-brands/diners.svg'},
  {value:'OTRA',label:'Otra',logo:null},
];
const BRAND_LOGOS=Object.fromEntries(BRAND_OPTIONS.map((item)=>[item.value,item.logo]));
const emptyForm={banco:'BAC',catalogId:'',marca:'VISA',tipo:'Crédito',moneda:'CRC',alias:'',otroBanco:'',ultimosCuatro:'',limiteCredito:'',pagoPeriodo:'',pagoMinimo:'',fechaCorte:'',fechaVencimiento:'',vencimientoMes:'',vencimientoAnio:''};
const CARD_IMAGE_MAX_BYTES=600*1024;
function compressCardImage(file){return new Promise((resolve,reject)=>{
  if(!['image/jpeg','image/png','image/webp'].includes(file?.type)){reject(new Error('Usa una imagen JPG, PNG o WebP.'));return;}
  if(file.size>12*1024*1024){reject(new Error('La imagen debe pesar menos de 12 MB.'));return;}
  const objectUrl=URL.createObjectURL(file); const image=new Image();
  image.onload=async()=>{
    URL.revokeObjectURL(objectUrl);
    const canvas=document.createElement('canvas'); const scale=Math.min(1,1400/image.naturalWidth,900/image.naturalHeight);
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale)); canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    const context=canvas.getContext('2d'); if(!context){reject(new Error('No se pudo procesar la imagen.'));return;}
    context.drawImage(image,0,0,canvas.width,canvas.height);
    for(let attempt=0;attempt<5;attempt++){
      const blob=await new Promise((done)=>canvas.toBlob(done,'image/webp',Math.max(.55,.82-attempt*.07)));
      if(!blob){reject(new Error('No se pudo procesar la imagen.'));return;}
      if(blob.size<=CARD_IMAGE_MAX_BYTES){
        const reader=new FileReader(); reader.onload=()=>resolve(String(reader.result)); reader.onerror=()=>reject(new Error('No se pudo leer la imagen.')); reader.readAsDataURL(blob); return;
      }
      canvas.width=Math.max(1,Math.round(canvas.width*.82)); canvas.height=Math.max(1,Math.round(canvas.height*.82)); context.drawImage(image,0,0,canvas.width,canvas.height);
    }
    reject(new Error('No se pudo reducir la imagen lo suficiente. Prueba con otra más pequeña.'));
  };
  image.onerror=()=>{URL.revokeObjectURL(objectUrl);reject(new Error('No se pudo abrir la imagen.'));}; image.src=objectUrl;
});}
const localDateISO=()=>{const now=new Date();return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;};
const BANK_PAYMENT_URLS={
  'BAC':'https://ayuda.baccredomatic.com/tarjetas_de_credito/funcionamiento_y_uso/como-pagar-mi-tarjeta-de-credito?country=es-cr',
  'Banco Nacional':'https://www.bncr.fi.cr/',
  'Banco de Costa Rica':'https://www.bancobcr.com/',
  'Banco Popular':'https://www.bancopopular.fi.cr/',
  'Promerica':'https://promerica.fi.cr/personas/canales-digitales/promerica-en-linea/',
  'Davivienda':'https://www.davivienda.cr/personas/pagos/pagos-en-linea',
  'LAFISE':'https://www.lafise.com/bancanet/',
};
const bankKey=(value)=>String(value||'').trim().toLocaleLowerCase('es-CR');
const bankPaymentUrl=(bank)=>{const match=Object.entries(BANK_PAYMENT_URLS).find(([name])=>bankKey(name)===bankKey(bank));return match?.[1]||null;};

function brandLabel(brand){return BRAND_OPTIONS.find((item)=>item.value===brand)?.label || brand || 'Tarjeta';}
function brandLogo(brand){return BRAND_LOGOS[brand] || null;}
function catalogFromApi(item){return {...item,imageUrl:item.imagen_url||'',category:item.categoria||'Naturales'};}

function CreditCardVisual({card,compact=false,index=0,catalog=null}){
  const imageUrl=card.customImageUrl || catalog?.imageUrl || card.imageUrl;
  const logo=brandLogo(card.marca);
  const updateLiquidTilt=(event)=>{
    if(compact||event.pointerType!=='mouse'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const rect=event.currentTarget.getBoundingClientRect();
    const x=(event.clientX-rect.left)/rect.width;
    const y=(event.clientY-rect.top)/rect.height;
    event.currentTarget.style.setProperty('--liquid-tilt-x',`${((.5-y)*7).toFixed(2)}deg`);
    event.currentTarget.style.setProperty('--liquid-tilt-y',`${((x-.5)*9).toFixed(2)}deg`);
    event.currentTarget.style.setProperty('--liquid-glare-x',`${(x*100).toFixed(1)}%`);
    event.currentTarget.style.setProperty('--liquid-glare-y',`${(y*100).toFixed(1)}%`);
    event.currentTarget.classList.add('is-liquid-active');
  };
  const resetLiquidTilt=(event)=>{
    event.currentTarget.style.removeProperty('--liquid-tilt-x');
    event.currentTarget.style.removeProperty('--liquid-tilt-y');
    event.currentTarget.style.removeProperty('--liquid-glare-x');
    event.currentTarget.style.removeProperty('--liquid-glare-y');
    event.currentTarget.classList.remove('is-liquid-active');
  };
  return <div className={`credit-card card-design-surface credit-card--liquid ${compact?'credit-card--compact':''} card-variant-${index%6} ${imageUrl?'credit-card--image':''}`} onPointerMove={compact?undefined:updateLiquidTilt} onPointerLeave={compact?undefined:resetLiquidTilt}>
    {imageUrl && <img className="credit-card__image" src={imageUrl} alt="" aria-hidden="true"/>}
    <div className="credit-card__overlay" aria-hidden="true" />
    <div className="credit-card__liquid" aria-hidden="true"/>
    <div className="credit-card__shine" aria-hidden="true" />
    <div className="credit-card__chip" aria-hidden="true"><span/><span/><span/><span/></div>
    <div className="credit-card__top">
      <div className="credit-card__identity"><strong className="credit-card__alias">{card.alias || 'Mi tarjeta'}</strong><span className="credit-card__bank">{card.banco || 'Banco'}</span></div>
      <div className="credit-card__brand-wrap">{logo?<img className="credit-card__brand-logo" src={logo} alt={brandLabel(card.marca)}/>:<span className="credit-card__brand-fallback">{brandLabel(card.marca)}</span>}<span className="credit-card__type">{card.tipo||'Crédito'}</span></div>
    </div>
    <strong className="credit-card__number">•••• {card.ultimosCuatro||'0000'}</strong>
    <div className="card-bottom"><span><small>Saldo actual</small><b>{formatMoney(card.saldoPendiente||0,card.moneda||'CRC')}</b></span><span><small>Vencimiento</small><b>{card.vencimientoMes&&card.vencimientoAnio?`${String(card.vencimientoMes).padStart(2,'0')}/${String(card.vencimientoAnio).slice(-2)}`:'—'}</b></span></div>
  </div>
}

function CardInfo({card,onEdit,onDelete,onMovements,onPay}){
  const paymentDay=card.fechaVencimiento
    ? (/^\\d{1,2}$/.test(String(card.fechaVencimiento)) ? `Día ${String(card.fechaVencimiento).padStart(2,'0')} de cada mes` : card.fechaVencimiento)
    : '—';
  return <div className="card-info">
    <div className="card-info__heading">
      <div><h3>{card.alias||'Mi tarjeta'}</h3><span>{card.banco||'Banco'} · {card.tipo||'Crédito'}</span></div>
      <div className="card-info__tools">
        <button type="button" className="action-hover-button action-edit" onClick={onEdit} aria-label="Editar tarjeta"><Pencil size={16}/><span>Editar</span></button>
        <button type="button" className="action-hover-button action-danger action-delete" onClick={onDelete} aria-label="Eliminar tarjeta"><Trash2 size={16}/><span>Eliminar</span></button>
      </div>
    </div>
    <div className="card-info__rows">
      <div className="detail-row"><span>Fecha de corte</span><b>{card.fechaCorte||'—'}</b></div>
      <div className="detail-row"><span>Fecha límite de pago</span><b>{paymentDay}</b></div>
      <div className="detail-row"><span>Límite de crédito</span><b>{formatMoney(card.limiteCredito,card.moneda||'CRC')}</b></div>
      <div className="detail-row"><span>Saldo actual de tarjeta</span><b>{formatMoney(card.saldoPendiente,card.moneda||'CRC')}</b></div>
      <div className="detail-row"><span>Pago mínimo habitual</span><b>{formatMoney(card.pagoMinimo,card.moneda||'CRC')}</b></div>
    </div>
    <div className="actions">
      <button type="button" className="btn btn-outline" onClick={onMovements}><Eye size={15}/>Ver movimientos</button>
      <button type="button" className="btn btn-primary" onClick={onPay}>Pagar tarjeta <ArrowRight size={15}/></button>
    </div>
  </div>
}

function WalletSummaryCoins(){return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><ellipse cx="10" cy="6" rx="7" ry="3"/><path d="M3 6v5c0 1.7 3.1 3 7 3 .9 0 1.8-.1 2.6-.2M3 11v5c0 1.7 3.1 3 7 3"/><path d="M17 10c2.2 0 4 1 4 2.2v6.6c0 1.2-1.8 2.2-4 2.2s-4-1-4-2.2v-6.6c0-1.2 1.8-2.2 4-2.2Z"/><path d="M13 15c0 1.2 1.8 2.2 4 2.2s4-1 4-2.2"/></svg>}
function WalletSummaryShield(){return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 20 6v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>}

export default function Cards(){
  const {data,addCard,updateCard,removeCard,addMovement}=useFinanceData();
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [paymentCard, setPaymentCard] = useState(null);
  const [movementsCard, setMovementsCard] = useState(null);
  const [movementKindFilter, setMovementKindFilter] = useState('all');
  const [paymentForm, setPaymentForm] = useState({amount:'',date:localDateISO(),originAccountId:''});
  const [paymentAttachment, setPaymentAttachment] = useState(null);
  const [paymentError, setPaymentError] = useState('');
  const [view,setView]=useState('wallet');
  const [modal,setModal]=useState(null);
  const [form,setForm]=useState(emptyForm);
  const [cardImageError,setCardImageError]=useState('');
  const [pendingCardChanges,setPendingCardChanges]=useState(null);
  const [activeIndex,setActiveIndex]=useState(0);
  const [designOpen,setDesignOpen]=useState(false);
  const [designCategory,setDesignCategory]=useState('Todos');
  const [catalog,setCatalog]=useState([]);
  const [catalogError,setCatalogError]=useState('');
  const designTriggerRef=useRef(null);
  const [designMenuPosition,setDesignMenuPosition]=useState(null);

  useEffect(()=>{
    let alive=true;
    fetchCardCatalog({tipo:'CREDITO',moneda:'CRC'}).then((rows)=>{
      if(!alive)return;
      const apiRows=(rows||[]).map(catalogFromApi);
      setCatalog(apiRows.length?apiRows:CARD_CATALOG);
      setCatalogError(apiRows.length?'':'');
    }).catch(()=>{
      if(!alive)return;
      setCatalog(CARD_CATALOG);
      setCatalogError('');
    });
    return ()=>{alive=false;};
  },[]);

  const categories=useMemo(()=>['Todos',...Array.from(new Set(catalog.map((item)=>item.category).filter(Boolean)))],[catalog]);
  const filteredCatalog=useMemo(()=>catalog.filter((item)=>designCategory==='Todos'||item.category===designCategory),[catalog,designCategory]);
  const selectedCatalog=catalog.find((item)=>String(item.id)===String(form.catalogId)) || null;

  useEffect(()=>{
    if(!modal||modal.mode!=='create'||catalog.length===0||form.catalogId) return;
    setForm((current)=>({...current,catalogId:catalog[0].id}));
  },[modal,catalog.length,form.catalogId]);

  useEffect(()=>{
    if(!designOpen) return;
    const update=()=>{
      const rect=designTriggerRef.current?.getBoundingClientRect();
      if(!rect) return;
      const mobile=window.innerWidth<=650;
      const width=mobile?Math.max(280,window.innerWidth-24):Math.min(620,Math.max(440,rect.width));
      const maxHeight=Math.min(mobile?460:420,window.innerHeight-24);
      const openUp=window.innerHeight-rect.bottom<maxHeight+12 && rect.top>maxHeight;
      const left=mobile?12:Math.min(Math.max(12,rect.left),window.innerWidth-width-12);
      setDesignMenuPosition({left,width,top:openUp?Math.max(12,rect.top-maxHeight-8):rect.bottom+8,maxHeight, height:maxHeight});
    };
    update();
    window.addEventListener('resize',update);
    window.addEventListener('scroll',update,true);
    return()=>{window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true);};
  },[designOpen]);

  const openCreate=()=>{setPendingCardChanges(null);setCardImageError('');setForm({...emptyForm,customImageUrl:''});setDesignCategory('Todos');setDesignOpen(false);setModal({mode:'create'});};
  const openEdit=c=>{setPendingCardChanges(null);setCardImageError('');setForm({...emptyForm,...c,customImageUrl:c.customImageUrl||'',catalogId:c.catalogId||''});setDesignCategory('Todos');setDesignOpen(false);setModal({mode:'edit',id:c.id,original:{...c}});};
  const handleCardImage=async(file)=>{setCardImageError('');if(!file)return;try{const customImageUrl=await compressCardImage(file);setForm((current)=>({...current,customImageUrl}));}catch(error){setCardImageError(error.message||'No se pudo procesar la imagen.');}};
  const fieldLabels={alias:'Nombre de la tarjeta',banco:'Banco',marca:'Marca',ultimosCuatro:'Últimos 4 dígitos',limiteCredito:'Límite de crédito',moneda:'Moneda',pagoMinimo:'Pago mínimo',fechaCorte:'Día de corte',fechaVencimiento:'Día límite de pago',vencimientoMes:'Mes de vencimiento',vencimientoAnio:'Año de vencimiento'};
  const normalizeValue=(key,value)=>key==='limiteCredito'||key==='pagoMinimo'?String(Number(value)||0):String(value??'');
  const saveCardChanges=()=>{
    if(!pendingCardChanges||!modal)return;
    const payload={...pendingCardChanges.payload};
    if(modal.mode==='create')addCard(payload);else updateCard(modal.id,payload);
    setPendingCardChanges(null);setModal(null);
  };
  const submit=e=>{
    e.preventDefault();
    const payload={...form,tipo:'Crédito',saldoPendiente:undefined,pagoMinimo:Number(form.pagoMinimo)||0,limiteCredito:Number(form.limiteCredito)||0};
    if(!payload.ultimosCuatro||payload.ultimosCuatro.length!==4)return;
    if(payload.banco==='Otro'&&!String(payload.otroBanco||'').trim())return;
    payload.banco=payload.banco==='Otro'?payload.otroBanco:payload.banco;
    delete payload.otroBanco;
    const chosenCatalog=catalog.find((item)=>String(item.id)===String(form.catalogId));
    const original=modal.mode==='edit'?modal.original:null;
    const designChanged=!!original && String(original.catalogId||'')!==String(payload.catalogId||'');
    payload.customImageUrl=form.customImageUrl||'';
    if(chosenCatalog){payload.imageUrl=chosenCatalog.imageUrl||'';payload.catalogNombre=chosenCatalog.nombre||'';payload.catalogCategoria=chosenCatalog.category||'';}
    else if(original&&!designChanged){payload.imageUrl=original.imageUrl||'';payload.catalogNombre=original.catalogNombre||'';payload.catalogCategoria=original.catalogCategoria||'';}
    const changes=[];
    if(original){for(const key of Object.keys(fieldLabels)){if(normalizeValue(key,original[key])!==normalizeValue(key,payload[key]))changes.push({label:fieldLabels[key],before:original[key]??'—',after:payload[key]??'—'});}
      if(designChanged){const oldDesign=catalog.find((item)=>String(item.id)===String(original.catalogId));changes.push({label:'Diseño de la tarjeta',before:oldDesign?.nombre||original.catalogNombre||'Diseño actual',after:chosenCatalog?.nombre||'Nuevo diseño'});}
    }
    if(modal.mode==='edit'&&changes.length){setPendingCardChanges({payload,changes});return;}
    modal.mode==='create'?addCard(payload):updateCard(modal.id,payload);
    setModal(null);
  };
  const cards=data.cards||[];
  const active=cards[activeIndex]||cards[0];
  const cardSummary = cards.reduce((summary, card) => {
    const currency = card.moneda || 'CRC';
    if (!summary[currency]) summary[currency] = { debt: 0, available: 0 };
    const debt = Math.max(0, Number(card.saldoPendiente) || 0);
    const limit = Math.max(0, Number(card.limiteCredito) || 0);
    summary[currency].debt += debt;
    summary[currency].available += Number(card.availableCredit ?? Math.max(0, limit - debt));
    return summary;
  }, {});
  const formatCardSummary = (key) => Object.entries(cardSummary)
    .map(([currency, totals]) => formatMoney(totals[key], currency))
    .join(' · ') || formatMoney(0, 'CRC');

  const movementsForCard = (card) => (data.movements || [])
    .filter((item) => String(item.cardId) === String(card.id))
    .sort((a,b) => String(b.date || '').localeCompare(String(a.date || '')));
  const visibleCardMovements = movementsCard
    ? movementsForCard(movementsCard).filter((item) => {
        if (movementKindFilter === 'purchases') return item.type !== 'card_payment';
        if (movementKindFilter === 'payments') return item.type === 'card_payment';
        return true;
      })
    : [];
  useEffect(() => {
    if (!movementsCard) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event) => { if (event.key === 'Escape') setMovementsCard(null); };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [movementsCard]);

  const goToCard=(index)=>setActiveIndex((index+cards.length)%cards.length);
  const openCardMovements = (card) => { setMovementKindFilter('all'); setMovementsCard(card); };
  const openCardPayment = (card) => {
    setPaymentCard(card);
    setPaymentError('');
    setPaymentAttachment(null);
    const availableAccounts=(data.accounts||[]).filter((account)=>!account.archived&&(account.currency||'CRC')===(card.moneda||'CRC'));
    setPaymentForm({amount:'',date:localDateISO(),originAccountId:availableAccounts[0]?.id||''});
  };
  const submitCardPayment=(event)=>{
    event.preventDefault();
    const amount=Number(paymentForm.amount);
    if(!paymentCard||!Number.isFinite(amount)||amount<=0||!paymentForm.date||!paymentForm.originAccountId){
      setPaymentError('Completa el importe, la fecha y la cuenta desde la que realizaste el pago.');
      return;
    }
    const origin=(data.accounts||[]).find((item)=>String(item.id)===String(paymentForm.originAccountId));
    if(!origin||origin.archived||(origin.currency||'CRC')!==(paymentCard.moneda||'CRC')){
      setPaymentError('Selecciona una cuenta activa en la misma moneda de la tarjeta.');
      return;
    }
    addMovement({
      date:paymentForm.date,
      name:`Pago de tarjeta: ${paymentCard.alias||paymentCard.banco||'Tarjeta'}`,
      category:'', type:'card_payment', amount, currency:paymentCard.moneda||'CRC',
      status:'planned', originAccountId:paymentForm.originAccountId, cardId:paymentCard.id,
      paymentMethod:'account', attachmentName:paymentAttachment?.name||'',
      note:'Pago registrado para revisión. Confirma el movimiento cuando hayas verificado el comprobante.'
    });
    setPaymentCard(null);
    setPaymentAttachment(null);
  };
  const requestDeleteCard = (card) => setConfirmDelete(card);
  const confirmDeleteCard = () => {
    if (!confirmDelete) return;
    removeCard(confirmDelete.id);
    setConfirmDelete(null);
    setActiveIndex((index) => Math.max(0, Math.min(index, (cards.length - 2))));
  };
  const handleCarouselWheel=(event)=>{
    if(cards.length<2)return;
    const delta=Math.abs(event.deltaY)>=Math.abs(event.deltaX)?event.deltaY:event.deltaX;
    if(Math.abs(delta)<8)return;
    event.preventDefault();
    goToCard(activeIndex+(delta>0?1:-1));
  };
  const previewCard={...form,imageUrl:form.catalogId?selectedCatalog?.imageUrl:((modal?.mode==='edit'&&!form.catalogId)?modal.original?.imageUrl:form.imageUrl),banco:form.banco==='Otro'?(form.otroBanco||'Otro'):form.banco,alias:form.alias||'Mi tarjeta',ultimosCuatro:form.ultimosCuatro||'0000',tipo:'Crédito',saldoPendiente:0,fechaVencimiento:form.fechaVencimiento||'',vencimientoMes:form.vencimientoMes||'',vencimientoAnio:form.vencimientoAnio||'',pagoMinimo:Number(form.pagoMinimo)||0};

  const brandOptionRender=(option,selected)=><span className="card-select-brand-option"><span className={`card-select-brand-logo card-select-brand-logo--${String(option.value||'OTRA').toLowerCase()}`}>{option.logo?<img src={option.logo} alt=""/>:<span className="card-select-brand-fallback">{option.label}</span>}</span><span className="card-select-brand-name">{option.label}</span>{selected&&<Check size={15}/>}</span>;
  const brandSelectedRender=(option)=><span className="card-select-brand-selected"><span className={`card-select-brand-logo card-select-brand-logo--${String(option?.value||'OTRA').toLowerCase()}`}>{option?.logo?<img src={option.logo} alt=""/>:<span className="card-select-brand-fallback">{option?.label||'Marca'}</span>}</span><span className="card-select-brand-name">{option?.label||'Selecciona una marca'}</span></span>;

  return <div className="simple-page cards-page">
    <PageHeader/>
    <div className="cards-toolbar"><button className="btn btn-primary cards-register-btn" onClick={openCreate}><Plus size={16}/>Registrar tarjeta</button><ViewSwitcher value={view} onChange={setView} ariaLabel="Vista de tarjetas" options={[{value:'wallet',label:'Wallet',icon:CreditCard},{value:'cards',label:'Cards'},{value:'list',label:'Lista'}]}/></div>

    {(view==='wallet'||view==='cards'||view==='list')&&<section className="wallet-summary" aria-label="Resumen de tus tarjetas">
      <div className="wallet-summary__intro"><span className="wallet-summary__icon"><CreditCard size={22}/></span><div><h2>Resumen de tus tarjetas</h2><p>Una vista rápida de tu situación.</p></div></div>
      <div className="wallet-summary__metric"><span className="wallet-summary__metric-icon"><CreditCard size={20}/></span><div><span>Tarjetas</span><strong>{cards.length}</strong></div></div>
      <div className="wallet-summary__metric"><span className="wallet-summary__metric-icon"><WalletSummaryCoins/></span><div><span>Deuda total</span><strong>{formatCardSummary('debt')}</strong></div></div>
      <div className="wallet-summary__metric"><span className="wallet-summary__metric-icon"><WalletSummaryShield/></span><div><span>Disponible total</span><strong>{formatCardSummary('available')}</strong></div></div>
    </section>}

    {view==='wallet'&&active&&<section className="wallet-view"><div className="wallet-card-shell"><div className="wallet-carousel" onWheel={handleCarouselWheel} tabIndex={0} aria-label="Carrusel de tarjetas"><div className="wallet-carousel__stack"><button className="wallet-carousel__arrow wallet-carousel__arrow--up" type="button" onClick={()=>goToCard(activeIndex-1)} disabled={cards.length<2} aria-label="Tarjeta anterior"><ChevronUp size={18}/></button><div className="wallet-carousel__stage"><div className="wallet-carousel__card-slot wallet-carousel__card-slot--previous">{cards.length>1&&<CreditCardVisual card={cards[(activeIndex-1+cards.length)%cards.length]} compact index={(activeIndex-1+cards.length)%cards.length} catalog={catalog.find((item)=>String(item.id)===String(cards[(activeIndex-1+cards.length)%cards.length].catalogId))}/>}</div><div className="wallet-carousel__card-slot wallet-carousel__card-slot--active"><CreditCardVisual card={active} index={activeIndex} catalog={catalog.find((item)=>String(item.id)===String(active.catalogId))}/></div><div className="wallet-carousel__card-slot wallet-carousel__card-slot--next">{cards.length>2&&<CreditCardVisual card={cards[(activeIndex+1)%cards.length]} compact index={(activeIndex+1)%cards.length} catalog={catalog.find((item)=>String(item.id)===String(cards[(activeIndex+1)%cards.length].catalogId))}/>}</div></div><button className="wallet-carousel__arrow wallet-carousel__arrow--down" type="button" onClick={()=>goToCard(activeIndex+1)} disabled={cards.length<2} aria-label="Tarjeta siguiente"><ChevronDown size={18}/></button></div><div className="wallet-carousel__indicator"><span className="wallet-carousel__counter">{cards.length>1?`${activeIndex+1} de ${cards.length}`:'1 tarjeta'}</span>{cards.length>1&&<div className="wallet-carousel__dots">{cards.map((card,index)=><button key={card.id} type="button" className={`wallet-carousel__dot ${index===activeIndex?'is-active':''}`} onClick={()=>goToCard(index)} aria-label={`Mostrar tarjeta ${index+1}`}/>)}</div>}</div></div><div className="wallet-carousel__details"><CardInfo card={active} onEdit={()=>openEdit(active)} onDelete={()=>requestDeleteCard(active)} onMovements={()=>openCardMovements(active)} onPay={()=>openCardPayment(active)}/></div></div></section>}
    {view==='cards'&&<section className="cards-view">{cards.map((card,index)=>{
      const debt=Math.max(0,Number(card.saldoPendiente)||0);
      const limit=Math.max(0,Number(card.limiteCredito)||0);
      const available=Number(card.availableCredit ?? Math.max(0,limit-debt));
      return <article className="card-format" key={card.id}>
        <div className="cards-grid-visual"><CreditCardVisual card={card} compact index={index} catalog={catalog.find((item)=>String(item.id)===String(card.catalogId))}/></div>
        <div className="cards-grid-info">
          <div className="cards-grid-info__heading">
            <div className="cards-grid-info__identity"><h3>{card.alias||'Mi tarjeta'}</h3><span>{card.tipo||'Crédito'}</span></div>
            <div className="cards-grid-info__tools">
              <button type="button" className="action-hover-button action-edit" onClick={()=>openEdit(card)} aria-label="Editar tarjeta"><Pencil size={15}/><span>Editar</span></button>
              <button type="button" className="action-hover-button action-danger action-delete" onClick={()=>requestDeleteCard(card)} aria-label="Eliminar tarjeta"><Trash2 size={15}/><span>Eliminar</span></button>
            </div>
          </div>
          <div className="cards-grid-info__bank">{card.banco||'Banco'}</div>
          <div className="cards-grid-info__balances">
            <div><span>Saldo pendiente</span><strong>{formatMoney(debt,card.moneda||'CRC')}</strong></div>
            <div><span>Disponible</span><strong>{formatMoney(available,card.moneda||'CRC')}</strong></div>
          </div>
          <div className="cards-grid-info__meta">
            <div><span>Fecha de corte</span><strong>{card.fechaCorte||'—'}</strong></div>
            <div><span>Fecha límite de pago</span><strong>{card.fechaVencimiento ? (/^\\d{1,2}$/.test(String(card.fechaVencimiento)) ? `Día ${String(card.fechaVencimiento).padStart(2,'0')}` : card.fechaVencimiento) : '—'}</strong></div>
            <div><span>Límite de crédito</span><strong>{formatMoney(limit,card.moneda||'CRC')}</strong></div>
            <div><span>Pago mínimo habitual</span><strong>{formatMoney(card.pagoMinimo||0,card.moneda||'CRC')}</strong></div>
          </div>
          <div className="cards-grid-info__actions">
            <button type="button" className="btn btn-outline" onClick={()=>openCardMovements(card)}><Eye size={14}/>Ver movimientos</button>
            <button type="button" className="btn btn-primary" onClick={()=>openCardPayment(card)}>Pagar tarjeta <ArrowRight size={14}/></button>
          </div>
        </div>
      </article>;
    })}</section>}
    {view==='list'&&<section className="list-view-wrap" aria-label="Listado de tarjetas">
      <div className="list-view">
        <div className="cards-list-head">
          <span>Tarjeta</span><span>Tipo</span><span>Saldo pendiente</span><span>Disponible</span><span>Corte</span><span>Límite de pago</span><span>Acciones</span>
        </div>
        {cards.map((card,index)=>{
          const debt=Math.max(0,Number(card.saldoPendiente)||0);
          const limit=Math.max(0,Number(card.limiteCredito)||0);
          const available=Number(card.availableCredit ?? Math.max(0,limit-debt));
          return <article className="card-list-row" key={card.id}>
            <div className="card-list-identity">
              <div className="card-list-mini-preview"><CreditCardVisual card={card} compact index={index} catalog={catalog.find((item)=>String(item.id)===String(card.catalogId))}/></div>
              <div><strong>{card.alias||'Mi tarjeta'}</strong><span>{card.banco||'Banco'} · •••• {card.ultimosCuatro}</span></div>
            </div>
            <span className="card-list-type">{card.tipo||'Crédito'}</span>
            <strong>{formatMoney(debt,card.moneda||'CRC')}</strong>
            <strong>{formatMoney(available,card.moneda||'CRC')}</strong>
            <span>{card.fechaCorte ? `Día ${String(card.fechaCorte).padStart(2,'0')}` : '—'}</span>
            <span>{card.fechaVencimiento ? (/^\\d{1,2}$/.test(String(card.fechaVencimiento)) ? `Día ${String(card.fechaVencimiento).padStart(2,'0')}` : card.fechaVencimiento) : '—'}</span>
            <div className="card-list-actions">
              <button type="button" className="action-hover-button action-view" onClick={()=>openCardMovements(card)} aria-label="Ver movimientos"><Eye size={15}/><span>Movimientos</span></button>
              <button type="button" className="action-hover-button action-edit" onClick={()=>openEdit(card)} aria-label="Editar tarjeta"><Pencil size={15}/><span>Editar</span></button>
              <button type="button" className="action-hover-button action-danger action-delete" onClick={()=>requestDeleteCard(card)} aria-label="Eliminar tarjeta"><Trash2 size={15}/><span>Eliminar</span></button>
              <button type="button" className="action-hover-button action-pay" onClick={()=>openCardPayment(card)} aria-label="Pagar tarjeta"><ArrowRight size={15}/><span>Pagar</span></button>
            </div>
          </article>;
        })}
      </div>
    </section>}

    {modal&&createPortal(<Modal size="large" className="cards-page cards-modal" title={modal.mode==='create'?'Registrar tarjeta de crédito':'Editar tarjeta de crédito'} description="Guarda solo información no sensible. El número completo, CVV y PIN no se almacenan." onClose={()=>{setDesignOpen(false);setModal(null)}}>
      <form onSubmit={submit} className="card-modal-form">
        <div className="card-form-layout">
          <section className="card-preview-column">
            <div className="card-preview-heading"><div><span className="card-preview-eyebrow">Vista previa</span><h3>Así se verá en tu Wallet</h3></div></div>
            <CreditCardVisual card={previewCard} index={0} catalog={selectedCatalog}/>
            <div className="card-design-row">
            <div className="card-design-select">
              <button ref={designTriggerRef} type="button" className={`card-design-trigger ${designOpen?'is-open':''}`} onClick={()=>setDesignOpen(value=>!value)} aria-expanded={designOpen}>
                <span className="card-design-trigger__thumb">{selectedCatalog?.imageUrl?<img src={selectedCatalog.imageUrl} alt=""/>:<span className="card-catalog-option__fallback">Diseño</span>}</span>
                <span className="card-design-trigger__copy"><small>Diseño de la tarjeta</small><strong>{selectedCatalog?.nombre||'Selecciona un diseño'}</strong></span>
                <span className="card-design-trigger__chevron">{designOpen?<ChevronUp size={18}/>:<ChevronDown size={18}/>}</span>
              </button>
              {designOpen&&designMenuPosition&&createPortal(<div className="card-design-menu card-design-menu--portal" style={{top:designMenuPosition.top,left:designMenuPosition.left,width:designMenuPosition.width,height:designMenuPosition.height,maxHeight:designMenuPosition.height}}>
                <div className="card-design-menu__head"><div><strong>Elige un diseño</strong><span>Podrás revisar y confirmar el cambio antes de guardarlo. La marca se mantiene independiente.</span></div><button type="button" onClick={()=>setDesignOpen(false)} aria-label="Cerrar diseños"><X size={18}/></button></div>
                <div className="card-design-menu__body">
                  <div className="card-design-categories">{categories.map(category=><button key={category} type="button" className={designCategory===category?'is-active':''} onClick={()=>setDesignCategory(category)}>{category}</button>)}</div>
                  <div className="card-design-grid">{filteredCatalog.map(item=><button type="button" key={item.id} className={`card-design-option ${String(form.catalogId)===String(item.id)?'is-selected':''}`} onClick={()=>{setForm((current)=>({...current,catalogId:item.id}));setDesignOpen(false)}}><span className="card-design-option__visual"><img src={item.imageUrl} alt=""/></span><span className="card-design-option__name">{item.nombre}</span>{String(form.catalogId)===String(item.id)&&<span className="card-design-option__check"><Check size={12}/></span>}</button>)}</div>
                </div>
                {!filteredCatalog.length&&<div className="card-design-empty">No hay diseños en esta categoría.</div>}
              </div>,document.body)}
            </div>
            <div className="card-image-upload">
              <label className="card-image-upload__button" title={form.customImageUrl?'Cambiar imagen propia':'Subir imagen propia'} aria-label={form.customImageUrl?'Cambiar imagen propia':'Subir imagen propia'}><ImagePlus size={20}/><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event)=>{handleCardImage(event.target.files?.[0]);event.target.value='';}}/></label>
              {form.customImageUrl&&<button type="button" className="card-image-upload__remove" title="Quitar imagen propia" aria-label="Quitar imagen propia" onClick={()=>{setForm((current)=>({...current,customImageUrl:''}));setCardImageError('');}}><X size={17}/></button>}
            </div>
            </div>
            <div className="card-image-upload__details"><span className="card-image-upload__hint">JPG, PNG o WebP · se ajusta automáticamente. No subas una foto que muestre el número de la tarjeta.</span>{cardImageError&&<p className="card-catalog-error" role="alert">{cardImageError}</p>}</div>
            {catalogError&&<p className="card-catalog-error">{catalogError}</p>}
            <div className="card-derived-info card-derived-info--preview"><div><span>Saldo usado</span><strong>Se calcula con tus movimientos</strong></div><div><span>Disponible</span><strong>Se calcula con tus movimientos</strong></div></div>
          </section>

          <section className="card-info-column">
            <div className="card-form-section"><h3>Información de la tarjeta</h3><p>Completa los datos que te ayudarán a identificarla y llevar su control.</p></div>
            <div className="form-grid card-form-grid">
              <div className="form-field"><label>Nombre de la tarjeta</label><input value={form.alias||''} onChange={e=>setForm({...form,alias:e.target.value})} placeholder="Ej. Tarjeta principal" required/></div>
              <div className="form-field"><label>Banco</label><CustomSelect ariaLabel="Banco de la tarjeta" value={form.banco} onChange={(value)=>setForm((current)=>({...current,banco:value,otroBanco:value==='Otro'?current.otroBanco:''}))} options={BANK_OPTIONS.map((value)=>({value,label:value}))} className="modal-select"/></div>
              {form.banco==='Otro'&&<div className="form-field"><label>Nombre del banco</label><input value={form.otroBanco||''} onChange={e=>setForm({...form,otroBanco:e.target.value})} placeholder="Escribe el nombre del banco" required/></div>}
              <div className="form-field"><label>Marca</label><CustomSelect ariaLabel="Marca de la tarjeta" value={form.marca} onChange={(value)=>setForm({...form,marca:value})} options={BRAND_OPTIONS} renderOption={brandOptionRender} renderSelected={brandSelectedRender} className="modal-select"/></div>
              <div className="form-field"><label>Tipo</label><div className="card-type-fixed" aria-label="Tipo de tarjeta: Crédito"><span>Crédito</span><span className="card-type-fixed__note">Tipo fijo</span></div></div>
              <div className="form-field"><label>Últimos 4 dígitos</label><input inputMode="numeric" maxLength="4" value={form.ultimosCuatro} onChange={e=>setForm({...form,ultimosCuatro:e.target.value.replace(/\D/g,'')})} placeholder="0000" required/></div>
              <div className="form-field"><label>Límite de crédito</label><MoneyInput min="0" value={form.limiteCredito||''} onChange={value=>setForm({...form,limiteCredito:value})} placeholder="500000"/></div>
              <div className="form-field"><label>Moneda</label><CustomSelect ariaLabel="Moneda de la tarjeta" value={form.moneda||'CRC'} onChange={(value)=>setForm({...form,moneda:value})} options={[{value:'CRC',label:'CRC · Colón costarricense'},{value:'USD',label:'USD · Dólar estadounidense'}]} className="modal-select"/></div>
              <div className="form-field"><label>Pago mínimo</label><MoneyInput min="0" value={form.pagoMinimo||''} onChange={value=>setForm({...form,pagoMinimo:value})} placeholder="0"/></div>
              <div className="form-field"><label>Día de corte</label><CustomSelect ariaLabel="Día de corte" value={String(form.fechaCorte||'')} onChange={(value)=>setForm({...form,fechaCorte:value})} options={[{value:'',label:'Selecciona el día'},...Array.from({length:31},(_,i)=>({value:String(i+1),label:`Día ${i+1}`}))]} className="modal-select"/></div>
              <div className="form-field"><label>Día límite de pago</label><CustomSelect ariaLabel="Día límite de pago" value={String(form.fechaVencimiento||'')} onChange={(value)=>setForm({...form,fechaVencimiento:value})} options={[{value:'',label:'Selecciona el día'},...Array.from({length:31},(_,i)=>({value:String(i+1),label:`Día ${i+1}`}))]} className="modal-select"/></div>
              <div className="form-field"><label>Fecha de vencimiento</label><div className="card-expiration-fields"><CustomSelect ariaLabel="Mes de vencimiento de la tarjeta" value={String(form.vencimientoMes||'')} onChange={(value)=>setForm({...form,vencimientoMes:value})} options={[{value:'',label:'Mes'},...Array.from({length:12},(_,i)=>({value:String(i+1).padStart(2,'0'),label:String(i+1).padStart(2,'0')}))]} className="modal-select"/><CustomSelect ariaLabel="Año de vencimiento de la tarjeta" value={String(form.vencimientoAnio||'')} onChange={(value)=>setForm({...form,vencimientoAnio:value})} options={[{value:'',label:'Año'},...Array.from({length:12},(_,i)=>{const year=new Date().getFullYear()+i;return {value:String(year),label:String(year)}})]} className="modal-select"/></div></div>
            </div>
            <div className="modal-actions"><button type="button" className="btn btn-outline" onClick={()=>{setPendingCardChanges(null);setModal(null)}}>Cancelar</button><button className="btn btn-primary">{modal.mode==='create'?'Guardar tarjeta':'Confirmar cambios'}</button></div>
          </section>
        </div>
      </form>
    </Modal>, document.body)}
    {movementsCard&&createPortal(<div className="card-movements-drawer-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)setMovementsCard(null);}}>
      <aside className="card-movements-drawer" role="dialog" aria-modal="true" aria-labelledby="card-movements-title">
        <header className="card-movements-drawer__header">
          <div>
            <span className="card-movements-drawer__eyebrow">WALLET · MOVIMIENTOS</span>
            <h2 id="card-movements-title">Movimientos de la tarjeta</h2>
            <p>{movementsCard.alias||'Mi tarjeta'} · {movementsCard.banco||'Banco'} · •••• {movementsCard.ultimosCuatro||'—'}</p>
          </div>
          <button type="button" className="card-movements-drawer__close" onClick={()=>setMovementsCard(null)} aria-label="Cerrar movimientos"><X size={19}/></button>
        </header>
        <div className="card-movements-drawer__body">
          <div className="card-movements-drawer__filters" role="group" aria-label="Filtrar movimientos">
            {[{value:'all',label:'Todos'},{value:'purchases',label:'Compras'},{value:'payments',label:'Pagos'}].map((option)=>(
              <button key={option.value} type="button" className={movementKindFilter===option.value?'is-active':''} onClick={()=>setMovementKindFilter(option.value)}>{option.label}</button>
            ))}
          </div>
          {visibleCardMovements.length===0
            ? <div className="card-movements-drawer__empty">
                <span className="card-movements-drawer__empty-icon"><Eye size={22}/></span>
                <strong>No hay movimientos para mostrar</strong>
                <p>{movementKindFilter==='payments'?'Todavía no hay pagos registrados para esta tarjeta.':movementKindFilter==='purchases'?'Todavía no hay compras registradas para esta tarjeta.':'Cuando registres compras o pagos asociados a esta tarjeta, aparecerán aquí.'}</p>
              </div>
            : <div className="card-movements-drawer__list">
                {visibleCardMovements.map((item)=>{
                  const isPayment=item.type==='card_payment';
                  const statusLabel=item.status==='planned'?'Planificado':item.status==='confirmed'?'Confirmado':item.status==='canceled'?'Cancelado':item.status==='voided'?'Anulado':item.status||'';
                  const movementDate=item.date?new Date(`${item.date}T12:00:00`).toLocaleDateString('es-CR',{day:'2-digit',month:'short',year:'numeric'}):'Fecha no disponible';
                  return <article className="card-movement-row" key={item.id}>
                    <span className={`card-movement-row__icon ${isPayment?'is-payment':''}`}>{isPayment?<ArrowRight size={17}/>:<CreditCard size={17}/>}</span>
                    <div className="card-movement-row__main">
                      <strong>{item.name|| (isPayment?'Pago de tarjeta':'Compra con tarjeta')}</strong>
                      <span>{movementDate}{item.category?` · ${item.category}`:''}</span>
                      <small className={`card-movement-row__status status-${item.status||'unknown'}`}>{statusLabel}</small>
                    </div>
                    <b className={isPayment?'is-payment':''}>{isPayment?'−':'+'}{formatMoney(item.amount,movementsCard.moneda||item.currency||'CRC')}</b>
                  </article>;
                })}
              </div>}
        </div>
        <footer className="card-movements-drawer__footer">
          <button type="button" className="btn btn-outline" onClick={()=>setMovementsCard(null)}>Volver al Wallet</button>
        </footer>
      </aside>
    </div>,document.body)}
    {paymentCard&&createPortal(<Modal size="large" className="cards-page card-statement-modal card-register-payment-modal" title="Pagar tarjeta" description="Realiza el pago desde el canal oficial de tu banco y luego regístralo en Verdia." onClose={()=>{setPaymentCard(null);setPaymentAttachment(null);}}>
      <form className="card-statement-form card-register-payment-layout" onSubmit={submitCardPayment}>
        <aside className="card-statement-aside card-register-payment-aside">
          <div className="card-statement-aside__heading">
            <span>Tarjeta seleccionada</span>
            <strong>{paymentCard.alias||'Mi tarjeta'}</strong>
            <small>{paymentCard.banco||'Banco'} · •••• {paymentCard.ultimosCuatro||'0000'}</small>
          </div>
          <CreditCardVisual
            card={paymentCard}
            index={Math.max(0,cards.findIndex((item)=>item.id===paymentCard.id))}
            catalog={catalog.find((item)=>String(item.id)===String(paymentCard.catalogId))||CARD_CATALOG.find((item)=>String(item.id)===String(paymentCard.catalogId))||null}
          />
          <div className="card-statement-aside__note">
            <strong>Saldo actual</strong>
            <p>{formatMoney(paymentCard.saldoPendiente||0,paymentCard.moneda||'CRC')}</p>
          </div>
          <label className={`card-statement-upload ${paymentAttachment?'has-file':''}`}>
            <input type="file" accept=".pdf,image/png,image/jpeg" onChange={(event)=>setPaymentAttachment(event.target.files?.[0]||null)}/>
            <span className="card-statement-upload__icon"><Paperclip size={18}/></span>
            <span className="card-statement-upload__copy">
              <strong>{paymentAttachment?'Comprobante seleccionado':'Adjuntar comprobante'}</strong>
              <small>{paymentAttachment?paymentAttachment.name:'PDF o imagen · Opcional'}</small>
            </span>
            <span className="card-statement-upload__action">{paymentAttachment?'Cambiar':'Seleccionar'}</span>
          </label>
          <p className="card-payment-proof__note">El archivo se selecciona en esta pantalla, pero todavía no se almacena en un servidor ni se procesa con Vera.</p>
        </aside>
        <section className="card-statement-fields card-register-payment-fields">
          <div className="card-statement-fields__heading">
            <h3>Registrar un pago realizado</h3>
            <p>El registro quedará planificado hasta que lo revises y confirmes.</p>
          </div>
          <div className="card-register-payment-bank">
            <strong>Continúa en el sitio de tu banco</strong>
            <p>Verdia no realiza ni procesa pagos. Al continuar, saldrás de Verdia para ingresar al canal oficial del banco.</p>
            {bankPaymentUrl(paymentCard.banco)
              ? <a className="btn btn-primary" href={bankPaymentUrl(paymentCard.banco)} target="_blank" rel="noopener noreferrer">Ir a {paymentCard.banco} <ExternalLink size={15}/></a>
              : <p className="card-payment-panel__warning">Todavía no tenemos un enlace verificado para {paymentCard.banco||'este banco'}. Busca el sitio oficial manualmente y evita enlaces recibidos por terceros.</p>}
          </div>
          <div className="form-field"><label htmlFor="card-payment-amount">Importe pagado</label><MoneyInput id="card-payment-amount" min="0.01" step="0.01" value={paymentForm.amount} onChange={(value)=>setPaymentForm({...paymentForm,amount:value})} placeholder="Ej. 25000" required/></div>
          <div className="form-field"><label htmlFor="card-payment-date">Fecha del pago</label><input id="card-payment-date" type="date" value={paymentForm.date} onChange={(event)=>setPaymentForm({...paymentForm,date:event.target.value})} required/></div>
          <div className="form-field"><label htmlFor="card-payment-account">Cuenta de origen</label><select id="card-payment-account" value={paymentForm.originAccountId} onChange={(event)=>setPaymentForm({...paymentForm,originAccountId:event.target.value})} required><option value="">Selecciona una cuenta</option>{(data.accounts||[]).filter((account)=>!account.archived&&(account.currency||'CRC')===(paymentCard.moneda||'CRC')).map((account)=><option key={account.id} value={account.id}>{account.name}</option>)}</select></div>
          {paymentError&&<p className="card-statement-form__error" role="alert">{paymentError}</p>}
          <div className="modal-actions"><button type="button" className="btn btn-outline" onClick={()=>{setPaymentCard(null);setPaymentAttachment(null);}}>Cancelar</button><button type="submit" className="btn btn-primary">Registrar pago</button></div>
        </section>
      </form>
    </Modal>,document.body)}
    {pendingCardChanges&&modal?.mode==='edit'&&createPortal(<Modal size="large" className="card-change-review-modal" title="Confirma los cambios de tu tarjeta" description="Compara la información y el diseño actuales con los nuevos. Nada se modificará hasta que confirmes." onClose={()=>setPendingCardChanges(null)}>
      <div className="card-change-review">
        <div className="card-change-review__previews">
          <section className="card-change-review__side">
            <span className="card-change-review__eyebrow">ANTES</span>
            <h3>Como está actualmente</h3>
            <CreditCardVisual card={modal.original} compact index={0} catalog={catalog.find((item)=>String(item.id)===String(modal.original?.catalogId))}/>
          </section>
          <section className="card-change-review__side">
            <span className="card-change-review__eyebrow">DESPUÉS</span>
            <h3>Así quedará</h3>
            <CreditCardVisual card={pendingCardChanges.payload} compact index={0} catalog={catalog.find((item)=>String(item.id)===String(pendingCardChanges.payload?.catalogId))}/>
          </section>
        </div>
        <div className="card-change-review__details">
          <h3>Información que cambiará</h3>
          <div className="card-edit-confirmation__list">{pendingCardChanges.changes.map((change,index)=><div className="card-edit-confirmation__row" key={`${change.label}-${index}`}><strong>{change.label}</strong><div><span>{String(change.before||'—')}</span><ArrowRight size={15}/><b>{String(change.after||'—')}</b></div></div>)}</div>
          <p>¿Confirmas que deseas aplicar únicamente estos cambios?</p>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={()=>setPendingCardChanges(null)}>Volver a editar</button>
          <button type="button" className="btn btn-primary" onClick={saveCardChanges}>Confirmar cambios</button>
        </div>
      </div>
    </Modal>,document.body)}
    {confirmDelete&&createPortal(<Modal size="small" className="card-confirm-modal" title="¿Eliminar esta tarjeta?" description="Esta acción quitará la tarjeta de tu Wallet. Los movimientos históricos no se borrarán automáticamente." onClose={()=>setConfirmDelete(null)}>
      <div className="card-confirm-content">
        <p>¿Quieres eliminar <strong>{confirmDelete.alias||'esta tarjeta'}</strong> de Verdia?</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={()=>setConfirmDelete(null)}>Conservar tarjeta</button>
          <button type="button" className="btn btn-danger" onClick={confirmDeleteCard}><Trash2 size={15}/>Eliminar tarjeta</button>
        </div>
      </div>
    </Modal>, document.body)}
  </div>
}
