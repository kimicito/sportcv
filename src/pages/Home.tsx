import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import '../portfolio.css';
import heroImg from '../assets/hero.jpg';
import qrImg from '../assets/qr.png';

export default function Home() {
  const [scrolled, setScrolled] = useState(false);
  const [modal, setModal] = useState(false);
  const [sent, setSent] = useState(false);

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
          <button className="btn btn-solid" style={{ padding: '10px 22px', fontSize: 14 }} onClick={() => { setModal(true); setSent(false); }}>Заказать сайт</button>
        </div>
      </header>

      {/* hero */}
      <section className="hero" id="top">
        <img className="hero-bg" src={heroImg} alt="Хоккейная арена" />
        <div className="wrap">
          <p className="tag reveal">Персональные сайты для юных спортсменов</p>
          <h1 className="font-display reveal" style={{ fontSize: 'clamp(36px,6.5vw,72px)', lineHeight: 1.05, textTransform: 'uppercase', maxWidth: 800 }}>
            Спортивное <span style={{ color: 'var(--bright)' }}>резюме</span> вашего ребёнка
          </h1>
          <p className="hero-sub reveal">Статистика, видео матчей и лучшие моменты — на одной странице. Одна ссылка для тренеров, селекционеров и родных.</p>
          <div className="reveal" style={{ display: 'flex', gap: 14, marginTop: 32, flexWrap: 'wrap' }}>
            <Link to="/p/daniel-a" className="btn btn-solid">Смотреть пример сайта</Link>
            <a className="btn btn-ghost" href="#pricing">Тарифы</a>
          </div>
        </div>
      </section>

      <div className="ice-line" />

      {/* example */}
      <section id="example">
        <div className="wrap" style={{ textAlign: 'center' }}>
          <p className="tag reveal">Живой пример</p>
          <h2 className="font-display reveal">Как выглядит сайт <span>игрока</span></h2>
          <p className="lead reveal" style={{ marginLeft: 'auto', marginRight: 'auto' }}>
            Анкета, статистика по сезонам (видно, как ребёнок растёт год к году), все трансляции и нарезки с таймкодами — смотреть можно прямо на сайте.
          </p>
          <div className="reveal" style={{ marginTop: 34 }}>
            <Link to="/p/daniel-a" className="btn btn-solid" style={{ fontSize: 17, padding: '16px 36px' }}>
              Открыть сайт-пример: вратарь, 2013 г.р. →
            </Link>
            <p style={{ color: 'var(--ice)', fontSize: 13, marginTop: 14 }}>sportcv.ru/p/daniel-a — у каждого ребёнка свой адрес</p>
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
              <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => { setModal(true); setSent(false); }}>Оставить заявку</button>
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
              <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => { setModal(true); setSent(false); }}>Оставить заявку</button>
            </div>
          </div>
        </div>
      </section>

      {/* footer */}
      <footer>
        <div className="wrap">
          <div>
            <p className="font-display">SPORT<span style={{ color: 'var(--bright)' }}>CV</span></p>
            <p style={{ color: 'var(--ice)', marginTop: 8 }}>Вопросы и заказ: <a href="mailto:mtracorp@gmail.com">mtracorp@gmail.com</a></p>
          </div>
          <div style={{ textAlign: 'center' }}>
            <img src={qrImg} alt="QR-код для связи" width={132} height={132}
              style={{ borderRadius: 14, border: '1px solid rgba(140,180,231,.25)', background: '#fff', padding: 8, margin: '0 auto 10px' }} />
            <p style={{ color: 'var(--ice)', fontSize: 13 }}>
              Наведите камеру — откроется письмо нам на почту.
            </p>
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
