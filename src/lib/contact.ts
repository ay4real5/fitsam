/** wa.me link from a UK-style number: 07700 900123 -> 447700900123. */
export function whatsappLink(phone: string): string | null {
  let d = phone.trim();
  const plus = d.startsWith("+");
  d = d.replace(/\D/g, "");
  if (!d) return null;
  if (!plus) {
    if (d.startsWith("00")) d = d.slice(2);
    else if (d.startsWith("0")) d = `44${d.slice(1)}`;
  }
  return `https://wa.me/${d}`;
}

export function when(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Europe/London",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
