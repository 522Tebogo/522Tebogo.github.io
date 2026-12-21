document.addEventListener('DOMContentLoaded', () => {
  const panel = document.querySelector('#chat-window');
  const toggle = document.querySelector('#chat-toggle-button');
  const input = document.querySelector('#chat-input');
  const send = document.querySelector('#send-button');
  const log = document.querySelector('#chat-messages');
  const history = [];

  function openChat(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    (open ? input : toggle).focus();
  }
  toggle.onclick = () => openChat(panel.hidden);
  document.querySelector('#close-chat-button').onclick = () => openChat(false);
  panel.onkeydown = event => {
    if (event.key === 'Escape') openChat(false);
  };
  input.onkeydown = event => {
    if (event.key === 'Enter' && !event.isComposing) send.click();
  };
  function append(role, text) {
    const p = document.createElement('p');
    p.className = role;
    p.textContent = text;
    log.append(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }

  send.onclick = async () => {
    const content = input.value.trim();
    if (!content || send.disabled) return;
    send.disabled = true;
    input.value = '';
    append('user', content);
    const answer = append('assistant', '正在思考…');
    const user = { role: 'user', content };
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [...history, user] }),
        signal: AbortSignal.timeout(70000)
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.reply) {
        answer.textContent = data?.error?.message || (response.status === 403
          ? '当前站点无法访问助手，请从博客首页重新打开。'
          : '助手暂时不可用，请稍后重试。');
        return;
      }
      answer.textContent = data.reply;
      history.push(user, { role: 'assistant', content: data.reply.slice(0, 8000) });
      while (history.length > 10 || history.reduce((n,m) => n + m.content.length, 0) > 20000) {
        history.splice(0, 2);
      }
    } catch (error) {
      answer.textContent = error.name === 'TimeoutError'
        ? '等待回复超时，请稍后重试。'
        : '无法连接博客的聊天服务，请检查网络。';
    } finally {
      send.disabled = false;
      log.scrollTop = log.scrollHeight;
    }
  };
});
