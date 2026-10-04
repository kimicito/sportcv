import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import '../portfolio.css';
import { trpc } from '@/providers/trpc';
import { errText } from '@/lib/errText';
import { matchStatLabels } from '@contracts/statTemplates';

/* Страница семьи: добавление ссылки на видео по секретной ссылке */
export default function FamilyEdit() {
  const { slug } = useParams<{ slug: string }>();
  const [params] = useSearchParams();
  const key = params.get('key') ?? '';

  const q = trpc.portfolio.familyGetPlayer.useQuery({ slug: slug ?? '', key }, { retry: false });
  const addVideo = trpc.portfolio.familyAddVideo.useMutation();
  const updateCard = trpc.portfolio.familyUpdateCard.useMutation();
  const addPhoto = trpc.portfolio.familyAddPhoto.useMutation();
  const delPhoto = trpc.portfolio.familyDeletePhoto.useMutation();
  const addAch = trpc.portfolio.familyAddAchievement.useMutation();
  const delAch = trpc.portfolio.familyDeleteAchievement.useMutation();
  const addSeason = trpc.portfolio.familyAddSeason.useMutation();
  const requestClip = trpc.portfolio.familyRequestClip.useMutation();
  const [newSeason, setNewSeason] = useState('');
  const [clipVideoId, setClipVideoId] = useState<number | null>(null);
  const [clipComment, setClipComment] = useState('');
  const [clipMsg, setClipMsg] = useState('');

  const [seasonId, setSeasonId] = useState<number | null>(null);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const [m1, setM1] = useState('');
  const [m2, setM2] = useState('');
  const [m3, setM3] = useState('');
  const [card, setCard] = useState<null | {
    name: string; number: number; position: string; club: string; team: string; born: string;
    grip: string; year: string; motto: string; championship: string; photoUrl: string;
    cloudLinks: { label: string; url: string }[];
  }>(null);
  const [cardMsg, setCardMsg] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [caption, setCaption] = useState('');
  const [achTitle, setAchTitle] = useState('');
  const [achDetail, setAchDetail] = useState('');
  const cardData = q.data && !q.data.isDemo ? q.data.card : null;
  if (cardData && !card) {
    setCard({ name: q.data?.name ?? '', number: cardData.number ?? 0, position: cardData.position ?? '', club: cardData.club ?? '', team: cardData.team ?? '', born: cardData.born ?? '', grip: cardData.grip ?? '', year: cardData.year ?? '', motto: cardData.motto ?? '', championship: cardData.championship ?? '', photoUrl: cardData.photoUrl ?? '', cloudLinks: cardData.cloudLinks ?? [] });
  }
  const paid = !!q.data && !q.data.isDemo;
  const lastSeasonId = q.data?.seasons?.length ? q.data.seasons[q.data.seasons.length - 1].id : null;

  const uploadFamilyPhoto = async (file: File, asProfile: boolean) => {
    if (!paid) return;
    setPhotoBusy(true);
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', 0.85));
      const r = await fetch(`/api/upload-family-photo?slug=${encodeURIComponent(slug ?? '')}&key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Ошибка загрузки');
      if (asProfile) {
        setCard((c) => c ? { ...c, photoUrl: j.url } : c);
        setCardMsg('Фото профиля загружено — нажмите «Сохранить анкету»');
      } else {
        const sid = seasonId ?? lastSeasonId;
        if (!sid) throw new Error('Не выбран сезон');
        addPhoto.mutate({ slug: slug ?? '', key, seasonId: sid, url: j.url, caption }, { onSuccess: () => { setCaption(''); q.refetch(); }, onError: (e) => setErr(errText(e)) });
      }
    } catch (e) { setErr(errText(e)); }
    setPhotoBusy(false);
  };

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
            {paid ? (
              <div style={{ color: 'var(--ice)', fontSize: 14, marginBottom: 12, lineHeight: 1.6 }}>
                <p style={{ margin: '0 0 4px' }}><b style={{ color: 'var(--frost)' }}>1.</b> Добавьте матч и статистику — итоги сезона посчитаются сами</p>
                <p style={{ margin: '0 0 4px' }}><b style={{ color: 'var(--frost)' }}>2.</b> Заполните анкету и фото ниже — это видят тренеры</p>
                <p style={{ margin: 0 }}><b style={{ color: 'var(--frost)' }}>3.</b> Таймкоды и разбор матча мы добавим сами</p>
              </div>
            ) : (
              <p style={{ color: 'var(--ice)', fontSize: 14, marginBottom: 12 }}>
                Вставьте ссылку на трансляцию или запись матча (VK Видео, YouTube или другая видеоплатформа) — видео появится на странице игрока.
              </p>
            )}
            {paid && (
              <p style={{ marginBottom: 20 }}>
                <a href="/files/pamyatka-dlya-semi.pdf" target="_blank" rel="noopener"
                  style={{ color: 'var(--bright)', fontSize: 14, textDecoration: 'underline', textUnderlineOffset: 3 }}>
                  📄 Памятка: как заполнить страницу (PDF, 3 стр.)
                </a>
              </p>
            )}

            {(q.data.seasons.length > 0) && (paid || q.data.seasons.length > 1) && (
              <label style={{ display: 'block', marginBottom: paid ? 4 : 14 }}>
                <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Сезон</span>
                <select className="admin-input" style={{ marginTop: 6, width: '100%' }}
                  value={seasonId ?? q.data.seasons[q.data.seasons.length - 1].id}
                  onChange={(e) => setSeasonId(Number(e.target.value))}>
                  {q.data.seasons.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </label>
            )}
            {paid && (
              <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                <input className="admin-input" style={{ flex: 1 }} placeholder="Новый сезон, напр. 2026/27" value={newSeason} onChange={(e) => setNewSeason(e.target.value)} />
                <button className="admin-mini" disabled={addSeason.isPending}
                  onClick={() => {
                    if (!newSeason.trim()) return;
                    addSeason.mutate({ slug: slug ?? '', key, label: newSeason.trim() },
                      { onSuccess: () => { setNewSeason(''); q.refetch(); }, onError: (e) => setErr(errText(e)) });
                  }}>+ Сезон</button>
              </div>
            )}

            <label style={{ display: 'block', marginBottom: 14 }}>
              <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Ссылка на видео</span>
              <input className="admin-input" style={{ marginTop: 6, width: '100%' }} value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://vkvideo.ru/video-226727605_456240472" inputMode="url" />
              <span style={{ display: 'block', fontSize: 12, color: 'rgba(140,180,231,.6)', marginTop: 5 }}>
                Откройте трансляцию в браузере и скопируйте адрес страницы
              </span>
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
                    <label><span style={{ fontSize: 11, color: 'var(--ice)' }}>{matchStatLabels(q.data.sport ?? 'hockey', 'goalie')[0][1]}</span>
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
                  Только цифры этого игрока в этом матче. Не помните точно — оставьте пустым. Итоги сезона посчитаются сами.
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

            {paid && (q.data?.videos?.length ?? 0) > 0 && (
              <div style={{ marginTop: 24, padding: 16, borderRadius: 12, border: '1px solid rgba(140,180,231,.2)' }}>
                <h2 className="font-display" style={{ fontSize: 18, margin: '0 0 8px' }}>Нарезка лучших моментов</h2>
                <p style={{ color: 'rgba(140,180,231,.6)', fontSize: 12, marginBottom: 12 }}>
                  Выберите матч и напишите, какие моменты важны (например: «гол во 2-м периоде, сейв на 35:10»). Команда SportCV вырежет фрагменты из трансляции и добавит нарезку на страницу игрока — обычно в течение 1–2 дней. Это отдельная услуга, стоимость согласуем с вами после заявки.
                </p>
                <label style={{ display: 'block', marginBottom: 12 }}>
                  <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Матч</span>
                  <select className="admin-input" style={{ marginTop: 6, width: '100%' }}
                    value={clipVideoId ?? q.data!.videos![0].id}
                    onChange={(e) => setClipVideoId(Number(e.target.value))}>
                    {q.data!.videos!.map((v) => (
                      <option key={v.id} value={v.id}>{v.title}</option>
                    ))}
                  </select>
                </label>
                <label style={{ display: 'block', marginBottom: 12 }}>
                  <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Какие моменты вырезать (необязательно)</span>
                  <textarea className="admin-input" style={{ marginTop: 6, width: '100%' }} rows={2}
                    placeholder="Например: гол на 12:40, опасный момент в 3-м периоде"
                    value={clipComment} onChange={(e) => setClipComment(e.target.value)} />
                </label>
                {clipMsg && <p style={{ color: clipMsg.startsWith('Заявка') ? 'var(--bright)' : '#ff8a8a', fontSize: 13, margin: '0 0 10px' }}>{clipMsg}</p>}
                <button className="btn btn-solid" style={{ width: '100%', padding: '12px' }}
                  disabled={requestClip.isPending || q.data!.clipRequests!.includes(clipVideoId ?? q.data!.videos![0].id)}
                  onClick={() => {
                    const vid = clipVideoId ?? q.data!.videos![0].id;
                    requestClip.mutate({ slug: slug ?? '', key, videoId: vid, comment: clipComment.trim() },
                      { onSuccess: () => { setClipMsg('Заявка отправлена — мы свяжемся с вами'); setClipComment(''); q.refetch(); },
                        onError: (e) => setClipMsg(errText(e)) });
                  }}>
                  {q.data!.clipRequests!.includes(clipVideoId ?? q.data!.videos![0].id)
                    ? 'Заявка по этому матчу уже отправлена'
                    : requestClip.isPending ? 'Отправляем…' : 'Заказать нарезку'}
                </button>
              </div>
            )}

            {paid && card && (
              <>
                <h2 className="font-display" style={{ fontSize: 18, margin: '28px 0 12px' }}>Анкета игрока</h2>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 14 }}>
                  <div style={{ width: 72, height: 90, borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(140,180,231,.25)', background: 'rgba(255,255,255,.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ice)', fontSize: 11, textAlign: 'center', flexShrink: 0 }}>
                    {card.photoUrl ? <img src={card.photoUrl} alt="Фото" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : 'нет фото'}
                  </div>
                  <label className="btn btn-ghost" style={{ padding: '8px 16px', fontSize: 13, cursor: 'pointer' }}>
                    {photoBusy ? 'Загружаю…' : 'Фото профиля'}
                    <input type="file" accept="image/*" style={{ display: 'none' }} disabled={photoBusy}
                      onChange={(e) => { const fl = e.target.files?.[0]; if (fl) uploadFamilyPhoto(fl, true); e.target.value = ''; }} />
                  </label>
                </div>
                {([
                  ['name', 'Имя и фамилия', 'text'], ['number', 'Номер', 'number'], ['position', 'Амплуа', 'text'],
                  ['club', 'Клуб', 'text'], ['team', 'Команда', 'text'], ['born', 'Дата рождения', 'date'],
                  ['grip', (q.data?.sport ?? 'hockey') === 'football' ? 'Ударная нога' : 'Хват', 'text'], ['year', 'Год рождения', 'text'], ['championship', 'Чемпионат', 'text'],
                ] as const).map(([k, label, type]) => (
                  <label key={k} style={{ display: 'block', marginBottom: 12 }}>
                    <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>{label}</span>
                    <input className="admin-input" style={{ marginTop: 6, width: '100%' }} type={type}
                      value={String(card[k] ?? '')}
                      onChange={(e) => setCard({ ...card, [k]: k === 'number' ? Number(e.target.value) : e.target.value })} />
                  </label>
                ))}
                <label style={{ display: 'block', marginBottom: 12 }}>
                  <span style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Девиз</span>
                  <textarea className="admin-input" style={{ marginTop: 6, width: '100%' }} rows={2} value={card.motto}
                    onChange={(e) => setCard({ ...card, motto: e.target.value })} />
                </label>
                <p style={{ fontSize: 12, color: 'var(--ice)', letterSpacing: '.08em', textTransform: 'uppercase', margin: '6px 0 8px' }}>Ссылки на облака с видео</p>
                {card.cloudLinks.map((l, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                    <input className="admin-input" style={{ flex: 1, minWidth: 110 }} placeholder="Яндекс Диск" value={l.label}
                      onChange={(e) => { const c = [...card.cloudLinks]; c[i] = { ...l, label: e.target.value }; setCard({ ...card, cloudLinks: c }); }} />
                    <input className="admin-input" style={{ flex: 2, minWidth: 160 }} placeholder="https://disk.yandex.ru/..." value={l.url}
                      onChange={(e) => { const c = [...card.cloudLinks]; c[i] = { ...l, url: e.target.value }; setCard({ ...card, cloudLinks: c }); }} />
                    <button className="admin-mini danger" onClick={() => setCard({ ...card, cloudLinks: card.cloudLinks.filter((_, j) => j !== i) })}>✕</button>
                  </div>
                ))}
                <button className="admin-mini" onClick={() => setCard({ ...card, cloudLinks: [...card.cloudLinks, { label: '', url: '' }] })}>+ Ссылка</button>
                {cardMsg && <p style={{ color: 'var(--bright)', fontSize: 13, margin: '10px 0 0' }}>{cardMsg}</p>}
                <button className="btn btn-solid" style={{ width: '100%', marginTop: 14, padding: '12px' }}
                  disabled={updateCard.isPending}
                  onClick={() => updateCard.mutate({ slug: slug ?? '', key, ...card }, { onSuccess: () => setCardMsg('Анкета сохранена'), onError: (e) => setCardMsg(errText(e)) })}>
                  {updateCard.isPending ? 'Сохраняем…' : 'Сохранить анкету'}
                </button>

                <h2 className="font-display" style={{ fontSize: 18, margin: '28px 0 12px' }}>Фото игрока (галерея)</h2>
                <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                  <input className="admin-input" style={{ flex: 1, minWidth: 160 }} placeholder="Подпись (необязательно)" value={caption} onChange={(e) => setCaption(e.target.value)} />
                  <label className="btn btn-ghost" style={{ padding: '8px 16px', fontSize: 13, cursor: 'pointer' }}>
                    {photoBusy ? 'Загружаю…' : '+ Фото'}
                    <input type="file" accept="image/*" style={{ display: 'none' }} disabled={photoBusy}
                      onChange={(e) => { const fl = e.target.files?.[0]; if (fl) uploadFamilyPhoto(fl, false); e.target.value = ''; }} />
                  </label>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  {(q.data.photos ?? []).map((p) => (
                    <div key={p.id} style={{ position: 'relative' }}>
                      <img src={p.url} alt={p.caption} style={{ width: '100%', borderRadius: 10, display: 'block' }} />
                      <button className="admin-mini danger" style={{ position: 'absolute', top: 6, right: 6 }}
                        onClick={() => delPhoto.mutate({ slug: slug ?? '', key, id: p.id }, { onSuccess: () => q.refetch() })}>✕</button>
                    </div>
                  ))}
                </div>

                <h2 className="font-display" style={{ fontSize: 18, margin: '28px 0 12px' }}>Достижения</h2>
                {(q.data.achievements ?? []).map((a) => (
                  <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid rgba(140,180,231,.12)' }}>
                    <div><b style={{ fontSize: 14 }}>{a.title}</b>{a.detail && <small style={{ display: 'block', color: 'var(--ice)' }}>{a.detail}</small>}</div>
                    <button className="admin-mini danger" onClick={() => delAch.mutate({ slug: slug ?? '', key, id: a.id }, { onSuccess: () => q.refetch() })}>✕</button>
                  </div>
                ))}
                <input className="admin-input" style={{ width: '100%', marginTop: 10 }} placeholder="Название (напр. 1 место, турнир «Кубок…»)" value={achTitle} onChange={(e) => setAchTitle(e.target.value)} />
                <input className="admin-input" style={{ width: '100%', marginTop: 8 }} placeholder="Подробности (необязательно)" value={achDetail} onChange={(e) => setAchDetail(e.target.value)} />
                <button className="admin-mini" style={{ marginTop: 8 }}
                  onClick={() => {
                    const sid = seasonId ?? lastSeasonId;
                    if (!achTitle.trim() || !sid) return;
                    addAch.mutate({ slug: slug ?? '', key, seasonId: sid, title: achTitle.trim(), detail: achDetail.trim() },
                      { onSuccess: () => { setAchTitle(''); setAchDetail(''); q.refetch(); }, onError: (e) => setErr(errText(e)) });
                  }}>+ Достижение</button>
              </>
            )}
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
