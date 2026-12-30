const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG_RE = /^[a-z0-9-]{2,64}$/;
const TOKEN_RE = /^[a-f0-9-]{16,64}$/i;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderHtmlPage(opts: {
  title: string;
  heading: string;
  body: string;
  ok: boolean;
  backHref?: string;
  backLabel?: string;
}): Response {
  const backHref = opts.backHref ?? '/';
  const backLabel = opts.backLabel ?? '返回首頁';
  const badgeBg = opts.ok ? '#ecfdf5' : '#fffbeb';
  const badgeColor = opts.ok ? '#065f46' : '#92400e';
  const badgeText = opts.ok ? '已完成' : '無法辨識';

  const html = `<!doctype html>
<html lang="zh-Hant">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(opts.title)}｜日本滑雪自由行攻略</title>
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 1.5rem 1rem;
        background: #f5f8fc;
        color: #0f172a;
        font-family: "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif;
        line-height: 1.65;
      }
      .card {
        width: 100%;
        max-width: 460px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 14px;
        padding: 1.6rem 1.5rem;
        box-shadow: 0 8px 22px rgba(15, 23, 42, 0.06);
      }
      .pill {
        display: inline-block;
        padding: 0.16rem 0.6rem;
        border-radius: 999px;
        font-size: 0.76rem;
        font-weight: 800;
        background: ${badgeBg};
        color: ${badgeColor};
        margin-bottom: 0.65rem;
      }
      h1 { margin: 0 0 0.5rem; font-size: 1.25rem; font-weight: 800; }
      p { margin: 0 0 1.2rem; font-size: 0.92rem; color: #334155; }
      .actions { display: flex; flex-wrap: wrap; gap: 0.6rem; }
      .btn {
        display: inline-flex;
        align-items: center;
        padding: 0.52rem 1rem;
        border-radius: 8px;
        font-size: 0.86rem;
        font-weight: 700;
        text-decoration: none;
        background: #0369a1;
        color: #ffffff;
      }
      .btn:hover { background: #075985; }
      .btn--ghost {
        background: #ffffff;
        color: #334155;
        border: 1px solid #cbd5e1;
      }
      .btn--ghost:hover { border-color: #0369a1; color: #0369a1; background: #ffffff; }
    </style>
  </head>
  <body>
    <main class="card">
      <span class="pill">${badgeText}</span>
      <h1>${escapeHtml(opts.heading)}</h1>
      <p>${escapeHtml(opts.body)}</p>
      <div class="actions">
        <a class="btn" href="${escapeHtml(backHref)}">${escapeHtml(backLabel)}</a>
        <a class="btn btn--ghost" href="/unsubscribe/">管理其他訂閱</a>
      </div>
    </main>
  </body>
</html>`;

  return new Response(html, {
    status: opts.ok ? 200 : 400,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function unsubscribeByToken(
  db: D1Database,
  token: string
): Promise<{ found: boolean; resortSlug?: string }> {
  const row = await db
    .prepare('SELECT id, resort_slug, unsubscribed_at FROM subscriptions WHERE unsubscribe_token = ?1')
    .bind(token)
    .first<{ id: number; resort_slug: string; unsubscribed_at: string | null }>();

  if (!row) return { found: false };

  if (!row.unsubscribed_at) {
    await db
      .prepare("UPDATE subscriptions SET unsubscribed_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ?1")
      .bind(row.id)
      .run();
  }

  console.log(JSON.stringify({ event: 'unsubscribe_token', resort_slug: row.resort_slug }));
  return { found: true, resortSlug: row.resort_slug };
}

/** GET /api/unsubscribe?token=... — One-click unsubscribe link from notification emails */
export const onRequestGet: PagesFunction<PagesEnv> = async (context) => {
  const url = new URL(context.request.url);
  const token = (url.searchParams.get('token') ?? '').trim();

  if (!TOKEN_RE.test(token)) {
    return renderHtmlPage({
      title: '取消訂閱',
      heading: '此退訂連結無效',
      body: '找不到對應的訂閱紀錄。您也可以前往站內取消訂閱頁面，輸入 Email 直接取消通知。',
      ok: false,
      backHref: '/unsubscribe/',
      backLabel: '前往取消訂閱頁',
    });
  }

  const db = context.env.DB;
  if (!db) {
    return renderHtmlPage({
      title: '取消訂閱',
      heading: '系統暫時無法處理',
      body: '資料庫尚未完成連線，請稍後再試。',
      ok: false,
    });
  }

  try {
    const result = await unsubscribeByToken(db, token);
    if (!result.found) {
      return renderHtmlPage({
        title: '取消訂閱',
        heading: '找不到此訂閱紀錄',
        body: '連結可能已過期或失效。若仍需取消通知，請前往站內取消訂閱頁面輸入 Email 處理。',
        ok: false,
        backHref: '/unsubscribe/',
        backLabel: '前往取消訂閱頁',
      });
    }

    const safeSlug = result.resortSlug && SLUG_RE.test(result.resortSlug) ? result.resortSlug : '';
    return renderHtmlPage({
      title: '已取消訂閱',
      heading: '已取消此雪場的通知訂閱',
      body: '之後不會再寄送該雪場的優惠或班次更新通知給您；若未來想再次接收，隨時可回到雪場頁重新登記。',
      ok: true,
      backHref: safeSlug ? `/resorts/${safeSlug}/` : '/',
      backLabel: safeSlug ? '返回雪場頁面' : '返回首頁',
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'unsubscribe_get_error',
        message: err instanceof Error ? err.message : String(err),
      })
    );
    return renderHtmlPage({
      title: '取消訂閱',
      heading: '系統暫時忙碌',
      body: '請稍後再重新點擊連結，或前往取消訂閱頁面操作。',
      ok: false,
      backHref: '/unsubscribe/',
      backLabel: '前往取消訂閱頁',
    });
  }
};

/** POST /api/unsubscribe — Supports both RFC 8058 one-click token & website /unsubscribe/ email form */
export const onRequestPost: PagesFunction<PagesEnv> = async (context) => {
  const db = context.env.DB;
  if (!db) {
    return jsonResponse({ ok: false, error: '資料庫尚未完成綁定，請稍後再試。' }, 503);
  }

  const url = new URL(context.request.url);
  const queryToken = (url.searchParams.get('token') ?? '').trim();

  // RFC 8058 one-click POST from Gmail / Apple Mail (List-Unsubscribe=One-Click)
  if (TOKEN_RE.test(queryToken)) {
    try {
      await unsubscribeByToken(db, queryToken);
      return jsonResponse({ ok: true, message: '已取消訂閱。' });
    } catch (err) {
      console.error(
        JSON.stringify({
          event: 'unsubscribe_post_token_error',
          message: err instanceof Error ? err.message : String(err),
        })
      );
      return jsonResponse({ ok: false, error: '系統暫時忙碌，請稍後再試。' }, 500);
    }
  }

  // Parse JSON or FormData payload
  const ct = context.request.headers.get('content-type') ?? '';
  let email = '';
  let resortSlug = 'all';
  let bodyToken = '';
  let website = '';

  if (ct.includes('application/json')) {
    const raw = (await context.request.json().catch(() => ({}))) as Record<string, unknown>;
    email = typeof raw.email === 'string' ? raw.email : '';
    resortSlug = typeof raw.resort_slug === 'string' ? raw.resort_slug : 'all';
    bodyToken = typeof raw.token === 'string' ? raw.token : '';
    website = typeof raw.website === 'string' ? raw.website : '';
  } else {
    const form = await context.request.formData().catch(() => null);
    if (form) {
      email = String(form.get('email') ?? '');
      resortSlug = String(form.get('resort_slug') ?? 'all');
      bodyToken = String(form.get('token') ?? '');
      website = String(form.get('website') ?? '');
    }
  }

  if (website.trim()) {
    return jsonResponse({
      ok: true,
      message: '已完成處理！若該 Email 曾登記相關通知，現已取消訂閱。',
    });
  }

  if (TOKEN_RE.test(bodyToken.trim())) {
    try {
      await unsubscribeByToken(db, bodyToken.trim());
      return jsonResponse({ ok: true, message: '已取消訂閱。' });
    } catch {
      return jsonResponse({ ok: false, error: '系統暫時忙碌，請稍後再試。' }, 500);
    }
  }

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedSlug = resortSlug.trim().toLowerCase() || 'all';

  if (!normalizedEmail || normalizedEmail.length > 254 || !EMAIL_RE.test(normalizedEmail)) {
    return jsonResponse({ ok: false, error: '請輸入正確的 Email 格式。' }, 400);
  }
  if (normalizedSlug !== 'all' && !SLUG_RE.test(normalizedSlug)) {
    return jsonResponse({ ok: false, error: '雪場選項格式錯誤，請重新選擇。' }, 400);
  }

  try {
    if (normalizedSlug === 'all') {
      await db
        .prepare(
          `UPDATE subscriptions
           SET unsubscribed_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
           WHERE email = ?1 AND unsubscribed_at IS NULL`
        )
        .bind(normalizedEmail)
        .run();
    } else {
      await db
        .prepare(
          `UPDATE subscriptions
           SET unsubscribed_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
           WHERE email = ?1 AND resort_slug = ?2 AND unsubscribed_at IS NULL`
        )
        .bind(normalizedEmail, normalizedSlug)
        .run();
    }

    console.log(JSON.stringify({ event: 'unsubscribe_email', scope: normalizedSlug }));
    // Privacy-safe message: does not reveal whether the email was previously subscribed
    return jsonResponse({
      ok: true,
      message:
        normalizedSlug === 'all'
          ? '已完成處理！若該 Email 曾登記任何雪場通知，現已全部取消訂閱。'
          : '已完成處理！若該 Email 曾登記此雪場通知，現已取消訂閱。',
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'unsubscribe_email_error',
        message: err instanceof Error ? err.message : String(err),
      })
    );
    return jsonResponse({ ok: false, error: '系統暫時忙碌，請稍後再試。' }, 500);
  }
};
