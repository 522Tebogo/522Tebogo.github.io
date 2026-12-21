// Cloudflare module Worker. Set API_KEY (Secret) and MODEL (Text).
const defaultOrigins = 'https://martin666.site,https://www.martin666.site,https://522tebogo.github.io,http://127.0.0.1:4173,http://localhost:4173,http://localhost:4000';

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const allowed = (env.ALLOWED_ORIGINS || defaultOrigins).split(',').map(s => s.trim());
    if (!origin || origin === 'null' || !allowed.includes(origin)) {
      return new Response('Forbidden', { status: 403 });
    }
    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
      'Vary': 'Origin'
    };
    const fail = (status, message) => Response.json({ error: { message } }, { status, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return fail(405, '请使用 POST 请求。');
    if (!env.API_KEY?.trim() || !env.MODEL?.trim()) return fail(503, '请在 Worker 配置 API_KEY 和 MODEL。');

    const base = (env.API_BASE_URL || 'https://api.xingchiapi.com/v1').trim().replace(/\/+$/, '');
    if (!URL.canParse(base) || new URL(base).protocol !== 'https:') return fail(503, '请检查 API_BASE_URL。');
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return fail(415, '需要 JSON 请求。');
    if (Number(request.headers.get('Content-Length')) > 100000) return fail(413, '请求过长。');
    const payload = await request.json().catch(() => null);
    const messages = payload?.messages;
    if (!Array.isArray(messages) || !messages.length || messages.length > 11 ||
        messages.at(-1)?.role !== 'user' ||
        messages.some(m => !['user','assistant'].includes(m?.role) || typeof m.content !== 'string' ||
          !m.content.trim() || m.content.length > 8000) ||
        messages.reduce((n,m) => n + m.content.length, 0) > 24000) {
      return fail(400, '消息格式不正确或内容过长。');
    }

    try {
      const upstream = await fetch(base + '/chat/completions', {
        method: 'POST',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + env.API_KEY.trim()
        },
        body: JSON.stringify({
          model: env.MODEL.trim(),
          messages: messages.map(({ role, content }) => ({ role, content })),
          stream: false,
          max_tokens: 1500
        }),
        signal: AbortSignal.timeout(60000)
      });
      if (!upstream.ok) {
        const errors = {
          400: '请检查模型名称和请求参数。',
          401: '中转站密钥验证失败。',
          402: '中转站余额不足。',
          403: '当前密钥无权访问该服务。',
          404: '请检查接口地址和模型名称。',
          429: '请求过于频繁或额度已用完。'
        };
        return fail(upstream.status, errors[upstream.status] || '中转站暂时不可用。');
      }
      const result = await upstream.json();
      const reply = result?.choices?.[0]?.message?.content;
      if (typeof reply !== 'string' || !reply.trim()) return fail(502, '中转站没有返回有效文本。');
      return Response.json({ reply }, { headers });
    } catch (error) {
      return error.name === 'TimeoutError' ? fail(504, '回复超时，请稍后重试。') : fail(502, '无法连接中转站或返回格式异常。');
    }
  }
};
