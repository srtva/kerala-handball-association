import { DatabaseSync, backup } from "node:sqlite";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";
process.umask(0o077);
const dir =
  process.env.DATA_DIR || fileURLToPath(new URL("./data", import.meta.url));
const db = new DatabaseSync(join(dir, "kha.sqlite"), { readOnly: true });
const backups = join(dir, "backups");
mkdirSync(backups, { recursive: true });
const target = join(
  backups,
  new Date().toISOString().replaceAll(":", "-") + ".sqlite",
);
await backup(db, target);
db.close();
const copy = new DatabaseSync(target);
copy.exec("DELETE FROM sessions; VACUUM");
if (copy.prepare("PRAGMA integrity_check").get().integrity_check !== "ok")
  throw Error("Backup integrity check failed");
copy.close();
console.log("Verified backup", target);
