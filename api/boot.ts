import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { HttpBindings } from "@hono/node-server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "./router";
import { createContext } from "./context";
import { env } from "./lib/env";
import { runAutomation } from "./automation";
import { cleanupOrphanUploads } from "./lib/uploads";

const app = new Hono<{ Bindings: HttpBindings }>();

// Rate-limit для публичной загрузки демо-фото: не более 10 загрузок в час с одного IP
const demoUploadHits = new Map<string, number[]>();
function demoUploadAllowed(ip: string): boolean {
  const now = Date.now();
  const hourAgo = now - 3600_000;
  const hits = (demoUploadHits.get(ip) ?? []).filter((t) => t > hourAgo);
  if (hits.length >= 10) { demoUploadHits.set(ip, hits); return false; }
  hits.push(now);
  demoUploadHits.set(ip, hits);
  return true;
}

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

// --- Нарезка из VK: скачать фрагмент трансляции и сохранить как mp4 (только админ) ---
// POST /api/vk-clip?token=...&videoId=...&start=м:сс&end=м:сс  -> { jobId }
// GET  /api/vk-clip-status?token=...&id=...                    -> { status, url?, error? }
// Скачивание идёт в фоне (трансляции длинные), статус опрашивается отдельно;
// по завершении письмо уходит на NOTIFY_EMAIL.
const vkClipJobs = new Map<string, { status: "running" | "done" | "error"; url?: string; error?: string }>();

function parseTimecode(s: string): number {
  const m = /^(?:(\d{1,2}):)?(\d{1,3}):([0-5]?\d)$/.exec(s.trim());
  if (m) return (m[1] ? Number(m[1]) * 3600 : 0) + Number(m[2]) * 60 + Number(m[3]);
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

app.post("/api/vk-clip", async (c) => {
  if ((c.req.query("token") ?? "") !== env.adminToken) return c.json({ error: "Неверный токен" }, 401);
  const videoId = Number(c.req.query("videoId") ?? "");
  if (!Number.isFinite(videoId)) return c.json({ error: "Нужен videoId" }, 400);
  const start = parseTimecode(c.req.query("start") ?? "");
  const end = parseTimecode(c.req.query("end") ?? "");
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    return c.json({ error: "Укажите начало и конец в формате м:сс (конец позже начала)" }, 400);
  if (end - start > 600) return c.json({ error: "Нарезка длиннее 10 минут — сократите фрагмент" }, 400);
  if ([...vkClipJobs.values()].some((j) => j.status === "running"))
    return c.json({ error: "Уже идёт другая нарезка — дождитесь её завершения" }, 429);

  const { getDb } = await import("./queries/connection");
  const { videos, seasons, players } = await import("@db/schema");
  const { eq } = await import("drizzle-orm");
  const db = getDb();
  const video = (await db.select().from(videos).where(eq(videos.id, videoId)))[0];
  if (!video) return c.json({ error: "Видео не найдено" }, 404);
  if (video.provider !== "vk") return c.json({ error: "Скачивание работает только для VK-видео" }, 400);
  const season = (await db.select().from(seasons).where(eq(seasons.id, video.seasonId)))[0];
  const player = season ? (await db.select().from(players).where(eq(players.id, season.playerId)))[0] : null;
  const slug = (player?.slug ?? "clip").replace(/[^a-z0-9-]/g, "");
  const vkUrl = `https://vkvideo.ru/video${video.externalId}`;

  const jobId = String(Date.now());
  vkClipJobs.set(jobId, { status: "running" });
  // освежаем карту, чтобы не копилась
  if (vkClipJobs.size > 20) {
    const first = vkClipJobs.keys().next().value;
    if (first) vkClipJobs.delete(first);
  }

  (async () => {
    const fs = await import("fs");
    const path = await import("path");
    const os = await import("os");
    const { execFile } = await import("child_process");
    const { sendMail } = await import("./lib/mail");
    const notify = process.env.NOTIFY_EMAIL || "ask@sportcv.ru";
    const tmp = path.join(os.tmpdir(), `vkclip-${jobId}.mp4`);
    const outName = `${slug}-hl-${jobId}.mp4`;
    const dir = path.resolve("./dist/public/uploads");
    fs.mkdirSync(dir, { recursive: true });
    const outPath = path.join(dir, outName);
    const run = (cmd: string, args: string[], timeout: number) =>
      new Promise<{ ok: boolean; log: string }>((resolve) => {
        execFile(cmd, args, { timeout, maxBuffer: 8 * 1024 * 1024 }, (err, _so, se) =>
          resolve({ ok: !err, log: String(se ?? "").slice(-1500) }));
      });
    try {
      // 1) скачиваем только нужный фрагмент (yt-dlp режет через ffmpeg)
      const dl = await run("yt-dlp", [
        "--no-playlist", "--no-warnings",
        "-f", "bv*[height<=720]+ba/b[height<=720]/best",
        "--download-sections", `*${start}-${end}`,
        "--force-keyframes-at-cuts",
        "--remux-video", "mp4",
        "-o", tmp, vkUrl,
      ], 900000);
      if (!dl.ok || !fs.existsSync(tmp)) throw new Error(`Скачивание не удалось: ${dl.log || "нет файла"}`);
      // 2) нормализуем в mp4 для всех браузеров
      const cut = await run("ffmpeg", ["-y", "-i", tmp,
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-c:a", "aac", "-movflags", "+faststart", outPath], 600000);
      if (!cut.ok || !fs.existsSync(outPath)) throw new Error(`Обработка не удалась: ${cut.log}`);
      const clipUrl = `/uploads/${outName}`;
      const { clips } = await import("@db/schema");
      const existing = await db.select().from(clips).where(eq(clips.videoId, videoId));
      await db.insert(clips).values({
        videoId, seasonId: video.seasonId, playerId: player?.id ?? 0,
        title: video.title, clipUrl, sortOrder: existing.length,
      });
      // заявки семьи по этому матчу закрываем
      const { clipRequests } = await import("@db/schema");
      await db.update(clipRequests).set({ status: "done" }).where(eq(clipRequests.videoId, videoId));
      vkClipJobs.set(jobId, { status: "done", url: clipUrl });
      await sendMail(notify, `Sportcv: нарезка готова — ${player?.name ?? slug}`,
        `Матч: ${video.title}\nФайл: https://sportcv.ru${clipUrl}\nСтраница: https://sportcv.ru/p/${slug}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      vkClipJobs.set(jobId, { status: "error", error: msg });
      await sendMail(notify, `Sportcv: ошибка нарезки — ${player?.name ?? slug}`,
        `Матч: ${video.title}\nСсылка: ${vkUrl}\nОшибка: ${msg}`).catch(() => {});
    } finally {
      try { fs.unlinkSync(tmp); } catch { /* noop */ }
    }
  })().catch((e) => console.error("[vk-clip]", e));

  return c.json({ jobId });
});

app.get("/api/vk-clip-status", (c) => {
  if ((c.req.query("token") ?? "") !== env.adminToken) return c.json({ error: "Неверный токен" }, 401);
  const job = vkClipJobs.get(c.req.query("id") ?? "");
  if (!job) return c.json({ error: "Задача не найдена" }, 404);
  return c.json(job);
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
  const ip = (c.req.header("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (!demoUploadAllowed(ip)) return c.json({ error: "Слишком много загрузок. Попробуйте через час." }, 429);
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
  // Чистка "осиротевших" файлов в uploads (демо-фото, удалённые записи): раз в сутки
  setInterval(() => {
    cleanupOrphanUploads().catch((e) => console.error("[uploads:cleanup:error]", e));
  }, 24 * 60 * 60 * 1000);
  setTimeout(() => {
    cleanupOrphanUploads().catch((e) => console.error("[uploads:cleanup:error]", e));
  }, 5 * 60 * 1000);
  setTimeout(() => {
    runAutomation().catch((e) => console.error("[automation:error]", e));
  }, 30_000);
}
