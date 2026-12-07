/**
 * Sistema visual semántico de categorías de Verdia.
 *
 * Las categorías de gastos conservan el mismo color en todas las pantallas.
 * Los fondos y bordes son variantes suaves del color semántico principal.
 */

export const CATEGORY_COLORS = {
  Alimentación: {
    color: '#D96845',
    usdColor: '#A54F34',
    background: '#FAEDE9',
    border: '#F2CABE',
  },
  Servicios: {
    color: '#D49A24',
    usdColor: '#A1751B',
    background: '#FAF3E5',
    border: '#F0DCB2',
  },
  Transporte: {
    color: '#7658C7',
    usdColor: '#5A4397',
    background: '#EFEBF8',
    border: '#CFC5EB',
  },
  Entretenimiento: {
    color: '#D9788E',
    usdColor: '#A55B6C',
    background: '#FAEFF1',
    border: '#F2D0D7',
  },
  Salud: {
    color: '#4F8FC4',
    usdColor: '#3C6D95',
    background: '#EAF2F8',
    border: '#C1D8EA',
  },
  Hogar: {
    color: '#B87945',
    usdColor: '#8C5C34',
    background: '#F6EFE9',
    border: '#E6D0BE',
  },
  Salario: {
    color: '#5876A8',
    usdColor: '#435A80',
    background: '#EBEFF5',
    border: '#C5CFE1',
  },
  'Otros ingresos': {
    color: '#3E9B8F',
    usdColor: '#2F756C',
    background: '#E8F4F1',
    border: '#A9D5CD',
  },
  Freelance: {
    color: '#8068B8',
    usdColor: '#614F8C',
    background: '#F0EDF6',
    border: '#D3CAE6',
  },
  Bonificaciones: {
    color: '#5876A8', usdColor: '#435A80', background: '#EBEFF5', border: '#C5CFE1',
  },
  Comisiones: {
    color: '#5B9BD5', usdColor: '#4475A1', background: '#EAF3FA', border: '#C5DDEC',
  },
  Inversiones: {
    color: '#3E9B8F', usdColor: '#2F756C', background: '#E8F4F1', border: '#A9D5CD',
  },
  Alquileres: {
    color: '#8068B8', usdColor: '#614F8C', background: '#F0EDF6', border: '#D3CAE6',
  },
  Ventas: {
    color: '#E28A3B', usdColor: '#AC692D', background: '#FCF1E7', border: '#F5D6BA',
  },
  Reembolsos: {
    color: '#8FAF9A', usdColor: '#6D8776', background: '#EFF5F0', border: '#D0DFD3',
  },
  Viajes: {
    color: '#E28A3B',
    usdColor: '#AC692D',
    background: '#FCF1E7',
    border: '#F5D6BA',
  },
  Tecnología: {
    color: '#5876C9',
    usdColor: '#435A99',
    background: '#EBEFF9',
    border: '#C5CFEC',
  },
  Educación: {
    color: '#A65BB8',
    usdColor: '#7E458C',
    background: '#F4EBF6',
    border: '#E0C6E6',
  },
  Emergencias: {
    color: '#D45C5C',
    usdColor: '#A14646',
    background: '#FAEBEB',
    border: '#F0C6C6',
  },
  Préstamos: {
    color: '#9A6247',
    usdColor: '#754A36',
    background: '#F3ECE9',
    border: '#DCC8BF',
  },
  Tarjetas: {
    color: '#5B7895',
    usdColor: '#455B71',
    background: '#EBEFF2',
    border: '#C6D0DA',
  },
  Vivienda: {
    color: '#8068B8',
    usdColor: '#614F8C',
    background: '#F0EDF6',
    border: '#D3CAE6',
  },
  Otros: {
    color: '#7A7D85',
    usdColor: '#5D5F65',
    background: '#EFEFF0',
    border: '#D0D2D4',
  },

  // Categorías existentes en el producto que no forman parte de la paleta definida.
  Compras: {
    color: '#E49A52',
    usdColor: '#AD753E',
    background: '#FFF1E2',
    border: '#E9BE91',
  },
  'Intereses y comisiones': {
    color: '#8A6B43',
    usdColor: '#695133',
    background: '#F3ECE3',
    border: '#D7C2A8',
  },
  'Ajustes de saldo': {
    color: '#6F7C86',
    usdColor: '#545E66',
    background: '#EDF1F3',
    border: '#C2CCD2',
  },
};

export const GOAL_COLORS = {
  Viajes: {
    color: '#5B9BD5',
    background: '#EDF5FC',
    border: '#B0CEE6',
  },
  Emergencias: {
    color: '#6FAF7A',
    background: '#EDF6EE',
    border: '#A9D29A',
  },
  Vivienda: {
    color: '#3E9B8F',
    background: '#E8F4F1',
    border: '#A9D5CD',
  },
  Educación: {
    color: '#8B72D8',
    background: '#F0EDFB',
    border: '#BDB3E6',
  },
  Tecnología: {
    color: '#6574C4',
    background: '#ECEEFA',
    border: '#B9BFE3',
  },
  Vehículo: {
    color: '#E49A52',
    background: '#FFF1E2',
    border: '#E9BE91',
  },
  'Bienestar / Salud': {
    color: '#D96B6B',
    background: '#FBECEC',
    border: '#E7B0B0',
  },
  Otros: {
    color: '#8FAF9A',
    background: '#EEF3EF',
    border: '#C6D4CA',
  },
};

// Paletas cualitativas de alto contraste inspiradas en CUD/ColorBrewer. En
// gráficos, la leyenda conserva el nombre de cada categoría y el color nunca
// es la única señal. Se prioriza la separación entre tonos y luminosidades.
const ACCESSIBLE_CATEGORY_PALETTES = {
  protanopia: ['#006BA6', '#B64F00', '#007A5E', '#875500', '#A34F7B', '#397B9F', '#53616D', '#65549A'],
  deuteranopia: ['#2456A4', '#A95C00', '#087F79', '#825000', '#9A4D80', '#2E7894', '#555C68', '#60519B'],
  tritanopia: ['#00765A', '#B0445A', '#73519A', '#895400', '#A64C36', '#286E70', '#595D63', '#975578'],
};

const ACCESSIBLE_CATEGORY_DARK_PALETTES = {
  protanopia: ['#83CDEB', '#FFB36F', '#60C4A5', '#F1D072', '#E798C0', '#65ADD0', '#CBD2D6', '#B6A4E4'],
  deuteranopia: ['#9CBDF7', '#F2BD6B', '#70C7C0', '#E9C27A', '#D9A2C4', '#82BDD5', '#CBD0D5', '#AA9DE7'],
  tritanopia: ['#73D0AD', '#F08C9F', '#C3A2E5', '#E8BC76', '#FFA77F', '#75C9C9', '#CBD0D5', '#F2A5D3'],
};

const ACCESSIBLE_GOAL_PALETTES = ACCESSIBLE_CATEGORY_PALETTES;
const ACCESSIBLE_GOAL_DARK_PALETTES = ACCESSIBLE_CATEGORY_DARK_PALETTES;

const CATEGORY_ORDER = ['Alimentación', 'Servicios', 'Transporte', 'Entretenimiento', 'Salud', 'Hogar', 'Salario', 'Otros ingresos', 'Freelance', 'Viajes', 'Tecnología', 'Educación', 'Emergencias', 'Préstamos', 'Tarjetas', 'Vivienda', 'Otros'];
const GOAL_ORDER = Object.keys(GOAL_COLORS);

function getVisionMode() {
  if (typeof document === 'undefined') return 'normal';
  return document.documentElement.dataset.colorVision || 'normal';
}

function getVisionPalette(palettes, darkPalettes) {
  const mode = getVisionMode();
  if (!mode || mode === 'normal') return null;
  const darkMode = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark';
  return (darkMode ? darkPalettes : palettes)[mode] || null;
}

function withAccessibleColor(base, color) {
  return { ...base, color, background: `${color}18`, border: `${color}55` };
}

export function getCategoryColor(category, currency = 'CRC') {
  const base = CATEGORY_COLORS[category] || CATEGORY_COLORS.Otros;
  const palette = getVisionPalette(ACCESSIBLE_CATEGORY_PALETTES, ACCESSIBLE_CATEGORY_DARK_PALETTES);
  if (palette) {
    const index = CATEGORY_ORDER.indexOf(category);
    const color = palette[(index < 0 ? CATEGORY_ORDER.indexOf('Otros') : index) % palette.length];
    return withAccessibleColor(base, color);
  }
  if (currency !== 'USD') return base;

  // USD conserva el color semántico de la categoría, pero usa una variante
  // primaria más profunda sin perder la identidad cromática.
  return { ...base, color: base.usdColor || base.color };
}

export function getGoalColor(goalType) {
  const base = GOAL_COLORS[goalType] || GOAL_COLORS.Otros;
  const palette = getVisionPalette(ACCESSIBLE_GOAL_PALETTES, ACCESSIBLE_GOAL_DARK_PALETTES);
  if (!palette) return base;
  const index = GOAL_ORDER.indexOf(goalType);
  return withAccessibleColor(base, palette[(index < 0 ? GOAL_ORDER.indexOf('Otros') : index) % palette.length]);
}
