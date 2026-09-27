// Автоматические письма воронки и ежедневный дайджест для владельца.
// Запускается по расписанию из boot.ts (каждый час), идемпотентно: факты отправки
// фиксируются в таблице sent_mails, повторных писем нет.

import { and, eq, gte, sql } from "drizzle-orm";
import { getDb } from "./queries/connection";
import { players, playerTokens, seasons, sentMails, videos } from "@db/schema";
import { sendMail } from "./lib/mail";

const NOTIFY = process.env.NOTIFY_EMAIL || "ask@sportcv.ru";
const DAY = 24 * 60 * 60 * 1000;

function daysOld(d: Date) {
  return (Date.now() - d.getTime()) / DAY;
}

async function alreadySent(playerId: number, kind: string) {
  const db = getDb();
  const rows = await db
    .select({ id: sentMails.id })
    .from(sentMails)
    .where(and(eq(sentMails.playerId, playerId), eq(sentMails.kind, kind)));
  return rows.length > 0;
}

async function markSent(playerId: number, kind: string) {
  const db = getDb();
  await db.insert(sentMails).values({ playerId, kind });
}

async function familyEditUrl(playerId: number, slug: string) {
  const db = getDb();
  const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, playerId)))[0];
  return tok ? `https://sportcv.ru/edit/${slug}?key=${tok.token}` : null;
}

// Приветственное письмо семье сразу после создания демо
export async function sendDemoWelcome(playerId: number) {
  if (await alreadySent(playerId, "demo_welcome")) return false;
  const db = getDb();
  const p = (await db.select().from(players).where(eq(players.id, playerId)))[0];
  if (!p || !p.isDemo || !p.email || !p.email.includes("@")) return false;
  const editUrl = await familyEditUrl(p.id, p.slug);
  const lines = [
    "Здравствуйте!",
    "",
    `Пробная страница игрока ${p.name} готова и уже работает:`,
    `https://sportcv.ru/p/${p.slug}`,
    "",
  ];
  if (editUrl) {
    lines.push(
      "Ваша личная ссылка для добавления видео (сохраните её):",
      editUrl,
      "По ней вы можете сами добавлять новые матчи и нарезки — видео сразу появится на странице.",
      "",
    );
  }
  lines.push(
    "Пробная версия работает 60 дней, бесплатно. Потом страница встанет на паузу — все данные сохранятся и вернутся при переходе на полную версию.",
    "",
    "В полной версии — статистика сезона и каждого матча, таймкоды лучших моментов, разбор игры ИИ, QR-код для клюшки и раздевалки: 4 950 ₽ за создание + 990 ₽/мес поддержки. Просто ответьте на это письмо или напишите на ask@sportcv.ru.",
    "",
    "Команда Sportcv.ru",
  );
  const ok = await sendMail(p.email, `Страница игрока ${p.name} готова — Sportcv.ru`, lines.join("\n"));
  if (ok) await markSent(playerId, "demo_welcome");
  return ok;
}

// Дожимные письма: день 3 и день 25 после создания демо
async function runNudges() {
  const db = getDb();
  const demoPlayers = await db.select().from(players).where(eq(players.isDemo, true));
  let sent = 0;
  for (const p of demoPlayers) {
    if (!p.email || !p.email.includes("@")) continue;
    const age = daysOld(p.createdAt);

    if (age >= 3 && !(await alreadySent(p.id, "demo_d3"))) {
      const ok = await sendMail(
        p.email,
        `Как страница ${p.name}? — Sportcv.ru`,
        [
          "Здравствуйте!",
          "",
          `Три дня назад вы создали пробную страницу игрока ${p.name}: https://sportcv.ru/p/${p.slug}`,
          "",
          "Посмотрите, как она выглядит с телефона — так её увидят тренеры и селекционеры. Если что-то хочется поправить (фото, клуб, видео) — просто ответьте на это письмо.",
          "",
          "А в полной версии мы добавим статистику сезона, таймкоды лучших моментов и разбор игры ИИ после каждого матча. Создание — 4 950 ₽, поддержка — 990 ₽/мес.",
          "",
          "Команда Sportcv.ru",
        ].join("\n"),
      );
      if (ok) { await markSent(p.id, "demo_d3"); sent++; }
    }

    if (age >= 55 && !(await alreadySent(p.id, "demo_d25"))) {
      const ok = await sendMail(
        p.email,
        "До конца бесплатного периода — 5 дней — Sportcv.ru",
        [
          "Здравствуйте!",
          "",
          `Через 5 дней бесплатный период страницы ${p.name} завершится, и страница встанет на паузу: https://sportcv.ru/p/${p.slug}`,
          "",
          "Ничего не пропадёт: все видео и данные сохранятся. Переход на полную версию (статистика сезона и матчей, таймкоды, разбор ИИ, QR-код) снова откроет страницу: 4 950 ₽ + 990 ₽/мес поддержки. Ответьте на это письмо — мы всё сделаем сами, введённые данные уже на месте.",
          "",
          "Команда Sportcv.ru",
        ].join("\n"),
      );
      if (ok) { await markSent(p.id, "demo_d25"); sent++; }
    }
  }
  return sent;
}

// Ежедневный дайджест владельцу: новые демо, истекающие, видео от семей
async function runDigest() {
  const db = getDb();
  const today = new Date().toISOString().slice(0, 10);
  const digestKind = `digest_${today}`;
  if (await alreadySent(0, digestKind)) return false;

  const since = new Date(Date.now() - DAY);
  const newDemo = await db
    .select()
    .from(players)
    .where(and(eq(players.isDemo, true), gte(players.createdAt, since)));

  const demoPlayers = await db.select().from(players).where(eq(players.isDemo, true));
  const expiring = demoPlayers.filter((p) => {
    const age = daysOld(p.createdAt);
    return age >= 55 && age < 60;
  });

  const familyVideos = await db
    .select({ title: videos.title, player: players.name })
    .from(videos)
    .innerJoin(seasons, eq(videos.seasonId, seasons.id))
    .innerJoin(players, eq(seasons.playerId, players.id))
    .where(eq(videos.sub, "добавлено игроком"));

  const activeDemo = demoPlayers.filter((p) => daysOld(p.createdAt) < 60);

  const paidPlayers = await db.select().from(players).where(eq(players.isDemo, false));

  const lines: string[] = [`Сводка Sportcv за ${today}`, ""];
  lines.push(`Новых демо-страниц за сутки: ${newDemo.length}`);
  for (const p of newDemo) lines.push(`  + ${p.name} — https://sportcv.ru/p/${p.slug}${p.email ? ` (${p.email})` : ""}`);
  lines.push("");
  lines.push(`Активных демо сейчас: ${activeDemo.length}`);
  for (const p of activeDemo) {
    const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, p.id)))[0];
    lines.push(`  · ${p.name} — https://sportcv.ru/p/${p.slug}${p.email ? ` (${p.email})` : " (email не указан)"}${tok ? ` — ссылка для видео: https://sportcv.ru/edit/${p.slug}?key=${tok.token}` : ""}`);
  }
  if (expiring.length) {
    lines.push("", `Бесплатный период заканчивается в ближайшие 5 дней (${expiring.length}) — стоит написать лично:`);
    for (const p of expiring) {
      const left = Math.max(0, Math.ceil(60 - daysOld(p.createdAt)));
      lines.push(`  ! ${p.name} — осталось ${left} дн. — https://sportcv.ru/p/${p.slug}${p.email ? ` (${p.email})` : ""}`);
    }
  }
  lines.push("", `Платных страниц сейчас: ${paidPlayers.length}`);
  for (const p of paidPlayers) {
    const tok = (await db.select().from(playerTokens).where(eq(playerTokens.playerId, p.id)))[0];
    lines.push(`  · ${p.name} — https://sportcv.ru/p/${p.slug}${p.email ? ` (${p.email})` : " (email не указан)"}${tok ? ` — ссылка семьи: https://sportcv.ru/edit/${p.slug}?key=${tok.token}` : ""}`);
  }
  if (familyVideos.length) {
    lines.push("", `Видео, добавленные семьями (всего: ${familyVideos.length}) — ждут таймкоды и разбор:`);
    for (const v of familyVideos) lines.push(`  • ${v.player}: ${v.title}`);
  }
  const { clipRequests } = await import("@db/schema");
  const pendingClips = await db
    .select({ id: clipRequests.id, comment: clipRequests.comment, player: players.name, match: videos.title, createdAt: clipRequests.createdAt })
    .from(clipRequests)
    .innerJoin(players, eq(clipRequests.playerId, players.id))
    .innerJoin(videos, eq(clipRequests.videoId, videos.id))
    .where(eq(clipRequests.status, "new"));
  if (pendingClips.length) {
    lines.push("", `Заявки на нарезку лучших моментов (${pendingClips.length}):`);
    for (const r of pendingClips) lines.push(`  • ${r.player}: «${r.match}»${r.comment ? ` — ${r.comment}` : ""}`);
  }
  lines.push("", "Админка: https://sportcv.ru/admin");

  const ok = await sendMail(NOTIFY, `Sportcv: сводка за ${today}`, lines.join("\n"));
  if (ok) await markSent(0, digestKind);
  return ok;
}

let lastRun = 0;

// Вызывается из boot.ts; сам решает, что пора делать (не чаще раза в час)
export async function runAutomation(force = false) {
  const now = Date.now();
  if (!force && now - lastRun < 60 * 60 * 1000) return { skipped: true };
  lastRun = now;
  try {
    const nudges = await runNudges();
    const digest = await runDigest();
    return { nudges, digest };
  } catch (e) {
    console.error("[automation:error]", e);
    return { error: String(e) };
  }
}
