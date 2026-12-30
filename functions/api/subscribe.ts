const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG_RE = /^[a-z0-9-]{2,64}$/;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function readPayload(request: Request): Promise<Record<string, string>> {
  const ct = request.headers.get('content-type') ?? '';
  if (ct.includes('application/json')) {
    const raw = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return {
      email: typeof raw.email === 'string' ? raw.email : '',
      resort_slug: typeof raw.resort_slug === 'string' ? raw.resort_slug : '',
      website: typeof raw.website === 'string' ? raw.website : '',
    };
  }
  const form = await request.formData().catch(() => null);
  if (!form) return { email: '', resort_slug: '', website: '' };
  return {
    email: String(form.get('email') ?? ''),
    resort_slug: String(form.get('resort_slug') ?? ''),
    website: String(form.get('website') ?? ''),
  };
}

export const onRequestPost: PagesFunction<PagesEnv> = async (context) => {
  const payload = await readPayload(context.request);

  // Silent honeypot drop for bots
  if (payload.website.trim()) {
    return jsonResponse({
      ok: true,
      status: 'created',
      message: '已登記！有新優惠或班次更新時會通知您。',
    });
  }

  const email = payload.email.trim().toLowerCase();
  const resortSlug = payload.resort_slug.trim().toLowerCase();

  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return jsonResponse({ ok: false, error: '請輸入正確的 Email 格式。' }, 400);
  }
  if (!SLUG_RE.test(resortSlug)) {
    return jsonResponse({ ok: false, error: '雪場代碼格式錯誤，請重新整理後再試。' }, 400);
  }

  const db = context.env.DB;
  if (!db) {
    console.error(JSON.stringify({ event: 'subscribe_missing_db_binding', resort_slug: resortSlug }));
    return jsonResponse(
      { ok: false, error: '通知資料庫尚未完成綁定，請稍後再試。' },
      503
    );
  }

  try {
    const existing = await db
      .prepare(
        'SELECT id, unsubscribed_at FROM subscriptions WHERE email = ?1 AND resort_slug = ?2'
      )
      .bind(email, resortSlug)
      .first<{ id: number; unsubscribed_at: string | null }>();

    if (existing && !existing.unsubscribed_at) {
      console.log(JSON.stringify({ event: 'subscribe_exists', resort_slug: resortSlug }));
      return jsonResponse({
        ok: true,
        status: 'exists',
        message: '這個 Email 已經登記過此雪場通知了。',
      });
    }

    const token = crypto.randomUUID().replace(/-/g, '');

    try {
      await db
        .prepare(
          `INSERT INTO subscriptions (email, resort_slug, unsubscribe_token)
           VALUES (?1, ?2, ?3)
           ON CONFLICT(email, resort_slug)
           DO UPDATE SET
             unsubscribed_at = NULL,
             unsubscribe_token = COALESCE(subscriptions.unsubscribe_token, excluded.unsubscribe_token),
             created_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`
        )
        .bind(email, resortSlug, token)
        .run();
    } catch (insertErr) {
      // Graceful fallback if migration 0002_unsubscribe_token.sql has not been applied yet
      const msg = insertErr instanceof Error ? insertErr.message : String(insertErr);
      if (msg.includes('unsubscribe_token')) {
        await db
          .prepare(
            `INSERT INTO subscriptions (email, resort_slug)
             VALUES (?1, ?2)
             ON CONFLICT(email, resort_slug)
             DO UPDATE SET unsubscribed_at = NULL, created_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`
          )
          .bind(email, resortSlug)
          .run();
      } else {
        throw insertErr;
      }
    }

    console.log(JSON.stringify({ event: 'subscribe_created', resort_slug: resortSlug }));
    return jsonResponse({
      ok: true,
      status: 'created',
      message: '已登記！有新優惠或班次更新時會通知您。',
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'subscribe_db_error',
        resort_slug: resortSlug,
        message: err instanceof Error ? err.message : String(err),
      })
    );
    return jsonResponse({ ok: false, error: '系統暫時忙碌，請稍後再試。' }, 500);
  }
};
