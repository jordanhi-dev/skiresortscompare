const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
      resort_name: typeof raw.resort_name === 'string' ? raw.resort_name : '',
      email: typeof raw.email === 'string' ? raw.email : '',
      website: typeof raw.website === 'string' ? raw.website : '',
    };
  }
  const form = await request.formData().catch(() => null);
  if (!form) return { resort_name: '', email: '', website: '' };
  return {
    resort_name: String(form.get('resort_name') ?? ''),
    email: String(form.get('email') ?? ''),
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
      message: '已收到您的許願！整理完成上線時會通知您。',
    });
  }

  const resortName = payload.resort_name.trim().replace(/\s+/g, ' ');
  const email = payload.email.trim().toLowerCase();

  if (resortName.length < 2 || resortName.length > 80) {
    return jsonResponse({ ok: false, error: '請輸入 2–80 字的雪場名稱。' }, 400);
  }
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return jsonResponse({ ok: false, error: '請輸入正確的 Email 格式。' }, 400);
  }

  const db = context.env.DB;
  if (!db) {
    console.error(JSON.stringify({ event: 'request_resort_missing_db_binding' }));
    return jsonResponse(
      { ok: false, error: '表單資料庫尚未完成綁定，請稍後再試。' },
      503
    );
  }

  try {
    const existing = await db
      .prepare('SELECT id FROM resort_requests WHERE email = ?1 AND resort_name = ?2')
      .bind(email, resortName)
      .first<{ id: number }>();

    if (existing) {
      console.log(JSON.stringify({ event: 'request_resort_exists', resort_name: resortName }));
      return jsonResponse({
        ok: true,
        status: 'exists',
        message: '您已許願過這座雪場，整理完成上線時會通知您。',
      });
    }

    await db
      .prepare('INSERT INTO resort_requests (resort_name, email) VALUES (?1, ?2)')
      .bind(resortName, email)
      .run();

    console.log(JSON.stringify({ event: 'request_resort_created', resort_name: resortName }));
    return jsonResponse({
      ok: true,
      status: 'created',
      message: '已收到您的許願！整理完成上線時會通知您。',
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'request_resort_db_error',
        message: err instanceof Error ? err.message : String(err),
      })
    );
    return jsonResponse({ ok: false, error: '系統暫時忙碌，請稍後再試。' }, 500);
  }
};
