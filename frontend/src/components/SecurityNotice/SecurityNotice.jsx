import { useEffect, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { dismissSecurityNotice, getSession } from '../../services/auth.js';
import './SecurityNotice.css';

export default function SecurityNotice() {
  const [notice, setNotice] = useState(() => getSession()?.securityNotice || null);
  useEffect(() => {
    const sync = () => setNotice(getSession()?.securityNotice || null);
    window.addEventListener('verdia:session-updated', sync);
    return () => window.removeEventListener('verdia:session-updated', sync);
  }, []);
  if (!notice) return null;
  return <aside className="security-notice" role="alert">
    <ShieldAlert size={21} aria-hidden="true" />
    <div><strong>{notice.title}</strong><p>{notice.message}</p></div>
    <button type="button" onClick={() => { dismissSecurityNotice(); setNotice(null); }} aria-label="Cerrar aviso"><X size={18}/></button>
  </aside>;
}
