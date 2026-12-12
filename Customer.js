// ============================================================
// GLOBAL VARIABLES
// ============================================================
let isDark = document.documentElement.classList.contains('dark'),
  products = [],
  pid = 0,
  orders = [],
  empName = '',
  setupComplete = false,
  orderSeq = 0; // last order number used; never decreases, so deleted IDs are never reused

const nextOid = () => 'ORD-' + String(orderSeq + 1).padStart(3, '0');
let appliedDiscountCode = null,
  discountPercent = 0;
const DISCOUNT_CODES = {
  'PLEASE': 0.50,
  'SAVE10': 0.10,
  'DISCOUNT15': 0.15
};
const MOTION = !matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!MOTION) gsap.globalTimeline.timeScale(1000); // reduced motion: finish tweens instantly

// Inline SVG illustrations (colors come from CSS theme tokens)
const ILL_BOX = `<svg viewBox="0 0 160 120" aria-hidden="true">
  <circle cx="80" cy="66" r="50" class="f-soft"/>
  <path d="M40 58 80 78v36L40 94z" class="f-accent"/>
  <path d="M80 78 120 58v36l-40 20z" class="f-accent-2"/>
  <path d="M40 58 80 38l40 20-40 20z" class="f-line"/>
  <path class="ill-flap" d="M40 58 80 38 66 20 26 40z" style="fill:var(--ill-top)"/>
  <path class="ill-flap" d="M80 38 120 58 134 40 94 20z" style="fill:var(--ill-top)"/>
</svg>`;
const ILL_BOARD = `<svg viewBox="0 0 200 140" aria-hidden="true">
  <circle cx="100" cy="74" r="62" class="f-soft"/>
  <rect x="58" y="20" width="84" height="112" rx="8" class="s-surface"/>
  <rect x="82" y="13" width="36" height="14" rx="4" class="f-accent"/>
  <rect x="70" y="42" width="58" height="6" rx="3" class="f-muted"/>
  <rect x="70" y="54" width="38" height="6" rx="3" class="f-muted"/>
  <polyline class="ill-line" points="70,108 88,92 104,100 128,72" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="128" cy="72" r="5" class="f-accent"/>
</svg>`;

// Animate a number from its last shown value to `to`
function tweenNum(el, to, fmt) {
  const o = { v: parseFloat(el.dataset.v) || 0 };
  el.dataset.v = to;
  if (el._tw) el._tw.kill();
  el._tw = gsap.to(o, { v: to, duration: 0.5, ease: 'power2.out', onUpdate: () => { el.textContent = fmt(o.v); } });
}
const money = v => '$' + v.toFixed(2);

function initials(s) {
  return s.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
}

// ============================================================
// ALERT / TOAST / THEME / SETUP
// ============================================================
function showAlert(title, message) {
  document.getElementById('alert-title').textContent = title;
  document.getElementById('alert-msg').textContent = message;
  document.getElementById('custom-alert').classList.add('show');
}

function closeAlert() {
  document.getElementById('custom-alert').classList.remove('show');
}

// Theme switch: circular reveal from the toggle button (View Transitions API), instant fallback
function toggleTheme(e) {
  const flip = () => { isDark = !isDark; syncTheme(); };
  if (!document.startViewTransition || !MOTION) return flip();
  const r = e.currentTarget.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(flip).ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 550, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' }
    );
  });
  gsap.fromTo('#th-icon', { rotation: -90, scale: 0.6 }, { rotation: 0, scale: 1, duration: 0.5, ease: 'back.out(2)' });
}

function syncTheme() {
  document.documentElement.classList.toggle('dark', isDark);
  document.getElementById('th-icon').className = 'ti ' + (isDark ? 'ti-sun' : 'ti-moon');
}

function updateBadge() {
  const e = document.getElementById('s-emp').value.trim();
  const av = document.getElementById('pv-initials');
  const next = initials(e);
  if (av.textContent !== next) {
    av.textContent = next;
    gsap.fromTo(av, { scale: 0.8 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' });
  }
  document.getElementById('pv-name').textContent = e || 'Your name';
}

function togglePaymentFields() {
  const method = document.getElementById('payment-method').value;
  const cashField = document.getElementById('cash-amount-field');
  const cardField = document.getElementById('card-number-field');
  if (method === 'cash') { 
    cashField.style.display = 'flex';
    cardField.style.display = 'none'; 
  } else { 
    cashField.style.display = 'none';
    cardField.style.display = 'flex'; 
  }
}

function saveSetup() {
  empName = document.getElementById('s-emp').value.trim();
  if (!empName) {
    showAlert('Name required', 'Please enter your name to continue.');
    return;
  }
  setupComplete = true;
  setEmployeeName(empName);
  document.getElementById('nav-links').hidden = false;
  document.getElementById('profile').hidden = false;
  gsap.from('#nav-links .nav-link, #profile', { opacity: 0, y: -6, duration: 0.3, stagger: 0.06, ease: 'power2.out', clearProps: 'opacity,transform' });
  showToast('Welcome, ' + empName.split(/\s+/)[0]);
  goTo('order');
}

// Updates every place that shows the signed-in employee
function setEmployeeName(name) {
  // Rename the agent on this agent's existing orders so their PDFs show the current name
  if (empName) orders.forEach(o => { if (o.employee === empName) o.employee = name; });
  empName = name;
  document.getElementById('nav-initials').textContent = initials(name);
  document.getElementById('pm-initials').textContent = initials(name);
  document.getElementById('pm-name').textContent = name;
}

// ---------- Profile menu (navbar, top right) ----------
function toggleProfile(open) {
  const menu = document.getElementById('profile-menu');
  const btn = document.getElementById('profile-btn');
  open = open ?? menu.hidden;
  if (open === !menu.hidden) return;
  btn.setAttribute('aria-expanded', open);
  if (open) {
    menu.hidden = false;
    const input = document.getElementById('pm-input');
    input.value = empName;
    gsap.fromTo(menu, { opacity: 0, y: -6, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: 'power2.out' });
    input.focus();
    input.select();
  } else {
    gsap.to(menu, { opacity: 0, y: -6, duration: 0.15, onComplete: () => { menu.hidden = true; } });
  }
}

function saveProfileName() {
  const name = document.getElementById('pm-input').value.trim();
  if (!name) {
    showAlert('Name required', 'Your name cannot be empty.');
    return;
  }
  setEmployeeName(name);
  gsap.fromTo('#nav-initials', { scale: 0.6 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
  toggleProfile(false);
  showToast('Name updated');
}

function signOut() {
  toggleProfile(false);
  setupComplete = false;
  empName = '';
  document.getElementById('s-emp').value = '';
  updateBadge();
  document.getElementById('nav-links').hidden = true;
  document.getElementById('profile').hidden = true;
  goTo('setup');
  showToast('Signed out');
}

document.addEventListener('click', e => {
  if (!document.getElementById('profile').contains(e.target)) toggleProfile(false);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') toggleProfile(false); });

// ============================================================
// PRODUCT TABLE & ORDER LOGIC
// ============================================================
function addProduct() {
  const name = document.getElementById('np').value.trim();
  const qty = parseInt(document.getElementById('nq').value) || 1;
  const price = parseFloat(document.getElementById('npr').value) || 0;
  if (!name) {
    showAlert('Missing Parameter', 'Please fill in the Product Name field before adding.');
    return;
  }
  if (price <= 0) {
    showAlert('Invalid Price', 'The product price must be a valid number greater than 0.');
    return;
  }
  const code = 'P-' + String(pid + 1).padStart(3, '0');
  products.push({ id: pid++, name, qty, price, code });
  document.getElementById('np').value = '';
  document.getElementById('nq').value = '1';
  document.getElementById('npr').value = '';
  renderTable();
  gsap.from('#ptbody tr:last-child', { opacity: 0, x: -12, duration: 0.3, ease: 'power2.out' });
  document.getElementById('np').focus();
}

function removeProduct(id) { 
  products = products.filter(p => p.id !== id);
  renderTable(); 
}

function updateField(id, f, v) {
  const p = products.find(p => p.id === id);
  if (!p) return;
  if (f === 'q') p.qty = Math.max(1, parseInt(v) || 1);
  else if (f === 'p') p.price = Math.max(0, parseFloat(v) || 0);
  else if (f === 'n') p.name = v.trim() || 'Untitled';
  renderTable();
}

function renderTable() {
  const tb = document.getElementById('ptbody');
  if (renderTable.flapTw) renderTable.flapTw.kill();
  if (!products.length) {
    tb.innerHTML = `<tr class="empty-r"><td colspan="6">${ILL_BOX}<strong>No products yet</strong>Add a product above to start the order.</td></tr>`;
    if (MOTION) renderTable.flapTw = gsap.fromTo('#ptbody .ill-flap', { rotation: 0 }, { rotation: (i) => i ? 6 : -6, transformOrigin: (i) => i ? '0% 100%' : '100% 100%', duration: 1.6, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    updateTotals();
    updateSteps();
    return;
  }
  let sub = 0;
  tb.innerHTML = products.map(p => {
    const s = p.qty * p.price;
    sub += s;
    return `<tr>
      <td class="cn"><input class="iinput" type="text" value="${esc(p.name)}" aria-label="Product name" onchange="updateField(${p.id},'n',this.value)"></td>
      <td class="cc">${p.code}</td>
      <td class="cq"><input class="iinput" type="number" min="1" value="${p.qty}" aria-label="Quantity" onchange="updateField(${p.id},'q',this.value)"></td>
      <td class="cp"><input class="iinput" type="number" min="0" step="0.01" value="${p.price.toFixed(2)}" aria-label="Price" onchange="updateField(${p.id},'p',this.value)"></td>
      <td class="cs">$${s.toFixed(2)}</td>
      <td class="cd"><button class="del-btn" onclick="removeProduct(${p.id})" aria-label="Remove ${esc(p.name)}" title="Remove"><i class="ti ti-trash" aria-hidden="true"></i></button></td>
    </tr>`;
  }).join('');
  updateTotals();
  updateSteps();
}

// Step indicator in the order header: Customer → Payment → Products
function updateSteps() {
  const val = id => document.getElementById(id).value.trim();
  const state = {
    'st-customer': ['c-name', 'c-email', 'c-phone', 'c-addr'].every(val),
    'st-payment': val('payment-method') === 'cash' ? parseFloat(val('cash-amount')) > 0 : !!val('card-number'),
    'st-products': products.length > 0
  };
  // Live customer preview at the bottom of the customer card
  const name = val('c-name');
  const cpInit = document.getElementById('cp-initials');
  if (cpInit.textContent !== initials(name)) {
    cpInit.textContent = initials(name);
    gsap.fromTo(cpInit, { scale: 0.8 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' });
  }
  document.getElementById('cp-name').textContent = name || 'New customer';
  document.getElementById('cp-meta').textContent = [val('c-email'), val('c-phone')].filter(Boolean).join(' · ') || 'Fill in the details above';
  document.getElementById('cp-pay').textContent = val('payment-method') === 'cash' ? 'Cash' : 'Card';

  Object.entries(state).forEach(([id, done]) => {
    const li = document.getElementById(id);
    if (done && !li.classList.contains('done')) {
      gsap.fromTo(li.querySelector('.dot'), { scale: 0.5 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
    }
    li.classList.toggle('done', done);
  });
}

function updateTotals() {
  const net = products.reduce((s, p) => s + p.qty * p.price, 0);
  const discountAmount = net * discountPercent;
  const discountedNet = net - discountAmount;
  const shipping = parseFloat(document.getElementById('shipping-cost').value) || 0;
  const taxable = discountedNet + shipping;
  const tax = taxable * 0.13;
  const gross = taxable + tax;

  tweenNum(document.getElementById('t-net'), net, money);
  tweenNum(document.getElementById('t-tax'), tax, money);
  const grossEl = document.getElementById('t-gross');
  if ((parseFloat(grossEl.dataset.v) || 0) !== gross) {
    gsap.fromTo(grossEl, { scale: 1.08, transformOrigin: '100% 50%' }, { scale: 1, duration: 0.4, ease: 'power2.out' });
  }
  tweenNum(grossEl, gross, money);

  const discountLine = document.getElementById('discount-line');
  const discountLabel = document.getElementById('discount-label');
  const discountAmountSpan = document.getElementById('discount-amount');
  if (discountPercent > 0 && net > 0) {
    discountLine.style.display = 'flex';
    discountLabel.textContent = (discountPercent * 100).toFixed(0) + '%';
    discountAmountSpan.textContent = '-$' + discountAmount.toFixed(2);
  } else {
    discountLine.style.display = 'none';
  }

  const shippingLine = document.getElementById('shipping-line');
  const shippingAmountSpan = document.getElementById('shipping-amount');
  shippingLine.style.display = 'flex';
  shippingAmountSpan.textContent = '$' + shipping.toFixed(2);
}

function applyDiscount() {
  const input = document.getElementById('discount-input');
  const code = input.value.trim().toUpperCase();
  if (!code) {
    showAlert('Empty Code', 'Please enter a discount code.');
    return;
  }
  if (appliedDiscountCode === code) {
    showAlert('Already Applied', 'This discount code is already active.');
    return;
  }
  const percent = DISCOUNT_CODES[code];
  if (percent === undefined) {
    showAlert('Invalid Code', 'The discount code entered is not valid. Try: PLEASE, SAVE10, DISCOUNT15');
    return;
  }
  appliedDiscountCode = code;
  discountPercent = percent;
  const status = document.getElementById('discount-status');
  status.textContent = code + ' · ' + (percent * 100).toFixed(0) + '% off';
  gsap.fromTo(status, { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2.5)' });
  document.getElementById('discount-input').value = '';
  updateTotals();
  showToast('Discount applied: ' + code);
}

function removeDiscount() {
  appliedDiscountCode = null;
  discountPercent = 0;
  document.getElementById('discount-status').textContent = '';
  document.getElementById('discount-input').value = '';
  updateTotals();
}

function generateOrder() {
  if (!empName) {
    showAlert('Profile Setup Required', 'Complete your system setup profile before generating orders.');
    return;
  }
  const name = document.getElementById('c-name').value.trim();
  const email = document.getElementById('c-email').value.trim();
  const phone = document.getElementById('c-phone').value.trim();
  const addr = document.getElementById('c-addr').value.trim();

  if (!name || !email || !phone || !addr) {
    showAlert('Incomplete Information', 'All customer parameters (Name, Email, Phone, and Address) must be filled out to continue.');
    return;
  }

  const allowedDomains = ['gmail.com', 'hotmail.com', 'yahoo.com', 'outlook.com', 'icloud.com', 'live.com'];
  const emailParts = email.split('@');

  if (emailParts.length !== 2 || !allowedDomains.includes(emailParts[1].toLowerCase())) {
    showAlert('Invalid Email Domain', 'The email address must include a valid format with an "@" character followed by a recognized domain provider (e.g., gmail.com, hotmail.com, yahoo.com).');
    return;
  }

  if (!products.length) {
    showAlert('Empty Product List', 'You must add at least one item to the products summary table to generate a new transaction.');
    return;
  }

  const paymentMethod = document.getElementById('payment-method').value;
  let payment = { method: paymentMethod };
  if (paymentMethod === 'cash') {
    const cashAmount = parseFloat(document.getElementById('cash-amount').value) || 0;
    if (cashAmount <= 0) { 
      showAlert('Missing Cash Amount', 'Please enter a valid cash amount greater than 0.'); 
      return; 
    }
    payment.cashAmount = cashAmount;
  } else {
    const cardNumber = document.getElementById('card-number').value.trim();
    if (!cardNumber) { 
      showAlert('Missing Card Number', 'Please enter the credit card number to continue.'); 
      return; 
    }
    payment.cardNumber = cardNumber;
  }

  const net = products.reduce((s, p) => s + p.qty * p.price, 0);
  const discountAmount = net * discountPercent;
  const discountedNet = net - discountAmount;
  const shippingCost = parseFloat(document.getElementById('shipping-cost').value) || 0;
  const taxable = discountedNet + shippingCost;
  const tax = taxable * 0.13;
  const gross = taxable + tax;

  const now = new Date();
  const oid = nextOid();
  orderSeq++;
  orders.push({
    id: oid,
    customer: { name, email, phone, addr },
    employee: empName,
    products: [...products],
    net,
    tax,
    gross,
    status: 'pending',
    payment,
    discountCode: appliedDiscountCode || null,
    discountPercent: discountPercent || 0,
    discountAmount: discountAmount || 0,
    shippingCost: shippingCost || 0,
    date: now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  });
  products = [];
  pid = 0;
  ['c-name', 'c-email', 'c-phone', 'c-addr', 'cash-amount', 'card-number'].forEach(x => document.getElementById(x).value = '');
  document.getElementById('payment-method').value = 'cash';
  togglePaymentFields();
  removeDiscount();
  document.getElementById('shipping-cost').value = '';
  renderTable();
  showToast(oid + ' created');
  goTo('dash');
}

function finishOrder(oid) {
  const o = orders.find(x => x.id === oid);
  if (!o) return;
  if (o.status === 'finished') {
    showAlert('Already Finished', 'This transaction has already been completed and processed.');
    return;
  }
  o.status = 'finished';
  showToast(oid + ' marked as finished');
  renderDash(false);
  gsap.fromTo(`[data-oid="${oid}"] .st-pill`, { scale: 0.6 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
}

function deleteOrder(oid) {
  gsap.to(`[data-oid="${oid}"]`, {
    opacity: 0, scale: 0.96, duration: 0.2, ease: 'power1.in',
    onComplete: () => {
      orders = orders.filter(x => x.id !== oid);
      showToast(oid + ' deleted');
      renderDash(false);
    }
  });
}

// ============================================================
// DASHBOARD
// ============================================================
function renderDash(animateCards = true) {
  const rev = orders.reduce((s, o) => s + o.net, 0);
  const tot = orders.reduce((s, o) => s + o.gross, 0);

  tweenNum(document.getElementById('m-count'), orders.length, v => Math.round(v));
  tweenNum(document.getElementById('m-rev'), rev, money);
  tweenNum(document.getElementById('m-total'), tot, money);
  tweenNum(document.getElementById('m-avg'), orders.length ? tot / orders.length : 0, money);

  // Status bar
  const done = orders.filter(o => o.status === 'finished').length;
  const pend = orders.length - done;
  const pct = n => orders.length ? (n / orders.length * 100) + '%' : '0%';
  gsap.to('#sb-done', { width: pct(done), duration: 0.6, ease: 'power2.out' });
  gsap.to('#sb-pend', { width: pct(pend), duration: 0.6, ease: 'power2.out' });
  document.getElementById('lg-done').textContent = done;
  document.getElementById('lg-pend').textContent = pend;

  // Top products by quantity
  const byName = {};
  orders.forEach(o => o.products.forEach(p => {
    const k = p.name.toLowerCase();
    byName[k] = byName[k] || { name: p.name, qty: 0 };
    byName[k].qty += p.qty;
  }));
  const top = Object.values(byName).sort((a, b) => b.qty - a.qty).slice(0, 5);
  const maxQty = top.length ? top[0].qty : 1;
  document.getElementById('top-list').innerHTML = top.length
    ? top.map(p => `<li><div class="tp-row"><span>${esc(p.name)}</span><span>${p.qty} sold</span></div><div class="tp-bar"><i data-w="${p.qty / maxQty * 100}"></i></div></li>`).join('')
    : '<li class="top-empty">Best sellers will appear here.</li>';
  gsap.to('#top-list .tp-bar i', { width: (i, el) => el.dataset.w + '%', duration: 0.6, stagger: 0.06, ease: 'power2.out' });

  const g = document.getElementById('orders-grid');

  if (!orders.length) {
    g.innerHTML = `
      <div class="no-orders">
        ${ILL_BOARD}
        <strong>No orders yet</strong>
        Orders you create will show up here.
        <div><button class="secondary-btn" onclick="goTo('order')"><i class="ti ti-plus" aria-hidden="true"></i> New order</button></div>
      </div>
    `;
    gsap.fromTo('.no-orders .ill-line', { strokeDasharray: 120, strokeDashoffset: 120 }, { strokeDashoffset: 0, duration: 1, delay: 0.2, ease: 'power2.out' });
    return;
  }

  g.innerHTML = orders.slice().reverse().map(o => {
    const discountInfo = (o.discountCode && o.discountPercent > 0) ?
      'Discount: ' + o.discountCode + ' (' + (o.discountPercent * 100).toFixed(0) + '%) -$' + o.discountAmount.toFixed(2) :
      '';
    return `
    <div class="ocard is-${o.status}" data-oid="${o.id}">
      <div class="ocard-top">
        <div class="o-who"><span class="o-av">${esc(initials(o.customer.name))}</span><div><div class="o-id">${o.id} · ${o.date}</div><div class="o-name">${esc(o.customer.name)}</div></div></div>
        <span class="st-pill st-${o.status}">${o.status}</span>
      </div>
      <div class="o-meta">
        <span><i class="ti ti-mail" aria-hidden="true"></i>${esc(o.customer.email)}</span>
        <span><i class="ti ti-phone" aria-hidden="true"></i>${esc(o.customer.phone)}</span>
        <span><i class="ti ti-map-pin" aria-hidden="true"></i>${esc(o.customer.addr)}</span>
        <span><i class="ti ti-credit-card" aria-hidden="true"></i>${o.payment.method === 'cash' ? 'Cash · $' + o.payment.cashAmount.toFixed(2) : 'Card · •••• ' + String(o.payment.cardNumber).slice(-4)}</span>
        ${discountInfo ? `<span><i class="ti ti-tag" aria-hidden="true"></i>${discountInfo}</span>` : ''}
        ${o.shippingCost > 0 ? `<span><i class="ti ti-truck" aria-hidden="true"></i>Shipping: $${o.shippingCost.toFixed(2)}</span>` : ''}
      </div>
      <div class="o-chips">${o.products.map(p => `<span class="o-chip">${esc(p.name)} ×${p.qty}</span>`).join('')}</div>
      <div class="o-footer">
        <div class="o-total">$${o.gross.toFixed(2)}<small>incl. 13% tax</small></div>
        <div class="o-actions">
          ${o.status === 'finished' ? '' : `<button class="action-btn" onclick="finishOrder('${o.id}')"><i class="ti ti-check" aria-hidden="true"></i> Finish</button>`}
          <button class="action-btn" onclick="exportPDF('${o.id}')"><i class="ti ti-file-download" aria-hidden="true"></i> PDF</button>
          <button class="action-btn danger" onclick="deleteOrder('${o.id}')" aria-label="Delete ${o.id}" title="Delete"><i class="ti ti-trash" aria-hidden="true"></i></button>
        </div>
      </div>
    </div>
  `}).join('');
  if (animateCards) gsap.from('#orders-grid .ocard', { opacity: 0, y: 16, duration: 0.4, stagger: 0.06, ease: 'power2.out', clearProps: 'opacity,transform' });
}


// ============================================================
// UTILITY FUNCTIONS
// ============================================================
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  gsap.killTweensOf(t);
  gsap.fromTo(t, { y: 8, opacity: 0 }, { duration: 0.2, y: 0, opacity: 1, ease: "power1.out" });
  gsap.to(t, { delay: 2.2, duration: 0.2, opacity: 0 });
}

function esc(s) { 
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;'); 
}

function goTo(p) {
  if ((p === 'order' || p === 'dash') && !setupComplete) {
    showAlert('Navigation Restricted', 'Please complete the profile Setup first before exploring other sections.');
    return;
  }
  ['setup', 'order', 'dash'].forEach(x => {
    document.getElementById('pg-' + x).classList.remove('active');
    document.getElementById('nl-' + x)?.classList.toggle('active', x === p);
  });
  const nextPage = document.getElementById('pg-' + p);
  nextPage.classList.add('active');
  moveNavIndicator();
  gsap.from(nextPage.querySelectorAll('.page-head, .card, .mcard, .setup-intro > *'), {
    opacity: 0, y: 14, duration: 0.45, stagger: 0.05, ease: 'power2.out', clearProps: 'opacity,transform'
  });
  if (p === 'order') {
    document.getElementById('next-oid').textContent = nextOid();
  }
  if (p === 'dash') renderDash();
}

function moveNavIndicator(instant) {
  const a = document.querySelector('.nav-link.active');
  if (!a) return;
  gsap.to('#nav-ind', { x: a.offsetLeft, width: a.offsetWidth, duration: instant ? 0 : 0.35, ease: 'power3.out' });
}

// ============================================================
// INIT
// ============================================================
syncTheme();
togglePaymentFields();
renderTable();
document.getElementById('dash-date').textContent =
  new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
document.getElementById('pg-order').addEventListener('input', updateSteps);
document.getElementById('payment-method').addEventListener('change', updateSteps);
window.addEventListener('resize', () => moveNavIndicator(true));
document.fonts.ready.then(() => moveNavIndicator(true));
moveNavIndicator(true);

// Entrance + gentle idle motion on the welcome illustration
gsap.from('.setup-intro > *, .setup-form', { opacity: 0, y: 16, duration: 0.6, stagger: 0.07, ease: 'power2.out', clearProps: 'opacity,transform' });
if (MOTION) {
  gsap.utils.toArray('.ill-welcome .ill-float').forEach((g, i) => {
    gsap.to(g, { y: i % 2 ? 6 : -6, duration: 2.2 + i * 0.4, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: i * 0.3 });
  });
  gsap.to('.logo-speed', { x: -1.5, duration: 0.9, yoyo: true, repeat: -1, ease: 'sine.inOut' });
}
