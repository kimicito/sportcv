import { useEffect, useState } from 'react';
import '../portfolio.css';
import './admin.css';
import { trpc } from '@/providers/trpc';
import { errText } from '@/lib/errText';
import { SPORTS, POSITION_TYPES, statTemplate, autoStats, matchStatLabels } from '@contracts/statTemplates';

type StatRow = { label: string; value: number; sortOrder: number };
type TimeRow = { seconds: number; label: string; sortOrder: number };

function secToLabel(sec: number) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function Admin() {
  const utils = trpc.useUtils();
  const [token, setToken] = useState('');
  const [authed, setAuthed] = useState(false);
  const [slug, setSlug] = useState<string>('');
  const [newChild, setNewChild] = useState<{ name: string; slug: string; sport: string; positionType: 'goalie' | 'field' } | null>(null);
  const check = trpc.portfolio.checkToken.useQuery({ token }, { enabled: false });
  const playersQuery = trpc.portfolio.listPlayers.useQuery({ token }, { enabled: authed });
  const query = trpc.portfolio.get.useQuery({ slug: slug || undefined });
  const createPlayer = trpc.portfolio.createPlayer.useMutation({
    onSuccess: () => { utils.portfolio.listPlayers.invalidate(); utils.portfolio.get.invalidate(); },
  });

  const updatePlayer = trpc.portfolio.updatePlayer.useMutation({ onSuccess: () => { utils.portfolio.get.invalidate(); utils.portfolio.listPlayers.invalidate(); } });
  const setDemo = trpc.intake.setDemo.useMutation({ onSuccess: () => { utils.portfolio.get.invalidate(); utils.portfolio.listPlayers.invalidate(); } });
  const setNoIndex = trpc.portfolio.setNoIndex.useMutation({ onSuccess: () => { utils.portfolio.listPlayers.invalidate(); } });
  const addPhoto = trpc.portfolio.addPhoto.useMutation({ onSuccess: () => { utils.portfolio.get.invalidate(); } });
  const deletePhoto = trpc.portfolio.deletePhoto.useMutation({ onSuccess: () => { utils.portfolio.get.invalidate(); } });
  const addAchievement = trpc.portfolio.addAchievement.useMutation({ onSuccess: () => { utils.portfolio.get.invalidate(); } });
  const deleteAchievement = trpc.portfolio.deleteAchievement.useMutation({ onSuccess: () => { utils.portfolio.get.invalidate(); } });
  const upsertSeason = trpc.portfolio.upsertSeason.useMutation({ onSuccess: () => utils.portfolio.get.invalidate() });
  const deleteSeason = trpc.portfolio.deleteSeason.useMutation({ onSuccess: () => utils.portfolio.get.invalidate() });
  const upsertVideo = trpc.portfolio.upsertVideo.useMutation({ onSuccess: () => utils.portfolio.get.invalidate() });
  const familyTokenQ = trpc.portfolio.familyTokenGet.useQuery(
    { token, playerId: Number(query.data?.player?.id ?? 0) },
    { enabled: authed && !!query.data?.player },
  );
  const familyGen = trpc.portfolio.familyTokenGenerate.useMutation({ onSuccess: () => utils.portfolio.familyTokenGet.invalidate() });
  const familyRevoke = trpc.portfolio.familyTokenRevoke.useMutation({ onSuccess: () => utils.portfolio.familyTokenGet.invalidate() });
  const deleteVideo = trpc.portfolio.deleteVideo.useMutation({ onSuccess: () => utils.portfolio.get.invalidate() });
  const addClip = trpc.portfolio.addClip.useMutation({ onSuccess: () => utils.portfolio.get.invalidate() });
  const deleteClip = trpc.portfolio.deleteClip.useMutation({ onSuccess: () => utils.portfolio.get.invalidate() });
  const deletePlayer = trpc.portfolio.deletePlayer.useMutation({
    onSuccess: (r) => { utils.portfolio.listPlayers.invalidate(); setSlug(''); flash(`Профиль ${r?.name ?? ''} удалён`); },
    onError: (e) => flash(errText(e)),
  });

  const [msg, setMsg] = useState('');
  const [filter, setFilter] = useState('');
  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 3000); };

  const login = async () => {
    const r = await check.refetch();
    if (r.data?.ok) setAuthed(true);
    else flash('Неверный токен');
  };

  const d = query.data;
  const [playerForm, setPlayerForm] = useState<Record<string, string | number> | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [cloudForm, setCloudForm] = useState<{ label: string; url: string }[]>([]);
  const uploadPhoto = async (file: File) => {
    if (!pf) return;
    setPhotoBusy(true);
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', 0.85));
      const r = await fetch(`/api/upload-photo?token=${encodeURIComponent(token)}&slug=${encodeURIComponent(String(pf.slug || slug))}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Ошибка загрузки');
      const photoUrl = j.url as string;
      updatePlayer.mutate({ token, id: Number(pf.id), slug: String(pf.slug), name: String(pf.name), number: Number(pf.number), position: String(pf.position), sport: String(pf.sport ?? 'hockey'), positionType: (pf.positionType === 'goalie' ? 'goalie' : 'field') as 'goalie' | 'field', club: String(pf.club), team: String(pf.team ?? ''), born: String(pf.born), grip: String(pf.grip), year: String(pf.year), motto: String(pf.motto ?? ''), email: String(pf.email), photoUrl, cloudLinks: cloudForm }, { onSuccess: () => { setPlayerForm({ ...pf, photoUrl }); flash('Фото загружено'); }, onError: (e) => flash(errText(e)) });
    } catch (e: any) { flash(e.message || 'Ошибка загрузки'); }
    setPhotoBusy(false);
  };
  const [clipBusy, setClipBusy] = useState(false);
  const [clipStart, setClipStart] = useState('');
  const [clipEnd, setClipEnd] = useState('');
  const uploadClip = async (file: File) => {
    if (!videoForm) return;
    if (!videoForm.id) return flash('Сначала сохраните видео, потом добавляйте нарезку');
    const toSec = (s: string) => { const m = /^(\d{1,3}):([0-5]?\d)$/.exec(s.trim()); if (m) return Number(m[1]) * 60 + Number(m[2]); const n = Number(s); return Number.isFinite(n) ? n : NaN; };
    const st = toSec(clipStart || '0'), en = toSec(clipEnd);
    if (!Number.isFinite(st) || !Number.isFinite(en) || en <= st) return flash('Укажите начало и конец нарезки в формате м:сс (конец позже начала)');
    setClipBusy(true);
    try {
      const r = await fetch(`/api/upload-clip?token=${encodeURIComponent(token)}&slug=${encodeURIComponent(String(pf?.slug || slug))}&start=${clipStart || '0'}&end=${clipEnd}`,
        { method: 'POST', headers: { 'Content-Type': file.type || 'video/mp4' }, body: file });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Ошибка загрузки');
      addClip.mutate({ token, videoId: videoForm.id, title: videoForm.title, clipUrl: j.url as string },
        { onSuccess: () => flash('Нарезка готова и добавлена к матчу'), onError: (e) => flash(errText(e)) });
    } catch (e: any) { flash(e.message || 'Ошибка загрузки'); }
    setClipBusy(false);
  };
  const [vkJob, setVkJob] = useState<{ id: string; status: 'running' | 'done' | 'error'; error?: string } | null>(null);
  const vkClip = async () => {
    if (!videoForm?.id) return flash('Сначала сохраните видео, потом запускайте нарезку');
    const toSec = (s: string) => { const m = /^(\d{1,3}):([0-5]?\d)$/.exec(s.trim()); if (m) return Number(m[1]) * 60 + Number(m[2]); const n = Number(s); return Number.isFinite(n) ? n : NaN; };
    const st = toSec(clipStart || '0'), en = toSec(clipEnd);
    if (!Number.isFinite(st) || !Number.isFinite(en) || en <= st) return flash('Укажите начало и конец нарезки в формате м:сс (конец позже начала)');
    try {
      const r = await fetch(`/api/vk-clip?token=${encodeURIComponent(token)}&videoId=${videoForm.id}&start=${encodeURIComponent(clipStart || '0')}&end=${encodeURIComponent(clipEnd)}`, { method: 'POST' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Не удалось запустить');
      setVkJob({ id: j.jobId, status: 'running' });
      flash('Скачивание запущено. Обычно 2–5 минут — можно заниматься другими делами, по готовности придёт письмо.');
      const poll = async () => {
        const sr = await fetch(`/api/vk-clip-status?token=${encodeURIComponent(token)}&id=${j.jobId}`);
        const sj = await sr.json();
        if (sj.status === 'running') { setTimeout(poll, 10000); return; }
        setVkJob({ id: j.jobId, status: sj.status, error: sj.error });
        if (sj.status === 'done' && sj.url) {
          if (videoForm?.id) addClip.mutate({ token, videoId: videoForm.id, title: videoForm.title, clipUrl: sj.url as string });
          flash('Нарезка из VK готова и добавлена к матчу');
        } else if (sj.status === 'error') flash('Ошибка нарезки: ' + (sj.error || 'неизвестная'));
      };
      setTimeout(poll, 10000);
    } catch (e: any) { flash(e.message || 'Ошибка'); }
  };
  const [photoCaption, setPhotoCaption] = useState('');
  const [achForms, setAchForms] = useState<Record<string, { title: string; detail: string }>>({});
  const achFormFor = (sid: number | string) => achForms[String(sid)] ?? { title: '', detail: '' };
  const setAchFormFor = (sid: number | string, v: { title: string; detail: string }) => setAchForms((prev) => ({ ...prev, [String(sid)]: v }));
  const [galleryBusy, setGalleryBusy] = useState(false);
  const uploadGalleryPhoto = async (file: File, seasonId: number) => {
    if (!pf) return;
    setGalleryBusy(true);
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', 0.85));
      const r = await fetch(`/api/upload-photo?token=${encodeURIComponent(token)}&slug=${encodeURIComponent(String(pf.slug || slug))}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Ошибка загрузки');
      addPhoto.mutate({ token, playerId: Number(pf.id), seasonId, url: j.url, caption: photoCaption }, { onSuccess: () => { setPhotoCaption(''); flash('Фото добавлено в галерею'); }, onError: (e) => flash(errText(e)) });
    } catch (e: any) { flash(e.message || 'Ошибка загрузки'); }
    setGalleryBusy(false);
  };
  const [formSlug, setFormSlug] = useState<string | null>(null);
  const shownSlug = formSlug ?? slug;
  const pf = (playerForm && shownSlug === slug) ? playerForm : (d?.player
    ? Object.fromEntries(Object.entries(d.player).filter(([, v]) => typeof v === 'string' || typeof v === 'number')) as Record<string, string | number>
    : null);

  const [seasonForm, setSeasonForm] = useState<{ id?: number; label: string; updated: string; sortOrder: number; stats: StatRow[] } | null>(null);
  const [videoForm, setVideoForm] = useState<{ id?: number; seasonId: number; provider: 'vk' | 'yt'; externalId: string; tag: string; title: string; sub: string; summary: string; isHighlight: boolean; matchShots?: number | null; matchGoals?: number | null; matchMinutes?: number | null; sortOrder: number; times: TimeRow[] } | null>(null);

  useEffect(() => { if (d?.player) { setCloudForm(Array.isArray(d.player.cloudLinks) ? d.player.cloudLinks : []); } }, [d?.player?.id]);

  if (!authed) {
    return (
      <div className="admin-wrap">
        <div className="admin-card glass">
          <h1 className="font-display" style={{ fontSize: 26 }}>Админка</h1>
          <p style={{ color: 'var(--ice)', margin: '8px 0 20px' }}>Введите токен администратора</p>
          <input className="admin-input" type="password" value={token}
            onChange={(e) => setToken(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && login()}
            placeholder="Токен" />
          <button className="btn btn-solid" style={{ width: '100%', marginTop: 14 }} onClick={login}>Войти</button>
          {msg && <p style={{ color: '#ff8e8e', marginTop: 12 }}>{msg}</p>}
        </div>
      </div>
    );
  }

  const players = playersQuery.data ?? [];
  const q = filter.trim().toLowerCase();
  const filteredPlayers = q
    ? players.filter((p) => [p.name, p.slug, p.club, p.team, p.year].some((v) => String(v ?? '').toLowerCase().includes(q)))
    : players;
  const savePlayer = () => {
    if (!pf) return;
    updatePlayer.mutate({ token, id: Number(pf.id), slug: String(pf.slug), name: String(pf.name), number: Number(pf.number), position: String(pf.position), sport: String(pf.sport ?? 'hockey'), positionType: (pf.positionType === 'goalie' ? 'goalie' : 'field') as 'goalie' | 'field', club: String(pf.club), team: String(pf.team ?? ''), born: String(pf.born), grip: String(pf.grip), year: String(pf.year), motto: String(pf.motto ?? ''), email: String(pf.email), photoUrl: String(pf.photoUrl ?? ''), championship: String(pf.championship ?? ''), cloudLinks: cloudForm }, { onSuccess: () => { setSlug(String(pf.slug)); flash('Анкета сохранена'); }, onError: (e) => flash(errText(e)) });
  };

  const selectChild = (s: string) => { setSlug(s); setFormSlug(null); setPlayerForm(null); setSeasonForm(null); setVideoForm(null); setNewChild(null); };

  return (
    <div className="admin-wrap" style={{ maxWidth: 860 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 26 }}>
        <h1 className="font-display" style={{ fontSize: 26 }}>Админка портфолио</h1>
        <a href="/" style={{ color: 'var(--bright)', fontSize: 14 }}>← На сайт</a>
      </div>
      {msg && <p style={{ color: 'var(--bright)', marginBottom: 14 }}>{msg}</p>}

      {/* children */}
      <div className="admin-card glass">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 className="font-display" style={{ fontSize: 20 }}>Дети</h2>
          <button className="btn btn-ghost" style={{ fontSize: 13, padding: '8px 16px' }}
            onClick={() => setNewChild({ name: '', slug: '', sport: 'hockey', positionType: 'field' })}>
            + Ребёнок
          </button>
        </div>
        <input className="admin-input" style={{ marginBottom: 12 }} placeholder="Поиск: имя, клуб, год, адрес страницы…"
          value={filter} onChange={(e) => setFilter(e.target.value)} />
        {filteredPlayers.length === 0 && players.length > 0 && (
          <p style={{ color: 'var(--ice)', fontSize: 13, marginBottom: 10 }}>Никого не найдено по «{filter}».</p>
        )}
        {filteredPlayers.map((p) => (
          <div key={p.id} className="admin-row" style={slug === p.slug ? { borderColor: 'var(--bright)' } : undefined}>
            <div>
              <b>{p.name}</b>{p.isDemo && <span style={{ marginLeft: 8, fontSize: 11, padding: '3px 8px', borderRadius: 8, background: 'rgba(255,180,60,.15)', color: '#ffb43c', border: '1px solid rgba(255,180,60,.4)' }}>ДЕМО</span>}
              <small style={{ display: 'block', color: 'var(--ice)' }}>
                sportcv.ru/p/{p.slug} · {SPORTS.find((x) => x.id === (p.sport ?? 'hockey'))?.label ?? 'Хоккей'} · {p.positionType === 'goalie' ? 'Вратарь' : 'Полевой игрок'}
                {(p.club || p.year) ? ` · ${[p.club, p.year].filter(Boolean).join(' · ')}` : ''}
              </small>
            </div>
            <div className="admin-actions">
              <button className="admin-mini" onClick={() => selectChild(p.slug)}>Открыть</button>
              <a className="admin-mini" href={`/p/${p.slug}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>Сайт ↗</a>
              <button className="admin-mini"
                style={p.isDemo ? { borderColor: '#3fbf6f', color: '#3fbf6f' } : { borderColor: 'rgba(255,120,80,.5)', color: '#ff9060' }}
                onClick={() => {
                  if (p.isDemo) {
                    if (confirm(`Перевести ${p.name} в полную платную версию? Откроются статистика, таймкоды, разборы и QR-код.`))
                      setDemo.mutate({ token, playerId: p.id, isDemo: false });
                  } else {
                    if (confirm(`Вернуть ${p.name} в демо-режим? Статистика, таймкоды, разборы и QR скроются.`))
                      setDemo.mutate({ token, playerId: p.id, isDemo: true });
                  }
                }}>
                {p.isDemo ? '→ Полная' : '→ Демо'}
              </button>
              <button className="admin-mini danger"
                onClick={() => {
                  if (confirm(`Удалить профиль «${p.name}» целиком?\n\nБудут удалены: анкета, все сезоны, статистика, видео, таймкоды, нарезки, фото, достижения и семейный доступ. Восстановить будет нельзя.`)) {
                    if (confirm(`Точно удалить «${p.name}»? Это последнее подтверждение.`))
                      deletePlayer.mutate({ token, id: p.id });
                  }
                }}>
                Удалить
              </button>

            </div>
          </div>
        ))}
        {!slug && players.length > 0 && !newChild && (
          <p style={{ color: 'var(--ice)', fontSize: 13, marginTop: 10 }}>Выберите ребёнка кнопкой «Открыть», чтобы редактировать его данные.</p>
        )}

        {newChild && (
          <div className="admin-form">
            <div className="admin-grid">
              <label className="admin-field"><span>Имя (ИВАН П.)</span>
                <input className="admin-input" value={newChild.name} onChange={(e) => setNewChild({ ...newChild, name: e.target.value })} /></label>
              <label className="admin-field"><span>Адрес страницы (латиница)</span>
                <input className="admin-input" value={newChild.slug} placeholder="ivan-p"
                  onChange={(e) => setNewChild({ ...newChild, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} /></label>
              <label className="admin-field"><span>Спорт</span>
                <select className="admin-input" value={newChild.sport} onChange={(e) => setNewChild({ ...newChild, sport: e.target.value })}>
                  {SPORTS.map((s) => <option key={s.id} value={s.id} disabled={!s.enabled}>{s.label}</option>)}
                </select></label>
              <label className="admin-field"><span>Амплуа</span>
                <select className="admin-input" value={newChild.positionType}
                  onChange={(e) => setNewChild({ ...newChild, positionType: e.target.value as 'goalie' | 'field' })}>
                  {POSITION_TYPES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select></label>
            </div>
            <p style={{ color: 'var(--ice)', fontSize: 13, margin: '10px 0 0' }}>
              Показатели создадутся автоматически: {statTemplate(newChild.sport, newChild.positionType).join(' · ')}
            </p>
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button className="btn btn-solid" style={{ padding: '10px 22px' }}
                onClick={() => createPlayer.mutate({ token, ...newChild }, {
                  onSuccess: () => { setSlug(newChild.slug); setNewChild(null); setPlayerForm(null); flash('Ребёнок добавлен — заполните анкету ниже'); },
                  onError: (e) => flash(errText(e)),
                })}>
                Создать
              </button>
              <button className="btn btn-ghost" style={{ padding: '10px 22px' }} onClick={() => setNewChild(null)}>Отмена</button>
            </div>
          </div>
        )}
      </div>

      {/* player */}
      {slug && pf && (
        <div className="admin-card glass">
          <h2 className="font-display" style={{ fontSize: 20, marginBottom: 18 }}>Анкета игрока</h2>
          <div className="admin-grid">
            {([['name', 'Имя'], ['number', 'Номер'], ['position', 'Амплуа (текст)'], ['club', 'Клуб'], ['born', 'Дата рождения'], ['grip', String(playerForm?.sport ?? 'hockey') === 'football' ? 'Ударная нога' : 'Хват'], ['year', 'Год'], ['email', 'Email семьи (не публикуется — только для уведомлений, можно не заполнять)'], ['championship', 'Чемпионат']] as const).map(([k, label]) => (
              <label key={k} className="admin-field">
                <span>{label}</span>
                <input className="admin-input" type={k === 'born' ? 'date' : 'text'} value={String(pf[k] ?? '')}
                  onChange={(e) => setPlayerForm({ ...pf, [k]: k === 'number' ? Number(e.target.value) : e.target.value })} />
              </label>
            ))}
            <label className="admin-field"><span>Адрес страницы</span>
              <input className="admin-input" value={String(pf.slug ?? '')}
                onChange={(e) => setPlayerForm({ ...pf, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} /></label>
            <label className="admin-field"><span>Тип амплуа (шаблон статистики)</span>
              <select className="admin-input" value={String(pf.positionType ?? 'field')}
                onChange={(e) => setPlayerForm({ ...pf, positionType: e.target.value })}>
                {POSITION_TYPES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select></label>
          </div>
          <div style={{ marginTop: 22 }}>
            <p style={{ fontWeight: 600, marginBottom: 6 }}>Ссылки на облачные архивы</p>
            <p style={{ color: 'var(--ice)', fontSize: 13, marginBottom: 10, maxWidth: 480 }}>Яндекс Диск, Google Drive, Облако Mail.ru и т.п. — если семья хранит фото и видео там. Ссылки появятся на странице игрока в разделе «Фото игрока».</p>
            {cloudForm.map((l, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                <input className="admin-input" style={{ flex: 1, minWidth: 140 }} placeholder="Название (напр. Яндекс Диск)" value={l.label}
                  onChange={(e) => { const c = [...cloudForm]; c[i] = { ...l, label: e.target.value }; setCloudForm(c); }} />
                <input className="admin-input" style={{ flex: 2, minWidth: 200 }} placeholder="https://disk.yandex.ru/..." value={l.url}
                  onChange={(e) => { const c = [...cloudForm]; c[i] = { ...l, url: e.target.value }; setCloudForm(c); }} />
                <button className="admin-mini danger" onClick={() => setCloudForm(cloudForm.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
            <button className="admin-mini" onClick={() => setCloudForm([...cloudForm, { label: '', url: '' }])}>+ Ссылка</button>
            <p style={{ color: 'var(--ice)', fontSize: 12, marginTop: 6 }}>Не забудьте нажать «Сохранить анкету игрока» внизу страницы.</p>
          </div>

          <div style={{ marginTop: 22, display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ width: 120, height: 150, borderRadius: 14, overflow: 'hidden', border: '1px solid rgba(140,180,231,.25)', background: 'rgba(255,255,255,.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ice)', fontSize: 13, textAlign: 'center' }}>
              {pf.photoUrl ? <img src={String(pf.photoUrl)} alt="Фото" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : 'Фото не загружено'}
            </div>
            <div>
              <p style={{ fontWeight: 600, marginBottom: 6 }}>Фото игрока</p>
              <p style={{ color: 'var(--ice)', fontSize: 13, marginBottom: 10, maxWidth: 380 }}>Вертикальное фото лучше всего смотрится на странице. Большой файл сожмётся автоматически.</p>
              <label className="btn btn-ghost" style={{ padding: '10px 22px', cursor: 'pointer', display: 'inline-block' }}>
                {photoBusy ? 'Загружаю…' : 'Выбрать фото'}
                <input type="file" accept="image/*" style={{ display: 'none' }} disabled={photoBusy}
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadPhoto(f); e.target.value = ''; }} />
              </label>
            </div>
          </div>
          <div style={{ marginTop: 18, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            {d?.player && (
              <button className="admin-mini"
                style={d.player.noIndex ? { borderColor: '#3fbf6f', color: '#3fbf6f' } : undefined}
                title={d.player.noIndex ? 'Страница скрыта из поиска Яндекса и Google' : 'Страница видна поисковикам'}
                onClick={() => {
                  if (d.player!.noIndex) {
                    setNoIndex.mutate({ token, playerId: d.player!.id, noIndex: false });
                  } else if (confirm(`Скрыть страницу ${d.player!.name} из поиска? Ссылка работает как раньше, но Яндекс и Google перестанут её находить. По просьбе семьи.`)) {
                    setNoIndex.mutate({ token, playerId: d.player!.id, noIndex: true });
                  }
                }}>
                {d.player.noIndex ? 'Вернуть в поиск' : 'Скрыть из поиска'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* seasons */}
      {slug && d?.player && !d.player.isDemo && (
      <div className="admin-card glass">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <h2 className="font-display" style={{ fontSize: 20 }}>Сезоны и статистика</h2>
          <button className="btn btn-ghost" style={{ fontSize: 13, padding: '8px 16px' }}
            onClick={() => {
              const labels = (d?.seasons ?? []).map((s) => s.label);
              const years = labels.map((l) => Number((/(\d{4})/.exec(l) ?? [])[1])).filter((n) => !isNaN(n));
              const next = (years.length ? Math.max(...years) : new Date().getFullYear()) + 1;
              const tpl = statTemplate(String(d?.player?.sport ?? 'hockey'), String(d?.player?.positionType ?? 'field'));
              setSeasonForm({ label: `${next}/${String(next + 1).slice(2)}`, updated: '', sortOrder: (d?.seasons.length ?? 0), stats: tpl.map((label, i) => ({ label, value: 0, sortOrder: i })) });
            }}>
            + Сезон
          </button>
        </div>
        {d?.seasons.map((s) => (
          <div key={s.id} className="admin-row">
            <div>
              <b>{s.label}</b>
              <small style={{ display: 'block', color: 'var(--ice)' }}>{s.updated}</small>
            </div>
            <div className="admin-actions">
              <button className="admin-mini" onClick={() => setSeasonForm({ id: s.id, label: s.label, updated: s.updated, sortOrder: s.sortOrder, stats: s.stats.map((st) => ({ label: st.label, value: st.value, sortOrder: st.sortOrder })) })}>Править</button>
              <button className="admin-mini danger" onClick={() => { if (confirm(`Удалить сезон ${s.label} со всеми видео?`)) deleteSeason.mutate({ token, id: s.id }, { onSuccess: () => flash('Сезон удалён') }); }}>✕</button>
            </div>
          </div>
        ))}

        {seasonForm && (
          <div className="admin-form">
            <div className="admin-grid">
              <label className="admin-field"><span>Название (2025/26)</span>
                <input className="admin-input" value={seasonForm.label} onChange={(e) => setSeasonForm({ ...seasonForm, label: e.target.value })} /></label>
            </div>
            <p style={{ color: 'var(--ice)', fontSize: 12, margin: '10px 0 0' }}>Строка «Обновлено … после матча …» на странице подставляется автоматически — по последнему матчу со статистикой.</p>
            <div className="admin-grid" style={{ display: 'none' }}>
            </div>
            <p style={{ color: 'var(--ice)', fontSize: 13, margin: '14px 0 8px' }}>Показатели:</p>
            {(() => {
              const autoLabels = autoStats(String(d?.player?.sport ?? 'hockey'), String(d?.player?.positionType ?? 'field'));
              const auto = (label: string) => autoLabels.includes(label);
              return seasonForm.stats.map((st, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                  <input className="admin-input" style={{ flex: 2 }} value={st.label} placeholder="Название"
                    onChange={(e) => { const stats = [...seasonForm.stats]; stats[i] = { ...st, label: e.target.value }; setSeasonForm({ ...seasonForm, stats }); }} />
                  <input className="admin-input" style={{ flex: 1, opacity: auto(st.label) ? .5 : 1 }} type="number" value={st.value} placeholder="0"
                    disabled={auto(st.label)} title={auto(st.label) ? 'Считается автоматически из статистики матчей' : undefined}
                    onChange={(e) => { const stats = [...seasonForm.stats]; stats[i] = { ...st, value: Number(e.target.value) }; setSeasonForm({ ...seasonForm, stats }); }} />
                  {auto(st.label) && <span style={{ alignSelf: 'center', fontSize: 12, color: 'var(--ice)', opacity: .7, whiteSpace: 'nowrap' }}>авто</span>}
                  <button className="admin-mini danger" onClick={() => setSeasonForm({ ...seasonForm, stats: seasonForm.stats.filter((_, j) => j !== i) })}>✕</button>
                </div>
              ));
            })()}
            {(() => {
              const sport = String(d?.player?.sport ?? 'hockey');
              const isGoalie = String(d?.player?.positionType ?? '') === 'goalie';
              const text = isGoalie
                ? (sport === 'football'
                  ? 'Игры, пропущенные голы, сейвы и сухие матчи считаются автоматически из поматчевой статистики видео (удары в створ, голы).'
                  : 'Все показатели вратаря считаются автоматически из поматчевой статистики видео (броски в створ, голы, % времени на поле).')
                : (sport === 'football'
                  ? 'Игры, голы и передачи считаются автоматически из поматчевой статистики видео; карточки заполняются вручную.'
                  : 'Игры, голы, передачи и очки считаются автоматически из поматчевой статистики видео — вручную заполняется только статистика каждого матча.');
              return <p style={{ color: 'var(--ice)', fontSize: 12, opacity: .75, margin: '4px 0 10px' }}>{text}</p>;
            })()}
            <button className="admin-mini" onClick={() => setSeasonForm({ ...seasonForm, stats: [...seasonForm.stats, { label: '', value: 0, sortOrder: seasonForm.stats.length }] })}>+ Показатель</button>
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button className="btn btn-solid" style={{ padding: '10px 22px' }}
                onClick={() => upsertSeason.mutate({ token, ...seasonForm, playerId: d.player!.id, stats: seasonForm.stats.map((s, i) => ({ ...s, sortOrder: i })) }, { onSuccess: () => { setSeasonForm(null); flash('Сезон сохранён'); } })}>
                Сохранить сезон
              </button>
              <button className="btn btn-ghost" style={{ padding: '10px 22px' }} onClick={() => setSeasonForm(null)}>Отмена</button>
            </div>
          </div>
        )}
      </div>
      )}

      {/* family access */}
      {slug && d?.player && (
      <div className="admin-card glass">
        <h2 className="font-display" style={{ fontSize: 20, marginBottom: 10 }}>Доступ для семьи</h2>
        <p style={{ color: 'var(--ice)', fontSize: 13, marginBottom: 14 }}>
          По этой ссылке семья игрока может сама добавлять ссылки на видео (VK Видео, YouTube или другая видеоплатформа) — без доступа к остальным разделам. Отправьте ссылку родителям в мессенджер.
        </p>
        {familyTokenQ.data?.token ? (
          <>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input className="admin-input" readOnly style={{ flex: 1, minWidth: 200, fontSize: 12 }}
                value={`https://sportcv.ru/edit/${d.player.slug}?key=${familyTokenQ.data.token}`}
                onFocus={(e) => e.target.select()} />
              <button className="admin-mini" onClick={() => {
                const link = `https://sportcv.ru/edit/${d.player!.slug}?key=${familyTokenQ.data!.token}`;
                navigator.clipboard.writeText(link).then(() => flash('Ссылка скопирована')).catch(() => flash('Выделите и скопируйте вручную'));
              }}>Скопировать</button>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button className="admin-mini" onClick={() => { if (confirm('Перевыпустить ссылку? Старая перестанет работать.')) familyGen.mutate({ token, playerId: d.player!.id }, { onSuccess: () => flash('Новая ссылка создана') }); }}>Перевыпустить</button>
              <button className="admin-mini danger" onClick={() => { if (confirm('Отозвать доступ семьи? Ссылка перестанет работать.')) familyRevoke.mutate({ token, playerId: d.player!.id }, { onSuccess: () => flash('Доступ отозван') }); }}>Отозвать доступ</button>
            </div>
          </>
        ) : (
          <button className="btn btn-ghost" style={{ fontSize: 13, padding: '8px 16px' }}
            onClick={() => familyGen.mutate({ token, playerId: d.player!.id }, { onSuccess: () => flash('Ссылка создана') })}
            disabled={familyGen.isPending}>
            {familyGen.isPending ? 'Создаём…' : 'Сгенерировать ссылку для семьи'}
          </button>
        )}
      </div>
      )}

      {/* photos */}
      {slug && d?.player && !d.player.isDemo && (
      <div className="admin-card glass">
        <h2 className="font-display" style={{ fontSize: 20, marginBottom: 6 }}>Фото игрока (галерея)</h2>
        <p style={{ color: 'var(--ice)', fontSize: 13, marginBottom: 16 }}>Не более 10 фотографий в сезоне. Фото появятся на странице игрока в разделе «Фото игрока».</p>
        {d?.seasons.map((sn) => (
          <div key={sn.id} style={{ marginBottom: 22 }}>
            <p style={{ fontWeight: 600, marginBottom: 10 }}>Сезон {sn.label} · фото: {(sn.photos ?? []).length}/10</p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
              {(sn.photos ?? []).map((ph) => (
                <div key={ph.id} style={{ position: 'relative', width: 96 }}>
                  <img src={ph.url} alt="" style={{ width: 96, height: 120, objectFit: 'cover', borderRadius: 10 }} />
                  <button className="admin-mini danger" title="Удалить фото"
                    style={{ position: 'absolute', top: 6, right: 6, width: 34, height: 34, padding: 0, fontSize: 16, borderRadius: 10, background: 'rgba(6,12,28,.85)', border: '1.5px solid rgba(255,120,80,.8)', color: '#ff9060', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    onClick={() => { if (confirm('Удалить фото?')) deletePhoto.mutate({ token, id: ph.id }, { onSuccess: () => flash('Фото удалено') }); }}>✕</button>
                  {ph.caption && <small style={{ display: 'block', color: 'var(--ice)', fontSize: 11, marginTop: 4 }}>{ph.caption}</small>}
                </div>
              ))}
            </div>
            {(sn.photos ?? []).length < 10 && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <input className="admin-input" style={{ flex: 1, minWidth: 160 }} placeholder="Подпись (необязательно)" value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)} />
                <label className="btn btn-ghost" style={{ padding: '8px 18px', fontSize: 13, cursor: 'pointer' }}>
                  {galleryBusy ? 'Загружаю…' : '+ Фото'}
                  <input type="file" accept="image/*" style={{ display: 'none' }} disabled={galleryBusy}
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadGalleryPhoto(f, sn.id); e.target.value = ''; }} />
                </label>
              </div>
            )}
          </div>
        ))}
      </div>
      )}

      {/* achievements */}
      {slug && d?.player && !d.player.isDemo && (
      <div className="admin-card glass">
        <h2 className="font-display" style={{ fontSize: 20, marginBottom: 6 }}>Достижения игрока</h2>
        <p style={{ color: 'var(--ice)', fontSize: 13, marginBottom: 16 }}>Медали, турниры, вызовы в сборные — показываются на странице игрока под статистикой, привязаны к сезону.</p>
        {d?.seasons.map((sn) => (
          <div key={sn.id} style={{ marginBottom: 22 }}>
            <p style={{ fontWeight: 600, marginBottom: 10 }}>Сезон {sn.label}</p>
            {(sn.achievements ?? []).map((ac) => (
              <div key={ac.id} className="admin-row" style={{ marginBottom: 8 }}>
                <div>
                  <b>{ac.title}</b>
                  {ac.detail && <small style={{ display: 'block', color: 'var(--ice)' }}>{ac.detail}</small>}
                </div>
                <button className="admin-mini danger" onClick={() => { if (confirm('Удалить достижение?')) deleteAchievement.mutate({ token, id: ac.id }, { onSuccess: () => flash('Удалено') }); }}>✕</button>
              </div>
            ))}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
              <input className="admin-input" style={{ flex: 2, minWidth: 180 }} placeholder="Например: Чемпион Москвы (группа В)" value={achFormFor(sn.id).title}
                onChange={(e) => setAchFormFor(sn.id, { ...achFormFor(sn.id), title: e.target.value })} />
              <input className="admin-input" style={{ flex: 2, minWidth: 160 }} placeholder="Детали (необязательно)" value={achFormFor(sn.id).detail}
                onChange={(e) => setAchFormFor(sn.id, { ...achFormFor(sn.id), detail: e.target.value })} />
              <button className="btn btn-ghost" style={{ padding: '8px 18px', fontSize: 13 }}
                onClick={() => { const af = achFormFor(sn.id); if (!af.title.trim()) return flash('Введите название'); addAchievement.mutate({ token, playerId: d.player!.id, seasonId: sn.id, title: af.title, detail: af.detail }, { onSuccess: () => { setAchFormFor(sn.id, { title: '', detail: '' }); flash('Достижение добавлено'); }, onError: (e) => flash(errText(e)) }); }}>
                + Добавить
              </button>
            </div>
          </div>
        ))}
      </div>
      )}

      {/* videos */}
      {slug && d?.player && (
      <div className="admin-card glass">
        <h2 className="font-display" style={{ fontSize: 20, marginBottom: 18 }}>Видео</h2>
        {d?.seasons.map((s) => (
          <div key={s.id} style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <b style={{ color: 'var(--ice)' }}>Сезон {s.label}</b>
              <button className="btn btn-ghost" style={{ fontSize: 13, padding: '6px 14px' }}
                onClick={() => { setClipStart(''); setClipEnd(''); setVideoForm({ seasonId: s.id, provider: 'vk', externalId: '', tag: '', title: '', sub: '', summary: '', isHighlight: false, sortOrder: s.videos.length, times: [] }); }}>
                + Видео
              </button>
            </div>
            {s.videos.map((v) => (
              <div key={v.id} className="admin-row">
                <div>
                  <b>{v.title}</b>
                  <small style={{ display: 'block', color: 'var(--ice)' }}>{v.provider}:{v.externalId} · таймкодов: {v.times.length}</small>
                </div>
                <div className="admin-actions">
                  <button className="admin-mini" onClick={() => { setClipStart(''); setClipEnd(''); setVideoForm({ id: v.id, seasonId: s.id, provider: v.provider as 'vk' | 'yt', externalId: v.externalId, tag: v.tag, title: v.title, sub: v.sub, summary: v.summary ?? '', isHighlight: v.isHighlight, matchShots: v.matchShots ?? null, matchGoals: v.matchGoals ?? null, matchMinutes: v.matchMinutes ?? (v.matchTimePct != null ? Math.round((60 * v.matchTimePct) / 100) : null), sortOrder: v.sortOrder, times: v.times.map((t) => ({ seconds: t.seconds, label: t.label, sortOrder: t.sortOrder })) }); }}>Править</button>
                  <button className="admin-mini danger" onClick={() => { if (confirm('Удалить видео?')) deleteVideo.mutate({ token, id: v.id }, { onSuccess: () => flash('Видео удалено') }); }}>✕</button>
                </div>
              </div>
            ))}
          </div>
        ))}

        {videoForm && (() => {
          const isDemoPlayer = !!d?.player?.isDemo;
          const isGoalie = String(d?.player?.positionType ?? '') === 'goalie';
          const matchFields = matchStatLabels(String(d?.player?.sport ?? 'hockey'), String(d?.player?.positionType ?? 'field')) as ['matchShots' | 'matchGoals' | 'matchMinutes', string][];
          return (
          <div className="admin-form">
            {isDemoPlayer && (
              <p style={{ color: 'var(--ice)', fontSize: 13, marginBottom: 12, maxWidth: 480 }}>
                Пробная страница: здесь только ссылка на трансляцию и название. Таймкоды, разбор ИИ, статистика матча и нарезки появятся после перехода в полную версию.
              </p>
            )}
            <div className="admin-grid">
              <label className="admin-field"><span>Провайдер</span>
                <select className="admin-input" value={videoForm.provider}
                  onChange={(e) => setVideoForm({ ...videoForm, provider: e.target.value as 'vk' | 'yt' })}>
                  <option value="vk">ВК Видео</option>
                  <option value="yt">YouTube</option>
                </select></label>
              <label className="admin-field"><span>ID видео (oid_id / youtube id)</span>
                <input className="admin-input" value={videoForm.externalId} onChange={(e) => setVideoForm({ ...videoForm, externalId: e.target.value })} placeholder="-226884990_456252388" /></label>
              <label className="admin-field"><span>Заголовок</span>
                <input className="admin-input" value={videoForm.title} onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })} /></label>
            </div>
            {!isDemoPlayer && (
              <div style={{ marginTop: 14, padding: 14, borderRadius: 12, border: '1px solid rgba(140,180,231,.2)' }}>
                <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Нарезки лучших моментов (mp4)</p>
                <p style={{ color: 'var(--ice)', fontSize: 12, marginBottom: 10 }}>
                  Укажите фрагмент и либо загрузите видеофайл, либо нажмите «Скачать фрагмент из VK». Нарезки появятся на странице игрока отдельным разделом под трансляциями; сама трансляция не меняется. Можно несколько нарезок на один матч.
                </p>
                {(d?.seasons.find((x) => x.id === videoForm.seasonId)?.clips ?? [])
                  .filter((cp) => cp.videoId === videoForm.id)
                  .map((cp) => (
                    <div key={cp.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
                      <video src={cp.clipUrl} controls style={{ width: 220, borderRadius: 10 }} />
                      <a className="admin-mini" href={cp.clipUrl} download style={{ textDecoration: 'none' }}>Скачать на ПК</a>
                      <button className="admin-mini danger" onClick={() => { if (confirm('Удалить нарезку?')) deleteClip.mutate({ token, id: cp.id }, { onSuccess: () => flash('Нарезка удалена') }); }}>Удалить</button>
                    </div>
                  ))}
                {videoForm.id ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <input className="admin-input" style={{ width: 76 }} placeholder="0:00" value={clipStart}
                      onChange={(e) => setClipStart(e.target.value)} />
                    <span style={{ color: 'var(--ice)' }}>—</span>
                    <input className="admin-input" style={{ width: 76 }} placeholder="0:30" value={clipEnd}
                      onChange={(e) => setClipEnd(e.target.value)} />
                    <label className="btn btn-ghost" style={{ padding: '8px 16px', fontSize: 13, cursor: 'pointer' }}>
                      {clipBusy ? 'Режу и гружу…' : 'Выбрать видео'}
                      <input type="file" accept="video/*" style={{ display: 'none' }} disabled={clipBusy}
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadClip(f); e.target.value = ''; }} />
                    </label>
                    {videoForm.provider === 'vk' && videoForm.externalId && (
                      <button className="btn btn-ghost" style={{ padding: '8px 16px', fontSize: 13 }} disabled={vkJob?.status === 'running'}
                        onClick={vkClip}>
                        {vkJob?.status === 'running' ? 'Скачивается…' : 'Скачать фрагмент из VK'}
                      </button>
                    )}
                    {vkJob && vkJob.status !== 'done' && (
                      <span style={{ fontSize: 12, color: vkJob.status === 'error' ? '#ff9d9d' : 'var(--ice)' }}>
                        {vkJob.status === 'running' ? 'Идёт скачивание и нарезка, 2–5 минут' : `Ошибка: ${vkJob.error || ''}`}
                      </span>
                    )}
                  </div>
                ) : (
                  <p style={{ color: 'var(--ice)', fontSize: 12 }}>Сначала нажмите «Сохранить матч» — нарезки добавляются к уже сохранённому матчу.</p>
                )}
              </div>
            )}
            {!isDemoPlayer && (<>
            <label className="admin-field" style={{ marginTop: 14 }}><span>Разбор матча (текст от ИИ — вставьте готовое резюме)</span>
              <textarea className="admin-input" rows={4} value={videoForm.summary}
                onChange={(e) => setVideoForm({ ...videoForm, summary: e.target.value })}
                placeholder="Например: Сыгранный матч против «Созвездия»: Александр отразил ключевые броски…" /></label>
            <p style={{ color: 'var(--ice)', fontSize: 13, margin: '14px 0 8px' }}>
              Статистика матча (пустое поле — не показывается на странице).{isGoalie && ' % отражённых и % времени на поле посчитаются автоматически.'}
            </p>
            <div className="admin-grid">
              {matchFields.map(([key, label]) => (
                <label key={key} className="admin-field"><span>{label}</span>
                  <input className="admin-input" type="number" min={0}
                    value={videoForm[key] ?? ''}
                    onChange={(e) => setVideoForm({ ...videoForm, [key]: e.target.value === '' ? null : Number(e.target.value) })} /></label>
              ))}
            </div>
            <p style={{ color: 'var(--ice)', fontSize: 13, margin: '14px 0 8px' }}>Таймкоды (секунды считаются автоматически из м:сс):</p>
            {videoForm.times.map((t, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <input className="admin-input" style={{ width: 90 }} defaultValue={secToLabel(t.seconds)} placeholder="м:сс"
                  onBlur={(e) => {
                    const parts = e.target.value.split(':').map(Number);
                    const sec = parts.length === 2 ? parts[0] * 60 + parts[1] : Number(e.target.value) || 0;
                    const times = [...videoForm.times]; times[i] = { ...t, seconds: sec }; setVideoForm({ ...videoForm, times });
                  }} />
                <input className="admin-input" style={{ flex: 1 }} value={t.label} placeholder={isGoalie ? 'Сейв ловушкой' : 'Гол, голевая передача, опасная атака'}
                  onChange={(e) => { const times = [...videoForm.times]; times[i] = { ...t, label: e.target.value }; setVideoForm({ ...videoForm, times }); }} />
                <button className="admin-mini danger" onClick={() => setVideoForm({ ...videoForm, times: videoForm.times.filter((_, j) => j !== i) })}>✕</button>
              </div>
            ))}
            <button className="admin-mini" onClick={() => setVideoForm({ ...videoForm, times: [...videoForm.times, { seconds: 0, label: '', sortOrder: videoForm.times.length }] })}>+ Таймкод</button>
            </>)}
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button className="btn btn-solid" style={{ padding: '10px 22px' }}
                onClick={() => upsertVideo.mutate({ token, ...videoForm, times: videoForm.times.map((t, i) => ({ ...t, sortOrder: i })) }, { onSuccess: () => { setVideoForm(null); flash('Видео сохранено'); } })}>
                Сохранить матч
              </button>
              <button className="btn btn-ghost" style={{ padding: '10px 22px' }} onClick={() => setVideoForm(null)}>Отмена</button>
            </div>
          </div>
          );
        })()}
        <div style={{ position: 'sticky', bottom: 16, marginTop: 26, display: 'flex', justifyContent: 'center', zIndex: 5 }}>
          <button className="btn btn-solid" style={{ fontSize: 16, padding: '14px 42px', boxShadow: '0 8px 30px rgba(0,0,0,.45)' }} onClick={savePlayer} disabled={updatePlayer.isPending}>
            {updatePlayer.isPending ? 'Сохранение…' : 'Сохранить анкету игрока'}
          </button>
        </div>
      </div>
      )}
    </div>
  );
}
