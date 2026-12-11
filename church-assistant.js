(() => {
  'use strict';

  const BACKEND_URL = 'https://imperishable-church-backend.onrender.com';
  const fallbackAnswers = [
    { keys: ['located', 'location', 'address', 'where'], answer: 'Imperishable Crown Bible Baptist Church is in Kitale, Kenya, opposite Maramu Primary School, Kwanza. <a href="contact.html">View contact and directions</a>.' },
    { keys: ['service', 'sunday', 'worship', 'time'], answer: 'Sunday worship is at 8:00 AM and 10:30 AM. We also gather for prayer on Wednesday at 6:00 PM and Bible study on Friday at 7:00 PM. <a href="services.html">See all gatherings</a>.' },
    { keys: ['prayer', 'pray'], answer: 'You can send a prayer request through the church contact page. Share only what you are comfortable sharing, and the pastoral team will follow up. <a href="contact.html">Submit a request</a>.' },
    { keys: ['donate', 'give', 'giving'], answer: 'You can support the church through the secure giving options on our Give page. <a href="donate.html">Open the giving page</a>.' },
    { keys: ['sermon', 'preach', 'watch'], answer: 'Sermon resources are managed by the church office. Please contact the church for the latest recordings and available resources.' },
    { keys: ['pastor', 'contact', 'phone', 'email'], answer: 'You can contact the church at +254 723 542 142 or imperishablec@gmail.com. <a href="contact.html">Open the contact page</a>.' },
    { keys: ['activity', 'activities', 'ministry', 'children', 'youth'], answer: 'The church gathers for worship, prayer, Bible study, children’s church, youth fellowship, and community care. <a href="services.html">Explore church gatherings</a>.' },
    { keys: ['member', 'membership', 'join'], answer: 'We would be glad to meet you. Start by attending a Sunday service or contact the church so someone can help you take the next step.' },
    { keys: ['bible', 'scripture', 'verse'], answer: 'The church encourages everyone to grow through God’s Word. You can use the <a href="bible.html">Bible reader</a>, or contact the church for help with a specific question.' }
  ];

  const root = document.createElement('div');
  root.innerHTML = `
    <button class="modern-assistant-trigger" type="button" aria-expanded="false" aria-controls="churchAssistantPanel">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-8 7.45A8.7 8.7 0 0 1 7.8 18L4 19.5l1.15-3.65A7.4 7.4 0 0 1 4.5 11.5 7.5 7.5 0 0 1 12 4a7.5 7.5 0 0 1 8 7.5Z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/></svg>
      <span>Ask the church</span>
    </button>
    <section class="modern-assistant-panel" id="churchAssistantPanel" role="dialog" aria-modal="false" aria-labelledby="assistantTitle" hidden>
      <header class="assistant-head"><div><strong id="assistantTitle">Church assistant</strong><small>Answers from verified church information</small></div><div><span class="assistant-status">Online</span><button class="assistant-close" type="button" aria-label="Close church assistant">×</button></div></header>
      <div class="assistant-messages" aria-live="polite"></div>
      <div class="assistant-suggestions" aria-label="Suggested questions"></div>
      <form class="assistant-form"><input name="message" maxlength="500" autocomplete="off" placeholder="Ask about the church…" aria-label="Message the church assistant"><button type="submit" aria-label="Send message">↑</button></form>
    </section>`;
  document.body.append(root);

  const trigger = root.querySelector('.modern-assistant-trigger');
  const panel = root.querySelector('.modern-assistant-panel');
  const closeButton = root.querySelector('.assistant-close');
  const messages = root.querySelector('.assistant-messages');
  const suggestions = root.querySelector('.assistant-suggestions');
  const form = root.querySelector('.assistant-form');
  const input = form.elements.message;
  const suggestedQuestions = ['Where is the church located?', 'What time are Sunday services?', 'How can I submit a prayer request?', 'How can I donate?', 'How can I contact the pastor?'];

  const isSafeLink = (href) => {
    if (!href) return false;
    try {
      const url = new URL(href, location.href);
      return ['http:', 'https:'].includes(url.protocol)
        && (url.origin === location.origin || url.origin === 'https://isaacnyongesa459-jpg.github.io');
    } catch { return false; }
  };
  const renderSafeMessage = (text, container) => {
    const source = new DOMParser().parseFromString(String(text || ''), 'text/html');
    const appendNode = (node, parent) => {
      if (node.nodeType === Node.TEXT_NODE) { parent.append(document.createTextNode(node.nodeValue)); return; }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.tagName === 'BR') { parent.append(document.createElement('br')); return; }
      if (node.tagName === 'A' && isSafeLink(node.getAttribute('href'))) {
        const link = document.createElement('a');
        link.href = new URL(node.getAttribute('href'), location.href).href;
        link.textContent = node.textContent || link.href;
        if (link.origin !== location.origin) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
        parent.append(link);
        return;
      }
      [...node.childNodes].forEach(child => appendNode(child, parent));
    };
    [...source.body.childNodes].forEach(node => appendNode(node, container));
  };
  const addMessage = (text, role = 'assistant') => {
    const message = document.createElement('div');
    message.className = `assistant-message ${role === 'user' ? 'user' : ''}`;
    if (role === 'user') message.textContent = String(text || '');
    else renderSafeMessage(text, message);
    messages.append(message);
    messages.scrollTop = messages.scrollHeight;
  };
  const showTyping = () => {
    const message = document.createElement('div');
    message.className = 'assistant-message assistant-typing-message';
    message.innerHTML = '<span class="assistant-typing" aria-label="Assistant is typing"><i></i><i></i><i></i></span>';
    messages.append(message); messages.scrollTop = messages.scrollHeight; return message;
  };
  const localAnswer = (question) => {
    const normalized = question.toLowerCase();
    const match = fallbackAnswers.find(item => item.keys.some(key => normalized.includes(key)));
    return match?.answer || 'I do not have a verified answer for that yet. Please contact the church team at +254 723 542 142 or imperishablec@gmail.com, and they will be glad to help.';
  };
  const askBackend = async (question) => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    let response;
    try {
      response = await fetch(`${BACKEND_URL}/api/church-assistant`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: question, page: location.pathname }), signal: controller.signal });
    } finally { window.clearTimeout(timeout); }
    if (!response.ok) throw new Error('Assistant unavailable');
    const data = await response.json();
    if (!data.answer) throw new Error('No assistant answer');
    return data.answer;
  };
  const answerQuestion = async (question) => {
    addMessage(question, 'user');
    const typing = showTyping();
    try { addMessage(await askBackend(question)); }
    catch { addMessage(localAnswer(question)); }
    typing.remove();
  };
  const open = () => { panel.hidden = false; requestAnimationFrame(() => panel.classList.add('is-open')); trigger.setAttribute('aria-expanded', 'true'); input.focus(); };
  const close = () => { panel.classList.remove('is-open'); trigger.setAttribute('aria-expanded', 'false'); window.setTimeout(() => { if (!panel.classList.contains('is-open')) panel.hidden = true; }, 230); trigger.focus(); };

  suggestedQuestions.forEach(question => { const button = document.createElement('button'); button.type = 'button'; button.className = 'assistant-suggestion'; button.textContent = question; button.addEventListener('click', () => answerQuestion(question)); suggestions.append(button); });
  addMessage('Welcome. I can help with service times, directions, prayer requests, giving, ministries, and ways to connect with the church.');
  trigger.addEventListener('click', () => panel.classList.contains('is-open') ? close() : open());
  closeButton.addEventListener('click', close);
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && panel.classList.contains('is-open')) close(); });
  form.addEventListener('submit', event => { event.preventDefault(); const question = input.value.trim(); if (!question) return; input.value = ''; answerQuestion(question); });
})();
