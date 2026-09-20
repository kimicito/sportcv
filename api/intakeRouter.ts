import { z } from "zod";
import { createRouter, publicQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { players, seasons, videos, intakeRequests, playerTokens } from "@db/schema";
import { randomBytes } from "node:crypto";
import { eq, asc } from "drizzle-orm";
import { statTemplate, defaultPositionLabel } from "@contracts/statTemplates";
import { sendMail } from "./lib/mail";
import { sendDemoWelcome } from "./automation";

const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "hockey-admin-2026";

const intakePayload = z.object({
  name: z.string().min(1),
  positionType: z.enum(["goalie", "field"]),
  born: z.string().default(""),
  year: z.string().default(""),
  grip: z.string().default(""),
  number: z.number().default(0),
  club: z.string().default(""),
  championship: z.string().default(""),
  email: z.string().default(""),
  photoUrl: z.string().default(""),
  cloudLinks: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
  seasonLabel: z.string().default(""),
  firstVideoUrl: z.string().default(""),
  firstVideoTitle: z.string().default(""),
  achievements: z.array(z.object({ title: z.string(), detail: z.string().default("") })).default([]),
  comment: z.string().default(""),
});

export type IntakePayload = z.infer<typeof intakePayload>;

// Создаёт игрока + первый сезон + первое видео + достижения. Возвращает slug и playerId.
export async function createPlayerFromIntake(p: IntakePayload) {
  const db = getDb();
  // slug из имени: транслитерация
  const map: Record<string, string> = { а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"e",ж:"zh",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"h",ц:"c",ч:"ch",ш:"sh",щ:"sch",ъ:"",ы:"y",ь:"",э:"e",ю:"yu",я:"ya" };
  const base = p.name.toLowerCase().split("").map((c) => map[c] ?? (/[a-z0-9]/.test(c) ? c : "-")).join("").replace(/-+/g, "-").replace(/^-|-$/g, "");
  let slug = base || "player";
  for (let i = 2; ; i++) {
    const dup = await db.select().from(players).where(eq(players.slug, slug));
    if (!dup.length) break;
    slug = `${base}-${i}`;
  }
  const [{ id: playerId }] = await db.insert(players).values({
    slug,
    name: p.name.toUpperCase(),
    sport: "hockey",
    positionType: p.positionType,
    position: defaultPositionLabel(p.positionType),
    number: p.number || 1,
    born: p.born, year: p.year, grip: p.grip,
    club: p.club, championship: p.championship,
    email: p.email, photoUrl: p.photoUrl,
    cloudLinks: JSON.stringify(p.cloudLinks.filter((l) => l.url.trim())),
  }).$returningId();

  const seasonLabel = p.seasonLabel || "2026/27";
  const [{ id: seasonId }] = await db.insert(seasons).values({ playerId, label: seasonLabel, updated: "", sortOrder: 0 }).$returningId();
  const tpl = statTemplate("hockey", p.positionType);
  for (let i = 0; i < tpl.length; i++) {
    await db.insert(statsRows).values({ seasonId, label: tpl[i], value: 0, sortOrder: i });
  }

  // первое видео
  if (p.firstVideoUrl) {
    const vk = /video_ext\.php\?.*?oid=(-?\d+)&id=(\d+)/.exec(p.firstVideoUrl)
      ?? /(?:video|live)(-?\d+_\d+)/.exec(p.firstVideoUrl);
    const yt = /(?:youtu\.be\/|watch\?v=|shorts\/)([\w-]{6,20})/.exec(p.firstVideoUrl);
    if (vk || yt) {
      await db.insert(videos).values({
        seasonId,
        provider: vk ? "vk" : "yt",
        externalId: vk ? (vk.length === 3 ? `${vk[1]}_${vk[2]}` : vk[1]) : yt![1],
        tag: "Матч",
        title: p.firstVideoTitle || "Первое видео",
        sub: "", isHighlight: false, sortOrder: 0,
      });
    }
  }

  // достижения
  for (let i = 0; i < p.achievements.length; i++) {
    const a = p.achievements[i];
    if (!a.title.trim()) continue;
    await db.insert(achievementsRows).values({ playerId, seasonId, title: a.title, detail: a.detail, sortOrder: i });
  }

  return { playerId, slug };
}

// локальные алиасы, чтобы не тянуть лишнего вверху
import { stats as statsRows, achievements as achievementsRows } from "@db/schema";

const NOTIFY_EMAIL = process.env.NOTIFY_EMAIL || "ask@sportcv.ru";

export const intakeRouter = createRouter({
  // Публичная отправка анкеты с /intake — уведомление на NOTIFY_EMAIL
  submit: publicQuery
    .input(intakePayload)
    .mutation(async ({ input }) => {
      const lines = [
        `Новая анкета с формы /intake`,
        ``,
        `Игрок: ${input.name}`,
        `Амплуа: ${input.positionType === "goalie" ? "Вратарь" : "Полевой игрок"}`,
        `Дата рождения: ${input.born || "-"} · Год: ${input.year || "-"} · Хват: ${input.grip || "-"}`,
        `Номер: ${input.number || "-"} · Клуб: ${input.club || "-"} · Чемпионат: ${input.championship || "-"}`,
        `Email семьи: ${input.email || "-"}`,
        `Ссылка на фото: ${input.photoUrl || "-"}`,
        input.cloudLinks.length ? `Облачные архивы: ${input.cloudLinks.map((l) => `${l.label || "Архив"}: ${l.url}`).join("; ")}` : "",
        `Сезон: ${input.seasonLabel || "-"}`,
        input.firstVideoUrl ? `Первое видео: ${input.firstVideoUrl} (${input.firstVideoTitle || "-"})` : "",
        input.achievements.length ? `Достижения: ${input.achievements.map((a) => a.title).join("; ")}` : "",
        input.comment ? `Комментарий: ${input.comment}` : "",
      ].filter(Boolean).join("\n");
      await sendMail(NOTIFY_EMAIL, `Sportcv: анкета — ${input.name}`, lines);
      const db = getDb();
      await db.insert(intakeRequests).values({ payload: JSON.stringify(input) });
      return { ok: true };
    }),

  // Admin: создать карточку из анкеты (использует агент или админка)
  createFromIntake: publicQuery
    .input(z.object({ token: z.string(), payload: intakePayload }))
    .mutation(async ({ input }) => {
      if (input.token !== ADMIN_TOKEN) throw new Error("Неверный токен администратора");
      return createPlayerFromIntake(input.payload);
    }),

  // Публичная пробная страница: минимум — имя, амплуа, фото, одна видео-ссылка.
  // Создаёт демо-карточку (isDemo=1) сразу и возвращает ссылку.
  submitDemo: publicQuery
    .input(z.object({
      name: z.string().min(3, "Укажите фамилию и имя"),
      positionType: z.enum(["goalie", "field"]),
      born: z.string().default(""),
      club: z.string().default(""),
      photoUrl: z.string().url("Нужна ссылка на фото (http...)").min(8, "Добавьте ссылку на фото"),
      videoUrl: z.string().min(8, "Добавьте ссылку на видео матча"),
      videoTitle: z.string().default(""),
      email: z.string().default(""),
    }))
    .mutation(async ({ input }) => {
      const vk = /video_ext\.php\?.*?oid=(-?\d+)&id=(\d+)/.exec(input.videoUrl)
        ?? /(?:video|live)(-?\d+_\d+)/.exec(input.videoUrl);
      const yt = /(?:youtu\.be\/|watch\?v=|shorts\/)([\w-]{6,20})/.exec(input.videoUrl);
      if (!vk && !yt) throw new Error("Ссылка не распознана — нужна ссылка на VK Видео, YouTube или другую видеоплатформу");

      const { playerId, slug } = await createPlayerFromIntake({
        name: input.name,
        positionType: input.positionType,
        born: input.born, year: "", grip: "", number: 0,
        club: input.club, championship: "", email: input.email,
        photoUrl: input.photoUrl, cloudLinks: [],
        seasonLabel: "", firstVideoUrl: input.videoUrl,
        firstVideoTitle: input.videoTitle || "Первое видео",
        achievements: [], comment: "",
      });
      const db = getDb();
      await db.update(players).set({ isDemo: true }).where(eq(players.id, playerId));

      // Семейный ключ: по нему семья добавляет новые видео на страницу
      const familyKey = randomBytes(18).toString("hex");
      await db.insert(playerTokens).values({ playerId, token: familyKey });
      const editUrl = `https://sportcv.ru/edit/${slug}?key=${familyKey}`;

      await sendDemoWelcome(playerId).catch((e) => console.error("[automation:welcome]", e));
      await sendMail(NOTIFY_EMAIL, `Sportcv: ПРОБНАЯ страница — ${input.name}`,
        `Создана автоматически демо-карточка\nИгрок: ${input.name}\nСсылка: https://sportcv.ru/p/${slug}\nСемейная ссылка (загрузка видео): ${editUrl}\nEmail семьи: ${input.email || "-"}\nФото: ${input.photoUrl}\nВидео: ${input.videoUrl}`);
      return { slug, url: `https://sportcv.ru/p/${slug}`, editUrl };
    }),

  // Публичное восстановление ссылок: семья вводит email — получает ссылки на почту
  recoverDemoLinks: publicQuery
    .input(z.object({ email: z.string().min(3, "Укажите email") }))
    .mutation(async ({ input }) => {
      const email = input.email.trim().toLowerCase();
      if (!email.includes("@")) throw new Error("Укажите корректный email");
      const db = getDb();
      const found = await db.select().from(players).where(eq(players.email, email));
      if (!found.length) {
        // Не раскрываем, есть ли такой email — отвечаем одинаково
        return { ok: true };
      }
      const lines = ["Здравствуйте!", "", "Ваши страницы на Sportcv.ru:", ""];
      for (const p of found) {
        lines.push(`${p.name}: https://sportcv.ru/p/${p.slug}`);
        if (p.isDemo) {
          const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, p.id)))[0];
          if (tok) lines.push(`Ссылка для добавления видео: https://sportcv.ru/edit/${p.slug}?key=${tok.token}`);
        }
        lines.push("");
      }
      lines.push("Ссылку для добавления видео сохраните — по ней вы сможете сами добавлять матчи и нарезки.", "", "Команда Sportcv.ru");
      await sendMail(email, "Ваши ссылки Sportcv.ru", lines.join("\n"));
      return { ok: true };
    }),

  // Admin: конвертировать демо в платную (или наоборот)
  setDemo: publicQuery
    .input(z.object({ token: z.string(), playerId: z.number(), isDemo: z.boolean() }))
    .mutation(async ({ input }) => {
      if (input.token !== ADMIN_TOKEN) throw new Error("Неверный токен администратора");
      const db = getDb();
      await db.update(players).set({ isDemo: input.isDemo }).where(eq(players.id, input.playerId));
      return { ok: true };
    }),
});
