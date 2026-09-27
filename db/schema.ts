import { mysqlTable, serial, varchar, text, int, bigint, timestamp, boolean } from "drizzle-orm/mysql-core";

export const players = mysqlTable("players", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 100 }).notNull().default("").unique(), // sportcv.ru/p/{slug}
  name: varchar("name", { length: 255 }).notNull(),
  sport: varchar("sport", { length: 50 }).notNull().default("hockey"), // hockey, потом football...
  number: int("number").notNull().default(1),
  position: varchar("position", { length: 100 }).notNull().default("Вратарь"),
  positionType: varchar("positionType", { length: 20 }).notNull().default("goalie"), // goalie | field
  club: varchar("club", { length: 255 }).notNull().default(""),
  team: varchar("team", { length: 255 }).notNull().default(""),
  born: varchar("born", { length: 50 }).notNull().default(""),
  grip: varchar("grip", { length: 50 }).notNull().default(""),
  year: varchar("year", { length: 20 }).notNull().default(""),
  motto: varchar("motto", { length: 255 }).notNull().default(""),
  email: varchar("email", { length: 320 }).notNull().default(""),
  photoUrl: varchar("photoUrl", { length: 500 }).notNull().default(""),
  cloudLinks: text("cloudLinks"),
  championship: varchar("championship", { length: 255 }).notNull().default(""),
  isDemo: boolean("isDemo").notNull().default(false), // пробная (бесплатная демо) страница
  noIndex: boolean("noIndex").notNull().default(false), // семья попросила скрыть страницу из поиска
  createdAt: timestamp("createdAt").defaultNow().notNull(), // для 30-дневного срока демо
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export const seasons = mysqlTable("seasons", {
  id: serial("id").primaryKey(),
  playerId: bigint("playerId", { mode: "number", unsigned: true }).notNull(),
  label: varchar("label", { length: 20 }).notNull(), // "2025/26"
  updated: varchar("updated", { length: 255 }).notNull().default(""),
  sortOrder: int("sortOrder").notNull().default(0),
});

export const stats = mysqlTable("stats", {
  id: serial("id").primaryKey(),
  seasonId: bigint("seasonId", { mode: "number", unsigned: true }).notNull(),
  label: varchar("label", { length: 100 }).notNull(),
  value: int("value").notNull().default(0),
  sortOrder: int("sortOrder").notNull().default(0),
});

export const videos = mysqlTable("videos", {
  id: serial("id").primaryKey(),
  seasonId: bigint("seasonId", { mode: "number", unsigned: true }).notNull(),
  provider: varchar("provider", { length: 10 }).notNull().default("vk"), // vk | yt
  externalId: varchar("externalId", { length: 100 }).notNull(), // "-226884990_456252388" or yt id
  tag: varchar("tag", { length: 100 }).notNull().default(""),
  title: varchar("title", { length: 255 }).notNull(),
  sub: varchar("sub", { length: 255 }).notNull().default(""),
  isHighlight: boolean("isHighlight").notNull().default(false),
  clipUrl: varchar("clipUrl", { length: 512 }), // нарезка лучших моментов: mp4 на нашем сервере
  summary: text("summary"), // ИИ-разбор матча, вставляется из админки
  matchShots: int("matchShots"), // статистика матча: броски в створ
  matchGoals: int("matchGoals"), // пропущенные голы
  matchSavePct: int("matchSavePct"), // % отражённых (считается автоматически)
  matchTimePct: int("matchTimePct"), // % времени на поле (считается автоматически)
  matchMinutes: int("matchMinutes"), // минуты на поле (абсолютное значение, вводится вручную)
  sortOrder: int("sortOrder").notNull().default(0),
});

export const videoTimestamps = mysqlTable("video_timestamps", {
  id: serial("id").primaryKey(),
  videoId: bigint("videoId", { mode: "number", unsigned: true }).notNull(),
  seconds: int("seconds").notNull(),
  label: varchar("label", { length: 255 }).notNull(),
  sortOrder: int("sortOrder").notNull().default(0),
});

export const achievements = mysqlTable("achievements", {
  id: serial("id").primaryKey(),
  playerId: bigint("playerId", { mode: "number", unsigned: true }).notNull(),
  seasonId: bigint("seasonId", { mode: "number", unsigned: true }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  detail: varchar("detail", { length: 255 }).notNull().default(""),
  sortOrder: int("sortOrder").notNull().default(0),
});

export const photos = mysqlTable("photos", {
  id: serial("id").primaryKey(),
  playerId: bigint("playerId", { mode: "number", unsigned: true }).notNull(),
  seasonId: bigint("seasonId", { mode: "number", unsigned: true }).notNull(),
  url: varchar("url", { length: 500 }).notNull(),
  caption: varchar("caption", { length: 255 }).notNull().default(""),
  sortOrder: int("sortOrder").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const clips = mysqlTable("clips", {
  id: serial("id").primaryKey(),
  videoId: bigint("videoId", { mode: "number", unsigned: true }).notNull(), // матч, из которого вырезано
  seasonId: bigint("seasonId", { mode: "number", unsigned: true }).notNull(),
  playerId: bigint("playerId", { mode: "number", unsigned: true }).notNull(),
  title: varchar("title", { length: 255 }).notNull().default(""), // подпись нарезки (обычно название матча)
  clipUrl: varchar("clipUrl", { length: 512 }).notNull(), // mp4 на нашем сервере
  sortOrder: int("sortOrder").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const clipRequests = mysqlTable("clip_requests", {
  id: serial("id").primaryKey(),
  playerId: bigint("playerId", { mode: "number", unsigned: true }).notNull(),
  videoId: bigint("videoId", { mode: "number", unsigned: true }).notNull(),
  comment: text("comment").notNull().default(""), // пожелания семьи: таймкоды, моменты
  status: varchar("status", { length: 20 }).notNull().default("new"), // new | done
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const playerTokens = mysqlTable("player_tokens", {
  id: serial("id").primaryKey(),
  playerId: bigint("playerId", { mode: "number", unsigned: true }).notNull().unique(),
  token: varchar("token", { length: 64 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const sentMails = mysqlTable("sent_mails", {
  id: serial("id").primaryKey(),
  playerId: bigint("playerId", { mode: "number", unsigned: true }).notNull(),
  kind: varchar("kind", { length: 20 }).notNull(), // demo_welcome | demo_d3 | demo_d25 | digest
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const intakeRequests = mysqlTable("intake_requests", {
  id: serial("id").primaryKey(),
  payload: text("payload").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SentMail = typeof sentMails.$inferSelect;
export type Player = typeof players.$inferSelect;
export type Season = typeof seasons.$inferSelect;
export type Stat = typeof stats.$inferSelect;
export type Video = typeof videos.$inferSelect;
export type VideoTimestamp = typeof videoTimestamps.$inferSelect;
export type Photo = typeof photos.$inferSelect;
export type Achievement = typeof achievements.$inferSelect;
export type Clip = typeof clips.$inferSelect;
export type ClipRequest = typeof clipRequests.$inferSelect;
