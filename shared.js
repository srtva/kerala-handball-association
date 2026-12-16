export const $ = (s) => document.querySelector(s);
export const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const date = (v, time = false) =>
  new Date(v).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(time ? { hour: "numeric", minute: "2-digit" } : {}),
  }) + (time ? " IST" : "");
export const eventTime = (p) => Date.parse(p.event + "+05:30");
export const local = (v) => new Date(v + 19800000).toISOString().slice(0, 16);
export const fileLink = (p) =>
  p.file
    ? '<a class="link" href="' +
      (import.meta.env.MODE === "pages"
        ? import.meta.env.BASE_URL + "files/" + p.id + ".bin"
        : "/api/files/" + p.id) +
      '" download="' +
      esc(p.file) +
      '">Download ' +
      esc(p.file) +
      " ↓</a>"
    : "";
export async function api(route, method = "GET", body) {
  const multipart = body instanceof FormData;
  const res = await fetch("/api/" + route, {
    method,
    headers: {
      "X-KHA": "1",
      ...(!multipart && body ? { "Content-Type": "application/json" } : {}),
    },
    body: multipart ? body : JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Request failed");
  return data;
}
