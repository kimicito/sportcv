import fs from "fs";
import path from "path";

// Безопасное удаление файла из /uploads по url вида /uploads/xxx.jpg.
// Игнорирует внешние ссылки и попытки выйти за пределы каталога (path traversal).
export function removeUploadFile(url: string | null | undefined) {
  try {
    if (!url || !url.startsWith("/uploads/")) return;
    const dir = path.resolve("./dist/public/uploads");
    const file = path.resolve(dir, url.slice("/uploads/".length));
    if (!file.startsWith(dir + path.sep)) return;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  } catch {
    // файл мог быть уже удалён — не критично
  }
}

// Все url файлов, на которые ссылается БД (фото игроков, галереи, нарезки)
export async function collectReferencedUploads(): Promise<Set<string>> {
  const { getDb } = await import("../queries/connection");
  const { players, photos, clips } = await import("@db/schema");
  const db = getDb();
  const names = new Set<string>();
  const base = (u: string) => u.split("/").pop() ?? "";
  for (const p of await db.select({ photoUrl: players.photoUrl }).from(players)) if (p.photoUrl) names.add(base(p.photoUrl));
  for (const ph of await db.select({ url: photos.url }).from(photos)) names.add(base(ph.url));
  for (const cl of await db.select({ clipUrl: clips.clipUrl }).from(clips)) names.add(base(cl.clipUrl));
  return names;
}

// Чистка каталога uploads: удаляем файлы старше maxAgeMs, на которые не ссылается БД.
// demo-* чистим быстрее (публичная загрузка демо-анкеты).
export async function cleanupOrphanUploads() {
  const dir = path.resolve("./dist/public/uploads");
  if (!fs.existsSync(dir)) return { removed: 0 };
  const referenced = await collectReferencedUploads();
  const now = Date.now();
  let removed = 0;
  for (const name of fs.readdirSync(dir)) {
    if (referenced.has(name)) continue;
    const full = path.join(dir, name);
    try {
      const st = fs.statSync(full);
      if (!st.isFile()) continue;
      const maxAge = name.startsWith("demo-") ? 24 * 3600_000 : 7 * 24 * 3600_000;
      if (now - st.mtimeMs > maxAge) {
        fs.unlinkSync(full);
        removed++;
      }
    } catch { /* пропускаем */ }
  }
  if (removed) console.log(`[uploads:cleanup] removed ${removed} orphan file(s)`);
  return { removed };
}
