import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import '../portfolio.css';
import { trpc } from '@/providers/trpc';
import { errText } from '@/lib/errText';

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
  const [m1, setM1] = useState('');
  const [m2, setM2] = useState('');
  const [m3, setM3] = useState('');

  const submit = () => {
    setErr('');
    const sid = seasonId ?? q.data?.seasons?.[q.data.seasons.length - 1]?.id;
    if (!sid) return setErr('Не выбран сезон');
    if (!url.trim()) return setErr('Вставьте ссылку на видео');
    if (!title.trim()) return setErr('Напишите название матча');
    const paid = q.data && !q.data.isDemo;
    const goalie = q.data?.positionType === 'goalie';
    const stats = paid ? (goalie
      ? { matchShots: m1 ? Number(m1) : undefined, matchGoals: m2 ? Number(m2) : undefined, matchMinutes: m3 ? Number(m3) : undefined }
      : { matchScored: m1 ? Number(m1) : undefined, matchAssists: m2 ? Number(m2) : undefined }) : {};
    addVideo.mutate(
      { slug: slug ?? '', key, seasonId: sid, url: url.trim(), title: title.trim(), ...stats },
      { onSuccess: () => setDone(true), onError: (e) => setErr(errText(e)) },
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
              Вставьте ссылку на трансляцию или запись матча (VK Видео, YouTube или другая видеоплатформа) — видео появится на странице игрока.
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

            {q.data && !q.data.isDemo && (
              <div style={{ margin: '16px 0 4px', padding: '14px 16px', borderRadius: 14, border: '1px solid rgba(77,159,255,.25)', background: 'rgba(77,159,255,.06)' }}>
                <p style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase', marginBottom: 10 }}>
                  Статистика матча (необязательно)
                </p>
                {q.data.positionType === 'goalie' ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                    <label><span style={{ fontSize: 11, color: 'var(--ice)' }}>Броски в створ</span>
                      <input className="admin-input" style={{ marginTop: 4, width: '100%' }} inputMode="numeric" value={m1} onChange={(e) => setM1(e.target.value.replace(/\D/g, ''))} placeholder="30" /></label>
                    <label><span style={{ fontSize: 11, color: 'var(--ice)' }}>Пропущено</span>
                      <input className="admin-input" style={{ marginTop: 4, width: '100%' }} inputMode="numeric" value={m2} onChange={(e) => setM2(e.target.value.replace(/\D/g, ''))} placeholder="2" /></label>
                    <label><span style={{ fontSize: 11, color: 'var(--ice)' }}>Минут на поле</span>
                      <input className="admin-input" style={{ marginTop: 4, width: '100%' }} inputMode="numeric" value={m3} onChange={(e) => setM3(e.target.value.replace(/\D/g, ''))} placeholder="60" /></label>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <label><span style={{ fontSize: 11, color: 'var(--ice)' }}>Голы</span>
                      <input className="admin-input" style={{ marginTop: 4, width: '100%' }} inputMode="numeric" value={m1} onChange={(e) => setM1(e.target.value.replace(/\D/g, ''))} placeholder="1" /></label>
                    <label><span style={{ fontSize: 11, color: 'var(--ice)' }}>Передачи</span>
                      <input className="admin-input" style={{ marginTop: 4, width: '100%' }} inputMode="numeric" value={m2} onChange={(e) => setM2(e.target.value.replace(/\D/g, ''))} placeholder="2" /></label>
                  </div>
                )}
                <p style={{ fontSize: 11, color: 'rgba(140,180,231,.6)', marginTop: 8 }}>
                  Сезонные показатели (игры, % отражённых, очки) посчитаются сами.
                </p>
              </div>
            )}

            {err && <p style={{ color: '#ff8a8a', fontSize: 13, margin: '8px 0' }}>{err}</p>}

            <button className="btn btn-solid" style={{ width: '100%', marginTop: 14, padding: '14px' }}
              onClick={submit} disabled={addVideo.isPending}>
              {addVideo.isPending ? 'Добавляем…' : 'Добавить видео'}
            </button>
            <p style={{ color: 'rgba(140,180,231,.6)', fontSize: 12, marginTop: 14 }}>
              {q.data?.isDemo
          ? 'Если вы закажете поддержку полной версии страницы игрока — команда Sportcv.ru самостоятельно добавит таймкоды и разбор игры с помощью ИИ после каждого матча.'
          : 'Таймкоды и разбор игры с помощью ИИ команда Sportcv.ru добавит самостоятельно после каждого матча.'}
            </p>
          </>
        )}

        {done && (
          <>
            <h1 className="font-display" style={{ fontSize: 22, margin: '6px 0 10px' }}>Готово! <span style={{ color: 'var(--bright)' }}>Видео добавлено</span></h1>
            <p style={{ color: 'var(--ice)', fontSize: 14, marginBottom: 18 }}>Оно уже появилось на странице игрока в разделе «Трансляции матчей».</p>
            <a className="btn btn-solid" style={{ display: 'block', textAlign: 'center', padding: '14px' }} href={`/p/${slug}#broadcasts`}>Открыть страницу игрока</a>
            <button className="btn btn-ghost" style={{ width: '100%', marginTop: 10, padding: '12px' }}
              onClick={() => { setDone(false); setUrl(''); setTitle(''); setM1(''); setM2(''); setM3(''); }}>Добавить ещё одно</button>
          </>
        )}
      </div>
    </div>
  );
}
