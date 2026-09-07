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
    "Броски в створ",
    "Пропущено шайб",
    "% надёжности",
    "% времени на площадке",
    "Минут на площадке",
  ],
  "hockey:field": [
    "Игры",
    "Голы",
    "Передачи",
    "Очки",
    "Штрафные минуты",
    "Плюс/минус",
  ],
};

export function statTemplate(sport: string, positionType: string): string[] {
  return STAT_TEMPLATES[`${sport}:${positionType}`] ?? STAT_TEMPLATES["hockey:field"];
}

export function defaultPositionLabel(positionType: string): string {
  return positionType === "goalie" ? "Вратарь" : "Нападающий";
}
