import { z } from "zod";
import { createRouter, publicQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { players, seasons, stats, videos, videoTimestamps } from "@db/schema";
import { eq, asc } from "drizzle-orm";

const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "hockey-admin-2026";

function checkAdmin(token: string) {
  if (token !== ADMIN_TOKEN) throw new Error("Неверный токен администратора");
}

export const portfolioRouter = createRouter({
  // Public: full portfolio payload
  get: publicQuery.query(async () => {
    const db = getDb();
    const player = (await db.query.players.findFirst()) ?? null;
    if (!player) return { player: null, seasons: [] };
    const seasonRows = await db
      .select().from(seasons)
      .where(eq(seasons.playerId, player.id))
      .orderBy(asc(seasons.sortOrder));
    const result = [];
    for (const s of seasonRows) {
      const statRows = await db.select().from(stats).where(eq(stats.seasonId, s.id)).orderBy(asc(stats.sortOrder));
      const videoRows = await db.select().from(videos).where(eq(videos.seasonId, s.id)).orderBy(asc(videos.sortOrder));
      const vids = [];
      for (const v of videoRows) {
        const ts = await db.select().from(videoTimestamps).where(eq(videoTimestamps.videoId, v.id)).orderBy(asc(videoTimestamps.sortOrder));
        vids.push({ ...v, times: ts });
      }
      result.push({ ...s, stats: statRows, videos: vids });
    }
    return { player, seasons: result };
  }),

  // Admin: update player profile
  updatePlayer: publicQuery
    .input(z.object({
      token: z.string(),
      name: z.string(), number: z.number(), position: z.string(),
      club: z.string(), team: z.string(), born: z.string(), grip: z.string(),
      year: z.string(), motto: z.string(), email: z.string(),
    }))
    .mutation(async ({ input }) => {
      const { token, ...data } = input;
      checkAdmin(token);
      const db = getDb();
      const existing = await db.query.players.findFirst();
      if (existing) {
        await db.update(players).set({ ...data, updatedAt: new Date() }).where(eq(players.id, existing.id));
        return { id: existing.id };
      }
      const [{ id }] = await db.insert(players).values(data).$returningId();
      return { id };
    }),

  // Admin: upsert season (with stats)
  upsertSeason: publicQuery
    .input(z.object({
      token: z.string(),
      id: z.number().optional(),
      label: z.string(),
      updated: z.string(),
      sortOrder: z.number(),
      stats: z.array(z.object({ label: z.string(), value: z.number(), sortOrder: z.number() })),
    }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const player = await db.query.players.findFirst();
      if (!player) throw new Error("Сначала заполните анкету игрока");
      let seasonId = input.id;
      if (seasonId) {
        await db.update(seasons).set({ label: input.label, updated: input.updated, sortOrder: input.sortOrder }).where(eq(seasons.id, seasonId));
        await db.delete(stats).where(eq(stats.seasonId, seasonId));
      } else {
        const [{ id }] = await db.insert(seasons).values({ playerId: player.id, label: input.label, updated: input.updated, sortOrder: input.sortOrder }).$returningId();
        seasonId = id;
      }
      for (const st of input.stats) {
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
      await db.delete(seasons).where(eq(seasons.id, input.id));
      return { ok: true };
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
      sortOrder: z.number(),
      times: z.array(z.object({ seconds: z.number(), label: z.string(), sortOrder: z.number() })),
    }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      const data = {
        seasonId: input.seasonId, provider: input.provider, externalId: input.externalId,
        tag: input.tag, title: input.title, sub: input.sub,
        isHighlight: input.isHighlight, sortOrder: input.sortOrder,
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
      return { id: videoId };
    }),

  // Admin: delete video
  deleteVideo: publicQuery
    .input(z.object({ token: z.string(), id: z.number() }))
    .mutation(async ({ input }) => {
      checkAdmin(input.token);
      const db = getDb();
      await db.delete(videoTimestamps).where(eq(videoTimestamps.videoId, input.id));
      await db.delete(videos).where(eq(videos.id, input.id));
      return { ok: true };
    }),

  // Admin: verify token
  checkToken: publicQuery
    .input(z.object({ token: z.string() }))
    .query(({ input }) => {
      checkAdmin(input.token);
      return { ok: true };
    }),
});
