import { useState } from 'react';
import { CreditCard, HandCoins, Plus, Pencil, Trash2, Home, GraduationCap, HeartPulse } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import ProgressBar from '../../components/ProgressBar/ProgressBar.jsx';
import ViewSwitcher from '../../components/ViewSwitcher/ViewSwitcher.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import Toast from '../../components/Toast/Toast.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import { formatMoney, useFinanceData } from '../../context/FinanceDataContext.jsx';
import { getCategoryColor } from '../../utils/categoryColors.js';
import '../SimplePage.css';
import './Debts.css';
import MoneyInput from '../../components/MoneyInput/MoneyInput.jsx';

const debtCategories = ['Préstamos','Tarjetas','Vivienda','Educación','Salud','Otros'];
const categoryOptions = debtCategories.map((value) => ({ value, label: value }));
const getLocalDateISO=()=>{const now=new Date();const offset=now.getTimezoneOffset();return new Date(now.getTime()-offset*60000).toISOString().slice(0,10);};
const emptyForm={title:'',counterparty:'',category:'Préstamos',total:'',remaining:'',currency:'CRC',registeredAt:getLocalDateISO(),dueDate:'',detail:'',direction:'owed',accountId:'',initialAction:'none',initialAmount:''};
const IconFor=({title,category})=>{if(/tarjeta/i.test(category||title))return <CreditCard size={20}/>;if(/vivienda/i.test(category))return <Home size={20}/>;if(/educa/i.test(category))return <GraduationCap size={20}/>;if(/salud/i.test(category))return <HeartPulse size={20}/>;return <HandCoins size={20}/>;};
const formatDebtChangeValue=(key,value,currency='CRC')=>{
 if(value===undefined||value===null||value==='')return '—';
 if(key==='direction')return value==='owed'?'Yo debo':'Me deben';
 if(key==='currency')return value==='CRC'?'CRC · Colones':'USD · Dólares';
 if(key==='total'||key==='remaining')return formatMoney(Number(value),currency);
 return String(value);
};
export default function Debts(){
 const {data,addDebt,updateDebt,removeDebt,addMovement,applyFinanceCommand}=useFinanceData();const [view,setView]=useState('cards');const [modal,setModal]=useState(null);const [form,setForm]=useState(emptyForm);const [pendingDebtChanges,setPendingDebtChanges]=useState(null);const [pendingDebtAction,setPendingDebtAction]=useState(null);const [debtFeedback,setDebtFeedback]=useState('');
 const accountOptions=(data.accounts||[]).filter((account)=>!account.archived).map((account)=>({value:account.id,label:`${account.name} · ${account.currency}`}));
 const openCreate=()=>{setForm({...emptyForm,accountId:accountOptions[0]?.value||''});setModal({mode:'create'});};
 const openEdit=d=>{setForm({...emptyForm,...d,currency:d.currency||'CRC',registeredAt:d.registeredAt||getLocalDateISO(),dueDate:d.dueDate||'',accountId:'',initialAction:'none',initialAmount:''});setModal({mode:'edit',id:d.id});};
 const submit=e=>{
   e.preventDefault();
   const payload={...form,total:Number(form.total),remaining:Number(form.remaining||0)};
   if(!payload.title||payload.total<=0)return;
   if(modal.mode==='edit'){
     const before=data.debts.find((item)=>item.id===modal.id);
     const fields=[
       ['Nombre','title'],['Acreedor / deudor','counterparty'],['Categoría','category'],['Dirección','direction'],
       ['Monto original','total'],['Moneda','currency'],['Saldo pendiente','remaining'],
       ['Fecha de registro','registeredAt'],['Fecha de vencimiento','dueDate'],['Detalle','detail']
     ];
     const changed=fields.filter(([,key])=>String(before?.[key]??'')!==String(payload[key]??'')).map(([label,key])=>({
       label,
       before: formatDebtChangeValue(key,before?.[key],before?.currency||'CRC'),
       after: formatDebtChangeValue(key,payload[key],payload.currency||'CRC')
     }));
     if(!changed.length){setModal(null);return;}
     setPendingDebtChanges({id:modal.id,payload,changed});
     return;
   }
   const initialAction=payload.initialAction || 'none';
   const initialAmount=Number(payload.initialAmount || 0);
   const needsAccount=initialAction !== 'none';
   const account=(data.accounts||[]).find((item)=>item.id===payload.accountId);
   if(needsAccount && !account)return;
   if((initialAction==='payment_initial' || initialAction==='collection_initial') && (initialAmount<=0 || initialAmount>=payload.total))return;
   setPendingDebtAction({
     type:'create',
     payload,
     initialAction,
     initialAmount,
     preview:[
       {label:'Nombre',value:payload.title},
       {label:'Dirección',value:payload.direction==='owed'?'Yo debo':'Me deben'},
       {label:'Monto original',value:formatMoney(payload.total,payload.currency||'CRC')},
       {label:'Moneda',value:payload.currency==='USD'?'USD · Dólares':'CRC · Colones'},
       {label:'Movimiento inicial',value:initialAction==='none'?'Ninguno':initialAction==='given'?'Dinero prestado':initialAction==='received'?'Dinero recibido':initialAction==='payment_initial'?'Pago inicial':'Cobro inicial'},
       ...(account?[{label:'Cuenta relacionada',value:account.name}]:[])
     ]
   });
   return;
 };
 const handleRemoveDebt=(id)=>{
   const debt=data.debts.find((item)=>item.id===id);
   if(!debt)return;
   if((data.movements||[]).some((movement)=>movement.debtId===id)){
     setPendingDebtAction({type:'blocked-delete',debtName:debt.title});
     return;
   }
   setPendingDebtAction({type:'delete',id,debtName:debt.title});
 };
 const confirmDebtAction=async()=>{
   if(!pendingDebtAction)return;
   if(pendingDebtAction.type==='delete'){
     const remote=await applyFinanceCommand({action:'delete_debt',id:pendingDebtAction.id});
     if(remote.available&&!remote.success){setDebtFeedback(remote.message||'No se pudo eliminar la deuda.');setPendingDebtAction(null);return;}
     if(!remote.available)removeDebt(pendingDebtAction.id);
     setDebtFeedback('La deuda se eliminó correctamente.');
     setPendingDebtAction(null);
     return;
   }
   if(pendingDebtAction.type==='blocked-delete'){
     setPendingDebtAction(null);
     return;
   }
   const {payload,initialAction,initialAmount}=pendingDebtAction;
   const account=(data.accounts||[]).find((item)=>item.id===payload.accountId);
   const remote=await applyFinanceCommand({action:'create_debt',debt:payload,initialAction,initialAmount});
   if(remote.available){
     if(!remote.success){setDebtFeedback(remote.message||'No se pudo registrar la deuda.');return;}
     setDebtFeedback('La deuda se registró correctamente.');
     setPendingDebtAction(null);setModal(null);return;
   }
   const debtId=`d-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
   const remaining=(initialAction==='payment_initial'||initialAction==='collection_initial')?payload.total-initialAmount:payload.total;
   const currency=account?.currency||payload.currency||'CRC';
   const initialRemaining=(initialAction==='given'||initialAction==='received')?0:payload.total;
   addDebt({...payload,id:debtId,remaining,initialRemaining,currency});
   setDebtFeedback('La deuda se registró correctamente.');
   if(initialAction!=='none'){
     addMovement({
       date:payload.registeredAt||getLocalDateISO(),
       name:initialAction==='given'?`Dinero prestado · ${payload.title}`:initialAction==='received'?`Dinero recibido · ${payload.title}`:initialAction==='payment_initial'?`Pago inicial · ${payload.title}`:`Cobro inicial · ${payload.title}`,
       category:'Préstamos',
       type:initialAction==='given'?'debt_origin_given':initialAction==='received'?'debt_origin_received':initialAction==='payment_initial'?'debt_payment':'debt_collection',
       amount:initialAction==='given'||initialAction==='received'?payload.total:initialAmount,
       currency,status:'confirmed',debtId,
       ...(initialAction==='given'||initialAction==='payment_initial'?{originAccountId:account.id}:{destinationAccountId:account.id}),
     });
   }
   setPendingDebtAction(null);
   setModal(null);
 };
 const items=data.debts.map(d=>{const visual=getCategoryColor(d.category||'Otros');return {...d,category:d.category||'Otros',value:d.progress??(d.total?Math.min(100,Math.round((1-d.remaining/d.total)*100)):0),visual};});
 return <div className="simple-page debts-page">
 <Toast message={debtFeedback} type="success" onClose={()=>setDebtFeedback('')} />
 <PageHeader action={<div className="debts-page-actions"><button className="btn btn-primary debts-new-button" onClick={openCreate}><Plus size={16}/>Nueva deuda</button><ViewSwitcher value={view} onChange={setView} ariaLabel="Vista de deudas" options={[{value:'cards',label:'Cards'},{value:'list',label:'Lista'}]}/></div>}/>
 {view==='list'?<section className="debt-list-card card"><div className="debt-list">{items.map(d=><article className="debt-item" key={d.id} style={{'--category-color':d.visual.color,'--category-bg':d.visual.background,'--category-border':d.visual.border}}><div className="debt-item-icon"><IconFor title={d.title} category={d.category}/></div><div className="debt-item-main"><div className="debt-item-heading"><div><div className="debt-category-label">{d.category}</div><h2>{d.title}</h2><p>{d.detail}</p></div><strong>{formatMoney(d.remaining,d.currency||'CRC')}</strong></div><div className="debt-item-progress"><ProgressBar value={d.value}/><span>{d.value}%</span></div></div><div className="inline-actions debt-actions">
<button type="button" className="action-hover-button action-edit" onClick={()=>openEdit(d)} aria-label="Editar deuda"><Pencil size={15}/><span>Editar</span></button>
<button type="button" className="action-hover-button action-danger action-delete" onClick={()=>handleRemoveDebt(d.id)} aria-label="Eliminar deuda"><Trash2 size={15}/><span>Eliminar</span></button>
</div></article>)}</div></section>:<section className="debt-cards-grid">{items.map(d=><article className="debt-card card" style={{'--category-color':d.visual.color,'--category-bg':d.visual.background,'--category-border':d.visual.border}} key={d.id}><div className="debt-card-top"><div className="debt-card-category"><div className="debt-item-icon"><IconFor title={d.title} category={d.category}/></div><span className="debt-category-label">{d.category}</span></div><span className="debt-card-progress-label">{d.value}%</span></div><div className="debt-card-content"><div className="debt-card-title-row"><div><h2>{d.title}</h2><p>{d.detail}</p></div><strong>{formatMoney(d.remaining,d.currency||'CRC')}</strong></div><ProgressBar value={d.value}/><div className="goal-title-actions"><small>Pagado: {formatMoney(d.total-d.remaining)}</small><div className="inline-actions debt-actions">
<button type="button" className="action-hover-button action-edit" onClick={()=>openEdit(d)} aria-label="Editar deuda"><Pencil size={15}/><span>Editar</span></button>
<button type="button" className="action-hover-button action-danger action-delete" onClick={()=>handleRemoveDebt(d.id)} aria-label="Eliminar deuda"><Trash2 size={15}/><span>Eliminar</span></button>
</div></div></div></article>)}</section>}
 {modal&&<Modal
   title={modal.mode==='create'?'Nueva deuda':'Editar deuda'}
   description={modal.mode==='create'?'Registra lo que debes o lo que te deben. Si hubo un movimiento inicial, puedes incluirlo para actualizar el balance.':'Actualiza la información de la deuda. Los movimientos confirmados se conservan en el historial.'}
   onClose={()=>setModal(null)}
   size="large"
   className="debt-modal"
 >
   <form onSubmit={submit}>
     <section className="debt-form-section">
       <div className="debt-form-section-heading">
         <h3>Identificación</h3>
         <p>Datos para reconocer y clasificar esta deuda</p>
       </div>
       <div className="debt-form-grid">
         <div className="form-field debt-field-span-2">
           <label htmlFor="debt-title">Nombre de la deuda</label>
           <input id="debt-title" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Ej. Préstamo personal" required/>
         </div>
         <div className="form-field">
           <label htmlFor="debt-counterparty">{form.direction==='owed'?'Acreedor':'Deudor'}</label>
           <input id="debt-counterparty" value={form.counterparty||''} onChange={e=>setForm({...form,counterparty:e.target.value})} placeholder={form.direction==='owed'?'Ej. Banco o persona':'Ej. Persona que debe'}/>
         </div>
         <div className="form-field">
           <label>Categoría</label>
           <CustomSelect ariaLabel="Categoría de la deuda" value={form.category} onChange={(value)=>setForm({...form,category:value})} options={categoryOptions} className="modal-select"/>
         </div>
         <div className="form-field">
           <label>Dirección</label>
           <CustomSelect ariaLabel="Dirección de la deuda" value={form.direction} onChange={(value)=>setForm({...form,direction:value,initialAction:'none',initialAmount:'',counterparty:''})} options={[{value:'owed',label:'Yo debo'},{value:'receivable',label:'Me deben'}]} className="modal-select"/>
         </div>
       </div>
     </section>

     <section className="debt-form-section">
       <div className="debt-form-section-heading">
         <h3>Información financiera</h3>
         <p>Monto original, moneda y saldo que queda pendiente</p>
       </div>
       <div className="debt-form-grid">
         <div className="form-field">
           <label htmlFor="debt-total">Monto original</label>
           <MoneyInput id="debt-total" min="0.01" step="0.01" value={form.total} onChange={value=>setForm({...form,total:value,...(form.initialAction==='given'||form.initialAction==='received'?{initialAmount:value}:{})})} placeholder="0" required/>
         </div>
         <div className="form-field">
           <label>Moneda</label>
           <CustomSelect ariaLabel="Moneda de la deuda" value={form.currency||'CRC'} onChange={(value)=>setForm({...form,currency:value})} options={[{value:'CRC',label:'CRC · Colones'},{value:'USD',label:'USD · Dólares'}]} className="modal-select"/>
         </div>
         {modal.mode==='edit'&&<div className="form-field">
           <label htmlFor="debt-remaining">Saldo pendiente</label>
           <MoneyInput id="debt-remaining" min="0" step="0.01" value={form.remaining} onChange={value=>setForm({...form,remaining:value})} required/>
         </div>}
       </div>
     </section>

     <section className="debt-form-section">
       <div className="debt-form-section-heading">
         <h3>Fechas</h3>
         <p>La fecha de vencimiento es opcional</p>
       </div>
       <div className="debt-form-grid">
         <div className="form-field">
           <label htmlFor="debt-registered-at">Fecha de registro</label>
           <input id="debt-registered-at" type="date" value={form.registeredAt||getLocalDateISO()} onChange={e=>setForm({...form,registeredAt:e.target.value})} required/>
         </div>
         <div className="form-field">
           <label htmlFor="debt-due-date">Fecha de vencimiento</label>
           <input id="debt-due-date" type="date" value={form.dueDate||''} onChange={e=>setForm({...form,dueDate:e.target.value})}/>
         </div>
       </div>
     </section>

     {modal.mode==='create'&&<section className="debt-form-section">
       <div className="debt-form-section-heading">
         <h3>Registro inicial</h3>
         <p>Solo crea un movimiento si el dinero realmente se movió</p>
       </div>
       <div className="debt-form-grid">
         <div className="form-field debt-field-span-2">
           <label>Movimiento inicial</label>
           <CustomSelect ariaLabel="Movimiento inicial de la deuda" value={form.initialAction} onChange={(value)=>setForm({...form,initialAction:value,initialAmount:(value==='given'||value==='received')?form.total:''})} options={form.direction==='receivable'?[{value:'none',label:'Ninguno · la deuda ya existía'},{value:'given',label:'Presté el dinero ahora'},{value:'collection_initial',label:'Recibí un pago inicial'}]:[{value:'none',label:'Ninguno · la deuda ya existía'},{value:'received',label:'Recibí el dinero ahora'},{value:'payment_initial',label:'Hice un pago inicial'}]} className="modal-select"/>
         </div>
         {form.initialAction!=='none'&&<>
           <div className="form-field">
             <label htmlFor="debt-initial-amount">{form.initialAction==='payment_initial'?'Monto del pago inicial':form.initialAction==='collection_initial'?'Monto del cobro inicial':'Monto del movimiento'}</label>
             <MoneyInput id="debt-initial-amount" min="0.01" step="0.01" value={form.initialAmount} onChange={value=>setForm({...form,initialAmount:value})} placeholder="0" required/>
           </div>
           <div className="form-field">
             <label>Cuenta relacionada</label>
             <CustomSelect ariaLabel="Cuenta relacionada con la deuda" value={form.accountId} onChange={(value)=>{const account=(data.accounts||[]).find(item=>item.id===value);setForm({...form,accountId:value,currency:account?.currency||form.currency});}} options={accountOptions} className="modal-select"/>
           </div>
         </>}
       </div>
       <p className="form-help">{form.initialAction==='none'?'La deuda se registra sin movimiento y no cambia tu balance.':form.direction==='receivable'&&form.initialAction==='given'?'Se registra el préstamo y se descuenta de la cuenta seleccionada.':form.direction==='owed'&&form.initialAction==='received'?'Se registra el dinero recibido y se suma a la cuenta seleccionada.':form.direction==='owed'?'Se registra el pago inicial y se descuenta de la cuenta.':'Se registra el cobro inicial y se suma a la cuenta.'}</p>
     </section>}

     <section className="debt-form-section debt-form-section-last">
       <div className="debt-form-section-heading">
         <h3>Información adicional</h3>
         <p>Un detalle opcional para recordar condiciones o contexto</p>
       </div>
       <div className="form-field">
         <label htmlFor="debt-detail">Detalle</label>
         <textarea id="debt-detail" value={form.detail||''} onChange={e=>setForm({...form,detail:e.target.value})} placeholder="Ej. Acuerdo de pago, referencia o nota importante"/>
       </div>
       {modal.mode==='edit'&&<p className="form-help">Los pagos y cobros confirmados se reflejan desde Movimientos. Editar esta información no crea movimientos nuevos.</p>}
     </section>

     <div className="modal-actions">
       <button type="button" className="btn btn-outline" onClick={()=>setModal(null)}>Cancelar</button>
       <button className="btn btn-primary">{modal.mode==='create'?'Registrar deuda':'Guardar cambios'}</button>
     </div>
   </form>
 </Modal>}
 {pendingDebtChanges&&<Modal
   size="small"
   title="Confirmar cambios"
   description="Compara la información actual con los nuevos valores antes de guardarlos."
   onClose={()=>setPendingDebtChanges(null)}
   className="debt-confirm-modal"
 >
   <div className="debt-change-review">
     <div className="debt-change-review-intro">Tenías estos valores y quieres cambiarlos por los siguientes:</div>
     {pendingDebtChanges.changed.map((change)=><div className="debt-change-row" key={change.label}>
       <strong>{change.label}</strong>
       <div><span>{change.before}</span><b aria-hidden="true">→</b><span>{change.after}</span></div>
     </div>)}
     <p>¿Seguro que deseas aplicar estos cambios a la deuda?</p>
     <div className="modal-actions">
       <button type="button" className="btn btn-outline" onClick={()=>setPendingDebtChanges(null)}>Seguir editando</button>
       <button type="button" className="btn btn-primary" onClick={async()=>{const remote=await applyFinanceCommand({action:'save_debt',id:pendingDebtChanges.id,debt:pendingDebtChanges.payload});if(remote.available&&!remote.success){setDebtFeedback(remote.message||'No se pudieron guardar los cambios.');return;}if(!remote.available)updateDebt(pendingDebtChanges.id,pendingDebtChanges.payload);setDebtFeedback('Los cambios de la deuda se guardaron correctamente.');setPendingDebtChanges(null);setModal(null);}}>Sí, confirmar cambios</button>
     </div>
   </div>
 </Modal>}
 {pendingDebtAction&&<Modal
   size="small"
   title={pendingDebtAction.type==='create'?'Confirmar registro de deuda':pendingDebtAction.type==='delete'?'Eliminar deuda':'No se puede eliminar esta deuda'}
   description={pendingDebtAction.type==='create'?'Revisa la información antes de registrar la deuda.':pendingDebtAction.type==='delete'?'Esta acción eliminará la deuda de tu lista.':'Esta deuda tiene movimientos relacionados.'}
   onClose={()=>setPendingDebtAction(null)}
   className="debt-confirm-modal"
 >
   {pendingDebtAction.type==='blocked-delete'?<>
     <p className="debt-confirm-warning">“{pendingDebtAction.debtName}” tiene movimientos asociados. No se puede eliminar sin afectar el historial financiero.</p>
     <div className="modal-actions"><button type="button" className="btn btn-primary" onClick={()=>setPendingDebtAction(null)}>Entendido</button></div>
   </>:pendingDebtAction.type==='delete'?<>
     <p>¿Seguro que deseas eliminar <strong>{pendingDebtAction.debtName}</strong>? Esta acción no se puede deshacer.</p>
     <div className="modal-actions">
       <button type="button" className="btn btn-outline" onClick={()=>setPendingDebtAction(null)}>Cancelar</button>
       <button type="button" className="btn btn-danger" onClick={confirmDebtAction}>Sí, eliminar deuda</button>
     </div>
   </>:<>
     <div className="debt-create-review">
       {pendingDebtAction.preview.map((item)=><div className="debt-create-review-row" key={item.label}><span>{item.label}</span><strong>{item.value}</strong></div>)}
       <p>{pendingDebtAction.initialAction==='none'?'La deuda se registrará sin modificar tu balance.':'También se registrará el movimiento inicial confirmado y se actualizará la cuenta relacionada.'}</p>
     </div>
     <div className="modal-actions">
       <button type="button" className="btn btn-outline" onClick={()=>setPendingDebtAction(null)}>Volver al formulario</button>
       <button type="button" className="btn btn-primary" onClick={confirmDebtAction}>Sí, registrar deuda</button>
     </div>
   </>}
 </Modal>}
 </div>;
}
