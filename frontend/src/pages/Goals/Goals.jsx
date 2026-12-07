import { useState } from 'react';
import { Laptop, Plane, Plus, Pencil, Trash2, Target, Home, GraduationCap, ShieldAlert } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import ProgressBar from '../../components/ProgressBar/ProgressBar.jsx';
import ViewSwitcher from '../../components/ViewSwitcher/ViewSwitcher.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import Toast from '../../components/Toast/Toast.jsx';
import { formatMoney, useFinanceData } from '../../context/FinanceDataContext.jsx';
import { getGoalColor } from '../../utils/categoryColors.js';
import '../SimplePage.css';
import './Goals.css';
import MoneyInput from '../../components/MoneyInput/MoneyInput.jsx';

const goalCategories = ['Viajes', 'Tecnología', 'Hogar', 'Educación', 'Emergencias', 'Otros'];
const categoryOptions = goalCategories.map((value) => ({ value, label: value }));
const emptyForm = { title: '', category: 'Viajes', target: '', saved: '0', accountId: '' };
const iconFor = (title) => /laptop/i.test(title) ? Laptop : /hogar|casa/i.test(title) ? Home : /educa/i.test(title) ? GraduationCap : /emerg/i.test(title) ? ShieldAlert : /viaje/i.test(title) ? Plane : Target;
const GoalIcon = ({ title }) => { const Icon = iconFor(title); return <Icon size={22} />; };

const moneyValue = (value) => Number(value || 0);
const formatGoalAmount = (value, currency = 'CRC') => formatMoney(value, currency);

export default function Goals() {
  const { data, addGoal, updateGoal, removeGoal, getAccountBalance, validateMovement, applyFinanceCommand } = useFinanceData();
  const [view, setView] = useState('cards');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [pendingAction, setPendingAction] = useState(null);
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [validatingInitialContribution, setValidatingInitialContribution] = useState(false);
  const [confirmingGoal, setConfirmingGoal] = useState(false);

  const activeAccounts = (data.accounts || []).filter((account) => !account.archived);
  const selectedAccount = activeAccounts.find((account) => account.id === form.accountId) || null;

  const openCreate = () => {
    setForm({ ...emptyForm });
    setFormError('');
    setModal({ mode: 'create' });
  };

  const openEdit = (item) => {
    setForm({
      title: item.title || '',
      category: item.category || 'Otros',
      target: String(item.target ?? ''),
      saved: String(item.saved ?? 0),
      accountId: item.accountId || '',
    });
    setFormError('');
    setModal({ mode: 'edit', id: item.id, original: item });
  };

  const submit = async (event) => {
    event.preventDefault();
    const title = form.title.trim();
    const target = moneyValue(form.target);
    if (!title) return setFormError('Escribe un nombre para identificar tu meta.');
    if (!Number.isFinite(target) || target <= 0) return setFormError('El monto objetivo debe ser mayor que cero.');

    if (modal.mode === 'create') {
      if (!form.accountId || !selectedAccount) return setFormError('Selecciona la cuenta donde estará guardado el dinero.');
      const initialContribution = moneyValue(form.saved);
      if (!Number.isFinite(initialContribution) || initialContribution < 0) return setFormError('El monto inicial no puede ser negativo.');
      const available = getAccountBalance(form.accountId);
      if (initialContribution > available + 0.000001) {
        return setFormError(`El aporte inicial supera el saldo disponible de la cuenta (${formatGoalAmount(available, selectedAccount.currency)}).`);
      }
      if (initialContribution > 0) {
        setValidatingInitialContribution(true);
        const validation = await validateMovement({
          type: 'goal_initial_contribution',
          status: 'confirmed',
          amount: initialContribution,
          accountId: form.accountId,
        });
        setValidatingInitialContribution(false);
        if (validation.available && !validation.valid) return setFormError(validation.message);
      }
      setPendingAction({
        type: 'create',
        payload: {
          title,
          category: form.category,
          target,
          saved: initialContribution,
          accountId: form.accountId,
          currency: selectedAccount.currency || 'CRC',
        },
      });
    } else {
      const original = modal.original;
      const changes = [
        ...(original.title !== title ? [{ label: 'Nombre', before: original.title, after: title }] : []),
        ...((original.category || 'Otros') !== form.category ? [{ label: 'Categoría', before: original.category || 'Otros', after: form.category }] : []),
        ...(moneyValue(original.target) !== target ? [{ label: 'Monto objetivo', before: formatGoalAmount(original.target, original.currency || 'CRC'), after: formatGoalAmount(target, original.currency || 'CRC') }] : []),
      ];
      if (!changes.length) {
        setModal(null);
        return;
      }
      setPendingAction({
        type: 'edit',
        id: modal.id,
        payload: { title, category: form.category, target },
        changes,
      });
    }
    setModal(null);
    setFormError('');
  };

  const handleRemove = (goal) => {
    const hasMovements = (data.movements || []).some((movement) => movement.goalId === goal.id);
    if (moneyValue(goal.saved) > 0 || hasMovements) {
      setPendingAction({ type: 'blocked-delete', goal });
      return;
    }
    setPendingAction({ type: 'delete', id: goal.id, goal });
  };

  const confirmAction = async () => {
    if (!pendingAction || confirmingGoal) return;
    if (pendingAction.type === 'create') {
      const { saved, accountId } = pendingAction.payload;
      setConfirmingGoal(true);
      if (saved > 0) {
        const validation = await validateMovement({ type: 'goal_initial_contribution', status: 'confirmed', amount: saved, accountId });
        const account = activeAccounts.find((item) => item.id === accountId);
        const localError = account && saved > getAccountBalance(accountId) + 0.000001
          ? `El aporte inicial supera el saldo disponible de la cuenta (${formatGoalAmount(getAccountBalance(accountId), account.currency)}).`
          : null;
        const validationError = validation.available ? (validation.valid ? null : validation.message) : localError;
        if (validationError) {
          setForm({ ...pendingAction.payload, saved: String(saved) });
          setFormError(validationError);
          setPendingAction(null);
          setModal({ mode: 'create' });
          setConfirmingGoal(false);
          return;
        }
      }
      const remote = await applyFinanceCommand({ action: 'create_goal', goal: pendingAction.payload });
      setConfirmingGoal(false);
      if (remote.available) {
        if (!remote.success) {
          setForm({ ...pendingAction.payload, saved: String(saved) });
          setFormError(remote.message || 'No se pudo crear la meta.');
          setPendingAction(null);
          setModal({ mode: 'create' });
          return;
        }
        setFeedback({ message: 'La meta de ahorro se creó correctamente.', type: 'success' });
        setPendingAction(null);
        return;
      }
      addGoal(pendingAction.payload);
      setFeedback({ message: 'La meta de ahorro se creó correctamente.', type: 'success' });
    } else if (pendingAction.type === 'edit') {
      updateGoal(pendingAction.id, pendingAction.payload);
      setFeedback({ message: 'Los cambios de la meta se guardaron correctamente.', type: 'success' });
    } else if (pendingAction.type === 'delete') {
      removeGoal(pendingAction.id);
      setFeedback({ message: 'La meta se eliminó correctamente.', type: 'success' });
    }
    setPendingAction(null);
  };

  const accountsById = new Map(activeAccounts.map((account) => [account.id, account]));
  const items = (data.goals || []).map((goal) => {
    const visual = getGoalColor(goal.category || 'Otros');
    const account = accountsById.get(goal.accountId);
    const currency = account?.currency || goal.currency || 'CRC';
    return {
      ...goal,
      category: goal.category || 'Otros',
      currency,
      accountName: account?.name || 'Cuenta no disponible',
      value: goal.progress ?? (goal.target ? Math.min(100, Math.round(goal.saved / goal.target * 100)) : 0),
      visual,
    };
  });

  return (
    <div className="simple-page goals-page">
      <PageHeader action={
        <div className="goals-page-actions">
          <button className="btn btn-primary goals-new-button" onClick={openCreate}><Plus size={16} />Nueva meta</button>
          <ViewSwitcher value={view} onChange={setView} ariaLabel="Vista de metas" options={[{ value: 'cards', label: 'Cards' }, { value: 'list', label: 'Lista' }]} />
        </div>
      } />

      {view === 'list' ? (
        <section className="goals-list-card card">
          <div className="goals-list">
            {items.map((goal) => (
              <article className="goal-item" key={goal.id} style={{ '--category-color': goal.visual.color, '--category-bg': goal.visual.background, '--category-border': goal.visual.border }}>
                <div className="goal-item-icon"><GoalIcon title={goal.title} /></div>
                <div className="goal-item-main">
                  <div className="goal-item-heading">
                    <div><div className="goal-category-label">{goal.category}</div><h2>{goal.title}</h2><p>{formatGoalAmount(goal.saved, goal.currency)} de {formatGoalAmount(goal.target, goal.currency)}</p></div>
                    <strong>{goal.value}%</strong>
                  </div>
                  <ProgressBar value={goal.value} />
                </div>
                <div className="inline-actions">
                  <button type="button" className="action-hover-button action-edit" onClick={() => openEdit(goal)} aria-label="Editar meta"><Pencil size={15} /><span>Editar</span></button>
                  <button type="button" className="action-hover-button action-danger action-delete" onClick={() => handleRemove(goal)} aria-label="Eliminar meta"><Trash2 size={15} /><span>Eliminar</span></button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : (
        <section className="goals-cards-grid">
          {items.map((goal) => {
            const Icon = iconFor(goal.title);
            return (
              <article className="goal-card card" style={{ '--category-color': goal.visual.color, '--category-bg': goal.visual.background, '--category-border': goal.visual.border }} key={goal.id}>
                <div className="goal-card-top"><div className="goal-item-icon"><Icon size={22} /></div><span>{goal.value}%</span></div>
                <div className="goal-card-content">
                  <div className="goal-title-actions">
                    <div><div className="goal-category-label">{goal.category}</div><h2>{goal.title}</h2></div>
                    <div className="inline-actions">
                      <button type="button" className="action-hover-button action-edit" onClick={() => openEdit(goal)} aria-label="Editar meta"><Pencil size={15} /><span>Editar</span></button>
                      <button type="button" className="action-hover-button action-danger action-delete" onClick={() => handleRemove(goal)} aria-label="Eliminar meta"><Trash2 size={15} /><span>Eliminar</span></button>
                    </div>
                  </div>
                  <div className="goal-card-amount"><strong>{formatGoalAmount(goal.saved, goal.currency)}</strong><span>de {formatGoalAmount(goal.target, goal.currency)}</span></div>
                  <ProgressBar value={goal.value} />
                  <div className="goal-card-foot"><span>{goal.value}%</span><span>completado</span></div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <Toast message={feedback?.message} type={feedback?.type || 'success'} onClose={() => setFeedback(null)} />

      {modal && (
        <Modal
          title={modal.mode === 'create' ? 'Nueva meta de ahorro' : 'Editar meta de ahorro'}
          description={modal.mode === 'create'
            ? 'Define tu objetivo, dónde guardarás el dinero y, si lo deseas, registra un aporte inicial.'
            : 'Actualiza los datos de tu meta. El ahorro acumulado se conserva a partir de sus movimientos confirmados.'}
          onClose={() => setModal(null)}
          size="large"
          className="goals-form-modal"
        >
          <form onSubmit={submit} className="goal-form">
            <section className="goal-form-section">
              <div className="goal-form-section-heading">
                <h3>Identificación</h3><p>Datos para reconocer y organizar tu meta</p>
              </div>
              <div className="goal-form-section-grid">
                <div className="form-field">
                  <label htmlFor="goal-title">Nombre de la meta <span aria-hidden="true">*</span></label>
                  <input id="goal-title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Ej. Viaje a la playa" maxLength={60} required />
                </div>
                <div className="form-field">
                  <label>Categoría <span aria-hidden="true">*</span></label>
                  <CustomSelect ariaLabel="Categoría de la meta" value={form.category} onChange={(value) => setForm({ ...form, category: value })} options={categoryOptions} className="modal-select" />
                </div>
              </div>
            </section>

            <section className="goal-form-section">
              <div className="goal-form-section-heading">
                <h3>Objetivo de ahorro</h3><p>Define cuánto quieres reunir</p>
              </div>
              <div className="goal-form-section-grid">
                <div className="form-field">
                  <label htmlFor="goal-target">Monto objetivo <span aria-hidden="true">*</span></label>
                  <MoneyInput id="goal-target" min="0.01" step="0.01" value={form.target} onChange={(value) => setForm({ ...form, target: value })} placeholder="0" required />
                </div>
                <div className="form-field">
                  <label>Moneda</label>
                  <div className="goal-form-readonly-value">
                    {selectedAccount?.currency || modal.original?.currency || 'Se define según la cuenta'}
                  </div>
                  <small>La moneda corresponde a la cuenta asociada para evitar conversiones o diferencias en los saldos.</small>
                </div>
              </div>
            </section>

            <section className="goal-form-section">
              <div className="goal-form-section-heading">
                <h3>Ubicación del ahorro</h3><p>Indica en qué cuenta se encuentra o se guardará el dinero</p>
              </div>
              <div className="goal-form-section-grid goal-form-account-grid">
                <div className="form-field">
                  <label>Cuenta asociada <span aria-hidden="true">*</span></label>
                  {modal.mode === 'create' ? (
                    <CustomSelect ariaLabel="Cuenta asociada a la meta" value={form.accountId || ''} onChange={(value) => setForm({ ...form, accountId: value })} options={[{ value: '', label: 'Selecciona una cuenta' }, ...activeAccounts.map((account) => ({ value: account.id, label: `${account.name} · ${account.currency}` }))]} className="modal-select" />
                  ) : (
                    <input value={modal.original?.accountName || accountsById.get(form.accountId)?.name || 'Cuenta no disponible'} disabled readOnly />
                  )}
                </div>
                <div className="goal-account-balance-panel">
                  <div><small>Saldo disponible</small><strong>{selectedAccount ? formatGoalAmount(getAccountBalance(selectedAccount.id), selectedAccount.currency) : modal.mode === 'edit' ? 'Se mantiene la cuenta actual' : 'Selecciona una cuenta'}</strong><p>{selectedAccount ? 'Saldo actual de la cuenta seleccionada' : 'El saldo se mostrará al seleccionar una cuenta'}</p></div>
                </div>
              </div>
            </section>

            {modal.mode === 'create' ? (
              <section className="goal-form-section goal-form-section-last">
                <div className="goal-form-section-heading">
                  <h3>Aporte inicial <em>(opcional)</em></h3><p>Si ya tienes dinero para comenzar, puedes incluirlo ahora</p>
                </div>
                <div className="goal-form-section-grid goal-form-contribution-grid">
                  <div className="form-field">
                    <label htmlFor="goal-saved">Monto del aporte</label>
                    <MoneyInput id="goal-saved" min="0" step="0.01" value={form.saved} onChange={(value) => setForm({ ...form, saved: value })} placeholder="0" />
                  </div>
                  <div className="goal-form-note">
                    <p>El aporte se registrará como un movimiento confirmado y se descontará del saldo disponible de la cuenta. Puedes dejarlo en 0 y aportar más adelante.</p>
                  </div>
                </div>
              </section>
            ) : (
              <section className="goal-form-section goal-form-section-last">
                <div className="goal-form-section-heading">
                  <h3>Ahorro acumulado</h3><p>Este monto se obtiene del historial de movimientos confirmados</p>
                </div>
                <div className="goal-form-section-grid">
                  <div className="form-field">
                    <label>Dinero ahorrado actualmente</label>
                    <input value={formatGoalAmount(form.saved, modal.original?.currency || 'CRC')} disabled readOnly />
                  </div>
                  <div className="goal-form-note"><p>Para modificar el dinero ahorrado, registra un aporte o retiro desde Movimientos. Así se conserva el historial y el balance real.</p></div>
                </div>
              </section>
            )}

            {formError && <p className="goal-form-error" role="alert">{formError}</p>}
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={() => setModal(null)} disabled={validatingInitialContribution}>Cancelar</button>
              <button className="btn btn-primary" disabled={validatingInitialContribution}>{validatingInitialContribution ? 'Validando…' : modal.mode === 'create' ? 'Revisar y confirmar' : 'Revisar cambios'}</button>
            </div>
          </form>
        </Modal>
      )}

            {pendingAction && (
        <Modal
          size={pendingAction.type === 'create' ? 'small' : 'medium'}
          className={pendingAction.type === 'create' ? 'goal-confirmation-modal' : ''}
          title={pendingAction.type === 'create' ? 'Confirmar nueva meta' : pendingAction.type === 'edit' ? 'Confirmar cambios' : pendingAction.type === 'delete' ? 'Eliminar meta' : 'No se puede eliminar esta meta'}
          description={pendingAction.type === 'create' ? 'Revisa los datos antes de crearla.' : pendingAction.type === 'edit' ? 'Estos son los cambios que solicitaste.' : pendingAction.type === 'delete' ? 'Esta acción eliminará la meta de Verdia.' : 'La meta conserva dinero o movimientos relacionados.'}
          onClose={() => setPendingAction(null)}
        >
          {pendingAction.type === 'blocked-delete' ? (
            <>
              <p>La meta «{pendingAction.goal.title}» tiene dinero ahorrado o movimientos asociados. No se puede eliminar porque se perdería la continuidad de su historial. Registra primero los retiros necesarios desde Movimientos.</p>
              <div className="modal-actions"><button type="button" className="btn btn-primary" onClick={() => setPendingAction(null)}>Entendido</button></div>
            </>
          ) : pendingAction.type === 'delete' ? (
            <>
              <p>¿Seguro que deseas eliminar la meta «{pendingAction.goal.title}»? Esta acción no se puede deshacer.</p>
              <div className="modal-actions">
                <button type="button" className="btn btn-outline" onClick={() => setPendingAction(null)}>Cancelar</button>
                <button type="button" className="btn btn-danger" onClick={confirmAction}>Sí, eliminar meta</button>
              </div>
            </>
          ) : pendingAction.type === 'edit' ? (
            <>
              <div className="goal-review-list">
                {pendingAction.changes.map((change) => <div className="goal-review-row" key={change.label}><strong>{change.label}</strong><span>{change.before}</span><b>→</b><span>{change.after}</span></div>)}
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-outline" onClick={() => { setPendingAction(null); setModal({ mode: 'edit', id: pendingAction.id, original: items.find((item) => item.id === pendingAction.id) }); }}>Seguir editando</button>
                <button type="button" className="btn btn-primary" onClick={confirmAction}>Sí, confirmar cambios</button>
              </div>
            </>
          ) : (
            <>
              <div className="goal-review-list">
                <div className="goal-review-row goal-review-row--single"><strong>Nombre</strong><span>{pendingAction.payload.title}</span></div>
                <div className="goal-review-row goal-review-row--single"><strong>Categoría</strong><span>{pendingAction.payload.category}</span></div>
                <div className="goal-review-row goal-review-row--single"><strong>Monto objetivo</strong><span>{formatGoalAmount(pendingAction.payload.target, pendingAction.payload.currency)}</span></div>
                <div className="goal-review-row goal-review-row--single"><strong>Cuenta asociada</strong><span>{accountsById.get(pendingAction.payload.accountId)?.name || 'Cuenta seleccionada'}</span></div>
                <div className="goal-review-row goal-review-row--single"><strong>Aporte inicial</strong><span>{formatGoalAmount(pendingAction.payload.saved, pendingAction.payload.currency)}</span></div>
              </div>
              <p className="goal-review-note">El aporte inicial, si existe, se registrará como movimiento confirmado y reducirá el saldo disponible de la cuenta.</p>
              <div className="modal-actions">
                <button type="button" className="btn btn-outline" disabled={confirmingGoal} onClick={() => { setPendingAction(null); setForm({ ...emptyForm, ...pendingAction.payload, saved: String(pendingAction.payload.saved) }); setModal({ mode: 'create' }); }}>Volver al formulario</button>
                <button type="button" className="btn btn-primary" disabled={confirmingGoal} onClick={confirmAction}>{confirmingGoal ? 'Validando…' : 'Sí, crear meta'}</button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
