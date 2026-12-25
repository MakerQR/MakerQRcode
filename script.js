/* ===== Подгрузка библиотеки QR (с запасным CDN) ===== */
const LIBS = ['https://cdn.jsdelivr.net/npm/qr-code-styling@1.5.0/lib/qr-code-styling.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qr-code-styling/1.5.0/qr-code-styling.js'];
function loadLib(i = 0) {
  return new Promise((res, rej) => {
    if (window.QRCodeStyling) return res();
    if (i >= LIBS.length) return rej(new Error('lib'));
    const s = document.createElement('script');
    s.src = LIBS[i]; s.onload = res;
    s.onerror = () => loadLib(i + 1).then(res, rej);
    document.head.appendChild(s);
  });
}
const ready = loadLib();

/* ===== Данные ===== */
const TYPES = {
  url:   { n: '🔗 Сайт', f: [{ id: 'url', l: 'Адрес сайта', p: 'https://example.com' }] },
  image: { n: '🖼 Картинка', f: [{ id: 'img', l: 'Ссылка на изображение', p: 'https://site.com/photo.jpg' }] },
  text:  { n: '📝 Текст', f: [{ id: 'text', l: 'Ваш текст', area: 1, p: 'Любое сообщение…' }] },
  email: { n: '✉️ E-mail', f: [{ id: 'mail', l: 'Адрес почты', p: 'name@mail.com' }, { id: 'subj', l: 'Тема', p: 'Тема письма' }, { id: 'body', l: 'Текст письма', area: 1, p: '' }] },
  phone: { n: '📞 Телефон', f: [{ id: 'tel', l: 'Номер телефона', p: '+49 123 456789' }] },
  wifi:  { n: '📶 Wi-Fi', f: [{ id: 'ssid', l: 'Название сети', p: 'MyWiFi' }, { id: 'pass', l: 'Пароль', p: '' }, { id: 'enc', l: 'Защита', sel: ['WPA', 'WEP', 'nopass'] }] },
};
const DOTS = { square: 'Квадраты', dots: 'Круги', rounded: 'Скруглённые', 'extra-rounded': 'Очень круглые', classy: 'Классика', 'classy-rounded': 'Классика круглая' };
const CORNERS = { square: 'Квадрат', dot: 'Круг', 'extra-rounded': 'Скруглённый' };
const CDOTS = { square: 'Квадрат', dot: 'Круг' };
const BASE = { dot: 'square', corner: 'square', cdot: 'square', grad: false, fg2: '#7c3aed' };
const THEMES = {
  'Классика': { fg: '#1a1a2e', bg: '#ffffff' },
  'Неон': { fg: '#22d3ee', fg2: '#a855f7', bg: '#0b0b1a', grad: true, dot: 'dots', corner: 'extra-rounded', cdot: 'dot' },
  'Закат': { fg: '#f97316', fg2: '#db2777', bg: '#fff7ed', grad: true, dot: 'rounded' },
  'Океан': { fg: '#0ea5e9', fg2: '#1e3a8a', bg: '#f0f9ff', grad: true, dot: 'extra-rounded', corner: 'extra-rounded', cdot: 'dot' },
  'Лес': { fg: '#166534', fg2: '#65a30d', bg: '#f7fee7', grad: true, dot: 'classy-rounded' },
  'Ночь': { fg: '#e5e7eb', bg: '#111827', dot: 'rounded' },
};
const DEFAULTS = { type: 'url', fg: '#1a1a2e', bg: '#ffffff', size: '300', ec: 'M', logo: null, ...BASE };

let draft = { ...DEFAULTS }, vals = {}, qr = null, current = null;
const $ = (s) => document.querySelector(s), $$ = (s) => document.querySelectorAll(s);
const HKEY = 'qr-studio-history';

function toast(m) {
  const t = $('#toast'); t.textContent = m; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400);
}
const proto = (u) => (/^[a-z][a-z0-9+.-]*:\/\//i.test(u) ? u : 'https://' + u);

function buildData(t, v) {
  const g = (k) => (v[k] || '').trim();
  if (t === 'url') return g('url') && proto(g('url'));
  if (t === 'image') return g('img') && proto(g('img'));
  if (t === 'text') return g('text');
  if (t === 'phone') return g('tel') && 'tel:' + g('tel').replace(/\s+/g, '');
  if (t === 'email') return g('mail') && `mailto:${g('mail')}?subject=${encodeURIComponent(g('subj'))}&body=${encodeURIComponent(g('body'))}`;
  if (t === 'wifi') return g('ssid') && `WIFI:T:${v.enc || 'WPA'};S:${g('ssid')};P:${g('pass')};;`;
}
function viewText(t, v, data) {
  const g = (k) => (v[k] || '').trim();
  if (t === 'email') return `Кому: ${g('mail')}\nТема: ${g('subj') || '—'}\nПисьмо: ${g('body') || '—'}`;
  if (t === 'wifi') return `Сеть: ${g('ssid')}\nПароль: ${g('pass') || '—'}\nЗащита: ${v.enc || 'WPA'}`;
  if (t === 'phone') return g('tel');
  return data;
}

/* ===== Интерфейс редактора ===== */
function chips(el, items, key, onPick) {
  el.innerHTML = '';
  Object.entries(items).forEach(([val, name]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip' + (draft[key] === val ? ' active' : ''); b.textContent = name;
    b.onclick = () => { draft[key] = val; chips(el, items, key, onPick); onPick && onPick(); };
    el.appendChild(b);
  });
}
function renderFields() {
  const box = $('#fields'); box.innerHTML = '';
  TYPES[draft.type].f.forEach((f) => {
    const l = document.createElement('label'); l.className = 'lbl'; l.textContent = f.l;
    let i;
    if (f.sel) { i = document.createElement('select'); f.sel.forEach((o) => i.add(new Option(o, o))); }
    else { i = document.createElement(f.area ? 'textarea' : 'input'); if (!f.area) i.type = 'text'; i.placeholder = f.p || ''; }
    i.value = vals[f.id] || (f.sel ? f.sel[0] : '');
    i.oninput = i.onchange = () => (vals[f.id] = i.value);
    box.append(l, i);
  });
}
function syncControls() {
  ['fg', 'bg', 'size', 'ec', 'fg2'].forEach((k) => ($('#' + k).value = draft[k]));
  $('#fgv').textContent = draft.fg; $('#bgv').textContent = draft.bg;
  $('#grad').checked = draft.grad; $('#gradRow').hidden = !draft.grad;
  chips($('#typeChips'), Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [k, v.n])), 'type', renderFields);
  chips($('#dotChips'), DOTS, 'dot'); chips($('#cornerChips'), CORNERS, 'corner'); chips($('#cdotChips'), CDOTS, 'cdot');
  renderFields();
}
function renderThemes() {
  const box = $('#themes');
  Object.keys(THEMES).forEach((n) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = n;
    b.onclick = () => { Object.assign(draft, BASE, THEMES[n]); syncControls(); toast(`Тема «${n}» выбрана — нажмите «Сгенерировать»`); };
    box.appendChild(b);
  });
}

/* ===== Генерация ===== */
function qrOptions(data, s) {
  const dots = s.grad
    ? { gradient: { type: 'linear', rotation: Math.PI / 4, colorStops: [{ offset: 0, color: s.fg }, { offset: 1, color: s.fg2 }] } }
    : { color: s.fg };
  const o = {
    width: +s.size, height: +s.size, type: 'canvas', data, margin: 12,
    qrOptions: { errorCorrectionLevel: s.ec },
    dotsOptions: { type: s.dot, ...dots },
    cornersSquareOptions: { type: s.corner, color: s.fg },
    cornersDotOptions: { type: s.cdot, color: s.fg },
    backgroundOptions: { color: s.bg },
  };
  if (s.logo) { o.image = s.logo; o.imageOptions = { crossOrigin: 'anonymous', margin: 6, imageSize: 0.35 }; }
  return o;
}
async function render(data, s, view, note) {
  await ready;
  const box = $('#qrBox'); box.innerHTML = '';
  qr = new QRCodeStyling(qrOptions(data, s)); qr.append(box);
  current = { data, view, type: s.type, settings: { ...s } };
  $('#meta').textContent = note || `${TYPES[s.type].n}: ${view.replace(/\n/g, ' · ').slice(0, 90)}`;
}
async function generate() {
  const data = buildData(draft.type, vals);
  if (!data) return toast('Заполните данные для QR-кода');
  try { await render(data, draft, viewText(draft.type, vals, data)); }
  catch { return toast('Не загрузилась библиотека QR. Проверьте интернет и обновите страницу'); }
  await saveHistory(); toast('QR-код создан ✨');
}

/* ===== Сохранение, копирование, открытие ===== */
function save(ext) {
  if (!qr) return toast('Сначала сгенерируйте QR-код');
  qr.download({ name: 'qr-code', extension: ext }); toast('Сохранено: ' + ext.toUpperCase());
}
async function copyImage() {
  if (!qr) return toast('Сначала сгенерируйте QR-код');
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': await qr.getRawData('png') })]); toast('Картинка скопирована'); }
  catch { toast('Браузер не разрешил копирование — используйте «Сохранить»'); }
}
function openContent() {
  if (!current) return toast('Сначала сгенерируйте QR-код');
  if (current.type === 'url' || current.type === 'image') return void window.open(current.data, '_blank', 'noopener');
  $('#contentText').textContent = current.view; $('#contentDlg').showModal();
}

/* ===== История ===== */
const loadH = () => { try { return JSON.parse(localStorage.getItem(HKEY)) || []; } catch { return []; } };
const storeH = (l) => { try { localStorage.setItem(HKEY, JSON.stringify(l)); } catch { l.forEach((i) => (i.settings.logo = null)); try { localStorage.setItem(HKEY, JSON.stringify(l)); } catch {} } };
async function thumb() {
  try { const b = await qr.getRawData('png'); return await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }
  catch { return ''; }
}
async function saveHistory() {
  const l = loadH();
  l.unshift({ id: Date.now(), ...current, vals: { ...vals }, img: await thumb() });
  storeH(l.slice(0, 20));
}
function renderHistory() {
  const l = loadH(), box = $('#historyList'); box.innerHTML = '';
  if (!l.length) return void (box.innerHTML = '<div class="empty">История пока пуста</div>');
  l.forEach((it) => {
    const d = document.createElement('div'); d.className = 'hi';
    d.innerHTML = `<img alt=""><div class="info"><b></b><small>${TYPES[it.type].n} · ${new Date(it.id).toLocaleString('ru-RU')}</small></div><button data-a="use">Открыть</button><button data-a="del">✕</button>`;
    d.querySelector('img').src = it.img || ''; d.querySelector('b').textContent = it.view.replace(/\n/g, ' · ');
    d.querySelector('[data-a=use]').onclick = async () => {
      draft = { ...DEFAULTS, ...it.settings }; vals = { ...it.vals }; syncControls();
      await render(it.data, draft, it.view); $('#historyDlg').close(); toast('Восстановлено из истории');
    };
    d.querySelector('[data-a=del]').onclick = () => { storeH(loadH().filter((x) => x.id !== it.id)); renderHistory(); };
    box.appendChild(d);
  });
}

/* ===== События ===== */
$('#fg').oninput = (e) => { draft.fg = e.target.value; $('#fgv').textContent = draft.fg; };
$('#bg').oninput = (e) => { draft.bg = e.target.value; $('#bgv').textContent = draft.bg; };
$('#fg2').oninput = (e) => (draft.fg2 = e.target.value);
$('#size').onchange = (e) => (draft.size = e.target.value);
$('#ec').onchange = (e) => (draft.ec = e.target.value);
$('#grad').onchange = (e) => { draft.grad = e.target.checked; $('#gradRow').hidden = !draft.grad; };
$('#logo').onchange = (e) => {
  const f = e.target.files[0];
  if (!f) { draft.logo = null; return; }
  const r = new FileReader();
  r.onload = () => { draft.logo = r.result; draft.ec = 'H'; $('#ec').value = 'H'; toast('Логотип добавлен, коррекция ошибок — H'); };
  r.readAsDataURL(f);
};
$('#genBtn').onclick = generate;
$('#resetBtn').onclick = () => { draft = { ...DEFAULTS }; $('#logo').value = ''; syncControls(); toast('Настройки сброшены'); };
$$('.js-style').forEach((b) => (b.onclick = () => $('#styleDlg').showModal()));
$('#historyBtn').onclick = () => { renderHistory(); $('#historyDlg').showModal(); };
$('#clearHist').onclick = () => { localStorage.removeItem(HKEY); renderHistory(); };
$('#openBtn').onclick = openContent;
$('#copyImg').onclick = copyImage;
$('#copyBtn').onclick = () => { navigator.clipboard.writeText($('#contentText').textContent).then(() => toast('Скопировано')); };
$('#saveMain').onclick = () => save('png');
$('#saveArrow').onclick = (e) => { e.stopPropagation(); $('#saveMenu').hidden = !$('#saveMenu').hidden; };
$('#saveMenu').onclick = (e) => { const x = e.target.dataset.ext; if (x) { save(x); $('#saveMenu').hidden = true; } };
document.addEventListener('click', () => ($('#saveMenu').hidden = true));
$$('[data-close]').forEach((b) => (b.onclick = () => b.closest('dialog').close()));
$$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

syncControls(); renderThemes();
ready.then(() => render('https://example.com', DEFAULTS, 'https://example.com', 'Пример. Введите свои данные и нажмите «Сгенерировать»'))
  .catch(() => { $('#meta').textContent = 'Не удалось загрузить библиотеку QR. Проверьте интернет и обновите страницу (Ctrl+F5).'; });
