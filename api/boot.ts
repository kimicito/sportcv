import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { HttpBindings } from "@hono/node-server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "./router";
import { createContext } from "./context";
import { env } from "./lib/env";
import { runAutomation } from "./automation";

const app = new Hono<{ Bindings: HttpBindings }>();

app.use("/api/upload-clip", bodyLimit({ maxSize: 550 * 1024 * 1024 }));
app.use(bodyLimit({ maxSize: 50 * 1024 * 1024 }));
app.use("/api/trpc/*", async (c) => {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req: c.req.raw,
    router: appRouter,
    createContext,
  });
});

// Photo upload (admin): POST /api/upload-photo?token=...&slug=... (body = image bytes)
app.post("/api/upload-photo", async (c) => {
  const token = c.req.query("token") ?? "";
  if (token !== env.adminToken) return c.json({ error: "Неверный токен" }, 401);
  const slug = (c.req.query("slug") ?? "").replace(/[^a-z0-9-]/g, "");
  if (!slug) return c.json({ error: "Нужен адрес страницы (slug)" }, 400);
  const ct = c.req.header("content-type") ?? "";
  const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
  if (!ct.startsWith("image/")) return c.json({ error: "Нужен файл изображения" }, 400);
  const buf = Buffer.from(await c.req.arrayBuffer());
  if (buf.length > 15 * 1024 * 1024) return c.json({ error: "Файл больше 15 МБ" }, 400);
  const fs = await import("fs");
  const path = await import("path");
  const dir = path.resolve("./dist/public/uploads");
  fs.mkdirSync(dir, { recursive: true });
  const name = `${slug}-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(dir, name), buf);
  return c.json({ url: `/uploads/${name}` });
});

// Highlight clip upload (admin): POST /api/upload-clip?token=...&slug=...&start=MM:SS&end=MM:SS
// Принимает видео-файл, обрезает его ffmpeg'ом и кладёт .mp4 в uploads.
app.post("/api/upload-clip", async (c) => {
  const token = c.req.query("token") ?? "";
  if (token !== env.adminToken) return c.json({ error: "Неверный токен" }, 401);
  const slug = (c.req.query("slug") ?? "").replace(/[^a-z0-9-]/g, "") || "clip";
  const parseSec = (s: string) => {
    const m = /^(\d{1,3}):([0-5]?\d)$/.exec(s.trim());
    if (m) return Number(m[1]) * 60 + Number(m[2]);
    const n = Number(s);
    return Number.isFinite(n) && n >= 0 ? n : NaN;
  };
  const start = parseSec(c.req.query("start") ?? "0");
  const end = parseSec(c.req.query("end") ?? "");
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    return c.json({ error: "Укажите начало и конец в формате м:сс (конец позже начала)" }, 400);
  if (end - start > 600) return c.json({ error: "Нарезка длиннее 10 минут — сократите фрагмент" }, 400);
  const ct = c.req.header("content-type") ?? "";
  if (!ct.startsWith("video/") && !ct.includes("octet-stream")) return c.json({ error: "Нужен видеофайл" }, 400);
  const buf = Buffer.from(await c.req.arrayBuffer());
  if (buf.length < 10000) return c.json({ error: "Файл слишком маленький — похоже, это не видео" }, 400);
  if (buf.length > 500 * 1024 * 1024) return c.json({ error: "Файл больше 500 МБ" }, 400);
  const fs = await import("fs");
  const path = await import("path");
  const os = await import("os");
  const { execFile } = await import("child_process");
  const tmp = path.join(os.tmpdir(), `clip-in-${Date.now()}`);
  const outName = `${slug}-hl-${Date.now()}.mp4`;
  const dir = path.resolve("./dist/public/uploads");
  fs.mkdirSync(dir, { recursive: true });
  const outPath = path.join(dir, outName);
  fs.writeFileSync(tmp, buf);
  const ok = await new Promise<boolean>((resolve) => {
    execFile("ffmpeg", ["-y", "-ss", String(start), "-to", String(end), "-i", tmp,
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-c:a", "aac", "-movflags", "+faststart", outPath],
      { timeout: 300000 }, (err) => resolve(!err));
  });
  try { fs.unlinkSync(tmp); } catch { /* noop */ }
  if (!ok) return c.json({ error: "Не удалось обработать видео. Проверьте файл и таймкоды." }, 500);
  return c.json({ url: `/uploads/${outName}` });
});

// Family photo upload: POST /api/upload-family-photo?slug=...&key=... (body = image bytes)
// По семейной ссылке, только для платных страниц.
app.post("/api/upload-family-photo", async (c) => {
  const slug = (c.req.query("slug") ?? "").replace(/[^a-z0-9-]/g, "");
  const key = c.req.query("key") ?? "";
  if (!slug || !key) return c.json({ error: "Нужны slug и key" }, 400);
  const { getDb } = await import("./queries/connection");
  const { players, playerTokens } = await import("@db/schema");
  const { eq } = await import("drizzle-orm");
  const db = getDb();
  const player = (await db.select().from(players).where(eq(players.slug, slug)))[0];
  if (!player) return c.json({ error: "Страница не найдена" }, 404);
  const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, player.id)))[0];
  if (!tok || tok.token !== key) return c.json({ error: "Ссылка недействительна" }, 401);
  if (player.isDemo) return c.json({ error: "Фото добавляются после перехода на полную версию" }, 403);
  const ct = c.req.header("content-type") ?? "";
  if (!ct.startsWith("image/")) return c.json({ error: "Нужен файл изображения" }, 400);
  const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
  const buf = Buffer.from(await c.req.arrayBuffer());
  if (buf.length > 15 * 1024 * 1024) return c.json({ error: "Файл больше 15 МБ" }, 400);
  const fs = await import("fs");
  const path = await import("path");
  const dir = path.resolve("./dist/public/uploads");
  fs.mkdirSync(dir, { recursive: true });
  const name = `${slug}-fam-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(dir, name), buf);
  return c.json({ url: `/uploads/${name}` });
});

// Public demo photo upload: POST /api/upload-demo-photo (body = image bytes)
// Без токена: только jpg/png/webp, ≤10 МБ, имя файла случайное.
app.post("/api/upload-demo-photo", async (c) => {
  const ct = c.req.header("content-type") ?? "";
  if (!ct.startsWith("image/")) return c.json({ error: "Нужен файл изображения (jpg/png/webp)" }, 400);
  const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
  const buf = Buffer.from(await c.req.arrayBuffer());
  if (buf.length < 2000) return c.json({ error: "Файл слишком маленький — похоже, это не фото" }, 400);
  if (buf.length > 10 * 1024 * 1024) return c.json({ error: "Файл больше 10 МБ" }, 400);
  const { randomBytes } = await import("crypto");
  const fs = await import("fs");
  const path = await import("path");
  const dir = path.resolve("./dist/public/uploads");
  fs.mkdirSync(dir, { recursive: true });
  const name = `demo-${randomBytes(8).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(dir, name), buf);
  return c.json({ url: `/uploads/${name}` });
});

// Player QR: /api/player-qr?slug=... -> PNG with link to player page (public, generated on the fly)
app.get("/api/player-qr", async (c) => {
  const slug = (c.req.query("slug") ?? "").replace(/[^a-z0-9-]/g, "");
  if (!slug) return c.json({ error: "no slug" }, 400);
  const url = `https://sportcv.ru/p/${slug}`;
  const qrcode = await import("qrcode");
  const buf = await qrcode.toBuffer(url, { width: 530, margin: 2 });
  c.header("Content-Type", "image/png");
  c.header("Cache-Control", "public, max-age=86400");
  return c.body(new Uint8Array(buf));
});

// Ручной запуск автоматизации (проверка писем): /api/run-automation?token=...
app.get("/api/run-automation", async (c) => {
  if ((c.req.query("token") ?? "") !== env.adminToken) return c.json({ error: "Неверный токен" }, 401);
  const result = await runAutomation(true);
  return c.json(result);
});

// Скрытие из поиска по просьбе семьи: X-Robots-Tag для /p/:slug у игроков с noIndex.
// Это надёжнее meta-тега в SPA: заголовок видит робот сразу, без исполнения JS.
app.use("/p/:slug", async (c, next) => {
  const slug = c.req.param("slug");
  let hidden = false;
  try {
    const { getDb } = await import("./queries/connection");
    const { players } = await import("@db/schema");
    const { eq } = await import("drizzle-orm");
    const db = getDb();
    const p = (await db.select({ noIndex: players.noIndex }).from(players).where(eq(players.slug, slug)))[0];
    hidden = !!p?.noIndex;
  } catch (err) { console.error("[noindex:middleware]", err); /* не мешаем отдаче страницы */ }
  await next();
  if (hidden) c.res.headers.set("X-Robots-Tag", "noindex, nofollow");
});

app.all("/api/*", (c) => c.json({ error: "Not Found" }, 404));

export default app;

if (env.isProduction) {
  const { serve } = await import("@hono/node-server");
  const { serveStaticFiles } = await import("./lib/vite");
  serveStaticFiles(app);

  const port = parseInt(process.env.PORT || "3000");
  serve({ fetch: app.fetch, port }, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });

  // Автописьма воронки и дайджест: каждый час
  setInterval(() => {
    runAutomation().catch((e) => console.error("[automation:error]", e));
  }, 60 * 60 * 1000);
  setTimeout(() => {
    runAutomation().catch((e) => console.error("[automation:error]", e));
  }, 30_000);
}
