import express from "express";
import multer from "multer";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  existsSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { officers } from "./association.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(process.env.DATA_DIR || path.join(root, "data"));
process.umask(0o077);
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(path.join(dir, "kha.sqlite"));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE,hash TEXT,admin INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER REFERENCES users ON DELETE CASCADE,expires INTEGER);
CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT,title TEXT,body TEXT,event TEXT,venue TEXT,release INTEGER,file TEXT,bytes BLOB,author TEXT,version INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY,committee TEXT);`);
const get = (sql, ...p) => db.prepare(sql).get(...p);
const run = (sql, ...p) => db.prepare(sql).run(...p);
const all = (sql, ...p) => db.prepare(sql).all(...p);
if (!get("SELECT id FROM settings")) {
  db.exec("BEGIN");
  run("INSERT INTO settings VALUES(1,?)", JSON.stringify(officers));
  for (const [title, body] of [
    [
      "State team selections and district enquiries",
      "Contact the state office with your district, age group and playing category to request the latest trials circular. Confirm the venue and reporting time before travelling.",
    ],
    [
      "National beach handball update",
      "At the 17 May 2026 general meeting, Handball Association India announced Assam as the host of the senior women’s national beach handball championship for December 2026. For the meeting report see the association photo archive.",
    ],
  ])
    run(
      "INSERT INTO posts(kind,title,body,release,author) VALUES(?,?,?,?,?)",
      "Notice",
      title,
      body,
      title.startsWith("National") ? Date.parse("2026-05-17") : Date.now(),
      "KHA",
    );
  db.exec("COMMIT");
}
const random = () => randomBytes(32).toString("hex");
const digest = (s) => createHash("sha256").update(s).digest("hex");
const derive = promisify(scrypt);
const setup = path.join(dir, "setup-code.txt");
const unclaimed = () => !get("SELECT id FROM users LIMIT 1");
if (unclaimed() && !existsSync(setup))
  writeFileSync(setup, random(), { mode: 0o600 });
const app = express();
const secure = process.env.NODE_ENV === "production";
if (secure && !process.env.PUBLIC_ORIGIN)
  throw Error("Set PUBLIC_ORIGIN to your HTTPS origin");
app.use(
  helmet({
    strictTransportSecurity: secure ? undefined : false,
    contentSecurityPolicy: {
      directives: { "upgrade-insecure-requests": secure ? [] : null },
    },
  }),
);
app.use(express.static(path.join(root, "dist")));
app.get("/admin", (req, res) =>
  res.sendFile(path.join(root, "dist/index.html")),
);
const api = express.Router();
app.use("/api", api);
function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status, display: true });
}
api.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (
    req.method !== "GET" &&
    (req.get("X-KHA") !== "1" ||
      req.get("origin") !==
        (process.env.PUBLIC_ORIGIN || "http://" + req.get("host")))
  )
    fail("Invalid request origin", 403);
  req.token = digest(
    req.headers.cookie?.match(/(?:^|; )kha=([a-f0-9]{64})/)?.[1] || "",
  );
  req.user = get(
    "SELECT id,name,admin FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>?",
    req.token,
    Date.now(),
  );
  next();
});
api.use(express.json({ limit: "64kb" }));
const limited = rateLimit({
  windowMs: 900000,
  limit: 15,
  skipSuccessfulRequests: true,
  message: { error: "Too many attempts. Try again later." },
});
api.get("/session", (req, res) =>
  res.json({ user: req.user, setup: unclaimed() }),
);
function credentials(body) {
  const name = String(body.name || "")
    .trim()
    .toLowerCase();
  const password = body.password;
  if (
    !/^[a-z0-9._@+-]{3,80}$/.test(name) ||
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 200
  )
    fail(
      "Enter a username of 3–80 characters and a password of 12–200 characters.",
    );
  return { name, password };
}
async function create(body, admin) {
  const { name, password } = credentials(body);
  const salt = random();
  const hash = salt + ":" + (await derive(password, salt, 64)).toString("hex");
  if (admin && !unclaimed()) fail("Already configured", 409);
  if (get("SELECT id FROM users WHERE name=?", name))
    fail("Account already exists", 409);
  run("INSERT INTO users(name,hash,admin) VALUES(?,?,?)", name, hash, admin);
}
api.post("/login", limited, async (req, res) => {
  const { name, password } = credentials(req.body);
  if (unclaimed()) {
    if (req.body.code !== readFileSync(setup, "utf8").trim())
      fail("Invalid setup code", 403);
    await create(req.body, 1);
    rmSync(setup, { force: true });
  }
  const user = get("SELECT * FROM users WHERE name=?", name);
  const [salt, hash] = user?.hash.split(":") || [random(), ""];
  const key = await derive(password, salt, 64);
  if (!user || !timingSafeEqual(key, Buffer.from(hash, "hex")))
    fail("Invalid username or password", 401);
  const token = random(),
    maxAge = 8 * 3600000;
  run(
    "DELETE FROM sessions WHERE expires<=? OR token=?",
    Date.now(),
    req.token,
  );
  run(
    "INSERT INTO sessions VALUES(?,?,?)",
    digest(token),
    user.id,
    Date.now() + maxAge,
  );
  res
    .cookie("kha", token, {
      httpOnly: true,
      sameSite: "strict",
      secure,
      maxAge,
    })
    .json({ ok: true });
});
const fields = "id,kind,title,body,event,venue,release,file,version";
api.get("/feed", (req, res) =>
  res.json({
    posts: all(
      "SELECT " +
        fields +
        " FROM posts WHERE release<=? ORDER BY release DESC,id DESC",
      Date.now(),
    ),
    committee: JSON.parse(get("SELECT committee FROM settings").committee),
  }),
);
api.get("/files/:id", (req, res) => {
  const row = get(
    "SELECT file,bytes FROM posts WHERE id=? AND (release<=? OR ?=1)",
    req.params.id,
    Date.now(),
    req.user ? 1 : 0,
  );
  if (!row?.file) fail("File unavailable", 404);
  res
    .attachment(row.file)
    .type("application/octet-stream")
    .send(Buffer.from(row.bytes));
});
api.use((req, res, next) => {
  if (!req.user) fail("Please sign in again", 401);
  next();
});
api.post("/logout", (req, res) => {
  run("DELETE FROM sessions WHERE token=?", req.token);
  res.clearCookie("kha").json({ ok: true });
});
api.post("/password", limited, async (req, res) => {
  const { password } = credentials({
    name: req.user.name,
    password: req.body.password,
  });
  const previous = req.body.current;
  const row = get("SELECT hash FROM users WHERE id=?", req.user.id);
  const [salt, hash] = row.hash.split(":");
  if (
    typeof previous !== "string" ||
    previous.length > 200 ||
    !timingSafeEqual(await derive(previous, salt, 64), Buffer.from(hash, "hex"))
  )
    fail("Check your current password.", 403);
  const next = random();
  const replacement =
    next + ":" + (await derive(password, next, 64)).toString("hex");
  if (
    !run(
      "UPDATE users SET hash=? WHERE id=? AND hash=?",
      replacement,
      req.user.id,
      row.hash,
    ).changes
  )
    fail("Account changed. Sign in again.", 409);
  run("DELETE FROM sessions WHERE uid=? AND token<>?", req.user.id, req.token);
  res.json({ ok: true });
});
api.get("/posts", (req, res) =>
  res.json(all("SELECT " + fields + ",author FROM posts ORDER BY id DESC")),
);
const upload = multer({
  limits: {
    fileSize: 12 * 1024 * 1024,
    files: 1,
    fields: 12,
    fieldSize: 32000,
  },
});
api.post("/posts", upload.single("attachment"), (req, res) => {
  const b = req.body;
  const { kind } = b;
  const title = String(b.title || "").trim(),
    body = String(b.body || "").trim(),
    venue = String(b.venue || "").trim();
  if (
    !["Event", "Notice", "Document", "Press release"].includes(kind) ||
    !title ||
    title.length > 150 ||
    body.length > 12000 ||
    venue.length > 180
  )
    fail("Check the category, title and description.");
  const event = kind === "Event" ? b.event : null;
  if (
    kind === "Event" &&
    (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(event) ||
      !Number.isFinite(Date.parse(event + "+05:30")))
  )
    fail("Select a valid event date and time.");
  const release = b.release === "" ? null : Number(b.release);
  if (
    release !== null &&
    (!Number.isSafeInteger(release) || release < 1 || release > 253402300799999)
  )
    fail("Invalid publication date.");
  const old = b.id ? get("SELECT * FROM posts WHERE id=?", b.id) : null;
  if (b.id && (!old || old.version !== Number(b.version)))
    fail("Someone changed this entry. Reload before editing.", 409);
  let file = b.remove ? null : old?.file || null,
    bytes = file ? old.bytes : null;
  if (req.file) {
    const ext = path.extname(req.file.originalname).toLowerCase();
    const signature = {
      ".pdf": "255044462d",
      ".png": "89504e470d0a1a0a",
      ".jpg": "ffd8ff",
      ".jpeg": "ffd8ff",
      ".docx": "504b0304",
      ".xlsx": "504b0304",
      ".pptx": "504b0304",
    }[ext];
    bytes = req.file.buffer;
    if (
      !signature ||
      !bytes.subarray(0, 8).toString("hex").startsWith(signature)
    )
      fail("Use a valid PDF, PNG, JPEG, DOCX, XLSX or PPTX file.");
    if (
      [".docx", ".pptx", ".xlsx"].includes(ext) &&
      !bytes.includes(
        Buffer.from(
          {
            ".docx": "word/document.xml",
            ".xlsx": "xl/workbook.xml",
            ".pptx": "ppt/presentation.xml",
          }[ext],
        ),
      )
    )
      fail("Invalid Office document.");
    file =
      path
        .basename(req.file.originalname, ext)
        .replace(/[^a-zA-Z0-9 _-]/g, "_")
        .slice(0, 100) + ext;
  }
  if (kind === "Document" && !file) fail("Attach the document before saving.");
  const values = [
    kind,
    title,
    body,
    event,
    venue,
    release,
    file,
    bytes,
    req.user.name,
  ];
  if (old)
    run(
      "UPDATE posts SET kind=?,title=?,body=?,event=?,venue=?,release=?,file=?,bytes=?,author=?,version=version+1 WHERE id=?",
      ...values,
      old.id,
    );
  else
    run(
      "INSERT INTO posts(kind,title,body,event,venue,release,file,bytes,author) VALUES(?,?,?,?,?,?,?,?,?)",
      ...values,
    );
  res.json({ ok: true });
});
api.delete("/posts/:id/:version", (req, res) => {
  if (
    !run(
      "DELETE FROM posts WHERE id=? AND version=?",
      req.params.id,
      req.params.version,
    ).changes
  )
    fail("Entry changed. Reload before deleting.", 409);
  res.json({ ok: true });
});
api.use((req, res, next) => {
  if (!req.user.admin) fail("Administrator access required", 403);
  next();
});
api.get("/users", (req, res) =>
  res.json(all("SELECT id,name FROM users WHERE admin=0")),
);
api.post("/users", limited, async (req, res) => {
  await create(req.body, 0);
  res.json({ ok: true });
});
api.delete("/users/:id", (req, res) => {
  run("DELETE FROM users WHERE admin=0 AND id=?", req.params.id);
  res.json({ ok: true });
});
api.put("/committee", (req, res) => {
  const { committee } = req.body;
  if (
    !Array.isArray(committee) ||
    !committee.length ||
    committee.length > 60 ||
    committee.some(
      (row) =>
        !Array.isArray(row) ||
        row.length < 2 ||
        row.some((v) => typeof v !== "string" || !v.trim() || v.length > 120),
    )
  )
    fail("Each line needs a role and at least one member name.");
  run("UPDATE settings SET committee=?", JSON.stringify(committee));
  res.json({ ok: true });
});
app.use((err, req, res, next) => {
  const uploadError = err instanceof multer.MulterError;
  if (!err.display && !uploadError && !err.status) console.error(err);
  res
    .status(uploadError ? 400 : err.status || 500)
    .json({
      error: uploadError
        ? "Upload one file up to 12 MB."
        : err.display
          ? err.message
          : "Request failed. Check your input and try again.",
    });
});
const server = app.listen(
  Number(process.env.PORT || 4173),
  process.env.HOST || "127.0.0.1",
  () => console.log("KHA listening on port", server.address().port),
);
