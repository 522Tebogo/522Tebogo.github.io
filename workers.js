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
    if (!env.API_KEY?.trim() || !env.MODEL?.trim()) return fail(503, '聊天服务尚未配置 API_KEY 和 MODEL。');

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

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const upstream = await fetch(base + '/responses', {
        method: 'POST',
        redirect: 'manual',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + env.API_KEY.trim()
        },
        body: JSON.stringify({
          model: env.MODEL.trim(),
          store: false,
          input: messages.map(({ role, content }) => ({ role, content })),
          stream: false,
          max_output_tokens: 1500
        }),
        signal: controller.signal
      });
      if (!upstream.ok) {
        const errors = {
          400: '请检查模型名称和请求参数。',
          401: '中转站密钥验证失败。',
          402: '中转站余额不足。',
          403: '当前密钥无权访问该服务。',
          404: '请检查接口地址和模型名称。',
          503: '中转站当前没有可用的模型通道，请检查模型配置。',
          429: '请求过于频繁或额度已用完。'
        };
        if (upstream.status < 400) return fail(424, '中转站要求重定向，请检查 API_BASE_URL。');
        return fail(upstream.status >= 500 ? 424 : upstream.status,
          errors[upstream.status] || '中转站暂时不可用（HTTP ' + upstream.status + '）。');
      }
      const raw = await upstream.text();
      const reply = readReply(raw);
      if (typeof reply !== 'string' || !reply.trim()) return fail(424, '中转站没有返回有效文本。');
      return Response.json({ reply }, { headers });
    } catch (error) {
      if (controller.signal.aborted) return fail(408, '回复超时，请稍后重试。');
      if (error.name === 'SyntaxError') return fail(424, '中转站返回的数据格式异常。');
      return fail(424, '无法建立到中转站的连接。');
    } finally {
      clearTimeout(timer);
    }
  }
};

function outputText(result) {
  return result?.output_text || result?.output?.flatMap(item => item.content || [])
    .filter(part => part.type === 'output_text').map(part => part.text).join('') || '';
}

function readReply(raw) {
  if (!/^(event|data):/m.test(raw)) return outputText(JSON.parse(raw));
  let text = '';
  for (const line of raw.split(/\r?\n/)) {
    if (!line.startsWith('data:')) continue;
    const value = line.slice(5).trim();
    if (!value || value === '[DONE]') continue;
    const event = JSON.parse(value);
    if (event.type === 'response.output_text.delta') text += event.delta;
    if (event.type === 'response.completed') return outputText(event.response) || text;
    if (event.type === 'response.failed' || event.type === 'error') return '';
  }
  return text;
}
