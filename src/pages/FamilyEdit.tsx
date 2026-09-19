import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import '../portfolio.css';
import { trpc } from '@/providers/trpc';

/* Страница семьи: добавление ссылки на видео по секретной ссылке */
export default function FamilyEdit() {
  const { slug } = useParams<{ slug: string }>();
  const [params] = useSearchParams();
  const key = params.get('key') ?? '';

  const q = trpc.portfolio.familyGetPlayer.useQuery({ slug: slug ?? '', key }, { retry: false });
  const addVideo = trpc.portfolio.familyAddVideo.useMutation();

  const [seasonId, setSeasonId] = useState<number | null>(null);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');

  const submit = () => {
    setErr('');
    const sid = seasonId ?? q.data?.seasons?.[q.data.seasons.length - 1]?.id;
    if (!sid) return setErr('Не выбран сезон');
    if (!url.trim()) return setErr('Вставьте ссылку на видео');
    if (!title.trim()) return setErr('Напишите название матча');
    addVideo.mutate(
      { slug: slug ?? '', key, seasonId: sid, url: url.trim(), title: title.trim() },
      { onSuccess: () => setDone(true), onError: (e) => setErr(e.message) },
    );
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--navy)', color: 'var(--frost)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="glass" style={{ maxWidth: 480, width: '100%', borderRadius: 22, padding: '30px 26px' }}>
        <p className="tag" style={{ marginBottom: 6 }}>Sportcv.ru</p>

        {q.isPending && <p style={{ color: 'var(--ice)' }}>Проверяем ссылку…</p>}

        {(q.isError || (q.data && !q.data.name)) && (
          <>
            <h1 className="font-display" style={{ fontSize: 22, margin: '6px 0 10px' }}>Ссылка недействительна</h1>
            <p style={{ color: 'var(--ice)', fontSize: 14 }}>Попросите организатора прислать новую ссылку для добавления видео.</p>
          </>
        )}

        {q.data?.name && !done && (
          <>
            <h1 className="font-display" style={{ fontSize: 22, margin: '6px 0 10px' }}>
              Добавить видео <span style={{ color: 'var(--bright)' }}>{q.data.name}</span>
            </h1>
            <p style={{ color: 'var(--ice)', fontSize: 14, marginBottom: 20 }}>
              Вставьте ссылку на трансляцию или запись матча (VK Видео или YouTube) — видео появится на странице игрока.
            </p>

            {q.data.seasons.length > 1 && (
              <label style={{ display: 'block', marginBottom: 14 }}>
                <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Сезон</span>
                <select className="admin-input" style={{ marginTop: 6, width: '100%' }}
                  value={seasonId ?? q.data.seasons[q.data.seasons.length - 1].id}
                  onChange={(e) => setSeasonId(Number(e.target.value))}>
                  {q.data.seasons.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </label>
            )}

            <label style={{ display: 'block', marginBottom: 14 }}>
              <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Ссылка на видео</span>
              <input className="admin-input" style={{ marginTop: 6, width: '100%' }} value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://vkvideo.ru/video-226727605_456240472" inputMode="url" />
            </label>

            <label style={{ display: 'block', marginBottom: 6 }}>
              <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Название матча</span>
              <input className="admin-input" style={{ marginTop: 6, width: '100%' }} value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Метеор — Центр 13.09.2026" />
            </label>

            {err && <p style={{ color: '#ff8a8a', fontSize: 13, margin: '8px 0' }}>{err}</p>}

            <button className="btn btn-solid" style={{ width: '100%', marginTop: 14, padding: '14px' }}
              onClick={submit} disabled={addVideo.isPending}>
              {addVideo.isPending ? 'Добавляем…' : 'Добавить видео'}
            </button>
            <p style={{ color: 'rgba(140,180,231,.6)', fontSize: 12, marginTop: 14 }}>
              В полной версии команда Sportcv добавляет таймкоды и разбор ИИ после каждого матча.
            </p>
          </>
        )}

        {done && (
          <>
            <h1 className="font-display" style={{ fontSize: 22, margin: '6px 0 10px' }}>Готово! <span style={{ color: 'var(--bright)' }}>Видео добавлено</span></h1>
            <p style={{ color: 'var(--ice)', fontSize: 14, marginBottom: 18 }}>Оно уже появилось на странице игрока в разделе «Трансляции матчей».</p>
            <a className="btn btn-solid" style={{ display: 'block', textAlign: 'center', padding: '14px' }} href={`/p/${slug}#broadcasts`}>Открыть страницу игрока</a>
            <button className="btn btn-ghost" style={{ width: '100%', marginTop: 10, padding: '12px' }}
              onClick={() => { setDone(false); setUrl(''); setTitle(''); }}>Добавить ещё одно</button>
          </>
        )}
      </div>
    </div>
  );
}
