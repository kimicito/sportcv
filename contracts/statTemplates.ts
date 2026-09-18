// Шаблоны статистики по спорту и амплуа.
// Используются при создании ребёнка и как подсказка в админке.

export interface StatTemplate {
  label: string;
}

export const SPORTS: { id: string; label: string; enabled: boolean }[] = [
  { id: "hockey", label: "Хоккей", enabled: true },
  { id: "football", label: "Футбол (скоро)", enabled: false },
  { id: "basketball", label: "Баскетбол (скоро)", enabled: false },
];

export const POSITION_TYPES: { id: string; label: string }[] = [
  { id: "field", label: "Полевой игрок" },
  { id: "goalie", label: "Вратарь" },
];

export const STAT_TEMPLATES: Record<string, string[]> = {
  "hockey:goalie": [
    "Игры",
    "% отраженных",
    "Минут на площадке",
    "% времени на площадке",
  ],
  "hockey:field": [
    "Игры",
    "Голы",
    "Передачи",
    "Очки",
  ],
};

// Расчётные показатели — вводить вручную нельзя, считаются автоматически:
// - Вратарь: все 4 (Игры, % отраженных, % времени на площадке, Минут на площадке)
//   пересчитываются из поматчевой статистики видео сезона (броски, голы, % времени).
// - Полевой: "Очки" = Голы + Передачи при сохранении сезона.
export const AUTO_STATS: Record<string, string[]> = {
  "hockey:goalie": ["Игры", "% отраженных", "% времени на площадке", "Минут на площадке"],
  "hockey:field": ["Очки"],
};

export function statTemplate(sport: string, positionType: string): string[] {
  return STAT_TEMPLATES[`${sport}:${positionType}`] ?? STAT_TEMPLATES["hockey:field"];
}

export function defaultPositionLabel(positionType: string): string {
  return positionType === "goalie" ? "Вратарь" : "Нападающий";
}
