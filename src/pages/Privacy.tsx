import '../portfolio.css';

/* Политика конфиденциальности — простая страница для родителей */
export default function Privacy() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--navy)', color: 'var(--frost)', padding: '60px 20px' }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <p className="tag" style={{ marginBottom: 6 }}><a href="/" style={{ color: 'inherit' }}>Sportcv.ru</a></p>
        <h1 className="font-display" style={{ fontSize: 'clamp(26px, 5vw, 38px)', margin: '10px 0 26px' }}>
          Политика <span style={{ color: 'var(--bright)' }}>конфиденциальности</span>
        </h1>

        <div style={{ color: 'var(--ice)', fontSize: 15, lineHeight: 1.7, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section>
            <h2 style={{ color: 'var(--frost)', fontSize: 17, marginBottom: 8 }}>Что это за сайт</h2>
            <p>Sportcv.ru создаёт персональные страницы-портфолио юных спортсменов по заказу их родителей (законных представителей). Страница игрока — публичная: её видит любой, у кого есть ссылка.</p>
          </section>

          <section>
            <h2 style={{ color: 'var(--frost)', fontSize: 17, marginBottom: 8 }}>Какие данные мы обрабатываем</h2>
            <p>По поручению законного представителя игрока на странице публикуются:</p>
            <ul style={{ paddingLeft: 20, marginTop: 6 }}>
              <li>имя и фамилия игрока, дата и год рождения, амплуа, номер, клуб, чемпионат;</li>
              <li>фотографии игрока;</li>
              <li>ссылки на видео матчей (VK Видео, YouTube), статистика и достижения;</li>
              <li>email семьи — только для связи, на странице не публикуется без отдельной просьбы.</li>
            </ul>
          </section>

          <section>
            <h2 style={{ color: 'var(--frost)', fontSize: 17, marginBottom: 8 }}>Согласие</h2>
            <p>Страница создаётся только после явного согласия законного представителя игрока (отметка в форме создания). Отправляя данные через формы на sportcv.ru, вы подтверждаете, что являетесь законным представителем ребёнка и согласны на обработку и публикацию указанных данных.</p>
          </section>

          <section>
            <h2 style={{ color: 'var(--frost)', fontSize: 17, marginBottom: 8 }}>Где хранятся данные</h2>
            <p>Данные хранятся на сервере в России и используются только для работы страниц sportcv.ru. Мы не передаём данные третьим лицам, кроме сервисов видео (VK Видео, YouTube), на которых размещены сами видео.</p>
          </section>

          <section>
            <h2 style={{ color: 'var(--frost)', fontSize: 17, marginBottom: 8 }}>Как изменить или удалить данные</h2>
            <p>Вы можете в любой момент изменить, скрыть или полностью удалить страницу игрока — напишите нам на <a href="mailto:ask@sportcv.ru" style={{ color: 'var(--bright)' }}>ask@sportcv.ru</a>. Удаляем в течение 3 рабочих дней.</p>
          </section>

          <section>
            <h2 style={{ color: 'var(--frost)', fontSize: 17, marginBottom: 8 }}>Контакты</h2>
            <p>По всем вопросам о данных и работе сайта: <a href="mailto:ask@sportcv.ru" style={{ color: 'var(--bright)' }}>ask@sportcv.ru</a>.</p>
          </section>

          <p style={{ fontSize: 12, color: 'rgba(140,180,231,.55)', marginTop: 10 }}>Редакция от 20.09.2026</p>
        </div>

        <a className="btn btn-ghost" href="/" style={{ marginTop: 34, display: 'inline-block' }}>← На главную</a>
      </div>
    </div>
  );
}
