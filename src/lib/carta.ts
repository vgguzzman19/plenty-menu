/* Facts about the place shared by the page. The menu itself comes from the database. */

export const euros = (amount: number) =>
  amount.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";

/* Opening hours confirmed by the owner. Minutes from midnight; null = closed. */
export const hours: { time: string; open: [number, number] | null }[] = [
  { time: "Cerrado", open: null },
  { time: "8:00 a 16:00", open: [480, 960] },
  { time: "8:30 a 17:00", open: [510, 1020] },
];

export const instagram = "https://www.instagram.com/plenty.brunch/";
