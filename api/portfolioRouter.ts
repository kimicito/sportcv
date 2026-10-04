import { z } from "zod";
import { createRouter, publicQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { players, seasons, stats, videos, videoTimestamps, photos, achievements, playerTokens, clips, clipRequests } from "@db/schema";
import { randomBytes } from "crypto";
import { sendMail } from "./lib/mail";
import { env } from "./lib/env";
import { removeUploadFile } from "./lib/uploads";
import { eq, asc, and } from "drizzle-orm";
import { statTemplate, defaultPositionLabel } from "@contracts/statTemplates";

// Первый год из названия сезона ("2026/27" -> 2026) — для сортировки по годам
function seasonYear(label: string): number {
  const m = /(\d{4})/.exec(label ?? "");
  return m ? Number(m[1]) : 9999;
}

// Пересчёт сезона с учётом вида спорта и амплуа игрока
async function recomputeSeason(seasonId: number) {
  const db = getDb();
  const season = (await db.select().from(seasons).where(eq(seasons.id, seasonId)))[0];
  if (!season) return;
  const player = (await db.select().from(players).where(eq(players.id, season.playerId)))[0];
  const sport = player?.sport ?? "hockey";
  if (player?.positionType === "goalie") await recomputeGoalieSeason(seasonId, sport);
  else await recomputeFieldSeason(seasonId, sport);
  // Авто-строка «Обновлено … · после матча …» по последнему матчу со статистикой
  const vids = await db.select().from(videos).where(eq(videos.seasonId, seasonId));
  const withStats = vids.filter((v) => v.matchShots != null || v.matchGoals != null);
  if (withStats.length) {
    const latest = withStats.reduce((a, b) => (b.id > a.id ? b : a));
    const now = new Date();
    const months = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
    const updated = `Обновлено ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()} · после матча «${latest.title}»`;
    await db.update(seasons).set({ updated }).where(eq(seasons.id, seasonId));
  }
}

const ADMIN_TOKEN = env.adminToken;

function checkAdmin(token: string) {
  if (token !== ADMIN_TOKEN) throw new Error("Неверный токен администратора");
}

async function portfolioPayload(playerId: number) {
  const db = getDb();
  const player = (await db.select().from(players).where(eq(players.id, playerId)))[0] ?? null;
  if (!player) return { player: null, seasons: [] };
  const seasonRows = (await db
    .select().from(seasons)
    .where(eq(seasons.playerId, player.id))
    .orderBy(asc(seasons.sortOrder)))
    .sort((a, b) => seasonYear(a.label) - seasonYear(b.label));
  const result = [];
  for (const s of seasonRows) {
    const statRows = await db.select().from(stats).where(eq(stats.seasonId, s.id)).orderBy(asc(stats.sortOrder));
    const videoRows = await db.select().from(videos).where(eq(videos.seasonId, s.id)).orderBy(asc(videos.sortOrder));
    const vids = [];
    for (const v of videoRows) {
      // Демо-страницы: таймкоды, разбор ИИ и поматчевая статистика — только после оплаты
      if (player.isDemo) {
        vids.push({ ...v, summary: null, matchShots: null, matchGoals: null, matchSavePct: null, matchTimePct: null, matchMinutes: null, clipUrl: null, isHighlight: false, times: [] });
      } else {
        const ts = await db.select().from(videoTimestamps).where(eq(videoTimestamps.videoId, v.id)).orderBy(asc(videoTimestamps.sortOrder));
        vids.push({ ...v, times: ts });
      }
    }
    const photoRows = await db.select().from(photos).where(eq(photos.seasonId, s.id)).orderBy(asc(photos.sortOrder));
    const achRows = await db.select().from(achievements).where(eq(achievements.seasonId, s.id)).orderBy(asc(achievements.sortOrder));
    // Нарезки лучших моментов — отдельный раздел, только у платных страниц
    const clipRows = player.isDemo ? [] : await db.select().from(clips).where(eq(clips.seasonId, s.id)).orderBy(asc(clips.sortOrder));
    result.push({ ...s, stats: statRows, videos: vids, photos: photoRows, achievements: achRows, clips: clipRows });
  }
  let cloudLinks: { label: string; url: string }[] = [];
  try { cloudLinks = player.cloudLinks ? JSON.parse(player.cloudLinks) : []; } catch { cloudLinks = []; }
  return { player: { ...player, cloudLinks }, seasons: result };
}

// Вратарь: производные показатели матча из абсолютных значений
// % отражённых = (броски - голы) / броски; % времени = минуты / 60
function goalieDerived(shots: number | null, goals: number | null, minutes: number | null) {
  const savePct = shots != null && shots > 0 && goals != null
    ? Math.max(0, Math.round(((shots - goals) / shots) * 100))
    : null;
  const timePct = minutes != null ? Math.min(100, Math.round((minutes / 60) * 100)) : null;
  return { savePct, timePct };
}

// Вратарь: пересчитывает сезонные показатели из поматчевой статистики видео сезона
// и записывает их в stats. Вызывается после каждого изменения видео.
async function recomputeGoalieSeason(seasonId: number, sport: string = "hockey") {
  const db = getDb();
  const vids = await db.select().from(videos).where(eq(videos.seasonId, seasonId));
  const withStats = vids.filter((v) => v.matchShots != null || v.matchGoals != null || v.matchTimePct != null);
  if (!withStats.length) return;
  const games = withStats.length;
  const shots = withStats.reduce((a, v) => a + (v.matchShots ?? 0), 0);
  const goals = withStats.reduce((a, v) => a + (v.matchGoals ?? 0), 0);
  const savePct = shots > 0 ? Math.round(((shots - goals) / shots) * 100) : 0;
  const timePcts = withStats.map((v) => v.matchTimePct).filter((x): x is number => x != null);
  const timePct = timePcts.length ? Math.round(timePcts.reduce((a, b) => a + b, 0) / timePcts.length) : 0;
  const minsArr = withStats.map((v) => v.matchMinutes).filter((x): x is number => x != null);
  const minutes = minsArr.length ? minsArr.reduce((a, b) => a + b, 0) : Math.round(games * 60 * (timePct / 100));
  const computed: Record<string, number> = sport === "football"
    ? {
        "Игры": games,
        "Пропущено голов": goals,
        "Сейвы": Math.max(0, shots - goals),
        "Сухие матчи": withStats.filter((v) => (v.matchGoals ?? 0) === 0 && (v.matchShots != null || v.matchGoals != null)).length,
      }
    : {
        "Игры": games,
        "% отраженных": savePct,
        "% времени на площадке": timePct,
        "Минут на площадке": minutes,
      };
  const existing = await db.select().from(stats).where(eq(stats.seasonId, seasonId)).orderBy(asc(stats.sortOrder));
  if (!existing.length) {
    let i = 0;
    for (const [label, value] of Object.entries(computed)) {
      await db.insert(stats).values({ seasonId, label, value, sortOrder: i++ });
    }
    return;
  }
  for (const row of existing) {
    if (row.label in computed) {
      await db.update(stats).set({ value: computed[row.label] }).where(eq(stats.id, row.id));
    }
  }
}

// Полевой игрок: пересчитывает сезонные показатели из поматчевой статистики (голы/передачи от семьи)
async function recomputeFieldSeason(seasonId: number, sport: string = "hockey") {
  const db = getDb();
  const vids = await db.select().from(videos).where(eq(videos.seasonId, seasonId));
  const withStats = vids.filter((v) => v.matchShots != null || v.matchGoals != null);
  if (!withStats.length) return;
  const games = withStats.length;
  const scored = withStats.reduce((a, v) => a + (v.matchShots ?? 0), 0);
  const assists = withStats.reduce((a, v) => a + (v.matchGoals ?? 0), 0);
  const points = scored + assists;
  const want: [string, number][] = sport === "football"
    ? [["Игры", games], ["Голы", scored], ["Передачи", assists]]
    : [["Игры", games], ["Голы", scored], ["Передачи", assists], ["Очки", points]];
  const existing = await db.select().from(stats).where(eq(stats.seasonId, seasonId));
  let order = 0;
  for (const [label, value] of want) {
    const row = existing.find((r) => r.label === label);
    if (row) await db.update(stats).set({ value }).where(eq(stats.id, row.id));
    else await db.insert(stats).values({ seasonId, label, value, sortOrder: order });
    order++;
  }
}

const NOTIFY_EMAIL = process.env.NOTIFY_EMAIL || "ask@sportcv.ru";

export const portfolioRouter = createRouter({
  // Public: full portfolio payload (by slug, или первый игрок)
  get: publicQuery
    .input(z.object({ slug: z.string().optional() }).optional())
    .query(async ({ input }) => {
      const db = getDb();
      let player = null;
      if (input?.slug) {
        player = (await db.select().from(players).where(eq(players.slug, input.slug)))[0] ?? null;
      } else {
        player = (await db.query.players.findFirst()) ?? null;
      }
      if (!player) return { player: null, seasons: [] };
      return portfolioPayload(player.id);
    }),


// Admin: список всех детей
  listPlayers: publicQuery
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      return db.select().from(players);
    }),

  // Публичный счётчик зарегистрированных спортсменов (для главной)
  playerCount: publicQuery
    .query(async () => {
      const db = getDb();
      const rows = await db.select({ id: players.id }).from(players);
      return { count: rows.length };
    }),

  // Admin: скрыть/вернуть страницу игрока в поиск (по просьбе семьи)
  setNoIndex: publicQuery
    .input(z.object({ token: z.string(), playerId: z.number(), noIndex: z.boolean() }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      await db.update(players).set({ noIndex: input.noIndex }).where(eq(players.id, input.playerId));
      return { ok: true };
    }),

  // Admin: добавить ребёнка (с шаблоном статистики по амплуа)
  createPlayer: publicQuery
    .input(z.object({
      token: z.string(),
      name: z.string().min(1),
      slug: z.string().min(1).regex(/^[a-z0-9-]+$/, "Только латиница, цифры и дефис"),
      sport: z.string().default("hockey"),
      positionType: z.enum(["goalie", "field"]),
    }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const dup = await db.select().from(players).where(eq(players.slug, input.slug));
      if (dup.length) throw new Error("Такой адрес уже занят");
      const [{ id: playerId }] = await db.insert(players).values({
        slug: input.slug,
        name: input.name,
        sport: input.sport,
        positionType: input.positionType,
        position: defaultPositionLabel(input.positionType, input.sport),
      }).$returningId();
      // первый сезон с шаблонными показателями
      const [{ id: seasonId }] = await db.insert(seasons).values({
        playerId, label: "2025/26", updated: "", sortOrder: 0,
      }).$returningId();
      const tpl = statTemplate(input.sport, input.positionType);
      for (let i = 0; i < tpl.length; i++) {
        await db.insert(stats).values({ seasonId, label: tpl[i], value: 0, sortOrder: i });
      }
      return { id: playerId };
    }),

  // Admin: update player profile
  updatePlayer: publicQuery
    .input(z.object({
      token: z.string(),
      id: z.number(),
      slug: z.string().regex(/^[a-z0-9-]+$/, "Только латиница, цифры и дефис"),
      name: z.string(), number: z.number(), position: z.string(),
      sport: z.string(), positionType: z.enum(["goalie", "field"]),
      club: z.string(), team: z.string(), born: z.string(), grip: z.string(),
      year: z.string(), motto: z.string(), email: z.string(),
      photoUrl: z.string().default(""),
      championship: z.string().default(""),
      cloudLinks: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
    }))
    .mutation(async ({ input }) => {
      const { token, id, ...data } = input;
      checkAdmin(token);
      const db = getDb();
      const dup = await db.select().from(players).where(eq(players.slug, data.slug));
      if (dup.length && dup[0].id !== id) throw new Error("Такой адрес уже занят");
      const { cloudLinks, ...rest } = data;
      await db.update(players).set({ ...rest, cloudLinks: JSON.stringify(cloudLinks.filter((l) => l.url.trim())), updatedAt: new Date() }).where(eq(players.id, id));
      return { id };
    }),

  // Admin: upsert season (with stats)
  upsertSeason: publicQuery
    .input(z.object({
      token: z.string(),
      id: z.number().optional(),
      playerId: z.number(),
      label: z.string(),
      updated: z.string(),
      sortOrder: z.number(),
      stats: z.array(z.object({ label: z.string(), value: z.number(), sortOrder: z.number() })),
    }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      // Полевой: "Очки" всегда считается автоматически (Голы + Передачи)
      const goals = input.stats.find((s) => s.label === "Голы")?.value ?? 0;
      const assists = input.stats.find((s) => s.label === "Передачи")?.value ?? 0;
      const statsIn = input.stats.map((s) =>
        s.label === "Очки" ? { ...s, value: goals + assists } : s);
      let seasonId = input.id;
      if (seasonId) {
        await db.update(seasons).set({ label: input.label, updated: input.updated, sortOrder: input.sortOrder }).where(eq(seasons.id, seasonId));
        await db.delete(stats).where(eq(stats.seasonId, seasonId));
      } else {
        const [{ id }] = await db.insert(seasons).values({ playerId: input.playerId, label: input.label, updated: input.updated, sortOrder: input.sortOrder }).$returningId();
        seasonId = id;
        // Новый сезон без показателей — подставляем шаблон по амплуа игрока
        if (!input.stats.length) {
          const [pl] = await db.select().from(players).where(eq(players.id, input.playerId));
          if (pl) {
            const tpl = statTemplate(pl.sport, pl.positionType);
            for (let i = 0; i < tpl.length; i++) {
              await db.insert(stats).values({ seasonId, label: tpl[i], value: 0, sortOrder: i });
            }
          }
        }
      }
      for (const st of statsIn) {
        await db.insert(stats).values({ seasonId, label: st.label, value: st.value, sortOrder: st.sortOrder });
      }
      return { id: seasonId };
    }),

  // Admin: delete season
  deleteSeason: publicQuery
    .input(z.object({ token: z.string(), id: z.number() }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const vids = await db.select().from(videos).where(eq(videos.seasonId, input.id));
      for (const v of vids) await db.delete(videoTimestamps).where(eq(videoTimestamps.videoId, v.id));
      await db.delete(videos).where(eq(videos.seasonId, input.id));
      await db.delete(stats).where(eq(stats.seasonId, input.id));
      // Фото, достижения и нарезки сезона тоже удаляем (раньше оставались "сиротами")
      const seasonPhotos = await db.select().from(photos).where(eq(photos.seasonId, input.id));
      const seasonClips = await db.select().from(clips).where(eq(clips.seasonId, input.id));
      await db.delete(photos).where(eq(photos.seasonId, input.id));
      await db.delete(achievements).where(eq(achievements.seasonId, input.id));
      await db.delete(clips).where(eq(clips.seasonId, input.id));
      await db.delete(seasons).where(eq(seasons.id, input.id));
      for (const ph of seasonPhotos) removeUploadFile(ph.url);
      for (const cl of seasonClips) removeUploadFile(cl.clipUrl);
      return { ok: true };
    }),

  // Admin: удалить профиль игрока целиком (сезоны, видео, таймкоды, нарезки, фото, достижения, токены)
  deletePlayer: publicQuery
    .input(z.object({ token: z.string(), id: z.number() }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const player = (await db.select().from(players).where(eq(players.id, input.id)))[0];
      if (!player) throw new Error("Игрок не найден");
      const playerPhotos = await db.select().from(photos).where(eq(photos.playerId, input.id));
      const playerClips = await db.select().from(clips).where(eq(clips.playerId, input.id));
      const playerSeasons = await db.select().from(seasons).where(eq(seasons.playerId, input.id));
      for (const s of playerSeasons) {
        const vids = await db.select().from(videos).where(eq(videos.seasonId, s.id));
        for (const v of vids) await db.delete(videoTimestamps).where(eq(videoTimestamps.videoId, v.id));
        await db.delete(videos).where(eq(videos.seasonId, s.id));
        await db.delete(stats).where(eq(stats.seasonId, s.id));
      }
      await db.delete(seasons).where(eq(seasons.playerId, input.id));
      await db.delete(clips).where(eq(clips.playerId, input.id));
      await db.delete(clipRequests).where(eq(clipRequests.playerId, input.id));
      await db.delete(photos).where(eq(photos.playerId, input.id));
      await db.delete(achievements).where(eq(achievements.playerId, input.id));
      await db.delete(playerTokens).where(eq(playerTokens.playerId, input.id));
      await db.delete(players).where(eq(players.id, input.id));
      for (const ph of playerPhotos) removeUploadFile(ph.url);
      for (const cl of playerClips) removeUploadFile(cl.clipUrl);
      removeUploadFile(player.photoUrl);
      return { ok: true, name: player.name };
    }),

  // Admin: upsert video (with timestamps)
  upsertVideo: publicQuery
    .input(z.object({
      token: z.string(),
      id: z.number().optional(),
      seasonId: z.number(),
      provider: z.enum(["vk", "yt"]),
      externalId: z.string(),
      tag: z.string(), title: z.string(), sub: z.string(),
      isHighlight: z.boolean(),
      summary: z.string().default(""),
      matchShots: z.number().nullable().default(null),
      matchGoals: z.number().nullable().default(null),
      matchMinutes: z.number().nullable().default(null),
      sortOrder: z.number(),
      times: z.array(z.object({ seconds: z.number(), label: z.string(), sortOrder: z.number() })),
    }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const seasonRow = (await db.select().from(seasons).where(eq(seasons.id, input.seasonId)))[0];
      const playerRow = seasonRow ? (await db.select().from(players).where(eq(players.id, seasonRow.playerId)))[0] : null;
      const derived = playerRow?.positionType === "goalie"
        ? goalieDerived(input.matchShots, input.matchGoals, input.matchMinutes)
        : { savePct: null, timePct: null };
      const data = {
        seasonId: input.seasonId, provider: input.provider, externalId: input.externalId,
        tag: input.tag, title: input.title, sub: input.sub,
        isHighlight: input.isHighlight, sortOrder: input.sortOrder,
        summary: input.summary || null,
        matchShots: input.matchShots, matchGoals: input.matchGoals,
        matchSavePct: derived.savePct, matchTimePct: derived.timePct,
        matchMinutes: playerRow?.positionType === "goalie" ? input.matchMinutes : null,
      };
      let videoId = input.id;
      if (videoId) {
        await db.update(videos).set(data).where(eq(videos.id, videoId));
        await db.delete(videoTimestamps).where(eq(videoTimestamps.videoId, videoId));
      } else {
        const [{ id }] = await db.insert(videos).values(data).$returningId();
        videoId = id;
      }
      for (const t of input.times) {
        await db.insert(videoTimestamps).values({ videoId, seconds: t.seconds, label: t.label, sortOrder: t.sortOrder });
      }
      await recomputeSeason(input.seasonId);
      return { id: videoId };
    }),

  // Admin: delete video
  deleteVideo: publicQuery
    .input(z.object({ token: z.string(), id: z.number() }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const [vid] = await db.select().from(videos).where(eq(videos.id, input.id));
      await db.delete(videoTimestamps).where(eq(videoTimestamps.videoId, input.id));
      await db.delete(clips).where(eq(clips.videoId, input.id));
      await db.delete(videos).where(eq(videos.id, input.id));
      if (vid) await recomputeSeason(vid.seasonId);
      return { ok: true };
    }),

  // Admin: добавить нарезку к матчу (clipUrl уже лежит в uploads — после /api/upload-clip или /api/vk-clip)
  addClip: publicQuery
    .input(z.object({
      token: z.string(),
      videoId: z.number(),
      title: z.string().default(""),
      clipUrl: z.string(),
    }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const video = (await db.select().from(videos).where(eq(videos.id, input.videoId)))[0];
      if (!video) throw new Error("Матч не найден");
      const season = (await db.select().from(seasons).where(eq(seasons.id, video.seasonId)))[0];
      const existing = await db.select().from(clips).where(eq(clips.videoId, input.videoId));
      const [{ id }] = await db.insert(clips).values({
        videoId: input.videoId, seasonId: video.seasonId, playerId: season?.playerId ?? 0,
        title: input.title || video.title, clipUrl: input.clipUrl, sortOrder: existing.length,
      }).$returningId();
      return { id };
    }),

  // Admin: удалить нарезку
  deleteClip: publicQuery
    .input(z.object({ token: z.string(), id: z.number() }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const clip = (await db.select().from(clips).where(eq(clips.id, input.id)))[0];
      await db.delete(clips).where(eq(clips.id, input.id));
      removeUploadFile(clip?.clipUrl);
      return { ok: true };
    }),

  // Family: заявка на нарезку лучших моментов (платные страницы)
  familyRequestClip: publicQuery
    .input(z.object({
      slug: z.string(),
      key: z.string(),
      videoId: z.number(),
      comment: z.string().default(""),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const player = (await db.select().from(players).where(eq(players.slug, input.slug)))[0];
      if (!player) throw new Error("Страница не найдена");
      const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, player.id)))[0];
      if (!tok || tok.token !== input.key) throw new Error("Ссылка недействительна");
      if (player.isDemo) throw new Error("Заявки доступны после перехода на полную версию");
      const video = (await db.select().from(videos).where(eq(videos.id, input.videoId)))[0];
      if (!video) throw new Error("Матч не найден");
      await db.insert(clipRequests).values({ playerId: player.id, videoId: input.videoId, comment: input.comment });
      const notify = process.env.NOTIFY_EMAIL || "ask@sportcv.ru";
      await sendMail(notify, `Sportcv: заявка на нарезку — ${player.name}`,
        `Игрок: ${player.name} (sportcv.ru/p/${player.slug})\nМатч: ${video.title}\nСсылка VK: https://vkvideo.ru/video${video.externalId}\nПожелания семьи: ${input.comment || "не указаны"}\n\nАдминка: https://sportcv.ru/admin`);
      return { ok: true };
    }),

  // Admin: verify token
  checkToken: publicQuery
    .input(z.object({ token: z.string() }))
    .query(({ input }) => {
      checkAdmin(input.token);
      return { ok: true };
    }),

  // Admin: add photo to season gallery (limit 10 per season)
  addPhoto: publicQuery
    .input(z.object({
      token: z.string(),
      playerId: z.number(),
      seasonId: z.number(),
      url: z.string(),
      caption: z.string().default(""),
    }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const existing = await db.select().from(photos).where(eq(photos.seasonId, input.seasonId));
      if (existing.length >= 10) throw new Error("Лимит: не более 10 фотографий в сезоне");
      const [{ id }] = await db.insert(photos).values({
        playerId: input.playerId, seasonId: input.seasonId,
        url: input.url, caption: input.caption, sortOrder: existing.length,
      }).$returningId();
      return { id };
    }),

  // Admin: add achievement
  addAchievement: publicQuery
    .input(z.object({
      token: z.string(),
      playerId: z.number(),
      seasonId: z.number(),
      title: z.string(),
      detail: z.string().default(""),
    }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const existing = await db.select().from(achievements).where(eq(achievements.seasonId, input.seasonId));
      const [{ id }] = await db.insert(achievements).values({
        playerId: input.playerId, seasonId: input.seasonId,
        title: input.title, detail: input.detail, sortOrder: existing.length,
      }).$returningId();
      return { id };
    }),

  // Admin: delete achievement
  deleteAchievement: publicQuery
    .input(z.object({ token: z.string(), id: z.number() }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      await db.delete(achievements).where(eq(achievements.id, input.id));
      return { ok: true };
    }),

  // Admin: семейная ссылка на добавление видео — получить
  familyTokenGet: publicQuery
    .input(z.object({ token: z.string(), playerId: z.number() }))
    .query(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const row = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, input.playerId)))[0];
      return { token: row?.token ?? null };
    }),

  // Admin: семейная ссылка — сгенерировать (или перевыпустить)
  familyTokenGenerate: publicQuery
    .input(z.object({ token: z.string(), playerId: z.number() }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const token = randomBytes(18).toString("hex");
      const existing = await db.select().from(playerTokens).where(eq(playerTokens.playerId, input.playerId));
      if (existing.length) {
        await db.update(playerTokens).set({ token, createdAt: new Date() }).where(eq(playerTokens.playerId, input.playerId));
      } else {
        await db.insert(playerTokens).values({ playerId: input.playerId, token });
      }
      return { token };
    }),

  // Admin: семейная ссылка — отозвать
  familyTokenRevoke: publicQuery
    .input(z.object({ token: z.string(), playerId: z.number() }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      await db.delete(playerTokens).where(eq(playerTokens.playerId, input.playerId));
      return { ok: true };
    }),

  // Family: данные для страницы добавления видео (по семейному ключу)
  familyGetPlayer: publicQuery
    .input(z.object({ slug: z.string(), key: z.string() }))
    .query(async ({ input }) => {
      const db = getDb();
      const player = (await db.select().from(players).where(eq(players.slug, input.slug)))[0];
      if (!player) throw new Error("Страница не найдена");
      const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, player.id)))[0];
      if (!tok || tok.token !== input.key) throw new Error("Ссылка недействительна. Попросите у организатора новую.");
      const seasonRows = await db.select().from(seasons).where(eq(seasons.playerId, player.id)).orderBy(asc(seasons.sortOrder));
      let cloudLinks: { label: string; url: string }[] = [];
      try { cloudLinks = player.cloudLinks ? JSON.parse(player.cloudLinks) : []; } catch { cloudLinks = []; }
      // Платная страница: семья заполняет карточку полностью — отдаём анкету, фото и достижения
      let photosOut: { id: number; seasonId: number; url: string; caption: string }[] = [];
      let achOut: { id: number; seasonId: number; title: string; detail: string }[] = [];
      let videosOut: { id: number; seasonId: number; title: string }[] = [];
      let clipRequestsOut: number[] = []; // videoId матчей, по которым уже есть заявка
      if (!player.isDemo) {
        photosOut = await db.select({ id: photos.id, seasonId: photos.seasonId, url: photos.url, caption: photos.caption })
          .from(photos).where(eq(photos.playerId, player.id)).orderBy(asc(photos.sortOrder));
        achOut = await db.select({ id: achievements.id, seasonId: achievements.seasonId, title: achievements.title, detail: achievements.detail })
          .from(achievements).where(eq(achievements.playerId, player.id)).orderBy(asc(achievements.sortOrder));
        for (const s of seasonRows) {
          const vids = await db.select({ id: videos.id, seasonId: videos.seasonId, title: videos.title })
            .from(videos).where(eq(videos.seasonId, s.id)).orderBy(asc(videos.sortOrder));
          videosOut.push(...vids);
        }
        const reqs = await db.select().from(clipRequests).where(eq(clipRequests.playerId, player.id));
        clipRequestsOut = reqs.filter((r) => r.status === "new").map((r) => r.videoId);
      }
      return {
        name: player.name, isDemo: player.isDemo, positionType: player.positionType, sport: player.sport,
        seasons: seasonRows.map((s) => ({ id: s.id, label: s.label })),
        card: player.isDemo ? null : {
          number: player.number, position: player.position, club: player.club, team: player.team,
          born: player.born, grip: player.grip, year: player.year, motto: player.motto,
          championship: player.championship, photoUrl: player.photoUrl, cloudLinks,
        },
        photos: photosOut, achievements: achOut, videos: videosOut, clipRequests: clipRequestsOut,
      };
    }),

  // Family: добавить сезон (только платные)
  familyAddSeason: publicQuery
    .input(z.object({ slug: z.string(), key: z.string(), label: z.string().min(4).max(20) }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const player = (await db.select().from(players).where(eq(players.slug, input.slug)))[0];
      if (!player) throw new Error("Страница не найдена");
      const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, player.id)))[0];
      if (!tok || tok.token !== input.key) throw new Error("Ссылка недействительна.");
      if (player.isDemo) throw new Error("Сезоны добавляются после перехода на полную версию.");
      const existing = await db.select().from(seasons).where(eq(seasons.playerId, player.id)).orderBy(asc(seasons.sortOrder));
      if (existing.length >= 8) throw new Error("Достаточно сезонов. Если нужен ещё один — напишите нам.");
      if (existing.some((s) => s.label === input.label.trim())) throw new Error("Такой сезон уже есть");
      const [{ id }] = await db.insert(seasons).values({
        playerId: player.id, label: input.label.trim(), updated: "", sortOrder: existing.length,
      }).$returningId();
      return { id };
    }),

  // Family: обновить анкету игрока (только платные страницы)
  familyUpdateCard: publicQuery
    .input(z.object({
      slug: z.string(), key: z.string(),
      name: z.string().min(3).max(120),
      number: z.number().int().min(0).max(99),
      position: z.string().max(60).default(""),
      club: z.string().max(120).default(""),
      team: z.string().max(120).default(""),
      born: z.string().max(50).default(""),
      grip: z.string().max(20).default(""),
      year: z.string().max(10).default(""),
      motto: z.string().max(255).default(""),
      championship: z.string().max(255).default(""),
      photoUrl: z.string().max(500).default(""),
      cloudLinks: z.array(z.object({ label: z.string().max(60), url: z.string().max(500) })).max(10).default([]),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const player = (await db.select().from(players).where(eq(players.slug, input.slug)))[0];
      if (!player) throw new Error("Страница не найдена");
      const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, player.id)))[0];
      if (!tok || tok.token !== input.key) throw new Error("Ссылка недействительна. Попросите у организатора новую.");
      if (player.isDemo) throw new Error("Анкету полностью можно заполнить после перехода на полную версию.");
      await db.update(players).set({
        name: input.name.trim(), number: input.number, position: input.position.trim(),
        club: input.club.trim(), team: input.team.trim(), born: input.born.trim(),
        grip: input.grip.trim(), year: input.year.trim(), motto: input.motto.trim(),
        championship: input.championship.trim(),
        photoUrl: input.photoUrl.trim() || player.photoUrl,
        cloudLinks: JSON.stringify(input.cloudLinks.filter((l) => l.label.trim() && l.url.trim())),
      }).where(eq(players.id, player.id));
      await sendMail(NOTIFY_EMAIL, `Семья обновила анкету: ${player.name}`,
        `Семья игрока ${player.name} (${input.slug}) обновила анкету.\nКарточка: https://sportcv.ru/p/${input.slug}\nАдминка: https://sportcv.ru/admin`);
      return { ok: true };
    }),

  // Family: добавить фото в галерею (только платные)
  familyAddPhoto: publicQuery
    .input(z.object({ slug: z.string(), key: z.string(), seasonId: z.number(), url: z.string(), caption: z.string().max(255).default("") }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const player = (await db.select().from(players).where(eq(players.slug, input.slug)))[0];
      if (!player) throw new Error("Страница не найдена");
      const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, player.id)))[0];
      if (!tok || tok.token !== input.key) throw new Error("Ссылка недействительна.");
      if (player.isDemo) throw new Error("Фото добавляются после перехода на полную версию.");
      const existing = await db.select().from(photos).where(eq(photos.seasonId, input.seasonId));
      if (existing.length >= 10) throw new Error("Лимит: не более 10 фотографий в сезоне");
      const [{ id }] = await db.insert(photos).values({
        playerId: player.id, seasonId: input.seasonId, url: input.url, caption: input.caption, sortOrder: existing.length,
      }).$returningId();
      return { id };
    }),

  // Family: удалить своё фото (только платные)
  familyDeletePhoto: publicQuery
    .input(z.object({ slug: z.string(), key: z.string(), id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const player = (await db.select().from(players).where(eq(players.slug, input.slug)))[0];
      if (!player) throw new Error("Страница не найдена");
      const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, player.id)))[0];
      if (!tok || tok.token !== input.key) throw new Error("Ссылка недействительна.");
      const photo = (await db.select().from(photos).where(and(eq(photos.id, input.id), eq(photos.playerId, player.id))))[0];
      await db.delete(photos).where(and(eq(photos.id, input.id), eq(photos.playerId, player.id)));
      removeUploadFile(photo?.url);
      return { ok: true };
    }),

  // Family: добавить достижение (только платные)
  familyAddAchievement: publicQuery
    .input(z.object({ slug: z.string(), key: z.string(), seasonId: z.number(), title: z.string().min(2).max(255), detail: z.string().max(500).default("") }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const player = (await db.select().from(players).where(eq(players.slug, input.slug)))[0];
      if (!player) throw new Error("Страница не найдена");
      const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, player.id)))[0];
      if (!tok || tok.token !== input.key) throw new Error("Ссылка недействительна.");
      if (player.isDemo) throw new Error("Достижения добавляются после перехода на полную версию.");
      const existing = await db.select().from(achievements).where(eq(achievements.seasonId, input.seasonId));
      const [{ id }] = await db.insert(achievements).values({
        playerId: player.id, seasonId: input.seasonId, title: input.title, detail: input.detail, sortOrder: existing.length,
      }).$returningId();
      return { id };
    }),

  // Family: удалить своё достижение (только платные)
  familyDeleteAchievement: publicQuery
    .input(z.object({ slug: z.string(), key: z.string(), id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const player = (await db.select().from(players).where(eq(players.slug, input.slug)))[0];
      if (!player) throw new Error("Страница не найдена");
      const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, player.id)))[0];
      if (!tok || tok.token !== input.key) throw new Error("Ссылка недействительна.");
      await db.delete(achievements).where(and(eq(achievements.id, input.id), eq(achievements.playerId, player.id)));
      return { ok: true };
    }),

  // Family: добавить ссылку на видео
  familyAddVideo: publicQuery
    .input(z.object({
      slug: z.string(),
      key: z.string(),
      seasonId: z.number(),
      url: z.string().min(5),
      title: z.string().min(1).max(255),
      // Поматчевая статистика от семьи (необязательна; только платные страницы)
      matchShots: z.number().int().min(0).max(500).optional(),
      matchGoals: z.number().int().min(0).max(500).optional(),
      matchMinutes: z.number().int().min(0).max(200).optional(),
      matchScored: z.number().int().min(0).max(50).optional(),
      matchAssists: z.number().int().min(0).max(50).optional(),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const player = (await db.select().from(players).where(eq(players.slug, input.slug)))[0];
      if (!player) throw new Error("Страница не найдена");
      const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, player.id)))[0];
      if (!tok || tok.token !== input.key) throw new Error("Ссылка недействительна. Попросите у организатора новую.");
      const season = (await db.select().from(seasons).where(eq(seasons.id, input.seasonId)))[0];
      if (!season || season.playerId !== player.id) throw new Error("Сезон не найден");
      // Статистику от семьи принимаем только на платных страницах
      const famDerived = player.positionType === "goalie"
        ? goalieDerived(input.matchShots ?? null, input.matchGoals ?? null, input.matchMinutes ?? null)
        : { savePct: null, timePct: null };
      const famStats = player.isDemo ? {} : {
        matchShots: player.positionType === "goalie" ? (input.matchShots ?? null) : (input.matchScored ?? null),
        matchGoals: player.positionType === "goalie" ? (input.matchGoals ?? null) : (input.matchAssists ?? null),
        matchMinutes: player.positionType === "goalie" ? (input.matchMinutes ?? null) : null,
        matchSavePct: famDerived.savePct, matchTimePct: famDerived.timePct,
      };
      // Разбор ссылки
      let provider: "vk" | "yt";
      let externalId: string;
      const vk = /video_ext\.php\?.*?oid=(-?\d+)&id=(\d+)/.exec(input.url)
        ?? /(?:video|live)(-?\d+_\d+)/.exec(input.url);
      const yt = /(?:youtu\.be\/|watch\?v=|shorts\/)([\w-]{6,20})/.exec(input.url);
      if (vk) {
        provider = "vk";
        externalId = vk.length === 3 ? `${vk[1]}_${vk[2]}` : vk[1];
      } else if (yt) {
        provider = "yt";
        externalId = yt[1];
      } else {
        throw new Error("Не получилось распознать ссылку. Нужна ссылка на VK Видео, YouTube или другую видеоплатформу.");
      }
      const existing = await db.select().from(videos).where(eq(videos.seasonId, input.seasonId));
      const [{ id }] = await db.insert(videos).values({
        seasonId: input.seasonId,
        provider, externalId,
        tag: "Матч",
        title: input.title.trim(),
        sub: "добавлено игроком",
        isHighlight: false,
        sortOrder: existing.length,
        ...famStats,
      }).$returningId();
      if (Object.keys(famStats).length) {
        await recomputeSeason(input.seasonId);
      }
      const statsNote = Object.keys(famStats).length
        ? (player.positionType === "goalie"
            ? `\nСтатистика матча (вратарь): броски ${input.matchShots ?? "—"}, пропущено ${input.matchGoals ?? "—"}, минут на поле ${input.matchMinutes ?? "—"}`
            : `\nСтатистика матча: голы ${input.matchScored ?? "—"}, передачи ${input.matchAssists ?? "—"}`)
        : "";
      await sendMail(
        NOTIFY_EMAIL,
        `Новое видео: ${player.name}`,
        `Семья игрока ${player.name} (${input.slug}) добавила видео:\n${input.title}\n${input.url}\nСезон: ${season.label}${statsNote}\nКарточка: https://sportcv.ru/p/${input.slug}\nАдминка: https://sportcv.ru/admin`
      );
      return { id };
    }),

  // Admin: delete photo
  deletePhoto: publicQuery
    .input(z.object({ token: z.string(), id: z.number() }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const photo = (await db.select().from(photos).where(eq(photos.id, input.id)))[0];
      await db.delete(photos).where(eq(photos.id, input.id));
      removeUploadFile(photo?.url);
      return { ok: true };
    }),
});
