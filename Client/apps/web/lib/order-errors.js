export function orderErrorText(t, code) {
  if (!code) return null;
  const key = `orders.err.${code}`;
  const message = t(key);
  return message === key ? null : message;
}
