import { useState } from 'react';
import '../portfolio.css';
import './admin.css';
import { trpc } from '@/providers/trpc';
import { SPORTS, POSITION_TYPES, statTemplate } from '@contracts/statTemplates';

type StatRow = { label: string; value: number; sortOrder: number };
type TimeRow = { seconds: number; label: string; sortOrder: number };

function secToLabel(sec: number) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function Admin() {
  const utils = trpc.useUtils();
  const [token, setToken] = useState(localStorage.getItem('adminToken') ?? '');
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
  const upsertSeason = trpc.portfolio.upsertSeason.useMutation({ onSuccess: () => utils.portfolio.get.invalidate() });
  const deleteSeason = trpc.portfolio.deleteSeason.useMutation({ onSuccess: () => utils.portfolio.get.invalidate() });
  const upsertVideo = trpc.portfolio.upsertVideo.useMutation({ onSuccess: () => utils.portfolio.get.invalidate() });
  const deleteVideo = trpc.portfolio.deleteVideo.useMutation({ onSuccess: () => utils.portfolio.get.invalidate() });

  const [msg, setMsg] = useState('');
  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 3000); };

  const login = async () => {
    const r = await check.refetch();
    if (r.data?.ok) { setAuthed(true); localStorage.setItem('adminToken', token); }
    else flash('Неверный токен');
  };

  const d = query.data;
  const [playerForm, setPlayerForm] = useState<Record<string, string | number> | null>(null);
  const [formSlug, setFormSlug] = useState<string | null>(null);
  const shownSlug = formSlug ?? slug;
  const pf = (playerForm && shownSlug === slug) ? playerForm : (d?.player
    ? Object.fromEntries(Object.entries(d.player).filter(([, v]) => typeof v === 'string' || typeof v === 'number')) as Record<string, string | number>
    : null);

  const [seasonForm, setSeasonForm] = useState<{ id?: number; label: string; updated: string; sortOrder: number; stats: StatRow[] } | null>(null);
  const [videoForm, setVideoForm] = useState<{ id?: number; seasonId: number; provider: 'vk' | 'yt'; externalId: string; tag: string; title: string; sub: string; summary: string; isHighlight: boolean; sortOrder: number; times: TimeRow[] } | null>(null);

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
        {players.map((p) => (
          <div key={p.id} className="admin-row" style={slug === p.slug ? { borderColor: 'var(--bright)' } : undefined}>
            <div>
              <b>{p.name}</b>
              <small style={{ display: 'block', color: 'var(--ice)' }}>sportcv.ru/p/{p.slug} · {p.positionType === 'goalie' ? 'Вратарь' : 'Полевой игрок'}</small>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="admin-mini" onClick={() => selectChild(p.slug)}>Открыть</button>
              <a className="admin-mini" href={`/p/${p.slug}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>Сайт ↗</a>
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
                  onError: (e) => flash(e.message),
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
            {([['name', 'Имя'], ['number', 'Номер'], ['position', 'Амплуа (текст)'], ['club', 'Клуб'], ['team', 'Команда'], ['born', 'Дата рождения'], ['grip', 'Хват'], ['year', 'Год'], ['motto', 'Девиз'], ['email', 'Почта']] as const).map(([k, label]) => (
              <label key={k} className="admin-field">
                <span>{label}</span>
                <input className="admin-input" value={String(pf[k] ?? '')}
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
          <button className="btn btn-solid" style={{ marginTop: 18 }}
            onClick={() => updatePlayer.mutate({ token, id: Number(pf.id), slug: String(pf.slug), name: String(pf.name), number: Number(pf.number), position: String(pf.position), sport: String(pf.sport ?? 'hockey'), positionType: (pf.positionType === 'goalie' ? 'goalie' : 'field') as 'goalie' | 'field', club: String(pf.club), team: String(pf.team), born: String(pf.born), grip: String(pf.grip), year: String(pf.year), motto: String(pf.motto), email: String(pf.email) }, { onSuccess: () => { setSlug(String(pf.slug)); flash('Анкета сохранена'); }, onError: (e) => flash(e.message) })}>
            Сохранить анкету
          </button>
        </div>
      )}

      {/* seasons */}
      {slug && d?.player && (
      <div className="admin-card glass">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <h2 className="font-display" style={{ fontSize: 20 }}>Сезоны и статистика</h2>
          <button className="btn btn-ghost" style={{ fontSize: 13, padding: '8px 16px' }}
            onClick={() => setSeasonForm({ label: '', updated: '', sortOrder: (d?.seasons.length ?? 0), stats: [{ label: 'Игры', value: 0, sortOrder: 0 }] })}>
            + Сезон
          </button>
        </div>
        {d?.seasons.map((s) => (
          <div key={s.id} className="admin-row">
            <div>
              <b>{s.label}</b>
              <small style={{ display: 'block', color: 'var(--ice)' }}>{s.updated}</small>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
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
              <label className="admin-field"><span>Строка «обновлено»</span>
                <input className="admin-input" value={seasonForm.updated} onChange={(e) => setSeasonForm({ ...seasonForm, updated: e.target.value })} /></label>
            </div>
            <p style={{ color: 'var(--ice)', fontSize: 13, margin: '14px 0 8px' }}>Показатели:</p>
            {seasonForm.stats.map((st, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <input className="admin-input" style={{ flex: 2 }} value={st.label} placeholder="Название"
                  onChange={(e) => { const stats = [...seasonForm.stats]; stats[i] = { ...st, label: e.target.value }; setSeasonForm({ ...seasonForm, stats }); }} />
                <input className="admin-input" style={{ flex: 1 }} type="number" value={st.value} placeholder="0"
                  onChange={(e) => { const stats = [...seasonForm.stats]; stats[i] = { ...st, value: Number(e.target.value) }; setSeasonForm({ ...seasonForm, stats }); }} />
                <button className="admin-mini danger" onClick={() => setSeasonForm({ ...seasonForm, stats: seasonForm.stats.filter((_, j) => j !== i) })}>✕</button>
              </div>
            ))}
            <button className="admin-mini" onClick={() => setSeasonForm({ ...seasonForm, stats: [...seasonForm.stats, { label: '', value: 0, sortOrder: seasonForm.stats.length }] })}>+ Показатель</button>
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button className="btn btn-solid" style={{ padding: '10px 22px' }}
                onClick={() => upsertSeason.mutate({ token, ...seasonForm, playerId: d.player!.id, stats: seasonForm.stats.map((s, i) => ({ ...s, sortOrder: i })) }, { onSuccess: () => { setSeasonForm(null); flash('Сезон сохранён'); } })}>
                Сохранить
              </button>
              <button className="btn btn-ghost" style={{ padding: '10px 22px' }} onClick={() => setSeasonForm(null)}>Отмена</button>
            </div>
          </div>
        )}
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
                onClick={() => setVideoForm({ seasonId: s.id, provider: 'vk', externalId: '', tag: '', title: '', sub: '', summary: '', isHighlight: false, sortOrder: s.videos.length, times: [] })}>
                + Видео
              </button>
            </div>
            {s.videos.map((v) => (
              <div key={v.id} className="admin-row">
                <div>
                  <b>{v.title}</b>
                  <small style={{ display: 'block', color: 'var(--ice)' }}>{v.provider}:{v.externalId} · таймкодов: {v.times.length}</small>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="admin-mini" onClick={() => setVideoForm({ id: v.id, seasonId: s.id, provider: v.provider as 'vk' | 'yt', externalId: v.externalId, tag: v.tag, title: v.title, sub: v.sub, summary: v.summary ?? '', isHighlight: v.isHighlight, sortOrder: v.sortOrder, times: v.times.map((t) => ({ seconds: t.seconds, label: t.label, sortOrder: t.sortOrder })) })}>Править</button>
                  <button className="admin-mini danger" onClick={() => { if (confirm('Удалить видео?')) deleteVideo.mutate({ token, id: v.id }, { onSuccess: () => flash('Видео удалено') }); }}>✕</button>
                </div>
              </div>
            ))}
          </div>
        ))}

        {videoForm && (
          <div className="admin-form">
            <div className="admin-grid">
              <label className="admin-field"><span>Провайдер</span>
                <select className="admin-input" value={videoForm.provider}
                  onChange={(e) => setVideoForm({ ...videoForm, provider: e.target.value as 'vk' | 'yt' })}>
                  <option value="vk">ВК Видео</option>
                  <option value="yt">YouTube</option>
                </select></label>
              <label className="admin-field"><span>ID видео (oid_id / youtube id)</span>
                <input className="admin-input" value={videoForm.externalId} onChange={(e) => setVideoForm({ ...videoForm, externalId: e.target.value })} placeholder="-226884990_456252388" /></label>
              <label className="admin-field"><span>Тег</span>
                <input className="admin-input" value={videoForm.tag} onChange={(e) => setVideoForm({ ...videoForm, tag: e.target.value })} placeholder="Запись матча" /></label>
              <label className="admin-field"><span>Заголовок</span>
                <input className="admin-input" value={videoForm.title} onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })} /></label>
              <label className="admin-field"><span>Подпись</span>
                <input className="admin-input" value={videoForm.sub} onChange={(e) => setVideoForm({ ...videoForm, sub: e.target.value })} /></label>
              <label className="admin-field"><span>Нарезка (лучшие моменты)</span>
                <select className="admin-input" value={videoForm.isHighlight ? '1' : '0'}
                  onChange={(e) => setVideoForm({ ...videoForm, isHighlight: e.target.value === '1' })}>
                  <option value="0">Нет</option>
                  <option value="1">Да</option>
                </select></label>
            </div>
            <label className="admin-field" style={{ marginTop: 14 }}><span>Разбор матча (текст от ИИ — вставьте готовое резюме)</span>
              <textarea className="admin-input" rows={4} value={videoForm.summary}
                onChange={(e) => setVideoForm({ ...videoForm, summary: e.target.value })}
                placeholder="Например: Сыгранный матч против «Созвездия»: Даниэл отразил ключевые броски…" /></label>
            <p style={{ color: 'var(--ice)', fontSize: 13, margin: '14px 0 8px' }}>Таймкоды (секунды считаются автоматически из м:сс):</p>
            {videoForm.times.map((t, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <input className="admin-input" style={{ width: 90 }} defaultValue={secToLabel(t.seconds)} placeholder="м:сс"
                  onBlur={(e) => {
                    const parts = e.target.value.split(':').map(Number);
                    const sec = parts.length === 2 ? parts[0] * 60 + parts[1] : Number(e.target.value) || 0;
                    const times = [...videoForm.times]; times[i] = { ...t, seconds: sec }; setVideoForm({ ...videoForm, times });
                  }} />
                <input className="admin-input" style={{ flex: 1 }} value={t.label} placeholder="Сейв ловушкой"
                  onChange={(e) => { const times = [...videoForm.times]; times[i] = { ...t, label: e.target.value }; setVideoForm({ ...videoForm, times }); }} />
                <button className="admin-mini danger" onClick={() => setVideoForm({ ...videoForm, times: videoForm.times.filter((_, j) => j !== i) })}>✕</button>
              </div>
            ))}
            <button className="admin-mini" onClick={() => setVideoForm({ ...videoForm, times: [...videoForm.times, { seconds: 0, label: '', sortOrder: videoForm.times.length }] })}>+ Таймкод</button>
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button className="btn btn-solid" style={{ padding: '10px 22px' }}
                onClick={() => upsertVideo.mutate({ token, ...videoForm, times: videoForm.times.map((t, i) => ({ ...t, sortOrder: i })) }, { onSuccess: () => { setVideoForm(null); flash('Видео сохранено'); } })}>
                Сохранить
              </button>
              <button className="btn btn-ghost" style={{ padding: '10px 22px' }} onClick={() => setVideoForm(null)}>Отмена</button>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
