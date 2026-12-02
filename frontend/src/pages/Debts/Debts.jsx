import { useState } from 'react';
import { CreditCard, HandCoins, Plus, Pencil, Trash2, Home, GraduationCap, HeartPulse } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import ProgressBar from '../../components/ProgressBar/ProgressBar.jsx';
import ViewSwitcher from '../../components/ViewSwitcher/ViewSwitcher.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import { formatMoney, useFinanceData } from '../../context/FinanceDataContext.jsx';
import { getCategoryColor } from '../../utils/categoryColors.js';
import '../SimplePage.css';
import './Debts.css';

const debtCategories = ['Préstamos','Tarjetas','Vivienda','Educación','Salud','Otros'];
const categoryOptions = debtCategories.map((value) => ({ value, label: value }));
const getLocalDateISO=()=>{const now=new Date();const offset=now.getTimezoneOffset();return new Date(now.getTime()-offset*60000).toISOString().slice(0,10);};
const emptyForm={title:'',category:'Préstamos',total:'',remaining:'',detail:'',direction:'owed',accountId:'',initialAction:'none',initialAmount:''};
const IconFor=({title,category})=>{if(/tarjeta/i.test(category||title))return <CreditCard size={20}/>;if(/vivienda/i.test(category))return <Home size={20}/>;if(/educa/i.test(category))return <GraduationCap size={20}/>;if(/salud/i.test(category))return <HeartPulse size={20}/>;return <HandCoins size={20}/>;};
export default function Debts(){
 const {data,addDebt,updateDebt,removeDebt,addMovement}=useFinanceData();const [view,setView]=useState('cards');const [modal,setModal]=useState(null);const [form,setForm]=useState(emptyForm);
 const accountOptions=(data.accounts||[]).filter((account)=>!account.archived).map((account)=>({value:account.id,label:`${account.name} · ${account.currency}`}));
 const openCreate=()=>{setForm({...emptyForm,accountId:accountOptions[0]?.value||''});setModal({mode:'create'});};
 const openEdit=d=>{setForm({...emptyForm,...d,accountId:'',initialAction:'none',initialAmount:''});setModal({mode:'edit',id:d.id});};
 const submit=e=>{
   e.preventDefault();
   const payload={...form,total:Number(form.total),remaining:Number(form.remaining||0)};
   if(!payload.title||payload.total<=0)return;
   if(modal.mode==='edit'){updateDebt(modal.id,payload);setModal(null);return;}
   const initialAction=payload.initialAction || 'none';
   const initialAmount=Number(payload.initialAmount || 0);
   const needsAccount=initialAction !== 'none';
   const account=(data.accounts||[]).find((item)=>item.id===payload.accountId);
   if(needsAccount && !account)return;
   if((initialAction==='payment_initial' || initialAction==='collection_initial') && (initialAmount<=0 || initialAmount>=payload.total))return;
   const debtId=`d-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
   const remaining=(initialAction==='payment_initial' || initialAction==='collection_initial') ? payload.total-initialAmount : payload.total;
   const currency=account?.currency || 'CRC';
   const initialRemaining=(initialAction==='given' || initialAction==='received') ? 0 : payload.total;
   addDebt({...payload,id:debtId,remaining,initialRemaining,currency});
   if(initialAction !== 'none') {
     addMovement({
       date:getLocalDateISO(),
       name: initialAction==='given' ? `Dinero prestado · ${payload.title}` : initialAction==='received' ? `Dinero recibido · ${payload.title}` : initialAction==='payment_initial' ? `Pago inicial · ${payload.title}` : `Cobro inicial · ${payload.title}`,
       category:'Préstamos',
       type: initialAction==='given' ? 'debt_origin_given' : initialAction==='received' ? 'debt_origin_received' : initialAction==='payment_initial' ? 'debt_payment' : 'debt_collection',
       amount: initialAction==='given' || initialAction==='received' ? payload.total : initialAmount,
       currency,
       status:'confirmed',
       debtId,
       ...(initialAction==='given' || initialAction==='payment_initial' ? {originAccountId:account.id} : {destinationAccountId:account.id}),
     });
   }
   setModal(null);
 };
 const handleRemoveDebt=(id)=>{if((data.movements||[]).some((movement)=>movement.debtId===id)){window.alert('Esta deuda ya tiene movimientos relacionados. No se puede eliminar porque hacerlo alteraría tu historial financiero.');return;}removeDebt(id);};
 const items=data.debts.map(d=>{const visual=getCategoryColor(d.category||'Otros');return {...d,category:d.category||'Otros',value:d.total?Math.min(100,Math.round((1-d.remaining/d.total)*100)):0,visual};});
 return <div className="simple-page debts-page"><PageHeader action={<div className="debts-page-actions"><button className="btn btn-primary" onClick={openCreate}><Plus size={16}/>Nueva deuda</button><ViewSwitcher value={view} onChange={setView} ariaLabel="Vista de deudas" options={[{value:'cards',label:'Cards'},{value:'list',label:'Lista'}]}/></div>}/>
 {view==='list'?<section className="debt-list-card card"><div className="debt-list">{items.map(d=><article className="debt-item" key={d.id} style={{'--category-color':d.visual.color,'--category-bg':d.visual.background,'--category-border':d.visual.border}}><div className="debt-item-icon"><IconFor title={d.title} category={d.category}/></div><div className="debt-item-main"><div className="debt-item-heading"><div><div className="debt-category-label">{d.category}</div><h2>{d.title}</h2><p>{d.detail}</p></div><strong>{formatMoney(d.remaining)}</strong></div><div className="debt-item-progress"><ProgressBar value={d.value}/><span>{d.value}%</span></div></div><div className="inline-actions"><button className="icon-btn" onClick={()=>openEdit(d)} aria-label="Editar deuda"><Pencil size={15}/></button><button className="icon-btn icon-btn-danger" onClick={()=>handleRemoveDebt(d.id)} aria-label="Eliminar deuda"><Trash2 size={15}/></button></div></article>)}</div></section>:<section className="debt-cards-grid">{items.map(d=><article className="debt-card card" style={{'--category-color':d.visual.color,'--category-bg':d.visual.background,'--category-border':d.visual.border}} key={d.id}><div className="debt-card-top"><div className="debt-item-icon"><IconFor title={d.title} category={d.category}/></div><span className="debt-card-progress-label">{d.value}%</span></div><div className="debt-card-content"><div className="debt-card-title-row"><div><div className="debt-category-label">{d.category}</div><h2>{d.title}</h2><p>{d.detail}</p></div><strong>{formatMoney(d.remaining)}</strong></div><ProgressBar value={d.value}/><div className="goal-title-actions"><small>Pagado: {formatMoney(d.total-d.remaining)}</small><div className="inline-actions"><button className="icon-btn" onClick={()=>openEdit(d)} aria-label="Editar deuda"><Pencil size={15}/></button><button className="icon-btn icon-btn-danger" onClick={()=>handleRemoveDebt(d.id)} aria-label="Eliminar deuda"><Trash2 size={15}/></button></div></div></div></article>)}</section>}
 {modal&&<Modal title={modal.mode==='create'?'Nueva deuda':'Editar deuda'} description={modal.mode==='create'?'Una deuda puede existir sin movimiento. Si ocurrió un préstamo o pago inicial, puedes registrarlo aquí para que el balance se actualice.':'Edita los datos de la deuda sin crear un movimiento nuevo.'} onClose={()=>setModal(null)}><form onSubmit={submit}><div className="form-grid"><div className="form-field form-field-full"><label htmlFor="debt-title">Nombre</label><input id="debt-title" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Ej. Préstamo personal" required/></div><div className="form-field"><label>Categoría</label><CustomSelect ariaLabel="Categoría de la deuda" value={form.category} onChange={(value)=>setForm({...form,category:value})} options={categoryOptions} className="modal-select"/></div><div className="form-field"><label htmlFor="debt-total">Monto original</label><input id="debt-total" type="number" min="0" value={form.total} onChange={e=>setForm({...form,total:e.target.value})} required/></div>{modal.mode==='edit'&&<div className="form-field"><label htmlFor="debt-remaining">Saldo pendiente</label><input id="debt-remaining" type="number" min="0" value={form.remaining} onChange={e=>setForm({...form,remaining:e.target.value})} required/></div>}<div className="form-field"><label htmlFor="debt-direction">Dirección</label><CustomSelect ariaLabel="Dirección de la deuda" value={form.direction} onChange={(value)=>setForm({...form,direction:value,initialAction:'none',initialAmount:''})} options={[{value:'owed',label:'Yo debo'},{value:'receivable',label:'Me deben'}]} className="modal-select"/></div>{modal.mode==='create'&&<><div className="form-field form-field-full"><label>Movimiento inicial</label><CustomSelect ariaLabel="Movimiento inicial de la deuda" value={form.initialAction} onChange={(value)=>setForm({...form,initialAction:value,initialAmount:(value==='given'||value==='received')?form.total:''})} options={form.direction==='receivable'?[{value:'none',label:'Ninguno · la deuda ya existía'},{value:'given',label:'Presté el dinero ahora'},{value:'collection_initial',label:'Recibí un pago inicial'}]:[{value:'none',label:'Ninguno · la deuda ya existía'},{value:'received',label:'Recibí el dinero ahora'},{value:'payment_initial',label:'Hice un pago inicial'}]} className="modal-select"/></div>{form.initialAction!=='none'&&<div className="form-field"><label htmlFor="debt-initial-amount">{form.initialAction==='payment_initial'?'Monto del pago inicial':form.initialAction==='collection_initial'?'Monto del cobro inicial':'Monto del movimiento'}</label><input id="debt-initial-amount" type="number" min="0" step="0.01" value={form.initialAmount} onChange={e=>setForm({...form,initialAmount:e.target.value})} placeholder="0" required/></div>}{form.initialAction!=='none'&&<div className="form-field"><label>Cuenta relacionada</label><CustomSelect ariaLabel="Cuenta relacionada con la deuda" value={form.accountId} onChange={(value)=>setForm({...form,accountId:value})} options={accountOptions} className="modal-select"/></div>}</>}{modal.mode==='create'&&<p className="form-help">{form.initialAction==='none'?'La deuda se registra sin movimiento y no cambia tu balance.':form.direction==='receivable'&&form.initialAction==='given'?'Se registra el préstamo y se descuenta de la cuenta seleccionada.':form.direction==='owed'&&form.initialAction==='received'?'Se registra el dinero recibido y se suma a la cuenta seleccionada.':form.direction==='owed'?'Se registra el pago inicial y se descuenta de la cuenta.':'Se registra el cobro inicial y se suma a la cuenta.'}</p>}{modal.mode==='edit'&&<p className="form-help">Los pagos y cobros confirmados se reflejan desde Movimientos.</p>}<div className="form-field form-field-full"><label htmlFor="debt-detail">Detalle</label><input id="debt-detail" value={form.detail} onChange={e=>setForm({...form,detail:e.target.value})} placeholder="Ej. Fecha de pago: 05 dic"/></div></div><div className="modal-actions"><button type="button" className="btn btn-outline" onClick={()=>setModal(null)}>Cancelar</button><button className="btn btn-primary">{modal.mode==='create'?'Registrar deuda':'Guardar cambios'}</button></div></form></Modal>}
 </div>;
}
