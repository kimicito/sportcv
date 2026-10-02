import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import '../portfolio.css';
import heroImg from '../assets/hero.jpg';
import qrImg from '../assets/qr-ask.png';

export default function Home() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('visible')),
      { threshold: 0.12 }
    );
    document.querySelectorAll('.reveal:not(.visible)').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div>
      <header id="hdr" className={scrolled ? 'scrolled' : ''}>
        <div className="wrap nav">
          <a href="#top" className="logo font-display">SPORT<span style={{ color: 'var(--bright)' }}>CV</span></a>
          <nav>
            <a href="#example">Пример</a>
            <a href="#how">Как это работает</a>
            <a href="#pricing">Тарифы</a>
          </nav>
          <a className="btn btn-solid" style={{ padding: '10px 22px', fontSize: 14 }} href="mailto:ask@sportcv.ru?subject=Заказ%20сайта%20для%20игрока">Заказать сайт</a>
        </div>
      </header>

      {/* hero */}
      <section className="hero" id="top">
        <img className="hero-bg" src={heroImg} alt="Хоккейная арена" />
        <div className="wrap">
          <p className="tag reveal">Персональные сайты для юных спортсменов всех видов спорта</p>
          <h1 className="font-display reveal" style={{ fontSize: 'clamp(36px,6.5vw,72px)', lineHeight: 1.05, textTransform: 'uppercase', maxWidth: 800 }}>
            Спортивное <span style={{ color: 'var(--bright)' }}>резюме</span> вашего ребёнка
          </h1>
          <p className="hero-sub reveal">Статистика, видео матчей и лучшие моменты — на одной странице. Одна ссылка для тренеров, селекционеров, ВУЗов и родных.</p>
          <p className="reveal" style={{ marginTop: 16, fontSize: 15, color: 'var(--bright)', fontWeight: 600, letterSpacing: '.02em' }}>
            Уже 47 спортсменов доверяют нам свои страницы
          </p>
          <div className="reveal" style={{ display: 'flex', gap: 14, marginTop: 32, flexWrap: 'wrap' }}>
            <Link to="/p/arustamov" className="btn btn-solid">Смотреть пример сайта</Link>
            <a className="btn btn-ghost" href="#demo" style={{ borderColor: 'rgba(77,159,255,.55)', color: '#bfe0ff' }}>Создать демо-страницу</a>
          </div>
        </div>
      </section>

      <div className="ice-line" />

      {/* example */}
      <section id="example">
        <div className="wrap" style={{ display: 'flex', alignItems: 'center', gap: 48, flexWrap: 'wrap', justifyContent: 'center' }}>
          <div style={{ maxWidth: 520, flex: '1 1 340px' }}>
            <p className="tag reveal">Живой пример</p>
            <h2 className="font-display reveal" style={{ textAlign: 'left' }}>Как выглядит сайт <span>игрока</span></h2>
            <p className="lead reveal" style={{ textAlign: 'left' }}>
              Анкета, достижения и регалии, статистика по сезонам (видно, как ребёнок растёт год к году), все трансляции и нарезки с таймкодами — смотреть можно прямо на сайте.
            </p>
            <div className="reveal" style={{ marginTop: 30 }}>
              <Link to="/p/arustamov" className="btn btn-solid" style={{ fontSize: 17, padding: '16px 36px' }}>
                Открыть пример — карточка вратаря
              </Link>
            </div>
          </div>
          <div className="reveal" style={{ flex: '0 1 300px', maxWidth: 300 }}>
            <Link to="/p/arustamov" style={{ display: 'block', textDecoration: 'none' }}>
              <div style={{ borderRadius: 28, border: '1px solid rgba(140,180,231,.3)', background: 'var(--navy)', padding: 10, boxShadow: '0 30px 80px rgba(0,0,0,.5)' }}>
                <img src="/card-preview.png" alt="Пример карточки игрока на телефоне" style={{ width: '100%', borderRadius: 20, display: 'block' }} />
              </div>
            </Link>
          </div>
        </div>
      </section>

      <div className="ice-line" />

      {/* why */}
      <section id="why">
        <div className="wrap">
          <h2 className="font-display reveal">Почему это <span>удобно</span></h2>
          <div className="steps-grid why-grid" style={{ marginTop: 40 }}>
            {[
              ['Всё в одном месте', 'Матчи, статистика и фото — на одной странице. Не ищите ссылки по чатам: история сезона хранится здесь.'],
              ['Без VK и регистраций', 'Видео открываются прямо на странице. Удобно родителям, бабушкам и тренерам — с любого устройства.'],
              ['Фото и лучшие моменты', 'Важные кадры сезона и нарезки лучших моментов — всегда под рукой на странице игрока.'],
              ['Хоккей и футбол', 'Играете в другой спорт? Напишите нам — добавим.'],
            ].map(([t, d]) => (
              <div key={t} className="step glass reveal">
                <h3 style={{ marginTop: 0 }}>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="ice-line" />
{/* how */}
      <section id="how">
        <div className="wrap">
          <h2 className="font-display reveal">Как это <span>работает</span></h2>
          <p className="lead reveal">Мы делаем сайт и поддерживаем его в актуальном состоянии весь сезон — вы только присылаете материалы.</p>
          <div className="steps-grid" style={{ marginTop: 44 }}>
            {[
              ['01', 'Присылаете материалы', 'Фото, ссылки на трансляции, результаты матчей — как удобно: в WhatsApp или Telegram.'],
              ['02', 'Мы собираем сайт', 'Анкета, достижения, статистика, видео и таймкоды матчей — всё в одном месте, без переходов по ссылкам.'],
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

      {/* smart tv */}
      <section id="tv">
        <div className="wrap" style={{ display: 'flex', alignItems: 'center', gap: 40, flexWrap: 'wrap', justifyContent: 'center' }}>
          <div style={{ maxWidth: 560, flex: '1 1 320px' }}>
            <p className="tag reveal">Для бабушек и дедушек</p>
            <h2 className="font-display reveal" style={{ textAlign: 'left' }}>Матчи внука — <span>на большом экране</span></h2>
            <p className="lead reveal" style={{ textAlign: 'left' }}>
              Страницу игрока можно открыть на Smart TV за два клика — как YouTube. Родные увидят актуальные матчи, нарезки лучших моментов и статистику без телефона, регистраций и ссылок в мессенджерах.
            </p>
          </div>
          <div className="glass reveal" style={{ flex: '0 1 260px', borderRadius: 20, padding: '26px 28px', textAlign: 'center' }}>
            <p className="font-display" style={{ fontSize: 44, margin: 0, color: 'var(--bright)' }}>2 клика</p>
            <p style={{ color: 'var(--ice)', fontSize: 14, marginTop: 8 }}>Браузер телевизора → sportcv.ru/p/имя — и матч на весь экран</p>
          </div>
        </div>
      </section>

      <div className="ice-line" />

      {/* pricing */}
      <section id="pricing">
        <div className="wrap" style={{ textAlign: 'center' }}>
          <h2 className="font-display reveal">Сколько это <span>стоит</span></h2>
          <p className="lead reveal" style={{ marginLeft: 'auto', marginRight: 'auto' }}>Два платежа: один — за создание сайта, второй — за то, что он живой весь сезон.</p>
          <div className="price-grid-2" style={{ marginTop: 44, textAlign: 'left' }}>
            <div className="price-card glass hot reveal">
              <span className="price-badge">Начать здесь</span>
              <p className="price-name">Создание сайта</p>
              <p className="price-val text-ice">4 950 ₽</p>
              <p className="price-per">разовый платёж</p>
              <p className="price-note">Что получаете сразу:</p>
              <ul className="price-list">
                <li>Персональная страница sportcv.ru/p/имя — готова за 3 дня</li>
                <li>Анкета: амплуа, номер, клуб, дата рождения, хват</li>
                <li>Фото игрока и обложка страницы</li>
                <li>Соберём на странице ссылки видео трансляций матчей текущего сезона</li>
                <li>Сохраним 1 важный матч в личный архив семьи — останется навсегда, даже если трансляцию удалят</li>
                <li>Статистика сезона и достижения на стартовую дату</li>
                <li>Семейная ссылка — добавляйте видео сами, бесплатно</li>
                <li>QR-код на страницу — наклейте на бутылку, клюшку или шлем: ваша страница всегда с ребёнком</li>
                <li>Перевод анкеты игрока на любой язык — для академий и университетов за рубежом</li>
                <li>+ первый месяц поддержки в подарок</li>
              </ul>
              <a className="btn btn-solid" style={{ width: '100%', textAlign: 'center', display: 'block' }} href="mailto:ask@sportcv.ru?subject=Заказ%20сайта%20для%20игрока">Заказать сайт</a>
            </div>
            <div className="price-card glass reveal">
              <p className="price-name">Поддержка в сезоне</p>
              <p className="price-val text-ice">990 ₽ <span style={{ fontSize: 16, color: 'var(--ice)' }}>/ мес</span></p>
              <p className="price-per">или 10 000 ₽ / год · отмена в любой момент</p>
              <p className="price-note">Что мы делаем каждый месяц, пока идёт сезон:</p>
              <ul className="price-list">
                <li>После каждого матча добавляем видео и статистику игры: голы, передачи, сейвы</li>
                <li>Таймкоды лучших моментов от комментатора трансляции под каждое видео</li>
                <li>Разбор ИИ по трансляции: как играл ваш игрок, по словам комментатора</li>
                <li>Обновляем статистику сезона и достижения</li>
                <li>Страница всегда актуальная: можно отправить родным, тренерам или друзьям</li>
                <li>Нарезка лучших моментов трансляции — по заявке из личного кабинета (отдельная услуга)</li>
                <li>Хотите сами? Поддерживайте страницу бесплатно по семейной ссылке — поддержку можно не оформлять</li>
                <li>Отмена в любой момент, без объяснений</li>
              </ul>
              <a className="btn btn-ghost" style={{ width: '100%', textAlign: 'center', display: 'block' }} href="mailto:ask@sportcv.ru?subject=Заказ%20сайта%20для%20игрока">Оформить поддержку</a>
            </div>
          </div>
          <div className="demo-cta glass reveal" id="demo" style={{ scrollMarginTop: 80 }} style={{ marginTop: 26, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 18, flexWrap: 'wrap', borderRadius: 20, padding: '22px 26px', textAlign: 'left' }}>
            <div>
              <p style={{ fontWeight: 700, fontSize: 17, marginBottom: 6 }}>Не уверены? Попробуйте бесплатно</p>
              <p style={{ color: 'var(--ice)', fontSize: 14, maxWidth: 560 }}>Пробная страница игрока: фото, анкета и видео матча — появится сразу после заполнения. 60 дней бесплатно.</p>
            </div>
            <a className="btn btn-ghost" href="/demo" style={{ whiteSpace: 'nowrap' }}>Создать пробную →</a>
          </div>
        </div>
      </section>

{/* footer */}
      <footer>
        <div className="wrap">
          <div>
            <p className="font-display">SPORT<span style={{ color: 'var(--bright)' }}>CV</span></p>
            <p style={{ color: 'var(--ice)', marginTop: 8 }}>Вопросы, предложения и заказ: <a href="mailto:ask@sportcv.ru">ask@sportcv.ru</a></p>
          </div>
          <div style={{ textAlign: 'center' }}>
            <img src={qrImg} alt="QR-код для связи" width={132} height={132}
              style={{ borderRadius: 14, border: '1px solid rgba(140,180,231,.25)', background: '#fff', padding: 8, margin: '0 auto 10px' }} />
            <p style={{ color: 'var(--ice)', fontSize: 13 }}>
              Наведите камеру — откроется письмо нам на почту.
            </p>
          </div>
        </div>
        <p style={{ textAlign: 'center', marginTop: 36, fontSize: 12, color: 'rgba(140,180,231,.5)' }}>© 2026 Sportcv.ru — спортивное резюме юного игрока. <a href="/privacy" style={{ color: 'inherit' }}>Политика конфиденциальности</a></p>
      </footer>

    </div>
  );
}
