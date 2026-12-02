/** 14900 → "149.00 บาท" */
export function formatBaht(satang: number) {
  const baht = satang / 100;
  return (
    baht.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " บาท"
  );
}
