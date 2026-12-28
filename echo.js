(() => {
  const $ = s => document.querySelector(s);
  const get = k => JSON.parse(localStorage.getItem(k));
  let server;
  let token = localStorage.getItem('token'), recorder;

  async function api(url, method = 'GET', data, type = 'application/json') {
    const r = await fetch(server + url, { method, body: data,
      headers: { ...(token && { Authorization: token }), ...(data && { 'Content-Type': type }) } });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    return j;
  }
  const upload = blob => api('/api/upload', 'POST', blob, blob.type);

  async function login() {
    const creds = get('creds');
    if (!creds) return;
    try {
      const r = await fetch('https://samsungtelefonpopa-hub.github.io/echonet/config.json?t=' + Date.now());
      server = (await r.json()).server;
    } catch { return alert('Не удалось узнать адрес сервера'); }
    decorate();
    if (token) return;
    try {
      const r = await api('/api/login', 'POST', JSON.stringify(creds));
      localStorage.setItem('token', token = r.token);
      if (!r.profile) editProfile();
    } catch (e) { alert('Сервер: ' + e.message); localStorage.removeItem('server'); }
  }

  const dialog = document.createElement('dialog');
  dialog.innerHTML = `<form method="dialog"><h3>Профиль</h3>
    <input name="nick" placeholder="Имя"><input name="ava" type="file" accept="image/png,image/jpeg,image/webp">
    <div class="row"><button type="button" class="danger">Удалить</button><button value="ok">Сохранить</button></div></form>`;
  document.body.append(dialog);
  const form = dialog.firstElementChild;
  function editProfile() { dialog.returnValue = ''; dialog.showModal(); }
  dialog.onclose = async () => {
    if (dialog.returnValue !== 'ok') return;
    try {
      const f = form.ava.files[0];
      const avatar = f ? (await upload(f)).name : null;
      await api('/api/profile', 'POST', JSON.stringify({ name: form.nick.value, avatar }));
    } catch (e) { alert(e.message); }
  };
  const forget = () => { localStorage.removeItem('token'); localStorage.removeItem('creds'); location.reload(); };
  form.querySelector('.danger').onclick = async () => {
    if (!confirm('Удалить профиль EchoNet и ваши файлы?')) return;
    try { await api('/api/profile', 'DELETE'); forget(); } catch (e) { alert(e.message); }
  };

  const button = (text, parent, action) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'icon'; b.textContent = text; b.onclick = action;
    parent.prepend(b);
    return b;
  };
  button('👤', $('aside header div').parentNode, editProfile);

  async function send(kind, blob) {
    try {
      const { name } = await upload(blob);
      $('#text').value = `echo:${kind}:${name}`;
      $('#send').requestSubmit();
    } catch (e) { alert(e.message); }
  }

  const picker = document.createElement('input');
  picker.type = 'file'; picker.accept = 'image/png,image/jpeg,image/webp';
  picker.onchange = () => { if (picker.files[0]) send('img', picker.files[0]); picker.value = ''; };

  const round = button('⭕', $('#send'), async () => {
    if (recorder) return recorder.stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: { facingMode: 'user', width: 480, height: 480 } });
      const preview = document.createElement('video');
      preview.className = 'round preview'; preview.muted = true; preview.srcObject = stream; preview.play();
      document.body.append(preview);
      const chunks = [], rec = recorder = new MediaRecorder(stream, { videoBitsPerSecond: 800000 });
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop()); preview.remove(); recorder = null; round.textContent = '⭕';
        send('round', new Blob(chunks, { type: rec.mimeType.split(';')[0] }));
      };
      rec.start(); round.textContent = '⏹';
      setTimeout(() => rec.state === 'recording' && rec.stop(), 60000);
    } catch (e) { alert('Камера: ' + e.message); }
  });
  button('📷', $('#send'), () => picker.click());

  const profiles = {};
  function decorate() {
    if (!server) return;
    for (const d of document.querySelectorAll('#messages .msg')) {
      const m = d.textContent.match(/^echo:(img|round):([a-f0-9]{32}\.(jpg|png|webp|webm|mp4))$/);
      if (!m) continue;
      const el = document.createElement(m[1] === 'img' ? 'img' : 'video');
      el.src = server + '/files/' + m[2];
      el.className = m[1] === 'img' ? 'photo' : 'round';
      if (m[1] === 'round') { el.controls = true; el.playsInline = true; }
      d.replaceChildren(el);
    }
    if (!token) return;
    for (const b of document.querySelectorAll('#contacts b[data-uri]')) {
      const uri = b.dataset.uri;
      profiles[uri] ??= api('/api/profile?user=' + encodeURIComponent(uri)).catch(() => null);
      profiles[uri].then(p => {
        if (!/^[a-f0-9]{32}\.(jpg|png|webp)$/.test(p?.avatar)) return;
        b.textContent = '';
        b.style.background = 'url(' + server + '/files/' + p.avatar + ') center/cover';
      });
    }
  }
  for (const id of ['#messages', '#contacts']) new MutationObserver(decorate).observe($(id), { childList: true });

  $('#login').addEventListener('submit', () => setTimeout(login));
  $('#logout').addEventListener('click', () => localStorage.removeItem('token'));
  login();
})();
