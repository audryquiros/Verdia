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

const ACCESSIBLE_CATEGORY_PALETTES = {
  protanopia: ['#1678A8', '#D49A24', '#8A70B8', '#B875A6', '#258B83', '#8B6B42', '#4779A8', '#D07828'],
  deuteranopia: ['#1678A8', '#D49A24', '#8064B8', '#D66A27', '#258B83', '#8B6B42', '#4779A8', '#B875A6'],
  tritanopia: ['#159A78', '#D76A28', '#B875A6', '#C45B5B', '#397CB8', '#8B6B42', '#4779A8', '#A56CBA'],
};

export function getCategoryColor(category, currency = 'CRC') {
  const base = CATEGORY_COLORS[category] || CATEGORY_COLORS.Otros;
  const visionMode = typeof document !== 'undefined'
    ? document.documentElement.dataset.colorVision
    : 'normal';
  const palette = ACCESSIBLE_CATEGORY_PALETTES[visionMode];
  if (palette) {
    const categoryNames = Object.keys(CATEGORY_COLORS);
    const index = Math.max(0, categoryNames.indexOf(category));
    const color = palette[index % palette.length];
    const background = `${color}18`;
    const border = `${color}55`;
    return { ...base, color, background, border };
  }
  if (currency !== 'USD') return base;

  // USD conserva el color semántico de la categoría, pero usa una variante
  // primaria más profunda sin perder la identidad cromática.
  return { ...base, color: base.usdColor || base.color };
}

export function getGoalColor(goalType) {
  return GOAL_COLORS[goalType] || GOAL_COLORS.Otros;
}
