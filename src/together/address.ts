/** Adres serwera wspólnej wyspy. Pusty oznacza, że serwer jeszcze nie działa. */
const SERVER = "";

/** Do prób na jednym komputerze: ?serwer=ws://localhost:4180. Innych adresów strona nie przyjmuje. */
export function serverAddress(params: URLSearchParams): string {
  const local = params.get("serwer") ?? "";
  return /^ws:\/\/(localhost|127\.0\.0\.1):\d+$/.test(local) ? local : SERVER;
}
