import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import session from 'express-session';
import pgSession from 'connect-pg-simple';
import crypto from 'crypto';
import pg from 'pg';

const { Pool } = pg;
const PgStore = pgSession(session);

const app = express();
const PORT = Number(process.env.PORT || 10000);
const APP_URL = (process.env.APP_URL || 'http://localhost:5173').replace(/\/+$/, '');
const MOBILE_REDIRECT_URL = process.env.MOBILE_REDIRECT_URL || 'haider711x://auth-success';
const IS_HTTPS = APP_URL.startsWith('https://') || process.env.NODE_ENV === 'production';

const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS ||
  `${APP_URL},capacitor://localhost,http://localhost,http://localhost:5173,http://127.0.0.1:5173`
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const X_CLIENT_ID = process.env.X_CLIENT_ID || '';
const X_CLIENT_SECRET = process.env.X_CLIENT_SECRET || '';
const X_CALLBACK_URL = process.env.X_CALLBACK_URL || `${APP_URL}/api/auth/x/callback`;
const X_SCOPES =
  process.env.X_SCOPES || 'tweet.read users.read tweet.write follows.read follows.write offline.access';
const SESSION_SECRET = process.env.SESSION_SECRET || 'dev-session-secret-change-me';
const ENCRYPTION_KEY_RAW = process.env.TOKEN_ENCRYPTION_KEY || '';

if (IS_HTTPS) {
  app.set('trust proxy', 1);
}

function getAesKey() {
  if (!ENCRYPTION_KEY_RAW) {
    return crypto.createHash('sha256').update(SESSION_SECRET).digest();
  }
  const buf = Buffer.from(ENCRYPTION_KEY_RAW, 'base64');
  if (buf.length === 32) return buf;
  return crypto.createHash('sha256').update(ENCRYPTION_KEY_RAW).digest();
}

const AES_KEY = getAesKey();

function encryptText(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', AES_KEY, iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptText(payload) {
  if (!payload) return '';
  const parts = String(payload).split(':');
  if (parts.length !== 3) return String(payload);
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv('aes-256-gcm', AES_KEY, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const dec = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
  return dec.toString('utf8');
}

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
    })
  : null;

async function initDb() {
  if (!pool) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS "user_sessions" (
      "sid" varchar NOT NULL COLLATE "default",
      "sess" json NOT NULL,
      "expire" timestamp(6) NOT NULL,
      CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("sid") NOT DEFERRABLE INITIALLY IMMEDIATE
    ) WITH (OIDS=FALSE);
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS "IDX_user_sessions_expire" ON "user_sessions" ("expire");
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS x_accounts (
      x_user_id TEXT PRIMARY KEY,
      username TEXT,
      name TEXT,
      access_token_enc TEXT,
      refresh_token_enc TEXT,
      token_data TEXT,
      expires_at TIMESTAMPTZ,
      followers_count INTEGER DEFAULT 0,
      following_count INTEGER DEFAULT 0,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mobile_auth_codes (
      auth_code TEXT PRIMARY KEY,
      x_user_id TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL
    );
  `);

  const alterQueries = [
    `ALTER TABLE x_accounts ADD COLUMN IF NOT EXISTS username TEXT;`,
    `ALTER TABLE x_accounts ADD COLUMN IF NOT EXISTS name TEXT;`,
    `ALTER TABLE x_accounts ADD COLUMN IF NOT EXISTS access_token_enc TEXT;`,
    `ALTER TABLE x_accounts ADD COLUMN IF NOT EXISTS refresh_token_enc TEXT;`,
    `ALTER TABLE x_accounts ADD COLUMN IF NOT EXISTS token_data TEXT;`,
    `ALTER TABLE x_accounts ALTER COLUMN token_data DROP NOT NULL;`,
    `ALTER TABLE x_accounts ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;`,
    `ALTER TABLE x_accounts ADD COLUMN IF NOT EXISTS followers_count INTEGER DEFAULT 0;`,
    `ALTER TABLE x_accounts ADD COLUMN IF NOT EXISTS following_count INTEGER DEFAULT 0;`,
    `ALTER TABLE x_accounts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();`,
  ];
  for (const q of alterQueries) {
    try {
      await pool.query(q);
    } catch {
      // تجاهل إذا كان التعديل غير منطبق
    }
  }
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ALLOWED_ORIGINS.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  })
);

app.use(express.json());

app.use(
  session({
    name: 'haider711.sid',
    store: pool
      ? new PgStore({
          pool,
          tableName: 'user_sessions',
          createTableIfMissing: false,
        })
      : undefined,
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: IS_HTTPS ? 'none' : 'lax',
      secure: IS_HTTPS,
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  })
);

function generateCodeVerifier() {
  return crypto.randomBytes(32).toString('base64url');
}

function generateCodeChallenge(verifier) {
  return crypto.createHash('sha256').update(verifier).digest('base64url');
}

async function createMobileAuthCode(xUserId) {
  const authCode = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 1000 * 60 * 5);
  if (pool) {
    await pool.query(
      `INSERT INTO mobile_auth_codes (auth_code, x_user_id, expires_at) VALUES ($1, $2, $3)`,
      [authCode, String(xUserId), expiresAt]
    );
  }
  return authCode;
}

async function consumeMobileAuthCode(authCode) {
  if (!authCode || !pool) return null;
  const res = await pool.query(
    `DELETE FROM mobile_auth_codes WHERE auth_code = $1 AND expires_at > NOW() RETURNING x_user_id`,
    [String(authCode)]
  );
  return res.rows[0]?.x_user_id || null;
}

async function getStoredAccount(xUserId) {
  if (!xUserId) return null;
  if (pool) {
    const res = await pool.query('SELECT * FROM x_accounts WHERE x_user_id = $1', [String(xUserId)]);
    if (!res.rows.length) return null;
    const row = res.rows[0];
    return {
      xUserId: row.x_user_id,
      username: row.username,
      name: row.name,
      accessToken: decryptText(row.access_token_enc),
      refreshToken: decryptText(row.refresh_token_enc),
      expiresAt: row.expires_at,
      followersCount: Number(row.followers_count || 0),
      followingCount: Number(row.following_count || 0),
    };
  }
  return null;
}

async function saveAccountTokens({
  xUserId,
  username,
  name,
  accessToken,
  refreshToken,
  expiresIn,
  followersCount,
  followingCount,
}) {
  if (!pool) return;
  const expiresAt = expiresIn ? new Date(Date.now() + Number(expiresIn) * 1000) : null;
  const encAccess = encryptText(accessToken);
  const encRefresh = refreshToken ? encryptText(refreshToken) : null;
  const legacyPayload = JSON.stringify({
    access_token: accessToken,
    refresh_token: refreshToken || null,
  });

  await pool.query(
    `
    INSERT INTO x_accounts (
      x_user_id, username, name, access_token_enc, refresh_token_enc, token_data, expires_at,
      followers_count, following_count, updated_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8, 0), COALESCE($9, 0), NOW())
    ON CONFLICT (x_user_id) DO UPDATE SET
      username = COALESCE(EXCLUDED.username, x_accounts.username),
      name = COALESCE(EXCLUDED.name, x_accounts.name),
      access_token_enc = EXCLUDED.access_token_enc,
      refresh_token_enc = COALESCE(EXCLUDED.refresh_token_enc, x_accounts.refresh_token_enc),
      token_data = COALESCE(EXCLUDED.token_data, x_accounts.token_data),
      expires_at = COALESCE(EXCLUDED.expires_at, x_accounts.expires_at),
      followers_count = COALESCE($8, x_accounts.followers_count),
      following_count = COALESCE($9, x_accounts.following_count),
      updated_at = NOW();
    `,
    [
      String(xUserId),
      username || null,
      name || null,
      encAccess,
      encRefresh,
      legacyPayload,
      expiresAt,
      typeof followersCount === 'number' ? followersCount : null,
      typeof followingCount === 'number' ? followingCount : null,
    ]
  );
}

async function refreshAccessTokenIfNeeded(account) {
  if (!account) return null;
  const isExpired = account.expiresAt && new Date(account.expiresAt).getTime() <= Date.now() + 30000;
  if (!isExpired || !account.refreshToken) {
    return account;
  }

  const basicAuth = Buffer.from(`${X_CLIENT_ID}:${X_CLIENT_SECRET}`).toString('base64');
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: account.refreshToken,
  });

  const tokenRes = await fetch('https://api.x.com/2/oauth2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${basicAuth}`,
    },
    body: body.toString(),
  });

  if (!tokenRes.ok) {
    return account;
  }

  const tokenData = await tokenRes.json();
  await saveAccountTokens({
    xUserId: account.xUserId,
    username: account.username,
    name: account.name,
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token || account.refreshToken,
    expiresIn: tokenData.expires_in,
    followersCount: account.followersCount,
    followingCount: account.followingCount,
  });

  return {
    ...account,
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token || account.refreshToken,
  };
}

async function fetchXProfileWithMetrics(accessToken) {
  const res = await fetch('https://api.x.com/2/users/me?user.fields=public_metrics', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.data) {
    return null;
  }
  const metrics = data.data.public_metrics || {};
  return {
    xUserId: String(data.data.id),
    username: data.data.username || '',
    name: data.data.name || '',
    followersCount: Number(metrics.followers_count ?? 0),
    followingCount: Number(metrics.following_count ?? 0),
  };
}

async function fetchAllUserIds(urlBase, accessToken, maxPages = 5) {
  const ids = new Set();
  let paginationToken = '';
  let pages = 0;

  while (pages < maxPages) {
    pages += 1;
    const sep = urlBase.includes('?') ? '&' : '?';
    const fullUrl = paginationToken
      ? `${urlBase}${sep}max_results=1000&pagination_token=${encodeURIComponent(paginationToken)}`
      : `${urlBase}${sep}max_results=1000`;

    const res = await fetch(fullUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.detail || data?.title || `X API error ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }

    const list = Array.isArray(data?.data) ? data.data : [];
    for (const item of list) {
      if (item?.id) ids.add(String(item.id));
    }

    paginationToken = data?.meta?.next_token || '';
    if (!paginationToken) break;
  }

  return ids;
}

app.get('/api/health', async (_req, res) => {
  res.json({
    ok: true,
    service: 'haider-711-x-api',
    databaseConfigured: Boolean(pool),
    xOAuthConfigured: Boolean(X_CLIENT_ID && X_CLIENT_SECRET),
  });
});

app.get('/api/auth/x/login', (req, res) => {
  if (!X_CLIENT_ID) {
    return res.status(500).json({ error: 'X_CLIENT_ID is missing' });
  }
  const isMobile = req.query.platform === 'mobile';
  const state = crypto.randomBytes(16).toString('hex');
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = generateCodeChallenge(codeVerifier);

  req.session.oauthState = state;
  req.session.codeVerifier = codeVerifier;
  req.session.oauthPlatform = isMobile ? 'mobile' : 'web';

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: X_CLIENT_ID,
    redirect_uri: X_CALLBACK_URL,
    scope: X_SCOPES,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });

  res.redirect(`https://x.com/i/oauth2/authorize?${params.toString()}`);
});

app.get('/api/auth/x/callback', async (req, res) => {
  const isMobile = req.session?.oauthPlatform === 'mobile';
  const failRedirect = isMobile
    ? `${MOBILE_REDIRECT_URL}?x_auth=error`
    : `${APP_URL}/?x_auth=error`;

  try {
    const { code, state, error } = req.query;
    if (error) {
      const deniedUrl = isMobile
        ? `${MOBILE_REDIRECT_URL}?x_auth=denied`
        : `${APP_URL}/?x_auth=denied`;
      return res.redirect(deniedUrl);
    }
    if (!code || !state || state !== req.session.oauthState || !req.session.codeVerifier) {
      return res.redirect(failRedirect);
    }

    const codeVerifier = req.session.codeVerifier;
    delete req.session.oauthState;
    delete req.session.codeVerifier;
    delete req.session.oauthPlatform;

    const basicAuth = Buffer.from(`${X_CLIENT_ID}:${X_CLIENT_SECRET}`).toString('base64');
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code: String(code),
      redirect_uri: X_CALLBACK_URL,
      code_verifier: codeVerifier,
    });

    const tokenRes = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${basicAuth}`,
      },
      body: body.toString(),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      console.error('X OAuth callback failed:', errText);
      return res.redirect(failRedirect);
    }

    const tokenData = await tokenRes.json();
    const profile = await fetchXProfileWithMetrics(tokenData.access_token);
    if (!profile?.xUserId) {
      return res.redirect(failRedirect);
    }

    await saveAccountTokens({
      xUserId: profile.xUserId,
      username: profile.username,
      name: profile.name,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresIn: tokenData.expires_in,
      followersCount: profile.followersCount,
      followingCount: profile.followingCount,
    });

    req.session.xUserId = profile.xUserId;

    if (isMobile) {
      const authCode = await createMobileAuthCode(profile.xUserId);
      const deepLink = `${MOBILE_REDIRECT_URL}?auth_code=${encodeURIComponent(authCode)}`;
      return res.send(`
        <!doctype html>
        <html lang="ar" dir="rtl">
        <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
        <body style="background:#0f1419;color:#fff;font-family:sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;text-align:center;padding:20px;">
          <h2>تم ربط حسابك بنجاح!</h2>
          <p>جاري إعادتك إلى تطبيق حيدر 711 X...</p>
          <a href="${deepLink}" style="background:#1d9bf0;color:#fff;padding:14px 28px;border-radius:99px;text-decoration:none;font-weight:bold;margin-top:16px;">العودة إلى التطبيق</a>
          <script>window.location.href = ${JSON.stringify(deepLink)};</script>
        </body>
        </html>
      `);
    }

    return res.redirect(`${APP_URL}/?x_auth=connected`);
  } catch (err) {
    console.error('X OAuth callback error:', err);
    return res.redirect(failRedirect);
  }
});

app.post('/api/auth/mobile/exchange', async (req, res) => {
  try {
    const authCode = String(req.body?.authCode || req.body?.code || '').trim();
    const xUserId = await consumeMobileAuthCode(authCode);
    if (!xUserId) {
      return res.status(401).json({ ok: false, error: 'رمز المصادقة منتهي أو غير صالح' });
    }

    const account = await getStoredAccount(xUserId);
    if (!account) {
      return res.status(404).json({ ok: false, error: 'الحساب غير موجود' });
    }

    req.session.xUserId = account.xUserId;
    return res.json({
      ok: true,
      connected: true,
      xUserId: account.xUserId,
      username: account.username,
      followersCount: account.followersCount,
      followingCount: account.followingCount,
    });
  } catch (err) {
    console.error('POST /api/auth/mobile/exchange error:', err);
    return res.status(500).json({ ok: false, error: 'تعذر إتمام ربط الجلسة' });
  }
});

app.get('/api/me', async (req, res) => {
  try {
    const xUserId = req.session?.xUserId;
    if (!xUserId) {
      return res.json({ connected: false });
    }

    let account = await getStoredAccount(xUserId);
    if (!account) {
      return res.json({ connected: false });
    }

    account = await refreshAccessTokenIfNeeded(account);
    let followersCount = account.followersCount;
    let followingCount = account.followingCount;
    let username = account.username;

    try {
      const liveProfile = await fetchXProfileWithMetrics(account.accessToken);
      if (liveProfile) {
        followersCount = liveProfile.followersCount;
        followingCount = liveProfile.followingCount;
        username = liveProfile.username || username;
        await saveAccountTokens({
          xUserId: account.xUserId,
          username,
          name: liveProfile.name || account.name,
          accessToken: account.accessToken,
          refreshToken: account.refreshToken,
          expiresIn: null,
          followersCount,
          followingCount,
        });
      }
    } catch {
      // في حال تعذر التحديث اللحظي نكتفي بالأرقام المخزنة
    }

    return res.json({
      connected: true,
      xUserId: account.xUserId,
      username,
      followersCount,
      followingCount,
    });
  } catch (err) {
    console.error('GET /api/me error:', err);
    return res.status(500).json({ connected: false, error: 'Failed to load session' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  req.session?.destroy(() => {
    res.clearCookie('haider711.sid');
    res.json({ ok: true });
  });
});

app.post('/api/posts', async (req, res) => {
  try {
    const xUserId = req.session?.xUserId;
    if (!xUserId) {
      return res.status(401).json({ error: 'غير متصل بحساب X' });
    }
    const text = String(req.body?.text || '').trim();
    if (!text) {
      return res.status(400).json({ error: 'نص المنشور مطلوب' });
    }

    let account = await getStoredAccount(xUserId);
    account = await refreshAccessTokenIfNeeded(account);
    if (!account?.accessToken) {
      return res.status(401).json({ error: 'رمز الوصول غير متوفر، أعد تسجيل الدخول' });
    }

    const tweetRes = await fetch('https://api.x.com/2/tweets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${account.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    });

    const data = await tweetRes.json().catch(() => ({}));
    if (!tweetRes.ok) {
      return res.status(tweetRes.status).json({
        error: data?.detail || data?.title || 'فشل نشر المنشور على X',
      });
    }

    return res.json({ ok: true, tweet: data.data });
  } catch (err) {
    console.error('POST /api/posts error:', err);
    return res.status(500).json({ error: 'خطأ داخلي أثناء النشر' });
  }
});

app.post('/api/followers/unfollow-non-followers', async (req, res) => {
  try {
    const xUserId = req.session?.xUserId;
    if (!xUserId) {
      return res.status(401).json({ error: 'غير متصل بحساب X' });
    }

    const maxToUnfollow = Math.min(Math.max(Number(req.body?.limit || 15), 1), 50);

    let account = await getStoredAccount(xUserId);
    account = await refreshAccessTokenIfNeeded(account);
    if (!account?.accessToken) {
      return res.status(401).json({ error: 'رمز الوصول غير متوفر، أعد تسجيل الدخول' });
    }

    const followingIds = await fetchAllUserIds(
      `https://api.x.com/2/users/${encodeURIComponent(account.xUserId)}/following`,
      account.accessToken,
      5
    );
    const followerIds = await fetchAllUserIds(
      `https://api.x.com/2/users/${encodeURIComponent(account.xUserId)}/followers`,
      account.accessToken,
      5
    );

    const nonFollowers = [...followingIds].filter((id) => !followerIds.has(id));
    const targets = nonFollowers.slice(0, maxToUnfollow);

    let unfollowedCount = 0;
    let failedCount = 0;
    let rateLimited = false;

    for (const targetId of targets) {
      const delRes = await fetch(
        `https://api.x.com/2/users/${encodeURIComponent(account.xUserId)}/following/${encodeURIComponent(targetId)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${account.accessToken}`,
          },
        }
      );

      if (delRes.ok) {
        unfollowedCount += 1;
      } else if (delRes.status === 429) {
        rateLimited = true;
        failedCount += 1;
        break;
      } else {
        failedCount += 1;
      }
    }

    let followersCount = account.followersCount;
    let followingCount = account.followingCount;
    try {
      const liveProfile = await fetchXProfileWithMetrics(account.accessToken);
      if (liveProfile) {
        followersCount = liveProfile.followersCount;
        followingCount = liveProfile.followingCount;
        await saveAccountTokens({
          xUserId: account.xUserId,
          username: liveProfile.username || account.username,
          name: liveProfile.name || account.name,
          accessToken: account.accessToken,
          refreshToken: account.refreshToken,
          expiresIn: null,
          followersCount,
          followingCount,
        });
      }
    } catch {
      // تجاهل خطأ تحديث العدادات بعد العملية
    }

    return res.json({
      ok: true,
      totalFollowingChecked: followingIds.size,
      totalNonFollowersFound: nonFollowers.length,
      unfollowedCount,
      failedCount,
      rateLimited,
      followersCount,
      followingCount,
    });
  } catch (err) {
    console.error('POST /api/followers/unfollow-non-followers error:', err);
    return res.status(err.status || 500).json({
      error: err.message || 'تعذر تنفيذ إلغاء المتابعة لغير المتابعين',
    });
  }
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Haider 711 X API listening on ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Database init error:', err);
    app.listen(PORT, () => {
      console.log(`Haider 711 X API listening on ${PORT}`);
    });
  });