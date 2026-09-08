import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router';
import '../portfolio.css';
import heroImg from '../assets/hero.jpg';
import playerImg from '../assets/player.jpg';
import qrImg from '../assets/qr.png';
import { trpc } from '@/providers/trpc';

/* ===== types ===== */
interface Timestamp { seconds: number; label: string; }
interface Video { id: string; vk?: string; yt?: string; tag: string; title: string; sub: string; summary?: string; times?: Timestamp[]; }
interface Stat { value: number; label: string; }
interface Season { id: string; label: string; updated: string; stats: Stat[]; videos: Video[]; }
interface Player { name: string; number: number; position: string; club: string; team: string; born: string; grip: string; year: string; motto: string; email: string; }

const fallbackPlayer: Player = {
  name: 'ДАНИЭЛ А.', number: 1, position: 'Вратарь',
  club: 'ХК «Центр»', team: 'Команда 2013 г.р.',
  motto: 'Хоккей — это скорость, смелость и команда',
  born: '30.04.2013', grip: 'Левый', year: '2013',
  email: 'mtracorp@gmail.com',
};

const fallbackSeasons: Season[] = [
  {
    id: 's1', label: '2025/26',
    updated: 'Обновлено 7 сентября 2026 · после матча с ХК «Орбита»',
    stats: [
      { value: 24, label: 'Игры' }, { value: 312, label: 'Броски в створ' },
      { value: 28, label: 'Пропущено шайб' }, { value: 91, label: '% надёжности' },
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
    id: 's2', label: '2024/25', updated: 'Сезон завершён · апрель 2026',
    stats: [
      { value: 19, label: 'Игры' }, { value: 241, label: 'Броски в створ' },
      { value: 31, label: 'Пропущено шайб' }, { value: 87, label: '% надёжности' },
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
    document.querySelectorAll('.reveal:not(.visible)').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [dep]);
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
function VideoCard({ v }: { v: Video }) {
  const [playing, setPlaying] = useState<null | { t?: number }>(null);

  const embed = () => {
    if (v.yt) return `https://www.youtube-nocookie.com/embed/${v.yt}?autoplay=1&rel=0${playing?.t ? `&start=${playing.t}` : ''}`;
    const [oid, id] = v.vk!.split('_');
    return `https://vkvideo.ru/video_ext.php?oid=${oid}&id=${id}${playing?.t ? `&t=${playing.t}` : ''}`;
  };
  const vkUrl = v.vk ? `https://vkvideo.ru/video${v.vk}` : null;

  return (
    <div className="video-card glass reveal">
      <div className="vscreen" onClick={() => !playing && setPlaying({})}>
        {playing ? (
          <>
            <iframe
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
              src={embed()}
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture; screen-wake-lock"
              allowFullScreen
              frameBorder={0}
              title={v.title}
            />
            {vkUrl && (
              <a className="vk-open" href={vkUrl} target="_blank" rel="noopener"
                 onClick={(e) => e.stopPropagation()}>Открыть в ВК ↗</a>
            )}
          </>
        ) : (
          <>
            <div className="vph">
              <span className="font-display vph-text">{v.yt ? 'YOUTUBE' : 'ВК ВИДЕО'}</span>
            </div>
            <span className="vtag">{v.tag}</span>
            <div className="vplay"><span>
              <svg width="18" height="20" viewBox="0 0 18 20" fill="none">
                <path d="M1 1.8v16.4c0 1 1.1 1.7 2 1.1l14-8.2c.8-.5.8-1.7 0-2.2L3 .7C2.1.2 1 .8 1 1.8Z" fill="#050f22"/>
              </svg>
            </span></div>
          </>
        )}
      </div>
      <div className="vinfo">
        <p>{v.title}</p>
        <small>{v.sub}</small>
        {v.summary && (
          <div className="ai-summary">
            <p className="ai-summary-tag">Разбор матча · ИИ</p>
            <p className="ai-summary-text">{v.summary}</p>
            <p className="ai-summary-src">Резюме подготовлено по комментариям ведущего трансляции</p>
            {v.times && v.times.length > 0 && (
              <p className="ai-summary-hint">Таймкоды — моменты, когда в игру вступал игрок (смотрите по времени видео):</p>
            )}
          </div>
        )}
        {v.times && v.times.length > 0 && (
          v.summary ? (
            <ul className="episodes">
              {v.times.map((t) => (
                <li key={t.seconds} className="episode">
                  <b>{t.label.split(' ')[0]}</b>{t.label.substring(t.label.indexOf(' ') + 1)}
                </li>
              ))}
            </ul>
          ) : (
          <div className="times">
            {v.times.map((t) => (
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
    ? { ...query.data.player }
    : fallbackPlayer;

  const seasons: Season[] = (query.data?.seasons?.length ? query.data.seasons.map((s) => ({
    id: String(s.id),
    label: s.label,
    updated: s.updated,
    stats: s.stats.map((st) => ({ value: st.value, label: st.label })),
    videos: s.videos.map((v) => ({
      id: String(v.id),
      vk: v.provider === 'vk' ? v.externalId : undefined,
      yt: v.provider === 'yt' ? v.externalId : undefined,
      tag: v.tag, title: v.title, sub: v.sub,
      summary: v.summary ?? undefined,
      times: v.times.map((t) => ({ seconds: t.seconds, label: t.label })),
    })),
  })) : fallbackSeasons);

  const [seasonId, setSeasonId] = useState<string | null>(null);
  const activeId = seasonId ?? seasons[0]?.id ?? '';
  const season = seasons.find((s) => s.id === activeId) ?? seasons[0];
  const [scrolled, setScrolled] = useState(false);
  const [modal, setModal] = useState(false);
  const [sent, setSent] = useState(false);
  useReveal(seasonId);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', on);
    return () => window.removeEventListener('scroll', on);
  }, []);

  const share = async () => {
    const data = { title: document.title, text: 'Портфолио юного хоккеиста — все матчи, статистика и лучшие моменты в одном месте', url: location.href.split('#')[0] };
    if (navigator.share) { try { await navigator.share(data); } catch { /* noop */ } }
    else { try { await navigator.clipboard.writeText(data.url); alert('Ссылка скопирована!'); } catch { prompt('Скопируйте ссылку:', data.url); } }
  };

  return (
    <div>
      {/* nav */}
      <header className={scrolled ? 'scrolled' : ''}>
        <div className="wrap">
          <a className="logo" href="#top"><span>#</span>{player.number} {player.name}</a>
          <nav>
            <a href="#player">Игрок</a>
            <a href="#stats">Статистика</a>
            <a href="#broadcasts">Трансляции</a>
            <a href="#highlights">Лучшие моменты</a>
            <a href="#pricing">Тарифы</a>
          </nav>
          <button className="btn btn-solid" style={{ padding: '10px 22px', fontSize: 14 }} onClick={() => { setModal(true); setSent(false); }}>Заказать сайт</button>
        </div>
      </header>

      {/* hero */}
      <section className="hero" id="top">
        <img className="hero-bg" src={heroImg} alt="Вратарь в воротах" />
        <div className="wrap">
          <div className="hero-photo reveal">
            <img src={playerImg} alt="Фото игрока" />
            <span className="hero-photo-badge">Фото игрока · заменяется</span>
          </div>
          <p className="tag reveal">{player.club} · {player.team}</p>
          <h1 className="font-display text-ice reveal">{player.name.replace(' ', '\u00A0')}</h1>
          <p className="hero-sub reveal">№{player.number} · {player.position} — «{player.motto}»</p>
          <div className="btn-row reveal">
            <a className="btn btn-solid" href="#highlights">Лучшие моменты</a>
            <a className="btn btn-ghost" href="#broadcasts">Все трансляции</a>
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
                <div><dt>Дата рождения</dt><dd>{player.born}</dd></div>
                <div><dt>Амплуа</dt><dd>{player.position}</dd></div>
                <div><dt>Хват</dt><dd>{player.grip}</dd></div>
                <div><dt>Клуб</dt><dd>{player.club}</dd></div>
                <div><dt>Год</dt><dd>{player.year}</dd></div>
                <div><dt>Игровой номер</dt><dd>№{player.number}</dd></div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <div className="ice-line" />

      {/* stats with season tabs */}
      <section id="stats">
        <div className="wrap">
          <div className="season-row reveal">
            <p className="tag" style={{ margin: 0 }}>Сезон</p>
            <div className="season-tabs">
              {seasons.map((s) => (
                <button key={s.id} className={`season-tab${s.id === activeId ? ' active' : ''}`}
                  onClick={() => setSeasonId(s.id)}>{s.label}</button>
              ))}
            </div>
          </div>
          <h2 className="font-display reveal">Статистика <span>сезона {season?.label ?? ""}</span></h2>
          <p className="lead reveal" style={{ marginBottom: 0 }}>
            Данные — из официальных протоколов матчей на hockeymos.ru. Броски в створ в протоколах не фиксируются — их мы вносим вручную после каждой игры.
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

      <div className="ice-line" />

      {/* broadcasts */}
      <section id="broadcasts">
        <div className="wrap">
          <h2 className="font-display reveal">Трансляции <span>игр</span></h2>
          <p className="lead reveal">
            Все записи матчей собраны в одном месте — смотрите прямо здесь. Таймкоды под видео открывают нужный момент.
            Если звука нет — включите его кнопкой динамика в правом нижнем углу плеера.
          </p>
          {season && season.videos.length > 0 ? (
            <div className="videos-grid">
              {season.videos.map((v) => <div id={`vc-${v.id}`} key={v.id}><VideoCard v={v} /></div>)}
            </div>
          ) : (
            <div className="glass reveal" style={{ borderRadius: 20, padding: '44px 32px', textAlign: 'center' }}>
              <p className="font-display" style={{ fontSize: 20, marginBottom: 10 }}>Видео этого сезона в архиве</p>
              <p style={{ color: 'var(--ice)', maxWidth: 520, margin: '0 auto' }}>Ссылки на матчи сезона {season?.label ?? ""} переносятся по запросу — напишите нам, добавим.</p>
            </div>
          )}
        </div>
      </section>

      <div className="ice-line" />

      {/* highlights */}
      <section id="highlights">
        <div className="wrap">
          <h2 className="font-display reveal">Лучшие <span>моменты</span></h2>
          <p className="lead reveal">Нарезки сейвов и ключевых эпизодов — удобно показать тренеру или пересмотреть в кругу семьи.</p>
          <div className="glass reveal" style={{ borderRadius: 20, padding: '44px 32px', textAlign: 'center' }}>
            <p className="font-display" style={{ fontSize: 20, marginBottom: 10 }}>Здесь появятся нарезки лучших моментов</p>
            <p style={{ color: 'var(--ice)', maxWidth: 520, margin: '0 auto' }}>Мы сами монтируем ролики из трансляций: сейвы, выходы 1-на-1, отражённые буллиты. В рамках сопровождения — новая нарезка каждый месяц.</p>
          </div>
        </div>
      </section>

      <div className="ice-line" />

      {/* how it works */}
      <section id="how">
        <div className="wrap">
          <h2 className="font-display reveal">Как это <span>работает</span></h2>
          <p className="lead reveal">Такой же сайт мы сделаем для вашего ребёнка — и будем поддерживать его в актуальном состоянии весь сезон.</p>
          <div className="steps-grid" style={{ marginTop: 44 }}>
            {[
              ['01', 'Присылаете материалы', 'Фото, ссылки на трансляции, результаты матчей — как удобно: в WhatsApp или Telegram.'],
              ['02', 'Мы собираем сайт', 'Анкета, статистика, видео и нарезки лучших моментов — всё в одном месте, без переходов по ссылкам.'],
              ['03', 'Делитесь одной ссылкой', 'Отправляете тренерам, селекционерам и родным. После каждого матча мы обновляем сайт сами.'],
            ].map(([n, t, d]) => (
              <div key={n} className="step glass reveal">
                <p className="step-num">{n}</p>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="ice-line" />

      {/* pricing */}
      <section id="pricing">
        <div className="wrap" style={{ textAlign: 'center' }}>
          <h2 className="font-display reveal">Сколько это <span>стоит</span></h2>
          <p className="lead reveal" style={{ marginLeft: 'auto', marginRight: 'auto' }}>Разовое создание сайта и ежемесячное сопровождение в течение сезона.</p>
          <div className="price-grid-3" style={{ marginTop: 44, textAlign: 'left' }}>
            <div className="price-card glass reveal">
              <p className="price-name">Создание сайта</p>
              <p className="price-val text-ice">9 900 ₽</p>
              <p className="price-per">разовый платёж</p>
              <ul className="price-list">
                <li>Персональный сайт за 3 дня</li>
                <li>Фото, анкета, статистика сезона</li>
                <li>Встраивание видео и трансляций</li>
                <li>Сбор уже существующих ссылок</li>
              </ul>
              <button className="btn btn-ghost" style={{ width: '100%', textAlign: 'center' }} onClick={() => { setModal(true); setSent(false); }}>Оставить заявку</button>
            </div>
            <div className="price-card glass hot reveal">
              <span className="price-badge">Популярно</span>
              <p className="price-name">Лучшие моменты</p>
              <p className="price-val text-ice">1 900 ₽</p>
              <p className="price-per">в месяц, отмена в любой момент</p>
              <ul className="price-list">
                <li>Всё из тарифа «Архив сезона»</li>
                <li>Нарезки лучших моментов игрока</li>
                <li>Таймкоды сейвов к каждому матчу</li>
                <li>Новая нарезка каждый месяц</li>
              </ul>
              <button className="btn btn-solid" style={{ width: '100%' }} onClick={() => { setModal(true); setSent(false); }}>Заказать сайт</button>
            </div>
            <div className="price-card glass reveal">
              <p className="price-name">Архив сезона</p>
              <p className="price-val text-ice">500 ₽</p>
              <p className="price-per">в месяц, отмена в любой момент</p>
              <ul className="price-list">
                <li>Собираем все ссылки на игры и трансляции</li>
                <li>Обновляем статистику и регалии</li>
                <li>Ничего не потеряется — всё в одном месте</li>
              </ul>
              <button className="btn btn-ghost" style={{ width: '100%', textAlign: 'center' }} onClick={() => { setModal(true); setSent(false); }}>Оставить заявку</button>
            </div>
          </div>
        </div>
      </section>

      {/* footer */}
      <footer>
        <div className="wrap">
          <div>
            <p className="font-display"><span style={{ color: 'var(--bright)' }}>#</span>{player.number} {player.name}</p>
            <p style={{ color: 'var(--ice)', marginTop: 8 }}>Связаться с семьёй: <a href={`mailto:${player.email}`}>{player.email}</a></p>
          </div>
          <div style={{ textAlign: 'center' }}>
            <img src={qrImg} alt="QR-код для связи" width={132} height={132}
              style={{ borderRadius: 14, border: '1px solid rgba(140,180,231,.25)', background: '#fff', padding: 8, margin: '0 auto 10px' }} />
            <p style={{ color: 'var(--ice)', fontSize: 13, marginBottom: 12 }}>
              Наведите камеру — откроется письмо нам на почту.<br />
              После публикации сайта заменим QR на адрес сайта.
            </p>
            <button className="btn btn-ghost" style={{ fontSize: 14, padding: '10px 22px' }} onClick={share}>Поделиться ссылкой</button>
          </div>
        </div>
      </footer>

      {/* order modal */}
      {modal && (
        <div className="modal open" role="dialog" aria-modal="true">
          <div className="modal-bg" onClick={() => setModal(false)} />
          <div className="modal-box">
            <button className="modal-close" aria-label="Закрыть" onClick={() => setModal(false)}>×</button>
            {!sent ? (
              <div>
                <h3 className="font-display">Заявка на сайт</h3>
                <p className="sub">Оставьте контакты — напишем вам в течение дня и обсудим детали.</p>
                <form onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
                  <div className="field"><label>Ваше имя</label><input required placeholder="Например, Анна" /></div>
                  <div className="field"><label>Телефон или Telegram</label><input required placeholder="+7 ___ ___-__-__ или @nickname" /></div>
                  <div className="field"><label>Клуб и год рождения ребёнка</label><input placeholder='ХК «Центр», 2013 г.р.' /></div>
                  <label className="consent">
                    <input type="checkbox" required />
                    <span>Я — родитель (законный представитель) ребёнка и соглашаюсь на обработку и публикацию его персональных данных (имя, фото, статистика) в соответствии со ст. 9 ФЗ-152 «О персональных данных»</span>
                  </label>
                  <button type="submit" className="btn btn-solid" style={{ width: '100%' }}>Отправить заявку</button>
                </form>
              </div>
            ) : (
              <div className="form-ok" style={{ display: 'block' }}>
                <p className="big">🏒</p>
                <h3 className="font-display" style={{ marginBottom: 8 }}>Заявка принята!</h3>
                <p style={{ color: 'var(--ice)' }}>Свяжемся с вами в ближайшее время.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
