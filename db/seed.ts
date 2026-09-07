import "dotenv/config";
import { getDb } from "../api/queries/connection";
import { players, seasons, stats, videos, videoTimestamps } from "./schema";

async function main() {
  const db = getDb();

  const existing = await db.query.players.findFirst();
  if (existing) {
    console.log("Already seeded, player id:", existing.id);
    return;
  }

  const [{ id: playerId }] = await db.insert(players).values({
    slug: "daniel-a",
    name: "ДАНИЭЛ А.",
    sport: "hockey",
    number: 1,
    position: "Вратарь",
    positionType: "goalie",
    club: "ХК «Центр»",
    team: "Команда 2013 г.р.",
    born: "30.04.2013",
    grip: "Левый",
    year: "2013",
    motto: "Хоккей — это скорость, смелость и команда",
    email: "mtracorp@gmail.com",
  }).$returningId();

  // Current season
  const [{ id: s1 }] = await db.insert(seasons).values({
    playerId, label: "2025/26",
    updated: "Обновлено 7 сентября 2026 · после матча с ХК «Орбита»",
    sortOrder: 0,
  }).$returningId();

  const s1Stats = [
    ["Игры", 24], ["Броски в створ", 312], ["Пропущено шайб", 28],
    ["% надёжности", 91], ["% времени на площадке", 87], ["Минут на площадке", 1045],
  ] as const;
  for (let i = 0; i < s1Stats.length; i++) {
    await db.insert(stats).values({ seasonId: s1, label: s1Stats[i][0], value: s1Stats[i][1], sortOrder: i });
  }

  const [{ id: v1 }] = await db.insert(videos).values({
    seasonId: s1, provider: "vk", externalId: "-226727605_456240472",
    tag: "Прямая трансляция", title: "Трансляция матча (ВК Видео)",
    sub: "6 сентября 2026 · смотреть на сайте", isHighlight: false, sortOrder: 0,
  }).$returningId();
  void v1;

  const [{ id: v2 }] = await db.insert(videos).values({
    seasonId: s1, provider: "vk", externalId: "-226884990_456252388",
    tag: "Запись матча", title: "3 Медведя — Орбита: видео матча",
    sub: "6 сентября 2026 · смотреть на сайте", isHighlight: false, sortOrder: 1,
  }).$returningId();

  await db.insert(videoTimestamps).values({ videoId: v2, seconds: 1420, label: "23:40 Сейв ловушкой (пример таймкода)", sortOrder: 0 });
  await db.insert(videoTimestamps).values({ videoId: v2, seconds: 2500, label: "41:40 Отражённый буллит (пример)", sortOrder: 1 });

  // Previous season (growth example)
  const [{ id: s2 }] = await db.insert(seasons).values({
    playerId, label: "2024/25", updated: "Сезон завершён · апрель 2026", sortOrder: 1,
  }).$returningId();

  const s2Stats = [
    ["Игры", 19], ["Броски в створ", 241], ["Пропущено шайб", 31],
    ["% надёжности", 87], ["% времени на площадке", 72], ["Минут на площадке", 798],
  ] as const;
  for (let i = 0; i < s2Stats.length; i++) {
    await db.insert(stats).values({ seasonId: s2, label: s2Stats[i][0], value: s2Stats[i][1], sortOrder: i });
  }

  console.log("Seeded OK. player id:", playerId);
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
