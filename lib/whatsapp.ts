/**
 * Números de WhatsApp a partir dos telefones do Google.
 * "(48) 3241-0000" → { digits: "554832410000", mobile: false }. Celular: DDD + 9 dígitos começando com 9.
 */
export function whatsappNumber(phone: string) {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("0")) d = d.replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  if (!d.startsWith("55") || d.length < 12) return null;
  return { digits: d, mobile: d.length === 13 && d[4] === "9" };
}

export function whatsappLink(digits: string, text?: string) {
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
