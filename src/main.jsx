import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowLeftRight, CalendarClock, Globe2, LayoutDashboard, LogOut, Menu, MessageSquareText, Settings, ShieldCheck, UserMinus, Users, X } from 'lucide-react';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL || 'https://haider-711-xhaider-711-x-api.onrender.com';

const isNativeApp = () =>
  typeof window !== 'undefined' &&
  (window.Capacitor?.isNativePlatform?.() || window.location.protocol === 'capacitor:');

const copy = {
  ar: {
    dir: 'rtl',
    brand: 'حيدر 711 X',
    tag: 'لوحة إدارة حسابك على X',
    overview: 'نظرة عامة',
    posts: 'المنشورات المجدولة',
    followers: 'إدارة المتابعين',
    activity: 'سجل النشاط',
    settings: 'الإعدادات',
    connect: 'ربط حساب X',
    connectHint: 'اربط حسابك عبر صفحة X الرسمية. لن نطلب كلمة مرورك هنا.',
    login: 'تسجيل الدخول باستخدام X',
    logout: 'تسجيل الخروج',
    welcome: 'مرحبًا بك في حيدر 711 X',
    subtitle: 'مساحة واحدة لإدارة منشوراتك ومتابعة أداء حسابك.',
    followersN: 'المتابعون',
    following: 'يتابعهم',
    postsN: 'المنشورات',
    composer: 'إنشاء منشور مجدول',
    text: 'نص المنشور',
    placeholder: 'اكتب منشورك هنا… استخدم {number} في موضع الرقم المتغير.',
    start: 'رقم البداية',
    end: 'رقم النهاية',
    step: 'مقدار الزيادة',
    interval: 'الفاصل بالدقائق',
    preview: 'معاينة المنشورات',
    schedule: 'نشر / حفظ الجدولة',
    sample: 'مثال: تحديث جديد، الرقم هو {number}',
    notice: 'متصل بالخادم السحابي. النشر الفعلي يتطلب ربط حساب X الخاص بك.',
    manual: 'إدارة المتابعين',
    manualHint: 'يمكنك عرض بيانات حسابك وإلغاء متابعة الحسابات التي لا تتابعك على دفعات آمنة لتجنب حدود Rate Limit.',
    unfollowBtn: 'إلغاء متابعة غير المتابعين (حتى 15 حسابًا)',
    unfollowRunning: 'جاري فحص القوائم وإلغاء المتابعة...',
    notConnected: 'غير متصل',
    connectedAs: 'متصل كـ',
    language: 'اللغة',
    arabic: 'العربية',
    english: 'English',
    russian: 'Русский',
    empty: 'لا توجد عمليات بعد',
    saved: 'تم إرسال الطلب إلى الخادم.',
    publishNow: 'نشر المنشور الأول الآن',
  },
  en: {
    dir: 'ltr',
    brand: 'Haider 711 X',
    tag: 'Your X account workspace',
    overview: 'Overview',
    posts: 'Scheduled posts',
    followers: 'Followers',
    activity: 'Activity log',
    settings: 'Settings',
    connect: 'Connect X account',
    connectHint: 'Connect through the official X authorization page. We never ask for your password here.',
    login: 'Continue with X',
    logout: 'Log out',
    welcome: 'Welcome to Haider 711 X',
    subtitle: 'One workspace for publishing and understanding your account.',
    followersN: 'Followers',
    following: 'Following',
    postsN: 'Posts',
    composer: 'Create a scheduled post',
    text: 'Post text',
    placeholder: 'Write your post… use {number} where the changing number belongs.',
    start: 'Start number',
    end: 'End number',
    step: 'Increment',
    interval: 'Interval in minutes',
    preview: 'Preview posts',
    schedule: 'Save schedule',
    sample: 'Example: A new update, number {number}',
    notice: 'Connected to cloud server. Live posting requires a connected X account.',
    manual: 'Follower management',
    manualHint: 'Unfollow accounts that do not follow you back in safe batches to avoid rate limits.',
    unfollowBtn: 'Unfollow non-followers (up to 15)',
    unfollowRunning: 'Checking lists and unfollowing...',
    notConnected: 'Not connected',
    connectedAs: 'Connected as',
    language: 'Language',
    arabic: 'العربية',
    english: 'English',
    russian: 'Русский',
    empty: 'No activity yet',
    saved: 'Request sent to server.',
    publishNow: 'Publish first post now',
  },
  ru: {
    dir: 'ltr',
    brand: 'Haider 711 X',
    tag: 'Панель управления аккаунтом X',
    overview: 'Обзор',
    posts: 'Запланированные публикации',
    followers: 'Подписчики',
    activity: 'Журнал действий',
    settings: 'Настройки',
    connect: 'Подключить аккаунт X',
    connectHint: 'Подключение выполняется через официальную страницу X. Мы не запрашиваем ваш пароль.',
    login: 'Войти через X',
    logout: 'Выйти',
    welcome: 'Добро пожаловать в Haider 711 X',
    subtitle: 'Единое пространство для публикаций и анализа аккаунта.',
    followersN: 'Подписчики',
    following: 'Подписки',
    postsN: 'Публикации',
    composer: 'Создать публикацию',
    text: 'Текст публикации',
    placeholder: 'Введите текст… используйте {number} для изменяемого числа.',
    start: 'Начальное число',
    end: 'Конечное число',
    step: 'Шаг увеличения',
    interval: 'Интервал в минутах',
    preview: 'Предпросмотр публикаций',
    schedule: 'Сохранить расписание',
    sample: 'Пример: Новое обновление, номер {number}',
    notice: 'Подключено к облачному серверу.',
    manual: 'Управление подписчиками',
    manualHint: 'Отписка от тех, кто не подписан в ответ, выполняется небольшими пакетами.',
    unfollowBtn: 'Отписаться от невзаимных (до 15)',
    unfollowRunning: 'Проверка списков и отписка...',
    notConnected: 'Не подключён',
    connectedAs: 'Подключён как',
    language: 'Язык',
    arabic: 'العربية',
    english: 'English',
    russian: 'Русский',
    empty: 'Пока нет действий',
    saved: 'Запрос отправлен на сервер.',
    publishNow: 'Опубликовать первый пост',
  },
};

function App() {
  const [lang, setLang] = useState('ar');
  const [section, setSection] = useState('overview');
  const [post, setPost] = useState('تحديث جديد، الرقم هو {number}');
  const [start, setStart] = useState(100);
  const [end, setEnd] = useState(105);
  const [step, setStep] = useState(1);
  const [interval, setInterval] = useState(10);
  const [savedMsg, setSavedMsg] = useState('');
  const [unfollowMsg, setUnfollowMsg] = useState('');
  const [unfollowing, setUnfollowing] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [account, setAccount] = useState(null);
  const [logs, setLogs] = useState([]);

  const t = copy[lang];
  const nums = useMemo(() => {
    const a = [];
    const s = Number(start);
    const e = Number(end);
    const d = Math.max(1, Number(step) || 1);
    if (e >= s) {
      for (let n = s; n <= e && a.length < 8; n += d) a.push(n);
    } else {
      for (let n = s; n >= e && a.length < 8; n -= d) a.push(n);
    }
    return a;
  }, [start, end, step]);

  const preview = nums.map((n) => (post.includes('{number}') ? post.replaceAll('{number}', n) : `${post} ${n}`));

  async function refreshSession() {
    try {
      const res = await fetch(`${API_BASE}/api/me`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setAccount(data.connected ? data : null);
      } else {
        setAccount(null);
      }
    } catch {
      setAccount(null);
    }
  }

  async function handleMobileCallbackUrl(urlString) {
    if (!urlString || !urlString.startsWith('haider711x://auth-success')) return;
    try {
      const url = new URL(urlString);
      const code = url.searchParams.get('code');
      if (code) {
        const res = await fetch(`${API_BASE}/api/auth/mobile/exchange`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ code }),
        });
        if (res.ok) {
          setSavedMsg('تم ربط حساب X بنجاح!');
        }
      }
      window.Capacitor?.Plugins?.Browser?.close?.();
      await refreshSession();
    } catch {
      await refreshSession();
    }
  }

  useEffect(() => {
    refreshSession();

    const appPlugin = window.Capacitor?.Plugins?.App;
    let listenerHandle = null;

    if (appPlugin?.addListener) {
      appPlugin.addListener('appUrlOpen', (event) => {
        handleMobileCallbackUrl(event?.url);
      }).then((handle) => {
        listenerHandle = handle;
      });
    }

    return () => {
      listenerHandle?.remove?.();
    };
  }, []);

  function startLogin() {
    const loginUrl = isNativeApp()
      ? `${API_BASE}/api/auth/x/login?platform=mobile`
      : `${API_BASE}/api/auth/x/login`;

    if (isNativeApp() && window.Capacitor?.Plugins?.Browser?.open) {
      window.Capacitor.Plugins.Browser.open({ url: loginUrl });
    } else {
      window.location.href = loginUrl;
    }
  }

  async function handleLogout() {
    await fetch(`${API_BASE}/api/auth/logout`, { method: 'POST', credentials: 'include' });
    setAccount(null);
    setSavedMsg('تم تسجيل الخروج.');
  }

  async function handlePublishFirst() {
    const firstText = preview[0] || post.trim();
    if (!firstText) return;
    try {
      const res = await fetch(`${API_BASE}/api/posts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ text: firstText }),
      });
      const data = await res.json().catch(() => ({}));
      const line = res.ok ? `نُشر: ${firstText}` : `فشل: ${data.error || res.status}`;
      setLogs((prev) => [line, ...prev]);
      setSavedMsg(res.ok ? 'تم النشر عبر الخادم بنجاح.' : data.error || 'تعذر النشر');
    } catch {
      setSavedMsg('تعذر الوصول إلى الخادم السحابي. تأكد من اتصالك بالإنترنت.');
    }
  }

  async function handleUnfollowNonFollowers() {
    if (!account || unfollowing) return;
    setUnfollowing(true);
    setUnfollowMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/followers/unfollow-non-followers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ limit: 15 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || `فشل إلغاء المتابعة (${res.status})`;
        setUnfollowMsg(msg);
        setLogs((prev) => [`إلغاء المتابعة فشل: ${msg}`, ...prev]);
      } else {
        setAccount((prev) =>
          prev
            ? {
                ...prev,
                followersCount:
                  typeof data.followersCount === 'number' ? data.followersCount : prev.followersCount,
                followingCount:
                  typeof data.followingCount === 'number' ? data.followingCount : prev.followingCount,
              }
            : prev
        );
        const summary = `تم إلغاء متابعة ${data.unfollowedCount} من أصل ${data.totalNonFollowersFound} غير متابع${
          data.rateLimited ? ' (توقف مؤقت بسبب حد الطلبات 429)' : ''
        }`;
        setUnfollowMsg(summary);
        setLogs((prev) => [summary, ...prev]);
      }
    } catch {
      setUnfollowMsg('تعذر الاتصال بالخادم السحابي. تأكد من اتصالك بالإنترنت.');
    } finally {
      setUnfollowing(false);
    }
  }

  const nav = [
    ['overview', LayoutDashboard, t.overview],
    ['posts', CalendarClock, t.posts],
    ['followers', Users, t.followers],
    ['activity', Activity, t.activity],
    ['settings', Settings, t.settings],
  ];

  const statusLabel = account ? `${t.connectedAs} @${account.username || account.xUserId}` : t.notConnected;
  const followersDisplay =
    account && typeof account.followersCount === 'number' ? String(account.followersCount) : '—';
  const followingDisplay =
    account && typeof account.followingCount === 'number' ? String(account.followingCount) : '—';

  return (
    <div className="app" dir={t.dir}>
      <aside className={`sidebar ${mobile ? 'open' : ''}`}>
        <div className="brand">
          <div className="mark">X</div>
          <div>
            <b>{t.brand}</b>
            <small>{t.tag}</small>
          </div>
        </div>
        <button className="mobile-close" onClick={() => setMobile(false)}>
          <X />
        </button>
        <div className="nav-label">{t.overview}</div>
        {nav.map(([id, Icon, label]) => (
          <button
            key={id}
            className={`nav ${section === id ? 'active' : ''}`}
            onClick={() => {
              setSection(id);
              setMobile(false);
            }}
          >
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
        <div className="sidebar-bottom">
          <div className="secure">
            <ShieldCheck size={18} />
            <span>{t.notice}</span>
          </div>
          <div className="profile">
            <div className="avatar">H</div>
            <div>
              <b>{t.brand}</b>
              <small>{statusLabel}</small>
            </div>
          </div>
        </div>
      </aside>

      {mobile && <div className="scrim" onClick={() => setMobile(false)} />}

      <main className="main">
        <header>
          <button className="menu" onClick={() => setMobile(true)}>
            <Menu />
          </button>
          <div className="crumb">
            {t.brand}
            <span>/</span>
            {nav.find((n) => n[0] === section)?.[2]}
          </div>
          <div className="head-actions">
            <label className="lang">
              <Globe2 size={16} />
              <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t.language}>
                <option value="ar">{t.arabic}</option>
                <option value="en">{t.english}</option>
                <option value="ru">{t.russian}</option>
              </select>
            </label>
            <div className="status">
              <i />
              {statusLabel}
            </div>
          </div>
        </header>

        {section === 'overview' && (
          <>
            <section className="hero">
              <div>
                <span className="eyebrow">X · SOCIAL WORKSPACE</span>
                <h1>{t.welcome}</h1>
                <p>{t.subtitle}</p>
                <button className="primary" onClick={account ? () => setSection('posts') : startLogin}>
                  <X size={18} />
                  {account ? t.posts : t.connect}
                </button>
              </div>
              <div className="hero-orb">
                X<span>711</span>
              </div>
            </section>

            <section className="stats">
              <Stat icon={Users} label={t.followersN} value={followersDisplay} />
              <Stat icon={ArrowLeftRight} label={t.following} value={followingDisplay} />
              <Stat icon={MessageSquareText} label={t.postsN} value={String(logs.length || '—')} />
            </section>

            <section className="grid">
              <div className="panel wide">
                <div className="panel-title">
                  <div>
                    <h2>{t.composer}</h2>
                    <p>{t.sample}</p>
                  </div>
                  <CalendarClock />
                </div>
                <Composer
                  t={t}
                  post={post}
                  setPost={setPost}
                  start={start}
                  setStart={setStart}
                  end={end}
                  setEnd={setEnd}
                  step={step}
                  setStep={setStep}
                  interval={interval}
                  setInterval={setInterval}
                  preview={preview}
                  onSave={handlePublishFirst}
                  savedMsg={savedMsg}
                  publishNow={t.publishNow}
                />
              </div>
              <div className="panel">
                <div className="panel-title">
                  <h2>{t.connect}</h2>
                  <ShieldCheck />
                </div>
                <p className="muted">{t.connectHint}</p>
                {account ? (
                  <button className="outline" onClick={handleLogout}>
                    <LogOut size={17} />
                    {t.logout}
                  </button>
                ) : (
                  <button className="outline" onClick={startLogin}>
                    <X size={17} />
                    {t.login}
                  </button>
                )}
                <div className="note">{t.notice}</div>
              </div>
            </section>
          </>
        )}

        {section === 'posts' && (
          <section className="panel standalone">
            <h2>{t.composer}</h2>
            <Composer
              t={t}
              post={post}
              setPost={setPost}
              start={start}
              setStart={setStart}
              end={end}
              setEnd={setEnd}
              step={step}
              setStep={setStep}
              interval={interval}
              setInterval={setInterval}
              preview={preview}
              onSave={handlePublishFirst}
              savedMsg={savedMsg}
              publishNow={t.publishNow}
            />
          </section>
        )}

        {section === 'followers' && (
          <section className="panel standalone">
            <h2>{t.manual}</h2>
            <p className="muted">{t.manualHint}</p>
            <div className="stats" style={{ marginBottom: '1rem' }}>
              <Stat icon={Users} label={t.followersN} value={followersDisplay} />
              <Stat icon={ArrowLeftRight} label={t.following} value={followingDisplay} />
            </div>
            {account ? (
              <div className="composer">
                <button className="primary" onClick={handleUnfollowNonFollowers} disabled={unfollowing}>
                  <UserMinus size={18} />
                  {unfollowing ? t.unfollowRunning : t.unfollowBtn}
                </button>
                {unfollowMsg && <span className="saved">{unfollowMsg}</span>}
              </div>
            ) : (
              <div className="empty">
                <Users size={32} />
                <b>{statusLabel}</b>
                <span>{t.connectHint}</span>
              </div>
            )}
          </section>
        )}

        {section === 'activity' && (
          <section className="panel standalone">
            <h2>{t.activity}</h2>
            {logs.length === 0 ? (
              <div className="empty">
                <Activity size={32} />
                {t.empty}
              </div>
            ) : (
              <div className="preview-list">
                {logs.map((item, i) => (
                  <div className="preview-row" key={i}>
                    <span>{i + 1}</span>
                    <p>{item}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {section === 'settings' && (
          <section className="panel standalone">
            <h2>{t.connect}</h2>
            <p className="muted">{t.connectHint}</p>
            <div className="connect-box">
              <div className="xlarge">X</div>
              <div>
                <b>{statusLabel}</b>
                <p className="muted">{t.notice}</p>
              </div>
            </div>
            {account ? (
              <button className="outline" onClick={handleLogout}>
                <LogOut size={18} />
                {t.logout}
              </button>
            ) : (
              <button className="outline" onClick={startLogin}>
                <X size={17} />
                {t.login}
              </button>
            )}
            <div className="note">OAuth 2.0 PKCE is handled by the cloud backend (`{API_BASE}`).</div>
          </section>
        )}

        <footer>
          © 2026 {t.brand} <span>•</span> Connected workspace
        </footer>
      </main>
    </div>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="stat">
      <div className="stat-icon">
        <Icon size={20} />
      </div>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
      <span className="stat-dash">—</span>
    </div>
  );
}

function Composer({
  t,
  post,
  setPost,
  start,
  setStart,
  end,
  setEnd,
  step,
  setStep,
  interval,
  setInterval,
  preview,
  onSave,
  savedMsg,
  publishNow,
}) {
  return (
    <div className="composer">
      <label>{t.text}</label>
      <textarea value={post} onChange={(e) => setPost(e.target.value)} placeholder={t.placeholder} />
      <div className="fields">
        <Field label={t.start} value={start} set={setStart} />
        <Field label={t.end} value={end} set={setEnd} />
        <Field label={t.step} value={step} set={setStep} />
        <Field label={t.interval} value={interval} set={setInterval} />
      </div>
      <div className="preview-head">
        <b>{t.preview}</b>
        <span>
          {preview.length} posts · {interval} min
        </span>
      </div>
      <div className="preview-list">
        {preview.map((p, i) => (
          <div className="preview-row" key={i}>
            <span>{i + 1}</span>
            <p>{p}</p>
          </div>
        ))}
      </div>
      <button className="primary" onClick={onSave}>
        {publishNow}
      </button>
      {savedMsg && <span className="saved">{savedMsg}</span>}
    </div>
  );
}

function Field({ label, value, set }) {
  return (
    <label className="field">
      {label}
      <input type="number" value={value} onChange={(e) => set(e.target.value)} />
    </label>
  );
}

createRoot(document.getElementById('root')).render(<App />);