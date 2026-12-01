import { useEffect, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || 'https://haider-711-xhaider-711-x-api.onrender.com';

const isNativeApp = () =>
  typeof window !== 'undefined' &&
  (window.Capacitor?.isNativePlatform?.() || window.location.protocol === 'capacitor:');

export default function App() {
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function loadAccount() {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/me`, {
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        setAccount(data.account || (data.connected ? data : null));
      } else {
        setAccount(null);
      }
    } catch {
      setAccount(null);
    } finally {
      setLoading(false);
    }
  }

  async function handleMobileCallbackUrl(urlString) {
    if (!urlString || !urlString.startsWith('haider711x://auth-success')) return;
    try {
      const url = new URL(urlString);
      const code = url.searchParams.get('code');
      if (code) {
        await fetch(`${API_BASE}/api/auth/mobile/exchange`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ code }),
        });
      }
      window.Capacitor?.Plugins?.Browser?.close?.();
      await loadAccount();
    } catch {
      await loadAccount();
    }
  }

  useEffect(() => {
    loadAccount();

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

  function handleLogin() {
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
    setStatus('');
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
      setAccount(null);
      setStatus('تم تسجيل الخروج.');
    } catch {
      setStatus('تعذر تسجيل الخروج.');
    }
  }

  async function handlePublish(e) {
    e.preventDefault();
    const cleanText = text.trim();
    if (!cleanText) {
      setStatus('يرجى كتابة نص المنشور أولاً.');
      return;
    }

    setSubmitting(true);
    setStatus('');
    try {
      const res = await fetch(`${API_BASE}/api/posts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ text: cleanText }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setText('');
        setStatus('تم نشر المنشور بنجاح.');
      } else {
        setStatus(data.error || 'تعذر نشر المنشور.');
      }
    } catch {
      setStatus('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main
      dir="rtl"
      style={{
        maxWidth: 640,
        margin: '40px auto',
        padding: 24,
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <h1>حيدر 711 X</h1>

      {loading ? (
        <p>جاري التحقق من حالة الحساب...</p>
      ) : account ? (
        <section>
          <p>
            متصل بالحساب: <strong>@{account.username}</strong>
          </p>
          <button type="button" onClick={handleLogout}>
            تسجيل الخروج
          </button>

          <form onSubmit={handlePublish} style={{ marginTop: 24 }}>
            <label htmlFor="post-text" style={{ display: 'block', marginBottom: 8 }}>
              نص المنشور ({text.length}/280)
            </label>
            <textarea
              id="post-text"
              rows={4}
              maxLength={280}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="اكتب منشورك هنا..."
              style={{ width: '100%', padding: 12, boxSizing: 'border-box' }}
            />
            <div style={{ marginTop: 12 }}>
              <button type="submit" disabled={submitting}>
                {submitting ? 'جاري النشر...' : 'نشر على X'}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section>
          <p>لم يتم تسجيل الدخول بحساب X بعد.</p>
          <button type="button" onClick={handleLogin}>
            تسجيل الدخول عبر X
          </button>
        </section>
      )}

      {status && <p style={{ marginTop: 16 }}>{status}</p>}
    </main>
  );
}