export const PASSWORD_REQUIREMENTS = [
  { id: 'length', label: '12 caracteres', test: (value) => value.length >= 12 },
  { id: 'uppercase', label: 'Una mayúscula', test: (value) => /\p{Lu}/u.test(value) },
  { id: 'lowercase', label: 'Una minúscula', test: (value) => /\p{Ll}/u.test(value) },
  { id: 'number', label: 'Un número', test: (value) => /\p{N}/u.test(value) },
  { id: 'symbol', label: 'Carácter especial', test: (value) => /[^\p{L}\p{N}\s]/u.test(value) },
];

export const PASSWORD_POLICY_MESSAGE = 'La contraseña debe tener al menos 12 caracteres, una mayúscula, una minúscula, un número y un símbolo.';

export function getPasswordRequirements(value = '') {
  return PASSWORD_REQUIREMENTS.map((requirement) => ({ ...requirement, met: requirement.test(value) }));
}

export function isStrongPassword(value = '') {
  return PASSWORD_REQUIREMENTS.every((requirement) => requirement.test(value));
}
