import { useState } from 'react';
import '../portfolio.css';
import { trpc } from '@/providers/trpc';
import { errText } from '@/lib/errText';

/* Пробная (бесплатная) страница: минимум полей, карточка создаётся сразу */
export default function Demo() {
  const submit = trpc.intake.submitDemo.useMutation();
  const recover = trpc.intake.recoverDemoLinks.useMutation({
    onSuccess: () => setRecovered(true),
    onError: (e) => setRecoverErr(errText(e)),
  });
  const [recoverEmail, setRecoverEmail] = useState('');
  const [recovered, setRecovered] = useState(false);
  const [recoverErr, setRecoverErr] = useState('');
  const [showRecover, setShowRecover] = useState(false);
  const [f, setF] = useState({
    name: '', positionType: 'goalie' as 'goalie' | 'field',
    born: '', club: '', email: '', photoUrl: '', videoUrl: '', videoTitle: '',
  });
  const [consent, setConsent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoName, setPhotoName] = useState('');
  const [done, setDone] = useState<{ url: string; editUrl?: string } | null>(null);
  const [err, setErr] = useState('');

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value });

  const uploadPhoto = async (file: File) => {
    setErr('');
    if (!file.type.startsWith('image/')) return setErr('Нужен файл изображения (jpg/png/webp)');
    if (file.size > 10 * 1024 * 1024) return setErr('Файл больше 10 МБ');
    setUploading(true);
    try {
      const res = await fetch('/api/upload-demo-photo', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ошибка загрузки');
      setF((prev) => ({ ...prev, photoUrl: `https://sportcv.ru${data.url}` }));
      setPhotoName(file.name);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Не удалось загрузить фото');
    } finally {
      setUploading(false);
    }
  };

  const send = () => {
    setErr('');
    if (!f.photoUrl) return setErr('Загрузите фото игрока или вставьте ссылку на него');
    if (!consent) return setErr('Нужно согласие на публикацию данных');
    submit.mutate({
      name: f.name.trim(), positionType: f.positionType,
      born: f.born.trim(), club: f.club.trim(), email: f.email.trim(),
      photoUrl: f.photoUrl.trim(), videoUrl: f.videoUrl.trim(), videoTitle: f.videoTitle.trim(),
    }, {
      onSuccess: (r) => setDone({ url: r.url, editUrl: r.editUrl }),
      onError: (e) => setErr(errText(e)),
    });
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
        <p className="tag" style={{ marginBottom: 6 }}>Sportcv.ru · бесплатно</p>

        {done ? (
          <>
            <h1 className="font-display" style={{ fontSize: 24, margin: '6px 0 10px' }}>Страница <span style={{ color: 'var(--bright)' }}>готова</span></h1>
            <p style={{ color: 'var(--ice)', fontSize: 14, marginBottom: 18 }}>
              Пробная версия работает 60 дней, потом страница встанет на паузу — данные сохранятся. Сохраните ссылку — она уже живая:
            </p>
            <a className="btn btn-solid" style={{ display: 'block', textAlign: 'center', padding: '14px' }} href={done.url}>Открыть страницу игрока</a>
            <button className="btn btn-ghost" style={{ width: '100%', marginTop: 10, padding: '12px' }}
              onClick={async () => { try { await navigator.clipboard.writeText(done.url); alert('Ссылка скопирована'); } catch { prompt('Скопируйте ссылку:', done.url); } }}>
              Скопировать ссылку
            </button>
            {done.editUrl && (
              <div style={{ marginTop: 18, padding: '14px 16px', borderRadius: 14, border: '1px solid rgba(77,159,255,.35)', background: 'rgba(77,159,255,.08)' }}>
                <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>Ваша ссылка для добавления видео</p>
                <p style={{ color: 'var(--ice)', fontSize: 13, marginBottom: 10 }}>
                  Сохраните её — по ней вы сможете сами добавлять новые матчи и нарезки на страницу в течение всего пробного периода. Посторонним не давайте.
                </p>
                <button className="btn btn-ghost" style={{ width: '100%', padding: '12px' }}
                  onClick={async () => { try { await navigator.clipboard.writeText(done.editUrl!); alert('Ссылка для добавления видео скопирована'); } catch { prompt('Скопируйте ссылку:', done.editUrl); } }}>
                  Скопировать ссылку для видео
                </button>
              </div>
            )}
            <p style={{ color: 'rgba(140,180,231,.65)', fontSize: 12, marginTop: 16 }}>
              В полной версии: статистика сезона и матчей, таймкоды, разбор ИИ, QR-код — 4 950 ₽ + 990 ₽/мес. Напишите нам: ask@sportcv.ru
            </p>
          </>
        ) : (
          <>
            <h1 className="font-display" style={{ fontSize: 24, margin: '6px 0 10px' }}>Пробная страница <span style={{ color: 'var(--bright)' }}>игрока</span></h1>
            <p style={{ color: 'var(--ice)', fontSize: 14, marginBottom: 20 }}>
              Четыре поля — и страница появится сразу. Фото и видео обязательны: без них страница выглядит пустой.
            </p>

            {field('Имя и фамилия игрока *', 'name', 'Иван Буров')}
            <label style={{ display: 'block', marginBottom: 14 }}>
              <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Амплуа</span>
              <select className="admin-input" style={{ marginTop: 6, width: '100%' }} value={f.positionType} onChange={set('positionType')}>
                <option value="goalie">Вратарь</option>
                <option value="field">Полевой игрок</option>
              </select>
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {field('Дата рождения (необязательно)', 'born', '', 'date')}
              {field('Клуб', 'club', 'ХК «Центр»')}
            </div>
            <div style={{ marginBottom: 14 }}>
              <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Фото игрока *</span>
              <div style={{ display: 'flex', gap: 10, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <label className="btn btn-ghost" style={{ fontSize: 14, padding: '10px 20px', cursor: 'pointer', opacity: uploading ? .6 : 1 }}>
                  {uploading ? 'Загружаем…' : photoName ? `Загружено: ${photoName.slice(0, 24)}` : 'Загрузить фото'}
                  <input type="file" accept="image/*" style={{ display: 'none' }} disabled={uploading}
                    onChange={(e) => { const fl = e.target.files?.[0]; if (fl) uploadPhoto(fl); }} />
                </label>
                <span style={{ fontSize: 13, color: 'rgba(140,180,231,.6)' }}>или</span>
                <input className="admin-input" style={{ flex: 1, minWidth: 200 }} value={photoName ? '' : f.photoUrl}
                  onChange={(e) => { setPhotoName(''); setF({ ...f, photoUrl: e.target.value }); }}
                  placeholder="вставьте ссылку на фото" />
              </div>
            </div>
            {field('Ссылка на видео матча * (VK Видео, YouTube или другая видеоплатформа)', 'videoUrl', 'https://vkvideo.ru/video-…')}
            {field('Название матча', 'videoTitle', 'Центр — Метеор 20.09.2026')}
            {field('Email семьи (пришлём ссылки для добавления видео, статистики и уведомим, если кто-то захочет связаться)', 'email', 'family@example.com')}

            {err && <p style={{ color: '#ff8a8a', fontSize: 13, margin: '8px 0' }}>{err}</p>}

            <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', margin: '14px 0 4px', cursor: 'pointer' }}>
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}
                style={{ marginTop: 3, width: 18, height: 18, accentColor: '#4d9fff', flexShrink: 0 }} />
              <span style={{ fontSize: 13, color: 'var(--ice)', lineHeight: 1.5 }}>
                Я — законный представитель игрока и даю согласие на обработку и публикацию персональных данных ребёнка
                (имя, дата рождения, фото, видео, клуб) на sportcv.ru.
                Подробнее — в <a href="/privacy" target="_blank" style={{ color: 'var(--bright)' }}>политике конфиденциальности</a>.
              </span>
            </label>

            <button className="btn btn-solid" style={{ width: '100%', marginTop: 14, padding: '14px', opacity: consent ? 1 : .55 }}
              onClick={send} disabled={submit.isPending || !consent}>
              {submit.isPending ? 'Создаём страницу…' : 'Создать страницу — бесплатно'}
            </button>
            <p style={{ color: 'rgba(140,180,231,.6)', fontSize: 12, marginTop: 14 }}>
              Пробная страница действует 60 дней, затем ставится на паузу — все данные сохраняются и вернутся при переходе на полную версию. Удалить страницу можно в любой момент — напишите на ask@sportcv.ru.
            </p>

            <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid rgba(140,180,231,.15)' }}>
              {!showRecover ? (
                <button style={{ background: 'none', border: 'none', color: 'var(--bright)', fontSize: 13, cursor: 'pointer', padding: 0, textDecoration: 'underline' }}
                  onClick={() => setShowRecover(true)}>
                  Уже создавали страницу? Восстановить ссылки
                </button>
              ) : recovered ? (
                <p style={{ color: '#3fbf6f', fontSize: 14 }}>Если страница была создана с этой почты — ссылки уже отправлены. Проверьте входящие (и папку «Спам»).</p>
              ) : (
                <>
                  <p style={{ fontSize: 13, color: 'var(--ice)', marginBottom: 8 }}>Потеряли ссылку на страницу или ссылку для добавления видео? Введите email, который указывали при создании, — пришлём обе ссылки.</p>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input className="admin-input" style={{ flex: 1 }} type="email" placeholder="family@example.com"
                      value={recoverEmail} onChange={(e) => setRecoverEmail(e.target.value)} />
                    <button className="btn btn-ghost" style={{ padding: '10px 18px', fontSize: 13, whiteSpace: 'nowrap' }}
                      disabled={recover.isPending}
                      onClick={() => { setRecoverErr(''); recover.mutate({ email: recoverEmail.trim() }); }}>
                      {recover.isPending ? 'Отправляем…' : 'Прислать'}
                    </button>
                  </div>
                  {recoverErr && <p style={{ color: '#ff9060', fontSize: 13, marginTop: 8 }}>{recoverErr}</p>}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
