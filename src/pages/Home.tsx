import { useEffect, useRef, useState } from 'react';
import { player, stats, achievements, broadcasts, highlights } from '../data';
import type { VideoItem } from '../data';

/* ---------- hooks & helpers ---------- */

function useReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add('visible')),
      { threshold: 0.12 }
    );
    document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

function Counter({ value, duration = 1400 }: { value: number; duration?: number }) {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const tick = (t: number) => {
          const p = Math.min((t - t0) / duration, 1);
          setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [value, duration]);
  return <span ref={ref}>{n}</span>;
}

/* ---------- video card: thumbnail -> inline player ---------- */

function VideoCard({ v, big }: { v: VideoItem; big?: boolean }) {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="video-card glass rounded-2xl overflow-hidden group">
      <div className={`relative ${big ? 'aspect-video' : 'aspect-video'}`}>
        {playing ? (
          <iframe
            className="absolute inset-0 w-full h-full"
            src={`https://www.youtube-nocookie.com/embed/${v.youtube}?autoplay=1&rel=0`}
            title={v.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button
            onClick={() => setPlaying(true)}
            className="absolute inset-0 w-full h-full text-left"
            aria-label={`Смотреть: ${v.title}`}
          >
            <img
              src={`https://i.ytimg.com/vi/${v.youtube}/hqdefault.jpg`}
              alt={v.title}
              className="video-thumb absolute inset-0 w-full h-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#050f22]/90 via-[#050f22]/10 to-transparent" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="play-pulse w-14 h-14 rounded-full bg-[#4d9fff] flex items-center justify-center">
                <svg width="18" height="20" viewBox="0 0 18 20" fill="none">
                  <path d="M1 1.8v16.4c0 1 1.1 1.7 2 1.1l14-8.2c.8-.5.8-1.7 0-2.2L3 .7C2.1.2 1 .8 1 1.8Z" fill="#050f22" />
                </svg>
              </span>
            </div>
            <span className="absolute top-3 left-3 text-[11px] font-semibold tracking-widest uppercase px-2.5 py-1 rounded-full bg-[#050f22]/70 border border-[#8cb4e7]/30 text-[#8cb4e7]">
              {v.tag}
            </span>
          </button>
        )}
      </div>
      <div className="p-4">
        <p className="font-semibold text-[#eaf2fd] leading-snug">{v.title}</p>
        <p className="text-sm text-[#8cb4e7]/80 mt-1">{v.date}{v.note ? ` · ${v.note}` : ''}</p>
      </div>
    </div>
  );
}

/* ---------- page ---------- */

const nav = [
  { href: '#player', label: 'Игрок' },
  { href: '#stats', label: 'Статистика' },
  { href: '#achievements', label: 'Достижения' },
  { href: '#broadcasts', label: 'Трансляции' },
  { href: '#highlights', label: 'Лучшие моменты' },
];

export default function Home() {
  useReveal();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-[#050f22]">
      {/* ===== nav ===== */}
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
          scrolled ? 'bg-[#050f22]/85 backdrop-blur-xl border-b border-[#8cb4e7]/15' : ''
        }`}
      >
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
          <a href="#top" className="font-display text-lg text-[#eaf2fd]">
            <span className="text-[#4d9fff]">#</span>{player.number} {player.name.split(' ')[1]}
          </a>
          <nav className="hidden md:flex gap-7 text-sm text-[#8cb4e7]">
            {nav.map((n) => (
              <a key={n.href} href={n.href} className="hover:text-[#eaf2fd] transition-colors">
                {n.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      {/* ===== hero ===== */}
      <section id="top" className="relative min-h-screen flex items-end overflow-hidden">
        <img
          src="/arena-hero.png"
          alt="Ледовая арена"
          className="hero-img absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050f22] via-[#050f22]/55 to-[#050f22]/30" />
        <div className="relative max-w-6xl mx-auto px-5 pb-20 pt-40 w-full">
          <p className="reveal text-[#8cb4e7] tracking-[0.3em] uppercase text-sm mb-4">
            {player.club} · {player.team}
          </p>
          <h1 className="reveal font-display text-5xl md:text-7xl lg:text-8xl leading-none text-ice-gradient">
            {player.name}
          </h1>
          <p className="reveal mt-5 text-lg md:text-xl text-[#c9dcf5] max-w-xl">
            №{player.number} · {player.position} — «{player.motto}»
          </p>
          <div className="reveal mt-9 flex flex-wrap gap-4">
            <a
              href="#highlights"
              className="px-7 py-3.5 rounded-full bg-[#4d9fff] text-[#050f22] font-semibold hover:bg-[#8cb4e7] transition-colors"
            >
              Лучшие моменты
            </a>
            <a
              href="#broadcasts"
              className="px-7 py-3.5 rounded-full glass text-[#eaf2fd] font-semibold hover:border-[#4d9fff]/60 transition-colors"
            >
              Все трансляции
            </a>
          </div>
        </div>
      </section>

      {/* ===== player card ===== */}
      <section id="player" className="max-w-6xl mx-auto px-5 py-24">
        <h2 className="reveal font-display text-3xl md:text-4xl text-[#eaf2fd] mb-12">
          Анкета <span className="text-[#4d9fff]">игрока</span>
        </h2>
        <div className="grid md:grid-cols-5 gap-8 items-stretch">
          <div className="reveal md:col-span-2 glass rounded-3xl overflow-hidden">
            <img src="/player-back.png" alt="Игрок на льду" className="w-full h-full object-cover min-h-[420px]" />
          </div>
          <div className="reveal md:col-span-3 glass rounded-3xl p-8 md:p-10 flex flex-col justify-center">
            <dl className="grid sm:grid-cols-2 gap-x-10 gap-y-6">
              {[
                ['Дата рождения', player.born],
                ['Возраст', player.age],
                ['Рост', player.height],
                ['Вес', player.weight],
                ['Амплуа', player.position],
                ['Хват', player.grip],
                ['Клуб', player.club],
                ['Тренер', player.coach],
                ['Город', player.city],
                ['Игровой номер', `№${player.number}`],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs uppercase tracking-widest text-[#8cb4e7]/70 mb-1">{k}</dt>
                  <dd className="text-lg text-[#eaf2fd] font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <div className="ice-line max-w-4xl mx-auto" />

      {/* ===== stats ===== */}
      <section id="stats" className="max-w-6xl mx-auto px-5 py-24">
        <p className="reveal text-[#8cb4e7] tracking-[0.3em] uppercase text-sm mb-3">{player.season}</p>
        <h2 className="reveal font-display text-3xl md:text-4xl text-[#eaf2fd] mb-12">
          Статистика <span className="text-[#4d9fff]">сезона</span>
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {stats.map((s) => (
            <div key={s.label} className="reveal glass rounded-2xl p-6 text-center">
              <p className="font-display text-4xl md:text-5xl text-ice-gradient">
                <Counter value={s.value} />
              </p>
              <p className="mt-2 text-sm text-[#8cb4e7]">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="ice-line max-w-4xl mx-auto" />

      {/* ===== achievements ===== */}
      <section id="achievements" className="max-w-6xl mx-auto px-5 py-24">
        <h2 className="reveal font-display text-3xl md:text-4xl text-[#eaf2fd] mb-12">
          Достижения
        </h2>
        <div className="relative pl-8 md:pl-12 border-l border-[#8cb4e7]/25 space-y-10">
          {achievements.map((a) => (
            <div key={a.title} className="reveal relative">
              <span className="absolute -left-[37px] md:-left-[53px] top-1 w-4 h-4 rounded-full bg-[#4d9fff] shadow-[0_0_16px_rgba(77,159,255,0.7)]" />
              <p className="font-display text-[#4d9fff] text-sm tracking-widest">{a.year}</p>
              <h3 className="text-xl md:text-2xl font-semibold text-[#eaf2fd] mt-1">{a.title}</h3>
              <p className="text-[#8cb4e7] mt-1">{a.text}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="ice-line max-w-4xl mx-auto" />

      {/* ===== broadcasts ===== */}
      <section id="broadcasts" className="max-w-6xl mx-auto px-5 py-24">
        <h2 className="reveal font-display text-3xl md:text-4xl text-[#eaf2fd] mb-3">
          Трансляции <span className="text-[#4d9fff]">игр</span>
        </h2>
        <p className="reveal text-[#8cb4e7] mb-12 max-w-2xl">
          Все записи матчей собраны в одном месте — смотрите прямо здесь, без перехода на другие сайты.
        </p>
        <div className="grid md:grid-cols-2 gap-6">
          {broadcasts.map((v) => (
            <div key={v.id} className="reveal">
              <VideoCard v={v} />
            </div>
          ))}
        </div>
      </section>

      <div className="ice-line max-w-4xl mx-auto" />

      {/* ===== highlights ===== */}
      <section id="highlights" className="max-w-6xl mx-auto px-5 py-24">
        <h2 className="reveal font-display text-3xl md:text-4xl text-[#eaf2fd] mb-3">
          Лучшие <span className="text-[#4d9fff]">моменты</span>
        </h2>
        <p className="reveal text-[#8cb4e7] mb-12 max-w-2xl">
          Нарезки голов, передач и ключевых эпизодов — удобно показать тренеру или пересмотреть в кругу семьи.
        </p>
        <div className="grid md:grid-cols-3 gap-6">
          {highlights.map((v) => (
            <div key={v.id} className="reveal">
              <VideoCard v={v} />
            </div>
          ))}
        </div>
      </section>

      {/* ===== footer ===== */}
      <footer className="border-t border-[#8cb4e7]/15 mt-8">
        <div className="max-w-6xl mx-auto px-5 py-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div>
            <p className="font-display text-2xl text-[#eaf2fd]">
              <span className="text-[#4d9fff]">#</span>{player.number} {player.name}
            </p>
            <p className="text-[#8cb4e7] mt-2">
              Связаться с семьёй: <a href="mailto:team@orlov-hockey.ru" className="underline hover:text-[#eaf2fd]">team@orlov-hockey.ru</a>
            </p>
          </div>
          <p className="text-sm text-[#8cb4e7]/60 max-w-sm">
            Персональный сайт юного хоккеиста: портфолио, статистика и все видео сезона в одном месте.
          </p>
        </div>
      </footer>
    </div>
  );
}
