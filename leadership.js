(() => {
  'use strict';
  const API_URL = 'https://imperishable-church-backend.onrender.com/api/leaders';
  const people = document.querySelector('.people');
  if (!people) return;
  const fallbackCards = [...people.querySelectorAll('.person')].map((card) => ({
    name: card.querySelector('h3')?.textContent?.trim() || 'Church leader',
    title: card.querySelector('span')?.textContent?.trim() || 'Serving team',
    biography: card.querySelector('p')?.textContent?.trim() || ''
  }));
  const text = (value) => String(value || '').trim();
  const make = (tag, className, content) => { const element = document.createElement(tag); if (className) element.className = className; if (content !== undefined) element.textContent = content; return element; };
  const modal = make('dialog', 'leader-modal');
  modal.setAttribute('aria-labelledby', 'leaderModalTitle');
  modal.innerHTML = '<div class="leader-modal-card"><button class="leader-modal-close" type="button" aria-label="Close leader profile">×</button><div class="leader-modal-content"></div></div>';
  document.body.append(modal);
  const modalContent = modal.querySelector('.leader-modal-content');
  const closeModal = () => { if (modal.open) modal.close(); else modal.removeAttribute('open'); };
  modal.querySelector('.leader-modal-close').addEventListener('click', closeModal);
  modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeModal(); });
  const addDetail = (container, label, value) => { const valueText = text(value); if (!valueText) return; const item = make('div', 'leader-detail'); item.append(make('dt', '', label), make('dd', '', valueText)); container.append(item); };
  const openProfile = (leader) => {
    modalContent.replaceChildren();
    const layout = make('div', 'leader-profile');
    const media = make('div', 'leader-profile-media');
    if (text(leader.photo_url)) { const image = make('img'); image.src = text(leader.photo_url); image.alt = `${text(leader.name)} profile photograph`; image.loading = 'lazy'; image.addEventListener('error', () => image.replaceWith(make('div', 'leader-profile-initial', text(leader.name).slice(0, 2).toUpperCase()))); media.append(image); } else media.append(make('div', 'leader-profile-initial', text(leader.name).slice(0, 2).toUpperCase()));
    const body = make('div', 'leader-profile-body');
    body.append(make('span', 'eyebrow', 'Church leadership'), (() => { const heading = make('h2', '', text(leader.name) || 'Church leader'); heading.id = 'leaderModalTitle'; return heading; })(), make('p', 'leader-profile-title', text(leader.title)));
    if (text(leader.biography)) body.append(make('p', 'leader-profile-bio', text(leader.biography)));
    const details = make('dl', 'leader-details');
    addDetail(details, 'Educational qualifications', leader.education);
    addDetail(details, 'Ministry experience', leader.ministry_experience);
    addDetail(details, 'Church responsibilities', leader.responsibilities);
    addDetail(details, 'Phone', leader.phone);
    addDetail(details, 'Email', leader.email);
    if (details.children.length) body.append(details);
    layout.append(media, body); modalContent.append(layout);
    if (typeof modal.showModal === 'function') modal.showModal(); else modal.setAttribute('open', '');
  };
  const bindCard = (card, leader) => { card.classList.add('leader-card'); card.tabIndex = 0; card.setAttribute('role', 'button'); card.setAttribute('aria-label', `View profile for ${leader.name}`); if (!card.querySelector('.person-profile-link')) card.append(make('span', 'person-profile-link', 'View profile →')); card.addEventListener('click', () => openProfile(leader)); card.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openProfile(leader); } }); };
  const renderCard = (leader) => {
    const card = make('article', 'person leader-card');
    const media = make('div', 'person-photo'); if (text(leader.photo_url)) { const image = make('img'); image.src = text(leader.photo_url); image.alt = `${text(leader.name)} profile photograph`; image.loading = 'lazy'; image.addEventListener('error', () => image.replaceWith(make('div', 'person-initial', text(leader.name).slice(0, 2).toUpperCase()))); media.append(image); } else media.append(make('div', 'person-initial', text(leader.name).slice(0, 2).toUpperCase())); card.append(media, make('h3', '', text(leader.name)), make('span', '', text(leader.title)), make('p', '', text(leader.biography)), make('span', 'person-profile-link', 'View profile →'));
    bindCard(card, leader); return card;
  };
  fetch(API_URL, { headers: { Accept: 'application/json' } })
    .then((response) => { if (!response.ok) throw new Error('Leadership API unavailable'); return response.json(); })
    .then((data) => { const leaders = Array.isArray(data.leaders) && data.leaders.length ? data.leaders : fallbackCards; people.replaceChildren(...leaders.map(renderCard)); })
    .catch(() => { [...people.querySelectorAll('.person')].forEach((card, index) => bindCard(card, fallbackCards[index])); });
})();
