import { useEffect, useRef, useState } from 'react';
import './MoneyInput.css';

/**
 * Campo monetario compartido.
 * El usuario ve separadores es-CR (1.000,50), mientras el formulario
 * recibe un string numérico normalizado (1000.50) para sus cálculos.
 */
function normalizeMoney(value) {
  let text = String(value ?? '').replace(/[^0-9,.-]/g, '');
  const negative = text.startsWith('-');
  text = text.replace(/-/g, '');
  const commaIndex = text.lastIndexOf(',');
  let integerPart = text;
  let decimalPart = '';

  if (commaIndex >= 0) {
    integerPart = text.slice(0, commaIndex).replace(/[.,]/g, '');
    decimalPart = text.slice(commaIndex + 1).replace(/[.,]/g, '').slice(0, 2);
  } else {
    // Los puntos se consideran separadores de miles en el formato de Verdia.
    integerPart = text.replace(/[.,]/g, '');
  }

  if (!integerPart && !decimalPart) return negative ? '-' : '';
  return `${negative ? '-' : ''}${integerPart || '0'}${commaIndex >= 0 ? `.${decimalPart}` : ''}`;
}

function formatDisplay(value) {
  if (value === '' || value === '-') return value;
  const negative = value.startsWith('-');
  const unsigned = negative ? value.slice(1) : value;
  const [integerPart, decimalPart] = unsigned.split('.');
  const grouped = (integerPart || '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}${grouped}${decimalPart !== undefined ? `,${decimalPart}` : ''}`;
}

export function parseMoneyInput(value) {
  const normalized = normalizeMoney(value);
  return normalized === '' || normalized === '-' ? 0 : Number(normalized);
}

export default function MoneyInput({
  value = '',
  onChange,
  className = '',
  currency,
  ...props
}) {
  const normalizedProp = value === '' || value === null || value === undefined
    ? ''
    : String(value).replace(',', '.');
  const [display, setDisplay] = useState(() => formatDisplay(normalizedProp));
  const inputRef = useRef(null);

  useEffect(() => {
    setDisplay(formatDisplay(normalizedProp));
  }, [normalizedProp]);

  const handleChange = (event) => {
    const next = normalizeMoney(event.target.value);
    setDisplay(formatDisplay(next));
    onChange?.(next);
  };

  return (
    <input
      {...props}
      ref={inputRef}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className={`money-input ${className}`.trim()}
      value={display}
      onChange={handleChange}
      aria-label={props['aria-label'] || (currency ? `Monto en ${currency}` : 'Monto')}
    />
  );
}
