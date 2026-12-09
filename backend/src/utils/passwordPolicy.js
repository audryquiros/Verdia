export function isStrongPassword(value) {
  if (typeof value !== 'string' || value.length < 12 || value.length > 1024) return false;
  return /\p{Lu}/u.test(value)
    && /\p{Ll}/u.test(value)
    && /\p{N}/u.test(value)
    && /[^\p{L}\p{N}\s]/u.test(value);
}

export const PASSWORD_POLICY_MESSAGE = 'La contraseña debe tener al menos 12 caracteres, una mayúscula, una minúscula, un número y un símbolo.';
