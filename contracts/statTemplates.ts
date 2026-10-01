// Шаблоны статистики по спорту и амплуа.
// Используются при создании ребёнка и как подсказка в админке.

export interface StatTemplate {
  label: string;
}

export const SPORTS: { id: string; label: string; enabled: boolean }[] = [
  { id: "hockey", label: "Хоккей", enabled: true },
  { id: "football", label: "Футбол", enabled: true },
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
  "football:field": [
    "Игры",
    "Голы",
    "Передачи",
    "Жёлтые карточки",
    "Красные карточки",
  ],
  "football:goalie": [
    "Игры",
    "Пропущено голов",
    "Сейвы",
    "Сухие матчи",
  ],
};

// Расчётные показатели — вводить вручную нельзя, считаются автоматически:
// - Хоккей, вратарь: все 4 пересчитываются из поматчевой статистики видео сезона.
// - Хоккей, полевой: "Игры", "Голы", "Передачи" из поматчевой статистики, "Очки" = Голы + Передачи.
// - Футбол, полевой: "Игры", "Голы", "Передачи" из поматчевой статистики; карточки — вручную.
// - Футбол, вратарь: все 4 из поматчевой статистики (сейвы = удары − голы, сухие = матчи без пропущенных).
export const AUTO_STATS: Record<string, string[]> = {
  "hockey:goalie": ["Игры", "% отраженных", "% времени на площадке", "Минут на площадке"],
  "hockey:field": ["Игры", "Голы", "Передачи", "Очки"],
  "football:field": ["Игры", "Голы", "Передачи"],
  "football:goalie": ["Игры", "Пропущено голов", "Сейвы", "Сухие матчи"],
};

export function autoStats(sport: string, positionType: string): string[] {
  return AUTO_STATS[`${sport}:${positionType}`] ?? [];
}

// Подписи полей поматчевой статистики (админка и семейный кабинет).
// Возвращает пары [поле видео, подпись]: полевой — голы/передачи, вратарь — удары/пропущено/минуты.
export function matchStatLabels(sport: string, positionType: string): [string, string][] {
  if (positionType === "goalie") {
    return [
      ["matchShots", sport === "football" ? "Удары в створ" : "Броски в створ"],
      ["matchGoals", "Пропущено голов"],
      ["matchMinutes", "Минуты на поле"],
    ];
  }
  return [
    ["matchShots", "Голы"],
    ["matchGoals", "Передачи"],
  ];
}

export function statTemplate(sport: string, positionType: string): string[] {
  return STAT_TEMPLATES[`${sport}:${positionType}`] ?? STAT_TEMPLATES["hockey:field"];
}

export function defaultPositionLabel(positionType: string, sport: string = "hockey"): string {
  if (positionType === "goalie") return "Вратарь";
  return sport === "football" ? "Нападающий" : "Нападающий";
}
