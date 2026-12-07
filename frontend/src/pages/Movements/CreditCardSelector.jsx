import { CreditCard } from 'lucide-react';
import './CreditCardSelector.css';

function brandLabel(brand = '') {
  const value = String(brand).toUpperCase();
  if (value === 'MASTERCARD') return 'Mastercard';
  if (value === 'AMERICAN_EXPRESS' || value === 'AMEX') return 'American Express';
  if (value === 'DISCOVER') return 'Discover';
  if (value === 'UNIONPAY') return 'UnionPay';
  if (value === 'JCB') return 'JCB';
  return value || 'Tarjeta';
}

function brandClass(brand = '') {
  const value = String(brand).toLowerCase().replace(/[^a-z]/g, '-');
  return `credit-card-selector__visual--${value || 'default'}`;
}

function formatMoney(value, currency = 'CRC') {
  const locale = currency === 'USD' ? 'en-US' : 'es-CR';
  const symbol = currency === 'USD' ? '$' : '₡';
  return `${symbol}${Number(value || 0).toLocaleString(locale, { maximumFractionDigits: 2 })}`;
}

export default function CreditCardSelector({ cards = [], value, onChange }) {
  if (!cards.length) {
    return (
      <div className="credit-card-selector__empty">
        <CreditCard size={20} />
        <div>
          <strong>No tienes tarjetas de crédito registradas</strong>
          <span>Registra una tarjeta en Tarjetas para poder seleccionarla aquí.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="credit-card-selector" role="radiogroup" aria-label="Tarjetas de crédito registradas">
      {cards.map((card) => {
        const selected = String(value) === String(card.id);
        return (
          <button
            key={card.id}
            type="button"
            className={`credit-card-selector__option ${selected ? 'is-selected' : ''}`}
            onClick={() => onChange(card.id)}
            aria-pressed={selected}
          >
            <span className={`credit-card-selector__visual ${brandClass(card.marca)}`} aria-hidden="true">
              {card.imageUrl ? (
                <img src={card.imageUrl} alt="" />
              ) : (
                <>
                  <span className="credit-card-selector__chip" />
                  <span className="credit-card-selector__brand">{brandLabel(card.marca)}</span>
                  <span className="credit-card-selector__number">•••• {card.ultimosCuatro || '0000'}</span>
                </>
              )}
            </span>
            <span className="credit-card-selector__details">
              <span className="credit-card-selector__bank">{card.banco || 'Banco'}</span>
              <strong>{brandLabel(card.marca)} · •••• {card.ultimosCuatro || '0000'}</strong>
              <span className="credit-card-selector__available">
                Disponible {formatMoney(card.availableCredit ?? Math.max(0, Number(card.limiteCredito || card.limit || 0) - Number(card.saldoPendiente || 0)), card.moneda || card.currency || 'CRC')}
              </span>
            </span>
            <span className="credit-card-selector__check" aria-hidden="true">✓</span>
          </button>
        );
      })}
    </div>
  );
}
