import type { Defaults, Row } from "./types";
export const uuid = () =>
  globalThis.crypto?.randomUUID?.() ??
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (Number(c) ^ ((Math.random() * 16) >> (Number(c) / 4))).toString(16),
  );
export const shortDate = (value: string) =>
  value ? value.split("-").reverse().join("/") : "—";
// Day/month/year, with "/", "-" or only digits, to ISO. Returns "" if impossible.
export const parseDate = (text: string) => {
  const parts =
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text) ||
    /^(\d{2})(\d{2})(\d{4})$/.exec(text);
  if (!parts) return "";
  const iso = `${parts[3]}-${parts[2].padStart(2, "0")}-${parts[1].padStart(2, "0")}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return !isNaN(+date) && date.toISOString().startsWith(iso) ? iso : "";
};
export const localToday = (timeZone = "America/Sao_Paulo") =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const emptyRow = (
  defaults: Defaults,
  today: string,
  model = "",
): Row => ({
  nome_aluno: "",
  ...defaults,
  data: today,
  modelo_id: model,
  genero: "",
});
