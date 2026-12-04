import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Eye, ArrowRight, CreditCard, Pencil, Trash2, ChevronDown, ChevronUp, Check, X } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import ViewSwitcher from '../../components/ViewSwitcher/ViewSwitcher.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import { formatMoney, useFinanceData } from '../../context/FinanceDataContext.jsx';
import { fetchCardCatalog } from '../../services/cardCatalog.js';
import './Cards.css';
import { CARD_CATALOG } from './cardCatalog.js';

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
const localDateISO=()=>{const now=new Date();return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;};
const currentMonthKey=()=>localDateISO().slice(0,7);
const formatStatementPeriod=(period)=>{if(!period)return 'Periodo';const [year,month]=period.split('-').map(Number);return new Date(year,month-1,1).toLocaleDateString('es-CR',{month:'long',year:'numeric'});};
const formatDate=(date)=>date?new Date(`${date}T12:00:00`).toLocaleDateString('es-CR',{day:'2-digit',month:'short',year:'numeric'}):'—';

function brandLabel(brand){return BRAND_OPTIONS.find((item)=>item.value===brand)?.label || brand || 'Tarjeta';}
function brandLogo(brand){return BRAND_LOGOS[brand] || null;}
function catalogFromApi(item){return {...item,imageUrl:item.imagen_url||'',category:item.categoria||'Naturales'};}

function CreditCardVisual({card,compact=false,index=0,catalog=null}){
  const imageUrl=catalog?.imageUrl || card.imageUrl;
  const logo=brandLogo(card.marca);
  return <div className={`credit-card card-design-surface ${compact?'credit-card--compact':''} card-variant-${index%6} ${imageUrl?'credit-card--image':''}`}>
    {imageUrl && <img className="credit-card__image" src={imageUrl} alt="" aria-hidden="true"/>}
    <div className="credit-card__overlay" aria-hidden="true" />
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

export default function Cards(){
  const {data,addCard,updateCard,removeCard,addCardStatement}=useFinanceData();
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [statementCard, setStatementCard] = useState(null);
  const [paymentCard, setPaymentCard] = useState(null);
  const [movementsCard, setMovementsCard] = useState(null);
  const [movementKindFilter, setMovementKindFilter] = useState('all');
  const [statementForm, setStatementForm] = useState({period:currentMonthKey(),statementDate:localDateISO(),dueDate:'',totalAmount:'',minimumAmount:''});
  const [statementError, setStatementError] = useState('');
  const [view,setView]=useState('wallet');
  const [modal,setModal]=useState(null);
  const [form,setForm]=useState(emptyForm);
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
    if(!modal||catalog.length===0||form.catalogId) return;
    setForm((current)=>({...current,catalogId:catalog[0].id}));
  },[modal,catalog.length,form.catalogId]);

  useEffect(()=>{
    if(!designOpen) return;
    const update=()=>{
      const rect=designTriggerRef.current?.getBoundingClientRect();
      if(!rect) return;
      const width=Math.min(620,Math.max(440,rect.width));
      const maxHeight=Math.min(420,window.innerHeight-24);
      const openUp=window.innerHeight-rect.bottom<maxHeight+12 && rect.top>maxHeight;
      const left=Math.min(Math.max(12,rect.left),window.innerWidth-width-12);
      setDesignMenuPosition({left,width,top:openUp?Math.max(12,rect.top-maxHeight-8):rect.bottom+8,maxHeight, height:maxHeight});
    };
    update();
    window.addEventListener('resize',update);
    window.addEventListener('scroll',update,true);
    return()=>{window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true);};
  },[designOpen]);

  const openCreate=()=>{setForm({...emptyForm});setDesignCategory('Todos');setDesignOpen(false);setModal({mode:'create'});};
  const openEdit=c=>{setForm({...emptyForm,...c,catalogId:c.catalogId||''});setDesignCategory('Todos');setDesignOpen(false);setModal({mode:'edit',id:c.id});};
  const submit=e=>{
    e.preventDefault();
    const payload={...form,tipo:'Crédito',saldoPendiente:undefined,pagoMinimo:Number(form.pagoMinimo)||0,limiteCredito:Number(form.limiteCredito)||0, imageUrl:selectedCatalog?.imageUrl||'', catalogNombre:selectedCatalog?.nombre||'', catalogCategoria:selectedCatalog?.category||''};
    if(!payload.ultimosCuatro||payload.ultimosCuatro.length!==4)return;
    if(payload.banco==='Otro'&&!String(payload.otroBanco||'').trim())return;
    payload.banco=payload.banco==='Otro'?payload.otroBanco:payload.banco;
    delete payload.otroBanco;
    modal.mode==='create'?addCard(payload):updateCard(modal.id,payload);
    setModal(null);
  };
  const cards=data.cards||[];
  const active=cards[activeIndex]||cards[0];
  const statementsForCard=(card)=> (data.cardStatements||[]).filter((item)=>item.cardId===card.id);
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
  const openStatementModal = (card) => {
    setStatementCard(card);
    setStatementError('');
    setStatementForm({period:currentMonthKey(),statementDate:localDateISO(),dueDate:'',totalAmount:'',minimumAmount:String(card.pagoMinimo||'')});
  };
  const submitStatement = (event) => {
    event.preventDefault();
    if (!statementCard || Number(statementForm.totalAmount)<=0 || !statementForm.period || !statementForm.statementDate || !statementForm.dueDate) return;
    if (statementForm.dueDate < statementForm.statementDate) { setStatementError('La fecha límite no puede ser anterior a la fecha del estado de cuenta.'); return; }
    const duplicate=(data.cardStatements||[]).some((item)=>item.cardId===statementCard.id&&item.period===statementForm.period);
    if (duplicate) { setStatementError('Ya registraste un estado de cuenta para este periodo.'); return; }
    addCardStatement({...statementForm,cardId:statementCard.id,currency:statementCard.moneda||'CRC'});
    setStatementCard(null);
  };
  const openCardPayment = (card) => setPaymentCard(card);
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
  const previewCard={...form,banco:form.banco==='Otro'?(form.otroBanco||'Otro'):form.banco,alias:form.alias||'Mi tarjeta',ultimosCuatro:form.ultimosCuatro||'0000',tipo:'Crédito',saldoPendiente:0,fechaVencimiento:form.fechaVencimiento||'',vencimientoMes:form.vencimientoMes||'',vencimientoAnio:form.vencimientoAnio||'',pagoMinimo:Number(form.pagoMinimo)||0};

  const brandOptionRender=(option,selected)=><span className="card-select-brand-option"><span className={`card-select-brand-logo card-select-brand-logo--${String(option.value||'OTRA').toLowerCase()}`}>{option.logo?<img src={option.logo} alt=""/>:<span className="card-select-brand-fallback">{option.label}</span>}</span><span className="card-select-brand-name">{option.label}</span>{selected&&<Check size={15}/>}</span>;
  const brandSelectedRender=(option)=><span className="card-select-brand-selected"><span className={`card-select-brand-logo card-select-brand-logo--${String(option?.value||'OTRA').toLowerCase()}`}>{option?.logo?<img src={option.logo} alt=""/>:<span className="card-select-brand-fallback">{option?.label||'Marca'}</span>}</span><span className="card-select-brand-name">{option?.label||'Selecciona una marca'}</span></span>;

  return <div className="simple-page cards-page">
    <PageHeader/>
    <div className="cards-toolbar"><button className="btn btn-primary cards-register-btn" onClick={openCreate}><Plus size={16}/>Registrar tarjeta</button><ViewSwitcher value={view} onChange={setView} ariaLabel="Vista de tarjetas" options={[{value:'wallet',label:'Wallet',icon:CreditCard},{value:'cards',label:'Cards'},{value:'list',label:'Lista'}]}/></div>

    {view==='wallet'&&active&&<section className="wallet-view"><div className="wallet-card-shell"><div className="wallet-carousel" onWheel={handleCarouselWheel} tabIndex={0} aria-label="Carrusel de tarjetas"><div className="wallet-carousel__stack"><button className="wallet-carousel__arrow wallet-carousel__arrow--up" type="button" onClick={()=>goToCard(activeIndex-1)} disabled={cards.length<2} aria-label="Tarjeta anterior"><ChevronUp size={18}/></button><div className="wallet-carousel__stage"><div className="wallet-carousel__card-slot wallet-carousel__card-slot--previous">{cards.length>1&&<CreditCardVisual card={cards[(activeIndex-1+cards.length)%cards.length]} compact index={(activeIndex-1+cards.length)%cards.length} catalog={catalog.find((item)=>String(item.id)===String(cards[(activeIndex-1+cards.length)%cards.length].catalogId))}/>}</div><div className="wallet-carousel__card-slot wallet-carousel__card-slot--active"><CreditCardVisual card={active} index={activeIndex} catalog={catalog.find((item)=>String(item.id)===String(active.catalogId))}/></div><div className="wallet-carousel__card-slot wallet-carousel__card-slot--next">{cards.length>1&&<CreditCardVisual card={cards[(activeIndex+1)%cards.length]} compact index={(activeIndex+1)%cards.length} catalog={catalog.find((item)=>String(item.id)===String(cards[(activeIndex+1)%cards.length].catalogId))}/>}</div></div><button className="wallet-carousel__arrow wallet-carousel__arrow--down" type="button" onClick={()=>goToCard(activeIndex+1)} disabled={cards.length<2} aria-label="Tarjeta siguiente"><ChevronDown size={18}/></button></div><div className="wallet-carousel__indicator"><span className="wallet-carousel__counter">{cards.length>1?`${activeIndex+1} de ${cards.length}`:'1 tarjeta'}</span>{cards.length>1&&<div className="wallet-carousel__dots">{cards.map((card,index)=><button key={card.id} type="button" className={`wallet-carousel__dot ${index===activeIndex?'is-active':''}`} onClick={()=>goToCard(index)} aria-label={`Mostrar tarjeta ${index+1}`}/>)}</div>}</div></div><div className="wallet-carousel__details"><CardInfo card={active} onEdit={()=>openEdit(active)} onDelete={()=>requestDeleteCard(active)} onMovements={()=>openCardMovements(active)} onPay={()=>openCardPayment(active)}/></div></div></section>}
    {view==='cards'&&<section className="cards-view">{cards.map((card,index)=><article className="card-format" key={card.id}><CreditCardVisual card={card} index={index} catalog={catalog.find((item)=>String(item.id)===String(card.catalogId))}/><CardInfo card={card} onEdit={()=>openEdit(card)} onDelete={()=>requestDeleteCard(card)} onMovements={()=>openCardMovements(card)} onPay={()=>openCardPayment(card)}/></article>)}</section>}
    {view==='list'&&<section className="list-view"><div className="cards-list-head"><span>Tarjeta</span><span>Saldo pendiente</span><span>Vencimiento</span><span>Acciones</span></div>{cards.map((card,index)=><article className="card-list-row" key={card.id}><div className="card-list-identity"><span className={`card-list-mark card-variant-${index%6}`}>{brandLogo(card.marca)?<img src={brandLogo(card.marca)} alt=""/>:brandLabel(card.marca)}</span><div><strong>•••• {card.ultimosCuatro}</strong><span>{card.tipo} · Corte {card.fechaCorte}</span></div></div><strong>{formatMoney(card.saldoPendiente)}</strong><span>{card.fechaVencimiento}</span><div className="card-list-actions"><button className="btn btn-outline" onClick={()=>openEdit(card)}><Pencil size={14}/>Editar</button><button className="btn btn-danger" onClick={()=>requestDeleteCard(card)}><Trash2 size={14}/>Eliminar</button></div></article>)}</section>}

    {modal&&createPortal(<Modal size="large" className="cards-page cards-modal" title={modal.mode==='create'?'Registrar tarjeta de crédito':'Editar tarjeta de crédito'} description="Guarda solo información no sensible. El número completo, CVV y PIN no se almacenan." onClose={()=>{setDesignOpen(false);setModal(null)}}>
      <form onSubmit={submit} className="card-modal-form">
        <div className="card-form-layout">
          <section className="card-preview-column">
            <div className="card-preview-heading"><div><span className="card-preview-eyebrow">Vista previa</span><h3>Así se verá en tu Wallet</h3></div></div>
            <CreditCardVisual card={previewCard} index={0} catalog={selectedCatalog}/>
            <div className="card-design-select">
              <button ref={designTriggerRef} type="button" className={`card-design-trigger ${designOpen?'is-open':''}`} onClick={()=>setDesignOpen(value=>!value)} aria-expanded={designOpen}>
                <span className="card-design-trigger__thumb">{selectedCatalog?.imageUrl?<img src={selectedCatalog.imageUrl} alt=""/>:<span className="card-catalog-option__fallback">Diseño</span>}</span>
                <span className="card-design-trigger__copy"><small>Diseño de la tarjeta</small><strong>{selectedCatalog?.nombre||'Selecciona un diseño'}</strong></span>
                <span className="card-design-trigger__chevron">{designOpen?<ChevronUp size={18}/>:<ChevronDown size={18}/>}</span>
              </button>
              {designOpen&&designMenuPosition&&createPortal(<div className="card-design-menu card-design-menu--portal" style={{top:designMenuPosition.top,left:designMenuPosition.left,width:designMenuPosition.width,height:designMenuPosition.height,maxHeight:designMenuPosition.height}}>
                <div className="card-design-menu__head"><div><strong>Elige un diseño</strong><span>La tarjeta se actualizará al instante. La marca se mantiene independiente.</span></div><button type="button" onClick={()=>setDesignOpen(false)} aria-label="Cerrar diseños"><X size={18}/></button></div>
                <div className="card-design-menu__body">
                  <div className="card-design-categories">{categories.map(category=><button key={category} type="button" className={designCategory===category?'is-active':''} onClick={()=>setDesignCategory(category)}>{category}</button>)}</div>
                  <div className="card-design-grid">{filteredCatalog.map(item=><button type="button" key={item.id} className={`card-design-option ${String(form.catalogId)===String(item.id)?'is-selected':''}`} onClick={()=>{setForm((current)=>({...current,catalogId:item.id,moneda:item.moneda||'CRC'}));setDesignOpen(false)}}><span className="card-design-option__visual"><img src={item.imageUrl} alt=""/></span><span className="card-design-option__name">{item.nombre}</span>{String(form.catalogId)===String(item.id)&&<span className="card-design-option__check"><Check size={12}/></span>}</button>)}</div>
                </div>
                {!filteredCatalog.length&&<div className="card-design-empty">No hay diseños en esta categoría.</div>}
              </div>,document.body)}
            </div>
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
              <div className="form-field"><label>Límite de crédito</label><input type="number" min="0" value={form.limiteCredito||''} onChange={e=>setForm({...form,limiteCredito:e.target.value})} placeholder="500000"/></div>
              <div className="form-field"><label>Moneda</label><CustomSelect ariaLabel="Moneda de la tarjeta" value={form.moneda||'CRC'} onChange={(value)=>setForm({...form,moneda:value})} options={[{value:'CRC',label:'CRC · Colón costarricense'},{value:'USD',label:'USD · Dólar estadounidense'}]} className="modal-select"/></div>
              <div className="form-field"><label>Pago mínimo</label><input type="number" min="0" value={form.pagoMinimo||''} onChange={e=>setForm({...form,pagoMinimo:e.target.value})} placeholder="0"/></div>
              <div className="form-field"><label>Día de corte</label><CustomSelect ariaLabel="Día de corte" value={String(form.fechaCorte||'')} onChange={(value)=>setForm({...form,fechaCorte:value})} options={[{value:'',label:'Selecciona el día'},...Array.from({length:31},(_,i)=>({value:String(i+1),label:`Día ${i+1}`}))]} className="modal-select"/></div>
              <div className="form-field"><label>Día límite de pago</label><CustomSelect ariaLabel="Día límite de pago" value={String(form.fechaVencimiento||'')} onChange={(value)=>setForm({...form,fechaVencimiento:value})} options={[{value:'',label:'Selecciona el día'},...Array.from({length:31},(_,i)=>({value:String(i+1),label:`Día ${i+1}`}))]} className="modal-select"/></div>
              <div className="form-field"><label>Fecha de vencimiento</label><div className="card-expiration-fields"><CustomSelect ariaLabel="Mes de vencimiento de la tarjeta" value={String(form.vencimientoMes||'')} onChange={(value)=>setForm({...form,vencimientoMes:value})} options={[{value:'',label:'Mes'},...Array.from({length:12},(_,i)=>({value:String(i+1).padStart(2,'0'),label:String(i+1).padStart(2,'0')}))]} className="modal-select"/><CustomSelect ariaLabel="Año de vencimiento de la tarjeta" value={String(form.vencimientoAnio||'')} onChange={(value)=>setForm({...form,vencimientoAnio:value})} options={[{value:'',label:'Año'},...Array.from({length:12},(_,i)=>{const year=new Date().getFullYear()+i;return {value:String(year),label:String(year)}})]} className="modal-select"/></div></div>
            </div>
            <div className="modal-actions"><button type="button" className="btn btn-outline" onClick={()=>setModal(null)}>Cancelar</button><button className="btn btn-primary">{modal.mode==='create'?'Guardar tarjeta':'Guardar cambios'}</button></div>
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
    {paymentCard&&createPortal(<Modal size="medium" className="cards-page card-payment-modal" title="Pago de tarjeta" description="Consulta el estado de cuenta y lleva el seguimiento de tus pagos." onClose={()=>setPaymentCard(null)}>
      <div className="card-payment-panel">
        <div className="card-payment-panel__identity">
          <strong>{paymentCard.alias||'Mi tarjeta'}</strong>
          <span>{paymentCard.banco} · •••• {paymentCard.ultimosCuatro}</span>
        </div>
        <div className="card-payment-panel__notice">
          <strong>Realiza el pago directamente en tu banco</strong>
          <p>Verdia no ejecuta pagos. Después de pagar, conserva el comprobante; la carga y revisión con Vera se habilitará en una siguiente etapa.</p>
        </div>
        <div className="card-payment-panel__section-head">
          <div><h4>Estados de cuenta</h4><p>Seguimiento por periodo</p></div>
          <button type="button" className="btn btn-outline card-statement-add" onClick={()=>{const card=paymentCard;setPaymentCard(null);openStatementModal(card);}}><Plus size={14}/>Registrar estado</button>
        </div>
        {statementsForCard(paymentCard).length===0
          ? <div className="card-statements__empty">Todavía no has registrado estados de cuenta para esta tarjeta.</div>
          : <div className="card-payment-panel__statements">{[...statementsForCard(paymentCard)].sort((a,b)=>String(b.period).localeCompare(String(a.period))).map((statement)=>{
            const statusLabel=statement.status==='paid'?'Pagada':statement.status==='partial'?'Pago parcial':'Pendiente';
            return <article className="card-payment-statement" key={statement.id}>
              <div className="card-statement-item__top"><strong>{formatStatementPeriod(statement.period)}</strong><span className={`card-statement-status card-statement-status--${statement.status}`}>{statusLabel}</span></div>
              <div className="card-payment-statement__amount"><span>Pago total</span><b>{formatMoney(statement.totalAmount,statement.currency||paymentCard.moneda||'CRC')}</b></div>
              <div className="card-payment-statement__amount"><span>Pagado</span><b>{formatMoney(statement.paidAmount,statement.currency||paymentCard.moneda||'CRC')}</b></div>
              <div className="card-payment-statement__amount"><span>Pendiente</span><b>{formatMoney(statement.remainingAmount,statement.currency||paymentCard.moneda||'CRC')}</b></div>
              <div className="card-statement-progress"><span style={{width:`${statement.progress}%`}}/></div>
              <small>Fecha límite: {formatDate(statement.dueDate)}</small>
            </article>;
          })}</div>}
        <div className="card-payment-panel__footer">
          <button type="button" className="btn btn-outline" onClick={()=>setPaymentCard(null)}>Cerrar</button>
        </div>
      </div>
    </Modal>,document.body)}
    {statementCard&&createPortal(<Modal size="small" className="cards-page card-statement-modal" title="Registrar estado de cuenta" description="Ingresa los importes tal como aparecen en el estado de cuenta de tu banco." onClose={()=>setStatementCard(null)}>
      <form className="card-statement-form" onSubmit={submitStatement}>
        <div className="card-statement-form__card"><strong>{statementCard.alias||'Mi tarjeta'}</strong><span>{statementCard.banco} · •••• {statementCard.ultimosCuatro}</span></div>
        <div className="form-field"><label htmlFor="statement-period">Periodo</label><input id="statement-period" type="month" value={statementForm.period} onChange={(event)=>setStatementForm({...statementForm,period:event.target.value})} required/></div>
        <div className="form-field"><label htmlFor="statement-total">Pago total del estado de cuenta</label><input id="statement-total" type="number" min="0.01" step="0.01" value={statementForm.totalAmount} onChange={(event)=>setStatementForm({...statementForm,totalAmount:event.target.value})} placeholder="Ej. 125000" required/><small>Este importe queda fijo para el periodo, aunque después realices nuevas compras.</small></div>
        <div className="form-field"><label htmlFor="statement-minimum">Pago mínimo indicado por el banco</label><input id="statement-minimum" type="number" min="0" step="0.01" value={statementForm.minimumAmount} onChange={(event)=>setStatementForm({...statementForm,minimumAmount:event.target.value})} placeholder="0"/></div>
        <div className="form-field"><label htmlFor="statement-date">Fecha del estado de cuenta</label><input id="statement-date" type="date" value={statementForm.statementDate} onChange={(event)=>setStatementForm({...statementForm,statementDate:event.target.value})} required/></div>
        <div className="form-field"><label htmlFor="statement-due">Fecha límite de pago</label><input id="statement-due" type="date" value={statementForm.dueDate} onChange={(event)=>setStatementForm({...statementForm,dueDate:event.target.value})} required/></div>
        {statementError&&<p className="card-statement-form__error" role="alert">{statementError}</p>}
        <div className="modal-actions"><button type="button" className="btn btn-outline" onClick={()=>setStatementCard(null)}>Cancelar</button><button type="submit" className="btn btn-primary">Guardar estado de cuenta</button></div>
      </form>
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
