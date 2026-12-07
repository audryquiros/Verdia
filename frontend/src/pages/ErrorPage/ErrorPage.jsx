import { Link } from 'react-router-dom';
import { useEffect } from 'react';
import './ErrorPage.css';

const pages = {
  401: { eyebrow: '401', title: 'Sesión requerida', message: 'Inicia sesión para continuar.', action: 'Iniciar sesión', to: '/login' },
  403: { eyebrow: '403', title: 'Acceso denegado', message: 'No tienes permiso para ver esta página.', action: 'Volver al inicio', to: '/inicio' },
  404: { eyebrow: '404', title: 'Página no encontrada', message: 'No encontramos la dirección que buscas.', action: 'Ir al inicio', to: '/' },
  500: { eyebrow: '500', title: 'Ocurrió un error', message: 'Algo salió mal al mostrar esta página. Inténtalo de nuevo.', action: 'Volver al inicio', to: '/' },
};

export default function ErrorPage({ status = 404, onRetry }) {
  const page = pages[status] || pages[500];

  useEffect(() => {
    document.title = `${page.eyebrow} · ${page.title} | Verdia`;
    return () => { document.title = 'Verdia'; };
  }, [page]);

  return (
    <main className="error-page">
      <section className="error-page-card" aria-labelledby="error-page-title">
        <p className="error-page-code">{page.eyebrow}</p>
        <h1 id="error-page-title">{page.title}</h1>
        <p className="error-page-message">{page.message}</p>
        <div className="error-page-actions">
          {status === 500 && <button className="btn btn-secondary" type="button" onClick={onRetry || (() => window.location.reload())}>Reintentar</button>}
          <Link className="btn btn-primary" to={page.to}>{page.action}</Link>
        </div>
      </section>
    </main>
  );
}
