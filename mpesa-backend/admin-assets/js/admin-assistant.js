(() => {
  if (document.documentElement.dataset.adminPage !== 'settings') return;
  const api = window.Admin?.api;
  if (!api) return;
  const form = document.querySelector('#assistantKnowledgeForm');
  const list = document.querySelector('#assistantKnowledgeList');
  const status = document.querySelector('#assistantKnowledgeStatus');
  if (!form || !list) return;
  let records = [];
  const setStatus = (text, state = '') => { if (status) { status.textContent = text; status.dataset.state = state; } };
  const render = () => {
    list.replaceChildren();
    if (!records.length) { list.textContent = 'No knowledge entries yet.'; return; }
    records.forEach(record => {
      const item = document.createElement('article'); item.className = 'assistant-knowledge-row';
      const copy = document.createElement('div');
      const title = document.createElement('strong'); title.textContent = record.question;
      const answer = document.createElement('p'); answer.textContent = record.answer;
      const meta = document.createElement('small'); meta.textContent = `${record.published ? 'Published' : 'Hidden'} · Keywords: ${record.keywords || 'none'}`;
      copy.append(title, answer, meta);
      const actions = document.createElement('div'); actions.className = 'form-actions';
      const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'button button-quiet'; edit.textContent = 'Edit';
      edit.addEventListener('click', () => { form.elements.id.value = record.id; form.elements.question.value = record.question; form.elements.answer.value = record.answer; form.elements.keywords.value = record.keywords || ''; form.elements.published.checked = record.published; form.elements.submit.textContent = 'Update entry'; form.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'button button-danger'; remove.textContent = 'Delete';
      remove.addEventListener('click', async () => { if (!window.confirm('Delete this knowledge entry?')) return; try { await api(`/api/admin/assistant-knowledge/${record.id}`, { method: 'DELETE' }); await load(); window.Admin.toast('Knowledge entry deleted.'); } catch (error) { setStatus(error.message, 'error'); } });
      actions.append(edit, remove); item.append(copy, actions); list.append(item);
    });
  };
  const load = async () => { try { const data = await api('/api/admin/assistant-knowledge'); records = data.knowledge || []; render(); setStatus(`${records.length} knowledge entr${records.length === 1 ? 'y' : 'ies'} loaded.`); } catch (error) { setStatus(error.message, 'error'); } };
  const reset = () => { form.reset(); form.elements.id.value = ''; form.elements.submit.textContent = 'Add entry'; };
  form.addEventListener('submit', async event => { event.preventDefault(); const id = form.elements.id.value; const payload = { question: form.elements.question.value.trim(), answer: form.elements.answer.value.trim(), keywords: form.elements.keywords.value.trim(), published: form.elements.published.checked }; try { await api(id ? `/api/admin/assistant-knowledge/${id}` : '/api/admin/assistant-knowledge', { method: id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); reset(); await load(); window.Admin.toast(id ? 'Knowledge entry updated.' : 'Knowledge entry added.'); } catch (error) { setStatus(error.message, 'error'); } });
  document.querySelector('#resetAssistantKnowledge')?.addEventListener('click', reset);
  load();
})();
