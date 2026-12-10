import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import Modal from '../Modal/Modal.jsx';
import { Link } from 'react-router-dom';
import { PRIVACY_NOTICE_VERSION } from '../../config/legalPrivacy.js';
import './TermsModal.css';

export const TERMS_VERSION = '2026-12-08-v2';

export default function TermsModal({ onClose, onAccept, signupConsent = false, errorMessage = '', submitting = false }) {
  const documentRef = useRef(null);
  const [hasRead, setHasRead] = useState(false);
  const [checked, setChecked] = useState(false);
  const [privacyRead, setPrivacyRead] = useState(false);
  const [adultConfirmed, setAdultConfirmed] = useState(false);

  useEffect(() => {
    const reader = documentRef.current;
    if (reader) setHasRead(reader.scrollHeight <= reader.clientHeight + 4);
  }, []);

  function updateReadProgress(event) {
    const reader = event.currentTarget;
    if (reader.scrollTop + reader.clientHeight >= reader.scrollHeight - 8) setHasRead(true);
  }

  async function acceptTerms() {
    if (!hasRead || !checked || !onAccept || submitting || (signupConsent && (!privacyRead || !adultConfirmed))) return;
    const result = await onAccept(signupConsent ? { termsVersion: TERMS_VERSION, privacyNoticeVersion: PRIVACY_NOTICE_VERSION, adultConfirmed } : TERMS_VERSION);
    if (result === false) return;
    onClose();
  }

  return (
    <Modal
      title="Términos y condiciones"
      description={signupConsent ? 'El proveedor comparte datos básicos de tu perfil, como nombre y correo. Verdia solo los guardará cuando aceptes y creemos tu cuenta.' : `Versión ${TERMS_VERSION} · Actualizados el 8 de diciembre de 2026`}
      onClose={onClose}
      size="large"
      className="terms-modal"
    >
      <div className="terms-document" ref={documentRef} onScroll={updateReadProgress}>
        <section>
          <h3>1. Uso de Verdia</h3>
          <p>Verdia te ayuda a organizar información financiera, registrar movimientos, consultar resúmenes y administrar metas, presupuestos, deudas y recordatorios. Al crear una cuenta, aceptas usar estas funciones de manera responsable y proporcionar información que puedas revisar.</p>
        </section>
        <section>
          <h3>2. Tu cuenta y tus datos</h3>
          <p>Eres responsable de mantener privado el acceso a tu cuenta y de revisar que la información que agregues sea correcta. Verdia calcula saldos y resúmenes a partir de los datos registrados; si los datos están incompletos o desactualizados, los resultados también pueden estarlo.</p>
        </section>
        <section>
          <h3>3. Vera y las propuestas</h3>
          <p>Vera ofrece ayuda informativa para consultar y organizar tus finanzas. Las propuestas de movimientos requieren tu confirmación antes de registrarse; revisa monto, fecha, categoría y cuenta antes de aceptarlas. Vera no sustituye el criterio de una persona profesional ni garantiza que una sugerencia sea adecuada para tu situación.</p>
        </section>
        <section>
          <h3>4. Conexiones de correo</h3>
          <p>Si conectas una cuenta de correo, autorizas únicamente los permisos que se muestran durante la vinculación. Verdia revisa los mensajes de los remitentes que tú autorizas y presenta posibles movimientos para que decidas si los confirmas. Puedes desconectar la cuenta desde tu perfil.</p>
        </section>
        <section>
          <h3>5. Acciones financieras</h3>
          <p>Verdia no es un banco y no realiza transferencias, pagos ni otras operaciones financieras por ti. La información que muestra sirve para ayudarte a llevar un control personal; comprueba los datos con tus entidades financieras cuando necesites confirmar una operación o un saldo.</p>
        </section>
        <section>
          <h3>6. Uso adecuado</h3>
          <p>No uses Verdia para actividades ilegales, intentar acceder a cuentas ajenas, interferir con el servicio o cargar información de otras personas sin autorización. Podemos actualizar funciones para mantener y mejorar el servicio.</p>
        </section>
        <section>
          <h3>7. Edad mínima</h3>
          <p>Para crear una cuenta debes tener al menos 18 años. Durante el registro, Verdia solicitará que confirmes que cumples esta edad mínima.</p>
        </section>
      </div>

      {onAccept ? (
        <div className="terms-modal-consent">
          {errorMessage && <p className="auth-error" role="alert">{errorMessage}</p>}
          <label className={`terms-modal-check ${!hasRead ? 'is-locked' : ''}`}>
            <input type="checkbox" checked={checked} disabled={!hasRead} onChange={(event) => setChecked(event.target.checked)} />
            <span>He leído y acepto los Términos y condiciones.</span>
          </label>
          {signupConsent && <>
            <label className="terms-modal-check terms-modal-extra-check">
              <input type="checkbox" checked={privacyRead} onChange={(event) => setPrivacyRead(event.target.checked)} />
              <span>Leí el <Link to="/privacidad" target="_blank" rel="noreferrer">Aviso de privacidad</Link>.</span>
            </label>
            <label className="terms-modal-check terms-modal-extra-check">
              <input type="checkbox" checked={adultConfirmed} onChange={(event) => setAdultConfirmed(event.target.checked)} />
              <span>Confirmo que tengo 18 años o más.</span>
            </label>
          </>}
          {!hasRead && <small className="terms-modal-hint">Desplázate hasta el final para habilitar la aceptación.</small>}
          <div className="terms-modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>Ahora no</button>
            <button type="button" className="btn btn-primary" disabled={!hasRead || !checked || submitting || (signupConsent && (!privacyRead || !adultConfirmed))} onClick={acceptTerms}>
              <Check size={16} /> {submitting ? 'Creando cuenta…' : signupConsent ? 'Aceptar y crear cuenta' : 'Aceptar términos'}
            </button>
          </div>
        </div>
      ) : (
        <div className="terms-modal-actions"><button type="button" className="btn btn-primary" onClick={onClose}>Cerrar</button></div>
      )}
    </Modal>
  );
}
