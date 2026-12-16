/* wa.me needs the full international number, digits only, no leading 0/+.
   Local Pakistani numbers (03XXXXXXXXX) become 923XXXXXXXXX. */
export function waNumber(phone = "") {
  let d = String(phone).replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = "92" + d.slice(1);
  return d;
}
