import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router';
import '../portfolio.css';
import heroImg from '../assets/hero.jpg';
import heroFieldImg from '../assets/hero-field.jpg';
import heroFootballImg from '../assets/hero-football.jpg';
import heroFootballGoalieImg from '../assets/hero-football-goalie.jpg';
import playerImg from '../assets/player.jpg';
import { trpc } from '@/providers/trpc';

/* ===== types ===== */
interface Timestamp { seconds: number; label: string; }
interface Video { id: string; vk?: string; yt?: string; clipUrl?: string | null; tag: string; title: string; sub: string; summary?: string; matchShots?: number | null; matchGoals?: number | null; matchSavePct?: number | null; matchTimePct?: number | null; times?: Timestamp[]; }
interface Stat { value: number; label: string; }
interface Photo { id: string; url: string; caption: string; }
interface CloudLink { label: string; url: string; }
interface Achievement { id: string; title: string; detail: string; }
interface Season { id: string; label: string; updated: string; stats: Stat[]; videos: Video[]; photos?: Photo[]; achievements?: Achievement[]; clips?: { id: string; clipUrl: string; title: string }[]; }
interface Player { name: string; number: number; position: string; club: string; team: string; born: string; grip: string; year: string; motto: string; email: string; photoUrl?: string; cloudLinks?: CloudLink[]; championship?: string; positionType?: 'goalie' | 'field'; sport?: string; isDemo?: boolean; }

const fallbackPlayer: Player = {
  name: 'ДАНИЭЛ А.', number: 1, position: 'Вратарь',
  club: 'ХК «Центр»', team: 'Команда 2013 г.р.',
  motto: 'Хоккей — это скорость, смелость и команда',
  born: '30.04.2013', grip: 'Левый', year: '2013',
  email: 'mtracorp@gmail.com',
};

const fallbackSeasons: Season[] = [
  {
    id: 's1', label: '2026/27',
    updated: 'Обновлено 7 сентября 2026 · после матча с ХК «Орбита»',
    stats: [
      { value: 24, label: 'Игры' }, { value: 312, label: 'Броски в створ' },
      { value: 28, label: 'Пропущено шайб' }, { value: 91, label: '% отраженных' },
      { value: 87, label: '% времени на площадке' }, { value: 1045, label: 'Минут на площадке' },
    ],
    videos: [
      {
        id: 'v1', vk: '-226727605_456240472', tag: 'Запись матча · разбор ИИ', title: 'Центр — Созвездие: видео матча', sub: 'смотреть на сайте · эпизоды с Даниэлом',
        summary: 'Сыгранный матч против «Созвездия»: Даниэл отразил ключевые броски во втором периоде и удержал команду в игре до концовки. По трансляции отобрано 15 эпизодов с участием вратаря — от первого сейва на 13-й минуте до ключевого спасения против Павлова в концовке. Особенно показательны два сейва подряд на 49-й минуте и игра на выходе.',
        times: [
          { seconds: 658, label: '10:58 · Представление состава' },
          { seconds: 779, label: '12:59 · Сейв после кистевого броска' },
          { seconds: 1037, label: '17:17 · Работа вратаря в начале атаки соперника' },
          { seconds: 1243, label: '20:43 · Бросок в ближнюю девятку — под контролем' },
          { seconds: 1447, label: '24:07 · Реакция на бросок Шурыгина' },
          { seconds: 1484, label: '24:44 · Сейв после прохода Исаева' },
          { seconds: 1677, label: '27:57 · Отскок → гол «Созвездия» 1:1' },
          { seconds: 2091, label: '34:51 · Ближний угол — шайба за вратарём' },
          { seconds: 2179, label: '36:19 · Два сумасшедших момента у Герасимова' },
          { seconds: 2941, label: '49:01 · Два сейва подряд в атаке Павлова' },
          { seconds: 3008, label: '50:08 · Наброс Юзеева — в игре' },
          { seconds: 3365, label: '56:05 · Бросок по воротам в меньшинстве' },
          { seconds: 5277, label: '1:27:57 · Момент Эгонина — ближний угол' },
          { seconds: 5336, label: '1:28:56 · Отбил шайбу перед собой' },
          { seconds: 5414, label: '1:30:14 · Ключевой сейв против Павлова (не дал 4:2)' },
        ],
      },
      {
        id: 'v2', vk: '-226884990_456252388', tag: 'Запись матча', title: '3 Медведя — Орбита: видео матча', sub: '6 сентября 2026 · смотреть на сайте',
        times: [
          { seconds: 1420, label: '23:40 Сейв ловушкой (пример таймкода)' },
          { seconds: 2500, label: '41:40 Отражённый буллит (пример)' },
        ],
      },
    ],
  },
  {
    id: 's2', label: '2025/26', updated: 'Сезон завершён · апрель 2026',
    stats: [
      { value: 19, label: 'Игры' }, { value: 241, label: 'Броски в створ' },
      { value: 31, label: 'Пропущено шайб' }, { value: 87, label: '% отраженных' },
      { value: 72, label: '% времени на площадке' }, { value: 798, label: 'Минут на площадке' },
    ],
    videos: [],
  },
];

/* ===== small helpers ===== */
function useReveal(dep: unknown) {
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('visible')),
      { threshold: 0.12 }
    );
    const scan = () => {
      document.querySelectorAll('.reveal:not(.visible)').forEach((el) => {
        io.observe(el);
        // if already in viewport (data loaded after observer setup), reveal immediately
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('visible');
      });
    };
    scan();
    // рескан после отрисовки/смены сезона — новые .reveal-узлы могли появиться позже
    const t1 = setTimeout(scan, 150);
    const t2 = setTimeout(scan, 600);
    return () => { io.disconnect(); clearTimeout(t1); clearTimeout(t2); };
  }, [dep]);
}

// Дата рождения хранится в ISO (2013-04-30); показываем как 30.04.2013. Старые текстовые значения — как есть.
function formatBorn(born: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(born.trim());
  return m ? `${m[3]}.${m[2]}.${m[1]}` : born;
}

function Counter({ value }: { value: number }) {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min((t - t0) / 1400, 1);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    const t0 = performance.now();
    const io = new IntersectionObserver(
      (es) => { if (es[0].isIntersecting) { io.disconnect(); raf = requestAnimationFrame(tick); } },
      { threshold: 0.4 }
    );
    if (ref.current) io.observe(ref.current);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value]);
  return <span ref={ref}>{n}</span>;
}

/* ===== video card ===== */
function VideoCard({ v, sport, positionType }: { v: Video; sport?: string; positionType?: string }) {
  const [playing, setPlaying] = useState<null | { t?: number }>(null);
  const [showTimes, setShowTimes] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const hasTimes = (v.times?.length ?? 0) > 0;
  const hasMatchStats = v.matchShots != null || v.matchGoals != null || v.matchSavePct != null || v.matchTimePct != null;
  const summaryLong = (v.summary?.length ?? 0) > 220;
  const summaryShort = summaryLong ? v.summary!.slice(0, 220).replace(/\s\S*$/, '') + '…' : v.summary;

  const embed = () => {
    if (v.yt) return `https://www.youtube-nocookie.com/embed/${v.yt}?autoplay=1&rel=0${playing?.t ? `&start=${playing.t}` : ''}`;
    const [oid, id] = v.vk!.split('_');
    return `https://vkvideo.ru/video_ext.php?oid=${oid}&id=${id}${playing?.t ? `&t=${playing.t}` : ''}`;
  };
  const vkUrl = !v.clipUrl && v.vk ? `https://vksport.vkvideo.ru/video${v.vk}` : null;

  // Явный полноэкранный режим: включаем плеер и раскрываем на весь экран.
  // На Android/Desktop — нативный fullscreen iframe; на Safari/iOS — оверлей поверх страницы.
  const [overlayFs, setOverlayFs] = useState(false);

  const openFullscreen = async () => {
    if (!playing) setPlaying({});
    // ждём, пока iframe смонтируется
    let el: HTMLIFrameElement | null = null;
    for (let i = 0; i < 40; i++) {
      el = iframeRef.current;
      if (el) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    if (!el) return;
    const anyEl = el as HTMLIFrameElement & { webkitRequestFullscreen?: () => Promise<void> | void };
    const isSafari = /^((?!chrome|chromium|android).)*safari/i.test(navigator.userAgent);
    const canNative = !isSafari && !!(document.fullscreenEnabled && el.requestFullscreen || anyEl.webkitRequestFullscreen);
    if (canNative) {
      try {
        if (el.requestFullscreen) { await el.requestFullscreen(); return; }
        if (anyEl.webkitRequestFullscreen) { await anyEl.webkitRequestFullscreen(); return; }
      } catch { /* Safari мог отклонить — уходим в оверлей */ }
    }
    // Fallback для Safari/iOS: раскрываем видео поверх всей страницы
    setOverlayFs(true);
    document.body.style.overflow = 'hidden';
  };

  const closeOverlay = () => {
    setOverlayFs(false);
    document.body.style.overflow = '';
  };

  // Esc закрывает оверлей
  useEffect(() => {
    if (!overlayFs) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeOverlay(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlayFs]);

  return (
    <div className="video-card glass reveal">
      <div className={overlayFs ? 'vscreen vfs-open' : 'vscreen'} onClick={() => !playing && setPlaying({})}>
        {playing && v.clipUrl ? (
          <video src={v.clipUrl} controls autoPlay playsInline
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', background: '#000' }} />
        ) : playing ? (
          <>
            <iframe
              ref={iframeRef}
              style={overlayFs ? { position: 'absolute', inset: 0, width: '100%', height: '100%' } : { position: 'absolute', inset: 0, width: '100%', height: '100%' }}
              src={embed()}
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture; screen-wake-lock"
              allowFullScreen
              frameBorder={0}
              title={v.title}
            />
            {overlayFs ? (
              <button className="vfs-close" onClick={(e) => { e.stopPropagation(); closeOverlay(); }}
                aria-label="Свернуть видео">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M2 2l12 12M14 2L2 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                </svg>
                Свернуть
              </button>
            ) : (
            <button className="v-fullscreen" onClick={(e) => { e.stopPropagation(); openFullscreen(); }}
              title="На весь экран" aria-label="Развернуть видео на весь экран">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path d="M1 5V1h4M9 1h4v4M13 9v4H9M5 13H1V9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Во весь экран
            </button>
            )}
          </>
        ) : (
          <>
            <div className="vph">
              <span className="font-display vph-text">{v.clipUrl ? 'НАРЕЗКА' : v.yt ? 'YOUTUBE' : 'ВК ВИДЕО'}</span>
            </div>
            <button className="v-fullscreen" onClick={(e) => { e.stopPropagation(); openFullscreen(); }}
              title="На весь экран" aria-label="Развернуть видео на весь экран">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path d="M1 5V1h4M9 1h4v4M13 9v4H9M5 13H1V9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Во весь экран
            </button>
            {playing ? null : v.summary ? <span className="vtag">Разбор ИИ</span> : null}
            <div className="vplay"><span>
              <svg width="18" height="20" viewBox="0 0 18 20" fill="none">
                <path d="M1 1.8v16.4c0 1 1.1 1.7 2 1.1l14-8.2c.8-.5.8-1.7 0-2.2L3 .7C2.1.2 1 .8 1 1.8Z" fill="#050f22"/>
              </svg>
            </span></div>
          </>
        )}
      </div>
      <div className="vinfo">
        <div className="vtitle-row">
          <p>{v.title}</p>
          {vkUrl && (
            <a className="vk-open-below" href={vkUrl} target="_blank" rel="noopener"
               onClick={(e) => e.stopPropagation()}>VK ↗</a>
          )}
        </div>
        {v.summary && (
          <div className="ai-summary">
            <p className="ai-summary-tag">Разбор матча · ИИ</p>
            <p className="ai-summary-text">{showSummary ? v.summary : summaryShort}</p>
            {summaryLong && (
              <button className="ai-summary-more" onClick={(e) => { e.stopPropagation(); setShowSummary((s) => !s); }}>
                {showSummary ? 'Свернуть' : 'Читать дальше'}
              </button>
            )}
            {showSummary || !summaryLong ? (
              <p className="ai-summary-src">Резюме подготовлено с помощью нейросети по результатам анализа комментариев ведущего трансляции</p>
            ) : null}
          </div>
        )}
        {(hasMatchStats || hasTimes) && (
          <div className="vmatch-row">
            {hasMatchStats && (
              <button className="vtimes-toggle" onClick={(e) => { e.stopPropagation(); setShowStats((s) => !s); }}
                aria-expanded={showStats} title={showStats ? 'Скрыть статистику' : 'Показать статистику'}>
                {showStats ? '−' : '+'}<span>Статистика матча</span>
              </button>
            )}
            {hasTimes && (
              <button className="vtimes-toggle" onClick={(e) => { e.stopPropagation(); setShowTimes((s) => !s); }}
                aria-expanded={showTimes} title={showTimes ? 'Скрыть таймкоды' : 'Показать таймкоды'}>
                {showTimes ? '−' : '+'}<span>Таймкоды ({v.times!.length})</span>
              </button>
            )}
          </div>
        )}
        {hasMatchStats && showStats && (
          <div className="vmatch-stats">
            {v.matchShots != null && <span className="vmatch-stat"><b>{v.matchShots}</b>{positionType === 'field' ? 'голы' : (sport === 'football' ? 'удары в створ' : 'броски в створ')}</span>}
            {v.matchGoals != null && <span className="vmatch-stat"><b>{v.matchGoals}</b>{positionType === 'field' ? 'передачи' : 'пропущено'}</span>}
            {v.matchSavePct != null && <span className="vmatch-stat"><b>{v.matchSavePct}%</b>{sport === 'football' ? 'отбитых' : 'отражённых'}</span>}
            {v.matchTimePct != null && <span className="vmatch-stat"><b>{v.matchTimePct}%</b>времени на поле</span>}
          </div>
        )}
        {hasTimes && showTimes && (
          v.summary ? (
            <ul className="episodes">
              {v.times!.map((t) => (
                <li key={t.seconds} className="episode">
                  <b>{t.label.split(' ')[0]}</b>{t.label.substring(t.label.indexOf(' ') + 1)}
                </li>
              ))}
            </ul>
          ) : (
          <div className="times">
            {v.times!.map((t) => (
              <button key={t.seconds} className="time-chip"
                onClick={(e) => { e.stopPropagation(); setPlaying({ t: t.seconds });
                  document.getElementById(`vc-${v.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>
                <b>{t.label.split(' ')[0]}</b>{t.label.substring(t.label.indexOf(' ') + 1)}
              </button>
            ))}
          </div>
          )
        )}
      </div>
    </div>
  );
}

/* ===== page ===== */
export default function Portfolio() {
  const { slug } = useParams<{ slug: string }>();
  const query = trpc.portfolio.get.useQuery({ slug });

  const player: Player = query.data?.player
    ? (query.data.player as Player)
    : fallbackPlayer;

  const seasons: Season[] = query.data
    ? (query.data.seasons ?? []).map((s) => ({
    id: String(s.id),
    label: s.label,
    updated: s.updated,
    stats: s.stats.map((st) => ({ value: st.value, label: st.label })),
    videos: s.videos.map((v) => ({
      id: String(v.id),
      vk: v.provider === 'vk' ? v.externalId : undefined,
      yt: v.provider === 'yt' ? v.externalId : undefined,
      clipUrl: v.clipUrl ?? null,
      tag: v.tag, title: v.title, sub: v.sub,
      summary: v.summary ?? undefined,
      matchShots: v.matchShots ?? null, matchGoals: v.matchGoals ?? null,
      matchSavePct: v.matchSavePct ?? null, matchTimePct: v.matchTimePct ?? null,
      times: v.times.map((t) => ({ seconds: t.seconds, label: t.label })),
    })),
    photos: (s.photos ?? []).map((ph) => ({ id: String(ph.id), url: ph.url, caption: ph.caption })),
    achievements: (s.achievements ?? []).map((a) => ({ id: String(a.id), title: a.title, detail: a.detail })),
    clips: ((s as { clips?: { id: number; clipUrl: string; title: string }[] }).clips ?? []).map((c) => ({ id: String(c.id), clipUrl: c.clipUrl, title: c.title })),
  }))
    : fallbackSeasons;

  const [seasonId, setSeasonId] = useState<string | null>(null);
  const [userPicked, setUserPicked] = useState(false);
  const latestSeason = seasons[seasons.length - 1] ?? seasons[0];
  const activeId = (userPicked ? seasonId : null) ?? latestSeason?.id ?? '';
  const season = seasons.find((s) => s.id === activeId) ?? latestSeason;

  const seasonsWithVideo = seasons.filter((s) => (s.videos?.length ?? 0) > 0);
  const latestVideoSeason = seasonsWithVideo[seasonsWithVideo.length - 1] ?? latestSeason;
  const [videoSeasonId, setVideoSeasonId] = useState<string | null>(null);
  const [videoPicked, setVideoPicked] = useState(false);
  const videoActiveId = (videoPicked ? videoSeasonId : null) ?? latestVideoSeason?.id ?? '';
  const videoSeason = seasons.find((s) => s.id === videoActiveId) ?? latestVideoSeason;
  // Плашка «Хотите такую же?» — только на эталонной странице-примере.
  // У демо и платных страниц её нет: демо видит свой тизер, платные — уже клиенты.
  const showUpgrade = slug === 'arustamov';
  // Демо-страница: бесплатный период 60 дней, потом страница на паузе (данные сохраняются)
  const demoPaused = !!query.data?.player?.isDemo && !!query.data?.player?.createdAt &&
    (Date.now() - new Date(query.data.player.createdAt as unknown as string).getTime() > 60 * 24 * 3600 * 1000);
  const [scrolled, setScrolled] = useState(false);
  const [tvQr, setTvQr] = useState(false);
  useReveal(`${seasonId}:${videoSeasonId}:${query.data ? 1 : 0}:${query.isPending ? 0 : 1}`);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', on);
    return () => window.removeEventListener('scroll', on);
  }, []);

  // SEO: заголовок и описание страницы игрока — видны в выдаче и при пересылке ссылки
  useEffect(() => {
    if (!query.data?.player) return;
    const p = query.data.player;
    const title = `${p.name} — ${p.position}, ${p.club} | Спортивное резюме на SportCV`;
    document.title = title;
    const desc = `Спортивное резюме юного хоккеиста ${p.name} (${p.club}): видео трансляций матчей, статистика сезона, таймкоды лучших моментов и достижения.`;
    let m = document.querySelector('meta[name="description"]');
    if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'description'); document.head.appendChild(m); }
    m.setAttribute('content', desc);
    const og = (prop: string, content: string) => {
      let t = document.querySelector(`meta[property="${prop}"]`);
      if (!t) { t = document.createElement('meta'); t.setAttribute('property', prop); document.head.appendChild(t); }
      t.setAttribute('content', content);
    };
    og('og:title', title);
    og('og:description', desc);
    if (p.photoUrl) og('og:image', p.photoUrl);
  }, [query.data]);

  // Пока данные загружаются — экран загрузки (не показываем демо-данные)
  if (query.isPending) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, background: 'var(--navy)', color: 'var(--ice)' }}>
        <div className="load-spinner" aria-hidden="true" />
        <p style={{ fontSize: 15, letterSpacing: '.04em', opacity: .85 }}>Загружаем страницу игрока…</p>
      </div>
    );
  }

  // Бесплатный период завершён — страница на паузе, все данные сохранены и ждут перехода на полную версию
  if (demoPaused) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, background: 'var(--navy)', color: 'var(--ice)', textAlign: 'center', padding: 24 }}>
        <p className="font-display" style={{ fontSize: 28 }}>Страница <span style={{ color: 'var(--bright)' }}>на паузе</span></p>
        <p style={{ fontSize: 15, opacity: .85, maxWidth: 460 }}>Бесплатный период завершился, но ничего не удалено: все видео и данные сохранены. Переход на полную версию откроет страницу снова — и добавит статистику сезона и каждого матча, таймкоды лучших моментов, разбор ИИ и QR-код. Создание — 4 950 ₽, сопровождение — 990 ₽/мес.</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
          <a className="btn btn-solid" href="mailto:ask@sportcv.ru?subject=%D0%9F%D0%B5%D1%80%D0%B5%D0%B2%D0%B5%D1%81%D1%82%D0%B8%20%D1%81%D1%82%D1%80%D0%B0%D0%BD%D0%B8%D1%86%D1%83%20%D0%BD%D0%B0%20%D0%BF%D0%BE%D0%BB%D0%BD%D1%83%D1%8E%20%D0%B2%D0%B5%D1%80%D1%81%D0%B8%D1%8E">Перейти на полную версию</a>
          <a className="btn btn-ghost" href="/p/arustamov">Смотреть пример</a>
        </div>
      </div>
    );
  }

  // Ошибка загрузки или игрок не найден — честное сообщение вместо демо-данных
  if (query.isError || !query.data?.player) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, background: 'var(--navy)', color: 'var(--ice)', textAlign: 'center', padding: 24 }}>
        <p className="font-display" style={{ fontSize: 28 }}><span style={{ color: 'var(--bright)' }}>#</span>Страница недоступна</p>
        <p style={{ fontSize: 15, opacity: .8, maxWidth: 420 }}>Не удалось загрузить данные игрока. Проверьте ссылку или попробуйте обновить страницу.</p>
        <a className="btn btn-ghost" href="/" style={{ marginTop: 8 }}>На главную Sportcv.ru</a>
      </div>
    );
  }

  const share = async () => {
    const data = { title: document.title, text: 'Портфолио юного хоккеиста — все матчи, статистика и лучшие моменты в одном месте', url: location.href.split('#')[0] };
    if (navigator.share) { try { await navigator.share(data); } catch { /* noop */ } }
    else { try { await navigator.clipboard.writeText(data.url); alert('Ссылка скопирована!'); } catch { prompt('Скопируйте ссылку:', data.url); } }
  };

  return (
    <div>
      {/* nav */}
      <header className={scrolled ? 'scrolled' : ''}>        <div className="wrap">
          <a className="logo" href="#top"><span>#</span>{player.number} {player.name}</a>
          <nav>
            <a href="#player">Игрок</a>
            <a href="#stats">Статистика</a>
            <a href="#broadcasts">Трансляции</a>
            {!player.isDemo && <a href="#clips">Нарезки</a>}
            <a href="#tvqr" onClick={(e) => { e.preventDefault(); setTvQr(true); }}>На ТВ</a>
            <a href="/" className="nav-home" title="SportCV — портфолио юных хоккеистов">SportCV</a>
          </nav>
        </div>
      </header>

      {/* hero */}
      <section className="hero" id="top">
        <img className="hero-bg" src={player.sport === 'football' ? (player.positionType === 'field' ? heroFootballImg : heroFootballGoalieImg) : (player.positionType === 'field' ? heroFieldImg : heroImg)} alt={player.positionType === 'field' ? 'Полевой игрок в атаке' : 'Вратарь в воротах'} />
        <div className="wrap">
          <div className="hero-photo reveal">
            <img src={player.photoUrl || playerImg} alt="Фото игрока" />
            {!player.photoUrl && <span className="hero-photo-badge">Фото игрока · заменяется</span>}
          </div>
          {(player.club || player.team) && <p className="tag reveal">{[player.club, player.team].filter(Boolean).join(' · ')}</p>}
          <h1 className="font-display text-ice reveal">{player.name.trim().split(/\s+/).map((w, i, arr) => (
            <span key={i} className="hero-name-word">{w}{i < arr.length - 1 ? '\u00A0' : ''}</span>
          ))}</h1>
          <p className="hero-sub reveal">№{player.number} · {player.position}</p>
          <div className="btn-row reveal">
            <a className="btn btn-ghost" href="#broadcasts">Смотреть матчи ↓</a>
            <button className="btn btn-ghost" onClick={share}>Поделиться</button>
          </div>
        </div>
      </section>

      {/* player card */}
      <section id="player">
        <div className="wrap">
          <h2 className="font-display reveal">Анкета <span>игрока</span></h2>
          <div style={{ marginTop: 40 }}>
            <div className="card glass reveal" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <dl>
                <div><dt>Дата рождения</dt><dd>{formatBorn(player.born)}</dd></div>
                <div><dt>Амплуа</dt><dd>{player.position}</dd></div>
                <div><dt>Хват</dt><dd>{player.grip}</dd></div>
                <div><dt>Клуб</dt><dd>{player.club}</dd></div>
                {player.championship && <div><dt>Чемпионат</dt><dd>{player.championship}</dd></div>}
                <div><dt>Игровой номер</dt><dd>№{player.number}</dd></div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <div className="ice-line" />

      {/* stats with season tabs */}
      {!player.isDemo && (
      <section id="stats">
        <div className="wrap">
          <div className="season-row reveal">
            <p className="tag" style={{ margin: 0 }}>Сезон</p>
            <div className="season-tabs">
              {seasons.map((s) => (
                <button key={s.id} className={`season-tab${s.id === activeId ? ' active' : ''}`}
                  onClick={() => { setUserPicked(true); setSeasonId(s.id); }}>{s.label}</button>
              ))}
            </div>
          </div>
          <h2 className="font-display reveal">Статистика <span>сезона {season?.label ?? ""}</span></h2>
          <p className="lead reveal" style={{ marginBottom: 0 }}>
            Данные из доступных официальных источников.
          </p>
          <div className="stats-grid" style={{ marginTop: 40 }}>
            {(season?.stats ?? []).map((s) => (
              <div key={s.label} className="stat glass reveal">
                <b className="text-ice"><Counter key={activeId + s.label} value={s.value} /></b>
                <small>{s.label}</small>
              </div>
            ))}
          </div>
          <p className="reveal" style={{ marginTop: 22, color: 'rgba(140,180,231,.7)', fontSize: 13 }}>{season?.updated ?? ""}</p>
        </div>
      </section>
      )}

      {/* achievements */}
      {(season?.achievements?.length ?? 0) > 0 && (
        <>
          <div className="ice-line" />
          <section id="achievements">
            <div className="wrap">
              <p className="tag reveal">Сезон {season?.label ?? ''}</p>
              <h2 className="font-display reveal">Достижения <span>игрока</span></h2>
              <div className="ach-grid" style={{ marginTop: 34 }}>
                {season!.achievements!.map((a) => (
                  <div key={a.id} className="ach-card glass reveal">
                    <span className="ach-medal">🏅</span>
                    <p className="ach-title">{a.title}</p>
                    {a.detail && <p className="ach-detail">{a.detail}</p>}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      <div className="ice-line" />

      {/* broadcasts */}
      <section id="broadcasts">
        <div className="wrap">
          <div className="season-row reveal">
            <h2 className="font-display" style={{ margin: 0 }}>Трансляции <span>матчей</span></h2>
            <div className="season-tabs" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 12, letterSpacing: '.1em', textTransform: 'uppercase', color: 'rgba(140,180,231,.6)' }}>Сезон:</span>
              {seasons.map((s) => (
                <button key={s.id} className={`season-tab${s.id === videoActiveId ? ' active' : ''}`}
                  onClick={() => { setVideoPicked(true); setVideoSeasonId(s.id); }}>{s.label}</button>
              ))}
            </div>
          </div>
          <p className="lead reveal">Все трансляции матчей собраны в одном месте — смотрите прямо здесь и делитесь с родными и друзьями. Таймкоды под видео помогут найти момент с участием игрока.</p>
          {(videoSeason?.videos?.length ?? 0) > 0 ? (
            <div className="videos-grid">
              {videoSeason!.videos!.map((v) => <VideoCard key={v.id} v={v} sport={player.sport} positionType={player.positionType} />)}
            </div>
          ) : (
            <div className="glass reveal" style={{ borderRadius: 20, padding: '36px 28px', textAlign: 'center', color: 'var(--ice)' }}>
              В сезоне {videoSeason?.label ?? ''} трансляций пока нет — посмотрите другой сезон.
            </div>
          )}
          {player.isDemo && (
            <div className="upsell glass reveal">
              <p style={{ fontWeight: 700, marginBottom: 8 }}>Это пробная версия страницы (бесплатно, 60 дней)</p>
              <p>В полной версии: статистика сезона и каждого матча, таймкоды лучших моментов, разбор ИИ по трансляции, фотоальбом и QR-код игрока.</p>
              <p className="upsell-price" style={{ margin: '10px 0 6px' }}>Полная версия — 4 950 ₽ + 990 ₽/мес</p>
              <a href="/p/arustamov" target="_blank" rel="noopener">Смотреть полную версию →</a>
            </div>
          )}
        </div>
      </section>

      {/* clips: нарезки лучших моментов */}
      {!player.isDemo && (videoSeason?.clips?.length ?? 0) > 0 && (
        <section id="clips">
          <div className="wrap">
            <h2 className="font-display reveal">Нарезки <span>лучших моментов</span></h2>
            <p className="lead reveal">Короткие ролики с ключевыми моментами матчей — лучшее за пару минут, без просмотра всей трансляции.</p>
            <div className="videos-grid">
              {videoSeason!.clips!.map((c) => (
                <VideoCard key={`clip-${c.id}`} v={{ id: `clip-${c.id}`, clipUrl: c.clipUrl, tag: '', title: c.title, sub: `Сезон ${videoSeason!.label}` }} sport={player.sport} positionType={player.positionType} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* photos */}
      {!player.isDemo && ((season?.photos?.length ?? 0) > 0 || (player.cloudLinks?.length ?? 0) > 0) && (
        <>
          <div className="ice-line" />
          <section id="photos">
            <div className="wrap">
              <h2 className="font-display reveal">Фото <span>игрока</span></h2>
              <p className="lead reveal">Важные кадры сезона собираются здесь — чтобы не потерять их в мессенджерах и почте. Не более 10 фотографий за сезон.</p>
              {(season?.photos?.length ?? 0) > 0 && (
                <div className="photo-grid">
                  {season!.photos!.map((ph) => (
                    <figure key={ph.id} className="photo-item glass reveal">
                      <img src={ph.url} alt={ph.caption || 'Фото игрока'} loading="lazy" />
                      {ph.caption && <figcaption>{ph.caption}</figcaption>}
                    </figure>
                  ))}
                </div>
              )}
              {(player.cloudLinks?.length ?? 0) > 0 && (
                <div className="cloud-links reveal">
                  <p style={{ fontWeight: 600, marginBottom: 12 }}>Все фото и видео — в облачных архивах семьи:</p>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {player.cloudLinks!.map((l, i) => (
                      <a key={i} className="btn btn-ghost" href={l.url} target="_blank" rel="noopener" style={{ fontSize: 14, padding: '10px 20px' }}>{l.label || 'Открыть архив'} ↗</a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {/* footer */}
      {showUpgrade && (
        <>
          <div className="ice-line" />
          <section>
            <div className="wrap">
              <div className="upsell big glass reveal">
                <h2 className="font-display" style={{ fontSize: 'clamp(22px, 4vw, 34px)', marginBottom: 14 }}>Хотите такую же <span>для своего игрока</span>?</h2>
                <p>Статистика сезона и каждого матча, разборы ИИ, фотоальбом и семейный доступ — всё это есть в платном тарифе SportCV.</p>
                <p className="upsell-price">Создание сайта 4 950 ₽ · сопровождение 990 ₽/мес</p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 18 }}>
                  <a className="btn btn-ghost" href="mailto:ask@sportcv.ru?subject=%D0%A5%D0%BE%D1%87%D1%83%20%D0%BA%D0%B0%D1%80%D1%82%D0%BE%D1%87%D0%BA%D1%83%20%D0%B8%D0%B3%D1%80%D0%BE%D0%BA%D0%B0">Написать нам</a>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
      <footer>
        <div className="wrap">
          <div>
            <p className="font-display"><span style={{ color: 'var(--bright)' }}>#</span>{player.number} {player.name}</p>
            <p style={{ color: 'var(--ice)', marginTop: 8 }}>Связаться с командой Sportcv.ru: <a href="mailto:ask@sportcv.ru">ask@sportcv.ru</a></p>

          </div>
          <div className="footer-qr">
            <div className="footer-qr-row">
              {!player.isDemo && (
              <a href={`https://sportcv.ru/p/${slug}`} title="Открыть страницу игрока">
                <img src={`/api/player-qr?slug=${slug}`} alt="QR-код на страницу игрока" width={132} height={132}
                  style={{ borderRadius: 14, border: '1px solid rgba(140,180,231,.25)', background: '#fff', padding: 8 }} />
              </a>
              )}
              {!player.isDemo && (<>
              <button className="btn btn-ghost" style={{ fontSize: 14, padding: '10px 22px' }}
                onClick={() => {
                  const w = window.open('', '_blank', 'width=420,height=560');
                  if (!w) return;
                  w.document.write(`<html><head><title>QR — ${player.name}</title><style>body{font-family:sans-serif;text-align:center;padding:40px}img{width:280px}p{color:#444;font-size:14px}</style></head><body><img src="/api/player-qr?slug=${slug}" /><p>${player.name} — sportcv.ru/p/${slug}</p><script>window.onload=()=>window.print()<\/script></body></html>`);
                  w.document.close();
                }}>Распечатать</button>
              <a className="btn btn-ghost" style={{ fontSize: 14, padding: '10px 22px' }}
                href={`/api/player-qr?slug=${slug}`} download={`qr-${slug}.png`}
                title="Скачать QR-код картинкой">Сохранить</a>
              </>)}
            </div>
            <p className="footer-qr-note">
              {player.isDemo
                ? 'Персональный QR-код для клюшки, шлема и раздевалки появится в полной версии.'
                : 'Распечатайте и приклейте на клюшку, бутылку или шлем — персональный QR-код игрока.'}
            </p>
            <button className="btn btn-ghost" style={{ fontSize: 14, padding: '10px 22px' }} onClick={share}>Поделиться ссылкой</button>
          </div>
        </div>
        <p style={{ textAlign: 'center', marginTop: 36, fontSize: 12, color: 'rgba(140,180,231,.5)' }}>© 2026 Sportcv.ru — спортивное резюме юного игрока. <a href="/privacy" style={{ color: 'inherit' }}>Политика конфиденциальности</a></p>
      </footer>

      {/* QR для Smart TV: наведите камеру телефона — страница откроется на ТВ за два клика */}
      {tvQr && (
        <div onClick={() => setTvQr(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(3,8,20,.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="glass" onClick={(e) => e.stopPropagation()}
            style={{ borderRadius: 24, padding: '34px 36px', textAlign: 'center', maxWidth: 380 }}>
            <p className="font-display" style={{ fontSize: 22, margin: '0 0 6px' }}>Смотреть <span style={{ color: 'var(--bright)' }}>на ТВ</span></p>
            <p style={{ color: 'var(--ice)', fontSize: 14, marginBottom: 18 }}>
              Откройте браузер на Smart TV и введите короткий адрес:<br />
              <b style={{ color: 'var(--bright)', fontSize: 16 }}>sportcv.ru/p/{slug}</b><br />
              или наведите камеру телефона на QR — и перешлите ссылку.
            </p>
            <img src={`/api/player-qr?slug=${slug}`} alt="QR на страницу игрока" width={200} height={200}
              style={{ borderRadius: 14, background: '#fff', padding: 8, border: '1px solid rgba(140,180,231,.25)' }} />
            <div style={{ marginTop: 18 }}>
              <button className="btn btn-ghost" style={{ fontSize: 14, padding: '8px 22px' }} onClick={() => setTvQr(false)}>Закрыть</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
