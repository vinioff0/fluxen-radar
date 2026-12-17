/** CPF e CNPJ: só dígitos e com os dígitos verificadores conferidos. */

export function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

function validCpf(d: string) {
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (const size of [9, 10]) {
    let sum = 0;
    for (let i = 0; i < size; i++) sum += Number(d[i]) * (size + 1 - i);
    const check = ((sum * 10) % 11) % 10;
    if (check !== Number(d[size])) return false;
  }
  return true;
}

function validCnpj(d: string) {
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  for (const size of [12, 13]) {
    let sum = 0;
    let weight = size - 7;
    for (let i = 0; i < size; i++) {
      sum += Number(d[i]) * weight;
      weight = weight === 2 ? 9 : weight - 1;
    }
    const rest = sum % 11;
    const check = rest < 2 ? 0 : 11 - rest;
    if (check !== Number(d[size])) return false;
  }
  return true;
}

/** "123.456.789-09" → "12345678909" se for um CPF ou CNPJ válido; senão null. */
export function parseCpfCnpj(value: string): string | null {
  const d = onlyDigits(value);
  return validCpf(d) || validCnpj(d) ? d : null;
}

/** Máscara enquanto a pessoa digita: CPF até 11 dígitos, CNPJ depois. */
export function maskCpfCnpj(value: string) {
  const d = onlyDigits(value).slice(0, 14);
  if (d.length <= 11)
    return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}
