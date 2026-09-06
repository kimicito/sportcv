export const player = {
  name: 'Максим Орлов',
  number: 17,
  position: 'Нападающий',
  club: 'ХК «Ледокол»',
  team: 'Команда 2014 г.р.',
  season: 'Сезон 2025/26',
  born: '12 марта 2014',
  age: '11 лет',
  height: '152 см',
  weight: '41 кг',
  grip: 'Левый хват',
  coach: 'Сергей Петрович Волков',
  city: 'Москва',
  motto: 'Хоккей — это скорость, смелость и команда',
};

export const stats = [
  { label: 'Игры', value: 24 },
  { label: 'Голы', value: 18 },
  { label: 'Передачи', value: 15 },
  { label: 'Очки', value: 33 },
  { label: 'Победы команды', value: 19 },
  { label: 'Хет-трики', value: 3 },
];

export const achievements = [
  {
    year: '2026',
    title: 'Лучший бомбардир Детской лиги',
    text: '33 очка в 24 матчах регулярного сезона',
  },
  {
    year: '2026',
    title: 'Серебряный призёр турнира «Eurasia Cup»',
    text: 'Финал турнира, 5 голов в плей-офф',
  },
  {
    year: '2025',
    title: 'Чемпион городского первенства U11',
    text: 'Победа в финале 4:2, голевая передача в решающем матче',
  },
  {
    year: '2025',
    title: 'Приз «За волю к победе»',
    text: 'Награда тренерского штаба по итогам сезона 2024/25',
  },
  {
    year: '2024',
    title: 'Первый хет-трик',
    text: 'Три гола в одном матче против ХК «Сокол»',
  },
];

export interface VideoItem {
  id: string;
  youtube: string;
  title: string;
  date: string;
  tag: string;
  note?: string;
}

export const broadcasts: VideoItem[] = [
  {
    id: 'b1',
    youtube: 'mE4sLMkSO-c',
    title: 'ШРС-U13 — Юность-U13',
    date: '25 марта 2026',
    tag: 'Детская лига',
    note: 'Гол во втором периоде',
  },
  {
    id: 'b2',
    youtube: 'yxtzKfzBw78',
    title: 'Химик U12-2 — Бобруйск U11',
    date: '15 марта 2026',
    tag: 'Детская лига',
    note: 'Две результативные передачи',
  },
  {
    id: 'b3',
    youtube: '6e-d8h9A5n8',
    title: 'Витебск U13 — Гомель U12',
    date: '15 февраля 2026',
    tag: 'Детская лига',
    note: 'Победный гол в большинстве',
  },
  {
    id: 'b4',
    youtube: 'h6_4-00B8cw',
    title: 'Брест 2009 — Юность 2009',
    date: '7 ноября 2024',
    tag: 'Юношеская лига',
  },
];

export const highlights: VideoItem[] = [
  {
    id: 'h1',
    youtube: '8q3_pK8S1N0',
    title: 'Eurasia Cup: лучшие моменты',
    date: 'Турнир 2026',
    tag: 'Голы',
  },
  {
    id: 'h2',
    youtube: 'cvoknZMzV0M',
    title: 'Обзор матча: 2:3, гол и передача',
    date: '10 февраля 2026',
    tag: 'Хайлайты',
  },
  {
    id: 'h3',
    youtube: 'o1rlVpehx60',
    title: 'Нарезка: лучшие эпизоды февраля',
    date: '2 февраля 2026',
    tag: 'Нарезка',
  },
];
