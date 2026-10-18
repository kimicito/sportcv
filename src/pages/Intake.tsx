import { useState } from 'react';
import '../portfolio.css';
import { trpc } from '@/providers/trpc';
import { errText } from '@/lib/errText';

/* Публичная анкета: создание карточки игрока (данные уходят владельцу на проверку) */
export default function Intake() {
  const submit = trpc.intake.submit.useMutation();
  const [f, setF] = useState({
    name: '', positionType: 'goalie' as 'goalie' | 'field',
    born: '', year: '', grip: '', number: '',
    club: '', championship: '', email: '',
    photoUrl: '', cloudLinks: '', seasonLabel: '2026/27',
    firstVideoUrl: '', firstVideoTitle: '', achievements: '', comment: '',
  });
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value });

  const send = () => {
    setErr('');
    if (!f.name.trim()) return setErr('Укажите имя и фамилию игрока');
    submit.mutate({
      name: f.name.trim(),
      positionType: f.positionType,
      born: f.born.trim(), year: f.year.trim(), grip: f.grip.trim(),
      number: Number(f.number) || 0,
      club: f.club.trim(), championship: f.championship.trim(), email: f.email.trim(),
      photoUrl: f.photoUrl.trim(),
      cloudLinks: f.cloudLinks.split('\n').map((s) => s.trim()).filter(Boolean)
        .map((s) => { const [label, ...rest] = s.split('|'); return { label: (label || '').trim(), url: (rest.join('|') || '').trim() }; })
        .filter((l) => l.url),
      seasonLabel: f.seasonLabel.trim(),
      firstVideoUrl: f.firstVideoUrl.trim(), firstVideoTitle: f.firstVideoTitle.trim(),
      achievements: f.achievements.split('\n').map((s) => s.trim()).filter(Boolean).map((t) => ({ title: t, detail: '' })),
      comment: f.comment.trim(),
    }, { onSuccess: () => setDone(true), onError: (e) => setErr(errText(e)) });
  };

  const field = (label: string, key: keyof typeof f, placeholder = '', type: string = 'text') => (
    <label style={{ display: 'block', marginBottom: 14 }}>
      <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>{label}</span>
      <input className="admin-input" style={{ marginTop: 6, width: '100%' }} type={type} value={f[key]} onChange={set(key)} placeholder={placeholder} />
    </label>
  );

  return (
    <div style={{ minHeight: '100vh', background: 'var(--navy)', color: 'var(--frost)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="glass" style={{ maxWidth: 560, width: '100%', borderRadius: 22, padding: '30px 26px' }}>
        <p className="tag" style={{ marginBottom: 6 }}>Sportcv.ru</p>

        {done ? (
          <>
            <h1 className="font-display" style={{ fontSize: 24, margin: '6px 0 10px' }}>Анкета <span style={{ color: 'var(--bright)' }}>отправлена</span></h1>
            <p style={{ color: 'var(--ice)', fontSize: 14 }}>
              Мы проверим данные и создадим страницу игрока. Ссылку пришлём вам в ответном письме или мессенджере — обычно в течение дня.
            </p>
          </>
        ) : (
          <>
            <h1 className="font-display" style={{ fontSize: 24, margin: '6px 0 10px' }}>Анкета <span style={{ color: 'var(--bright)' }}>игрока</span></h1>
            <p style={{ color: 'var(--ice)', fontSize: 14, marginBottom: 20 }}>
              Заполните основные данные — по ним мы создадим персональную страницу. Видео и достижения можно добавить позже.
            </p>

            {field('Имя и фамилия игрока *', 'name', 'Александр Быстров')}
            <label style={{ display: 'block', marginBottom: 14 }}>
              <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Амплуа</span>
              <select className="admin-input" style={{ marginTop: 6, width: '100%' }} value={f.positionType} onChange={set('positionType')}>
                <option value="goalie">Вратарь</option>
                <option value="field">Полевой игрок</option>
              </select>
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {field('Дата рождения (необязательно)', 'born', '', 'date')}
              {field('Год рождения', 'year', '2013')}
              {field('Хват', 'grip', 'Левый')}
              {field('Игровой номер', 'number', '1', 'number')}
            </div>
            {field('Клуб', 'club', 'ХК «Центр»')}
            {field('Чемпионат', 'championship', 'Первенство Москвы, 2013 г.р.')}
            {field('Email семьи (пришлём ссылки для добавления видео, статистики и уведомим, если кто-то захочет связаться)', 'email', 'family@example.com')}
            {field('Ссылка на фото игрока', 'photoUrl', 'https://… (облако, любой прямой адрес)')}
            <label style={{ display: 'block', marginBottom: 14 }}>
              <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Облачные архивы с фото/видео (по одному на строку: «Название | ссылка»)</span>
              <textarea className="admin-input" style={{ marginTop: 6, width: '100%' }} rows={2} value={f.cloudLinks} onChange={set('cloudLinks')}
                placeholder={'Фото сезона | https://cloud.mail.ru/…\nВидео голов | https://disk.yandex.ru/…'} />
            </label>
            {field('Текущий сезон', 'seasonLabel', '2026/27')}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {field('Ссылка на первое видео', 'firstVideoUrl', 'https://vkvideo.ru/…')}
              {field('Название матча', 'firstVideoTitle', 'Центр — Метеор 20.09.2026')}
            </div>
            <label style={{ display: 'block', marginBottom: 14 }}>
              <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Достижения (по одному на строку)</span>
              <textarea className="admin-input" style={{ marginTop: 6, width: '100%' }} rows={3} value={f.achievements} onChange={set('achievements')}
                placeholder={'Второе место в Первенстве Москвы 2013\nЛучший вратарь турнира «Кубок льда»'} />
            </label>
            <label style={{ display: 'block', marginBottom: 6 }}>
              <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Комментарий (необязательно)</span>
              <textarea className="admin-input" style={{ marginTop: 6, width: '100%' }} rows={2} value={f.comment} onChange={set('comment')} />
            </label>

            {err && <p style={{ color: '#ff8a8a', fontSize: 13, margin: '8px 0' }}>{err}</p>}

            <button className="btn btn-solid" style={{ width: '100%', marginTop: 14, padding: '14px' }} onClick={send} disabled={submit.isPending}>
              {submit.isPending ? 'Отправляем…' : 'Отправить анкету'}
            </button>
            <p style={{ color: 'rgba(140,180,231,.6)', fontSize: 12, marginTop: 14 }}>
              Нажимая «Отправить», вы подтверждаете, что являетесь законным представителем игрока и соглашаетесь на обработку и публикацию данных ребёнка для создания страницы на sportcv.ru. Подробнее — в <a href="/privacy" target="_blank" style={{ color: 'var(--bright)' }}>политике конфиденциальности</a>. Удалить страницу можно в любой момент: ask@sportcv.ru.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
