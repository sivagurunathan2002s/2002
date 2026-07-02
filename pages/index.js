import { useState, useEffect, useCallback, useRef } from 'react';
import Head from 'next/head';

const api = {
  get: (url) => fetch(url).then(r => r.json()),
  post: (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()),
  patch: (url, body) => fetch(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()),
  del: (url) => fetch(url, { method: 'DELETE' }).then(r => r.json()),
};

function Toast({ msg, type, visible }) {
  return (
    <div style={{
      position: 'fixed', bottom: 40, left: '50%', transform: `translateX(-50%) translateY(${visible ? 0 : 20}px)`,
      padding: '16px 32px', borderRadius: 50, fontWeight: 700, fontSize: 15,
      zIndex: 99999, opacity: visible ? 1 : 0, transition: 'all 0.4s cubic-bezier(0.34,1.56,0.64,1)', pointerEvents: 'none',
      background: type === 'success' ? 'linear-gradient(135deg,#00e676,#00b09b)' : type === 'error' ? 'linear-gradient(135deg,#ff5252,#ff1744)' : 'linear-gradient(135deg,#00b0ff,#0091ea)',
      color: 'white', boxShadow: '0 8px 32px rgba(0,0,0,0.4)', backdropFilter: 'blur(10px)',
      letterSpacing: '0.3px',
    }}>{msg}</div>
  );
}

function generateInvoicePDF(data) {
  const meta = data[0];
  let itemRows = '';
  let grandTotal = 0;
  data.forEach(item => {
    const subtotal = item.quantity_bought * item.price_at_sale;
    grandTotal += subtotal;
    itemRows += `<tr><td style="padding:12px 10px;border-bottom:1px solid #f0f0f0">${item.product_name || '[Deleted]'}</td><td style="padding:12px 10px;border-bottom:1px solid #f0f0f0;text-align:center">${item.quantity_bought}</td><td style="padding:12px 10px;border-bottom:1px solid #f0f0f0;text-align:right">Rs.${parseFloat(item.price_at_sale).toFixed(2)}</td><td style="padding:12px 10px;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:600">Rs.${subtotal.toFixed(2)}</td></tr>`;
  });
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Invoice #INV-${meta.orderId}</title><style>*{box-sizing:border-box}body{font-family:'Segoe UI',Arial,sans-serif;padding:40px;color:#1a1a2e;background:#fff;max-width:700px;margin:0 auto}.header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:30px;padding-bottom:20px;border-bottom:3px solid #00b09b}.brand{font-size:24px;font-weight:900;background:linear-gradient(135deg,#00b09b,#096c2d);-webkit-background-clip:text;-webkit-text-fill-color:transparent}.sub{color:#666;font-size:13px;margin-top:4px}table{width:100%;border-collapse:collapse;margin-top:20px}th{background:#f8f9fa;padding:12px 10px;text-align:left;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#666;border-bottom:2px solid #eee}.total-row{display:flex;justify-content:flex-end;margin-top:20px;padding-top:15px;border-top:2px solid #1a1a2e}.total-box{background:linear-gradient(135deg,#00b09b,#096c2d);color:white;padding:16px 24px;border-radius:12px;text-align:right}.total-label{font-size:12px;opacity:0.8;text-transform:uppercase;letter-spacing:1px}.total-amount{font-size:28px;font-weight:900;margin-top:4px}.badge{background:#e8f5e9;color:#2e7d32;padding:4px 12px;border-radius:20px;font-size:12px;font-weight:600}@media print{body{padding:20px}}</style></head><body><div class="header"><div><div class="brand">🌾 Amuthan Cattle Feeds</div><div class="sub">Madurai, Tamil Nadu &nbsp;|&nbsp; Premium Feed Supplier</div></div><div style="text-align:right"><div style="font-size:20px;font-weight:800">#INV-${meta.orderId}</div><div style="color:#666;font-size:13px;margin-top:4px">${meta.order_date} &nbsp;${meta.order_time}</div><div style="margin-top:8px"><span class="badge">PAID</span></div></div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:25px;background:#f8f9fa;padding:16px;border-radius:10px"><div><div style="font-size:11px;color:#999;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Bill To</div><div style="font-weight:700;font-size:16px">${meta.customer_name}</div><div style="color:#666">${meta.phone_number}</div></div></div><table><thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">Amount</th></tr></thead><tbody>${itemRows}</tbody></table><div class="total-row"><div class="total-box"><div class="total-label">Grand Total</div><div class="total-amount">Rs.${grandTotal.toFixed(2)}</div></div></div><div style="margin-top:30px;text-align:center;color:#999;font-size:12px;border-top:1px solid #eee;padding-top:20px">Thank you for choosing Amuthan Cattle Feeds! &nbsp;|&nbsp; For queries call us anytime</div><script>window.onload=function(){window.print()}<\/script></body></html>`;
  const pw = window.open('', '_blank', 'width=850,height=700');
  if (pw) { pw.document.write(html); pw.document.close(); }
}

const TABS = [
  { id: 'billing', label: 'Billing', icon: '🧾' },
  { id: 'warehouse', label: 'Warehouse', icon: '📦' },
  { id: 'analytics', label: 'Analytics', icon: '📊' },
  { id: 'crm', label: 'Customer CRM', icon: '👥' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('billing');
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [toast, setToast] = useState({ msg: '', type: 'info', visible: false });
  const toastTimer = useRef(null);
  const spotRef = useRef(null);

  // ── Colorful cursor spotlight that follows the mouse around the whole app ──
  useEffect(() => {
    const el = spotRef.current;
    if (!el) return;
    const colors = ['0,230,118', '0,176,255', '255,214,0', '224,64,251', '255,145,0'];
    let hueIdx = 0;
    let raf = null;
    function onMove(e) {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        el.style.background = `radial-gradient(500px circle at ${e.clientX}px ${e.clientY}px, rgba(${colors[hueIdx]},0.16), rgba(${colors[(hueIdx + 2) % colors.length]},0.06) 35%, transparent 65%)`;
        raf = null;
      });
    }
    const cycler = setInterval(() => { hueIdx = (hueIdx + 1) % colors.length; }, 2200);
    window.addEventListener('mousemove', onMove);
    return () => { window.removeEventListener('mousemove', onMove); clearInterval(cycler); if (raf) cancelAnimationFrame(raf); };
  }, []);

  // ── 3D tilt-on-hover for cards — follows the cursor for a playful, interactive feel ──
  function handleCardTilt(e) {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * 6;
    const rotateX = (0.5 - py) * 6;
    el.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
    el.style.setProperty('--glow-x', `${px * 100}%`);
    el.style.setProperty('--glow-y', `${py * 100}%`);
  }
  function resetCardTilt(e) {
    e.currentTarget.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0)';
  }

  // ── Sparkle burst on click for buttons — small, entertaining, non-blocking ──
  function spawnSparkles(e) {
    const emojis = ['✨', '🌾', '💫', '⭐'];
    const originX = e.clientX, originY = e.clientY;
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('span');
      s.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      const angle = (Math.PI * 2 * i) / 6 + Math.random() * 0.6;
      const dist = 40 + Math.random() * 40;
      s.style.cssText = `position:fixed;left:${originX}px;top:${originY}px;font-size:${14 + Math.random() * 10}px;pointer-events:none;z-index:99998;transition:transform 0.7s cubic-bezier(.2,.8,.2,1),opacity 0.7s ease;opacity:1;`;
      document.body.appendChild(s);
      requestAnimationFrame(() => {
        s.style.transform = `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist - 20}px) rotate(${Math.random() * 180 - 90}deg)`;
        s.style.opacity = '0';
      });
      setTimeout(() => s.remove(), 750);
    }
  }

  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [knownCustomer, setKnownCustomer] = useState(false);
  const [selProduct, setSelProduct] = useState('');
  const [qty, setQty] = useState(1);

  const [newName, setNewName] = useState('');
  const [newStock, setNewStock] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [addError, setAddError] = useState('');

  const [restockModal, setRestockModal] = useState(false);
  const [restockTarget, setRestockTarget] = useState(null);
  const [restockQty, setRestockQty] = useState(10);

  const [invoiceModal, setInvoiceModal] = useState(false);
  const [invoiceData, setInvoiceData] = useState(null);

  const [filterMode, setFilterMode] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [analyticsRows, setAnalyticsRows] = useState([]);
  const [analyticsSummary, setAnalyticsSummary] = useState('');

  const [crmPhone, setCrmPhone] = useState('');
  const [crmView, setCrmView] = useState('list');
  const [crmRows, setCrmRows] = useState([]);
  const [crmSummary, setCrmSummary] = useState('');
  const [crmMonthly, setCrmMonthly] = useState([]);
  const [crmCustomer, setCrmCustomer] = useState(null);
  const [crmMonthlyOrders, setCrmMonthlyOrders] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(null);

  const showToast = useCallback((msg, type = 'info') => {
    setToast({ msg, type, visible: true });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(p => ({ ...p, visible: false })), 3500);
  }, []);

  const loadProducts = useCallback(async () => {
    const data = await api.get('/api/products');
    setProducts(Array.isArray(data) ? data : []);
  }, []);

  useEffect(() => { loadProducts(); }, []);

  const phoneDebounce = useRef(null);
  function handlePhoneChange(val) {
    setCustPhone(val);
    setKnownCustomer(false);
    if (phoneDebounce.current) clearTimeout(phoneDebounce.current);
    if (val.replace(/\D/g, '').length >= 10) {
      setIsLookingUp(true);
      phoneDebounce.current = setTimeout(async () => {
        const data = await api.get(`/api/customer-lookup?phone=${encodeURIComponent(val)}`);
        setIsLookingUp(false);
        if (data && data.customer_name) {
          setCustName(data.customer_name);
          setKnownCustomer(true);
          showToast(`👤 Returning customer: ${data.customer_name}`, 'info');
        }
      }, 500);
    } else setIsLookingUp(false);
  }

  async function submitNewProduct() {
    setAddError('');
    if (!newName.trim()) { setAddError('Product name is required.'); return; }
    if (newStock === '' || parseInt(newStock, 10) < 0) { setAddError('Stock must be 0 or more.'); return; }
    if (!newPrice || parseFloat(newPrice) <= 0) { setAddError('Price must be greater than zero.'); return; }
    const res = await api.post('/api/products', { name: newName, stock: parseInt(newStock, 10), price: parseFloat(newPrice) });
    if (res.success) {
      setNewName(''); setNewStock(''); setNewPrice('');
      showToast(`✅ "${newName}" added to warehouse!`, 'success');
      await loadProducts();
    } else setAddError('Error: ' + res.message);
  }

  async function confirmRestock() {
    if (!restockQty || restockQty <= 0) { showToast('Enter a valid quantity.', 'error'); return; }
    const res = await api.patch(`/api/products/${restockTarget.id}`, { additionalStock: restockQty });
    setRestockModal(false);
    if (res.success) { showToast('📦 Stock updated!', 'success'); await loadProducts(); }
    else showToast('Error: ' + res.message, 'error');
  }

  async function deleteProduct(id, name) {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    const res = await api.del(`/api/products/${id}`);
    if (res.success) { showToast('🗑️ Product deleted.', 'info'); await loadProducts(); }
    else showToast('Error: ' + res.message, 'error');
  }

  function addToCart() {
    const pId = parseInt(selProduct);
    const q = parseInt(qty, 10);
    if (!pId || isNaN(pId)) { showToast('Select a product.', 'error'); return; }
    if (!q || q < 1) { showToast('Quantity must be at least 1.', 'error'); return; }
    const prod = products.find(x => x.id === pId);
    if (!prod) { showToast('Product not found.', 'error'); return; }
    const inCart = (cart.find(i => i.productId === pId) || {}).quantity || 0;
    if (prod.stock_quantity < inCart + q) { showToast(`Only ${prod.stock_quantity - inCart} sacks available.`, 'error'); return; }
    setCart(prev => {
      const ex = prev.find(i => i.productId === pId);
      if (ex) return prev.map(i => i.productId === pId ? { ...i, quantity: i.quantity + q } : i);
      return [...prev, { productId: pId, name: prod.product_name, price: parseFloat(prod.price_per_sack), quantity: q }];
    });
    setQty(1);
    showToast(`✅ Added ${q} × ${prod.product_name}`, 'success');
  }

  const cartTotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);

  async function checkout() {
    if (!custName.trim()) { showToast('Enter customer name.', 'error'); return; }
    if (!custPhone.trim()) { showToast('Enter phone number.', 'error'); return; }
    if (cart.length === 0) { showToast('Cart is empty.', 'error'); return; }
    const res = await api.post('/api/checkout', { customerName: custName, phoneNumber: custPhone, items: cart, totalBill: parseFloat(cartTotal.toFixed(2)) });
    if (res.success) {
      showToast('📱 SMS sent to customer!', 'success');
      const details = await api.get(`/api/order/${res.orderId}`);
      if (details && details.length > 0) { setInvoiceData(details); setInvoiceModal(true); }
      else { showToast('Order saved!', 'info'); resetBilling(); await loadProducts(); }
    } else showToast('Checkout failed: ' + res.message, 'error');
  }

  function resetBilling() { setCart([]); setCustName(''); setCustPhone(''); setQty(1); setKnownCustomer(false); }
  function closeInvoice() { setInvoiceModal(false); setInvoiceData(null); resetBilling(); loadProducts(); }

  const loadAnalytics = useCallback(async () => {
    if (filterMode === 'day' && !filterDate) { showToast('Select a date.', 'error'); return; }
    const data = await api.get(`/api/analytics?${new URLSearchParams({ filterMode, specificDate: filterDate })}`);
    setAnalyticsRows(Array.isArray(data) ? data : []);
    if (data && data.length > 0) {
      const total = data.reduce((s, r) => s + parseFloat(r.total_bill || 0), 0);
      setAnalyticsSummary(`${data.length} orders · Total Revenue: Rs.${total.toFixed(2)}`);
    } else setAnalyticsSummary('');
  }, [filterMode, filterDate, showToast]);

  useEffect(() => { if (activeTab === 'analytics') loadAnalytics(); }, [activeTab]);

  async function fetchCRM() {
    if (!crmPhone.trim()) { showToast('Enter a phone number.', 'error'); return; }
    const data = await api.get(`/api/crm?phone=${encodeURIComponent(crmPhone)}`);
    setCrmRows(Array.isArray(data) ? data : []);
    setCrmView('list'); setCrmMonthly([]); setCrmCustomer(null); setSelectedMonth(null);
    if (data && data.length > 0) {
      const total = data.reduce((s, r) => s + parseFloat(r.total_bill || 0), 0);
      setCrmSummary(`${data.length} orders · Total Spent: Rs.${total.toFixed(2)}`);
    } else setCrmSummary('');
  }

  async function loadMonthlyReport() {
    if (!crmPhone.trim()) { showToast('Enter a phone number first.', 'error'); return; }
    const data = await api.get(`/api/crm-monthly?phone=${encodeURIComponent(crmPhone)}`);
    setCrmCustomer(data.customer || null);
    setCrmMonthly(Array.isArray(data.monthly) ? data.monthly : []);
    setCrmMonthlyOrders(Array.isArray(data.orders) ? data.orders : []);
    setCrmView('monthly'); setSelectedMonth(null);
  }

  async function reprintOrder(orderId) {
    const data = await api.get(`/api/order/${orderId}`);
    if (data && data.length > 0) generateInvoicePDF(data);
    else showToast('Could not load invoice.', 'error');
  }

  const ordersForMonth = selectedMonth ? crmMonthlyOrders.filter(o => o.order_date && o.order_date.startsWith(selectedMonth)) : [];

  // ── Design tokens ──
  const C = {
    green: '#00e676', greenDark: '#00b09b', gold: '#ffd600', amber: '#ff9100',
    blue: '#00b0ff', red: '#ff5252', purple: '#e040fb',
    surface: 'rgba(255,255,255,0.04)',
    surfaceHover: 'rgba(255,255,255,0.08)',
    border: 'rgba(255,255,255,0.07)',
    text: '#f0f4f8', muted: 'rgba(255,255,255,0.45)',
  };

  const inp = {
    width: '100%', padding: '13px 16px',
    background: 'linear-gradient(135deg, rgba(0,77,64,0.45), rgba(0,45,90,0.45))',
    border: '1.5px solid rgba(0,230,118,0.15)',
    borderRadius: 10, color: C.text, boxSizing: 'border-box',
    marginTop: 6, fontSize: 14, outline: 'none',
    transition: 'border-color 0.2s',
  };
  const lbl = { fontSize: 11, color: C.muted, display: 'block', marginTop: 16, textTransform: 'uppercase', letterSpacing: '1.2px', fontWeight: 600 };
  const card = {
    background: 'linear-gradient(160deg, rgba(0,105,92,0.12), rgba(0,64,110,0.10))',
    backdropFilter: 'blur(20px)',
    borderRadius: 20,
    padding: 28,
    border: '1px solid rgba(0,230,118,0.12)',
    boxShadow: '0 8px 40px rgba(0,20,15,0.35)',
  };
  const btn = (grad, color = 'white') => ({
    width: '100%', padding: '14px 20px', marginTop: 18,
    background: grad, color, border: 'none',
    fontSize: 15, fontWeight: 700, borderRadius: 12,
    cursor: 'pointer', transition: 'transform 0.15s, box-shadow 0.15s',
    letterSpacing: '0.3px',
  });
  const th = { padding: '12px 16px', textAlign: 'left', background: 'linear-gradient(90deg, rgba(0,77,64,0.4), rgba(0,45,90,0.35))', color: C.muted, fontSize: 11, textTransform: 'uppercase', letterSpacing: '1px', borderBottom: `1px solid ${C.border}` };
  const td = { padding: '13px 16px', borderBottom: `1px solid ${C.border}`, fontSize: 14 };
  const overlay = { position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'linear-gradient(135deg, rgba(6,35,30,0.88), rgba(20,10,45,0.88))', backdropFilter: 'blur(12px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999 };
  const modal = { background: 'linear-gradient(145deg,#0f3d33 0%,#0d2137 55%,#1a0d37 100%)', border: '1px solid rgba(255,255,255,0.1)', padding: 36, borderRadius: 24, width: 560, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 30px 80px rgba(0,0,0,0.6)' };
  const miniBtn = (grad) => ({ padding: '6px 14px', background: grad, color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 12, marginRight: 6 });

  return (
    <>
      <Head>
        <title>Amuthan Cattle Feeds — Enterprise Dashboard</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
        <style>{`
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Inter', 'Segoe UI', sans-serif !important; }
          input, select, button { font-family: inherit; }
          input:focus, select:focus { border-color: rgba(0,230,118,0.5) !important; box-shadow: 0 0 0 3px rgba(0,230,118,0.1); }
          select option { background: #0d3b33; color: white; }
          ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 3px; }
          tr:hover td { background: rgba(255,255,255,0.02); }
          .tab-btn:hover { background: rgba(255,255,255,0.1) !important; transform: translateY(-1px); }
          .action-btn:hover { transform: translateY(-2px) !important; box-shadow: 0 8px 25px rgba(0,0,0,0.4) !important; }
          .card-hover:hover { border-color: rgba(0,230,118,0.2) !important; transform: translateY(-2px); transition: all 0.25s; }
          @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
          @keyframes pulse-glow { 0%,100%{opacity:0.6} 50%{opacity:1} }
          @keyframes fadeInUp { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
          @keyframes drift { 0%{transform:translateY(0) rotate(0deg);} 100%{transform:translateY(-115vh) rotate(25deg);} }
          @keyframes wiggle { 0%,100%{transform:rotate(0deg)} 25%{transform:rotate(-4deg)} 75%{transform:rotate(4deg)} }
          .fade-in { animation: fadeInUp 0.4s ease forwards; }
          video { object-fit: cover; }
          .card-hover { transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease; will-change: transform; }
          .card-hover:hover { border-color: rgba(0,230,118,0.35) !important; box-shadow: 0 16px 50px rgba(0,230,118,0.12), 0 8px 40px rgba(0,0,0,0.35) !important; }
          .action-btn { position: relative; overflow: hidden; }
          .action-btn:hover { transform: translateY(-3px) scale(1.03) !important; box-shadow: 0 10px 30px rgba(0,230,118,0.35) !important; filter: brightness(1.08); }
          .action-btn:active { transform: translateY(-1px) scale(0.98) !important; }
          .tab-btn:hover { animation: wiggle 0.4s ease; }
          .glow-icon:hover { transform: scale(1.15) rotate(-6deg); transition: transform 0.2s ease; box-shadow: 0 0 25px currentColor; }
          tr:hover { background: rgba(0,230,118,0.03) !important; }
        `}</style>
      </Head>

      <div style={{ fontFamily: "'Inter', sans-serif", minHeight: '100vh', color: C.text, position: 'relative', overflow: 'hidden' }}>

        {/* ── VIDEO BACKGROUND ── */}
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', zIndex: 0 }}>
          <video autoPlay muted loop playsInline
            style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.42 }}>
            <source src="/videos/cow-background.mp4" type="video/mp4" />
          </video>
          {/* Deep gradient overlay */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(2,13,24,0.72) 0%, rgba(4,21,37,0.62) 40%, rgba(5,30,20,0.68) 70%, rgba(2,13,24,0.8) 100%)' }} />
          {/* Ambient orbs — colorful & lively */}
          <div style={{ position: 'absolute', top: '10%', left: '5%', width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,230,118,0.20) 0%, transparent 70%)', filter: 'blur(40px)', animation: 'float 8s ease-in-out infinite' }} />
          <div style={{ position: 'absolute', bottom: '20%', right: '10%', width: 300, height: 300, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,214,0,0.16) 0%, transparent 70%)', filter: 'blur(40px)', animation: 'float 10s ease-in-out infinite 2s' }} />
          <div style={{ position: 'absolute', top: '50%', left: '50%', width: 500, height: 500, borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,176,255,0.10) 0%, transparent 70%)', filter: 'blur(60px)', transform: 'translate(-50%,-50%)' }} />
          <div style={{ position: 'absolute', top: '65%', left: '15%', width: 260, height: 260, borderRadius: '50%', background: 'radial-gradient(circle, rgba(224,64,251,0.14) 0%, transparent 70%)', filter: 'blur(45px)', animation: 'float 9s ease-in-out infinite 1s' }} />
          <div style={{ position: 'absolute', top: '8%', right: '20%', width: 220, height: 220, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,145,0,0.16) 0%, transparent 70%)', filter: 'blur(38px)', animation: 'float 7s ease-in-out infinite 3s' }} />

          {/* Drifting farm emoji particles for a lively, playful feel */}
          <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
            {['🌾','🐄','🚜','🌿','🐄','🌾','🌻','🚜'].map((emoji, i) => (
              <span key={i} style={{
                position: 'absolute', left: `${(i * 13 + 5) % 100}%`, bottom: -60,
                fontSize: 22 + (i % 3) * 8, opacity: 0.35,
                animation: `drift ${14 + (i % 5) * 3}s linear infinite`,
                animationDelay: `${i * 1.7}s`, filter: 'blur(0.3px)',
              }}>{emoji}</span>
            ))}
          </div>
        </div>

        {/* ── CURSOR SPOTLIGHT — colorful glow that follows the mouse ── */}
        <div ref={spotRef} style={{ position: 'fixed', inset: 0, zIndex: 2, pointerEvents: 'none', mixBlendMode: 'screen' }} />

        <div style={{ position: 'relative', zIndex: 1 }}>
          <Toast msg={toast.msg} type={toast.type} visible={toast.visible} />

          {/* ── INVOICE MODAL ── */}
          {invoiceModal && invoiceData && (
            <div style={overlay}>
              <div style={{ ...modal, animation: 'fadeInUp 0.3s ease' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg,#00e676,#00b09b)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>🧾</div>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Invoice #INV-{invoiceData[0].orderId}</h2>
                    <p style={{ margin: 0, color: C.muted, fontSize: 13 }}>{invoiceData[0].order_date} · {invoiceData[0].order_time}</p>
                  </div>
                </div>
                <div style={{ background: 'rgba(0,230,118,0.06)', border: '1px solid rgba(0,230,118,0.15)', borderRadius: 12, padding: '12px 16px', marginBottom: 16 }}>
                  <span style={{ color: C.muted, fontSize: 12 }}>Customer: </span>
                  <strong>{invoiceData[0].customer_name}</strong>
                  <span style={{ color: C.muted, marginLeft: 12, fontSize: 13 }}>{invoiceData[0].phone_number}</span>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr><th style={th}>Item</th><th style={th}>Qty</th><th style={th}>Rate</th><th style={th}>Total</th></tr></thead>
                  <tbody>
                    {invoiceData.map((item, i) => {
                      const cost = item.quantity_bought * item.price_at_sale;
                      return <tr key={i}><td style={td}>{item.product_name}</td><td style={td}>{item.quantity_bought}</td><td style={td}>Rs.{parseFloat(item.price_at_sale).toFixed(2)}</td><td style={{ ...td, color: C.green, fontWeight: 700 }}>Rs.{cost.toFixed(2)}</td></tr>;
                    })}
                  </tbody>
                </table>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, padding: '16px 20px', background: 'linear-gradient(135deg,rgba(0,230,118,0.1),rgba(0,176,155,0.1))', borderRadius: 12, border: '1px solid rgba(0,230,118,0.2)' }}>
                  <span style={{ fontWeight: 700, fontSize: 16 }}>Grand Total</span>
                  <span style={{ color: C.green, fontWeight: 900, fontSize: 24 }}>Rs.{invoiceData.reduce((s, i) => s + i.quantity_bought * i.price_at_sale, 0).toFixed(2)}</span>
                </div>
                <p style={{ textAlign: 'center', color: C.green, fontSize: 13, margin: '14px 0 0', opacity: 0.8 }}>📱 SMS confirmation sent to customer</p>
                <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
                  <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('linear-gradient(135deg,#00e676,#00b09b)', '#0f2027'), flex: 1, marginTop: 0 }} onClick={() => { generateInvoicePDF(invoiceData); closeInvoice(); }}>🖨️ Print / Save PDF</button>
                  <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('rgba(255,255,255,0.08)'), flex: 1, marginTop: 0 }} onClick={closeInvoice}>✕ Close</button>
                </div>
              </div>
            </div>
          )}

          {/* ── RESTOCK MODAL ── */}
          {restockModal && restockTarget && (
            <div style={overlay}>
              <div style={{ ...modal, width: 400, animation: 'fadeInUp 0.3s ease' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg,#00b0ff,#0091ea)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>📦</div>
                  <div><h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Restock</h2><p style={{ margin: 0, color: C.muted, fontSize: 13 }}>{restockTarget.name}</p></div>
                </div>
                <label style={lbl}>Sacks to Add</label>
                <input style={inp} type="number" min="1" value={restockQty} onChange={e => setRestockQty(parseInt(e.target.value, 10))} />
                <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
                  <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('linear-gradient(135deg,#00b0ff,#0091ea)'), flex: 1, marginTop: 0 }} onClick={confirmRestock}>✅ Add Stock</button>
                  <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('rgba(255,255,255,0.08)'), flex: 1, marginTop: 0 }} onClick={() => setRestockModal(false)}>Cancel</button>
                </div>
              </div>
            </div>
          )}

          {/* ── NAVBAR ── */}
          <nav style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 40px', height: 72, background: 'linear-gradient(90deg, rgba(4,35,28,0.75), rgba(4,20,45,0.72))', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(0,230,118,0.1)', position: 'sticky', top: 0, zIndex: 100 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div className="glow-icon" style={{ width: 42, height: 42, borderRadius: 12, background: 'linear-gradient(135deg,#00e676,#00b09b)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, boxShadow: '0 4px 20px rgba(0,230,118,0.3)' }}>🌾</div>
              <div>
                <div style={{ fontSize: 18, fontWeight: 900, background: 'linear-gradient(135deg,#00e676,#00b09b,#00b0ff)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.3px' }}>Amuthan Cattle Feeds</div>
                <div style={{ fontSize: 11, color: C.muted, letterSpacing: '1px', textTransform: 'uppercase' }}>Enterprise Dashboard</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {TABS.map(({ id, label, icon }) => {
                const active = activeTab === id;
                return (
                  <button key={id} className="tab-btn" style={{
                    padding: '9px 20px', borderRadius: 50, fontWeight: 600, fontSize: 13, cursor: 'pointer', border: 'none',
                    background: active ? 'linear-gradient(135deg,#00e676,#00b09b)' : 'rgba(255,255,255,0.05)',
                    color: active ? '#020d18' : C.muted,
                    boxShadow: active ? '0 4px 20px rgba(0,230,118,0.35)' : 'none',
                    transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: 7,
                  }} onClick={() => { setActiveTab(id); if (id === 'analytics') setTimeout(loadAnalytics, 50); }}>
                    <span>{icon}</span><span>{label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* ── CONTENT ── */}
          <div style={{ padding: '36px 40px', minHeight: 'calc(100vh - 72px)' }} className="fade-in">

            {/* BILLING */}
            {activeTab === 'billing' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 28 }}>
                <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
                    <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#ff9100,#ff6d00)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🧾</div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>New Bill</h2>
                  </div>
                  <label style={lbl}>📱 Mobile Number</label>
                  <div style={{ position: 'relative' }}>
                    <input style={{ ...inp, borderColor: knownCustomer ? 'rgba(0,230,118,0.5)' : 'rgba(255,255,255,0.08)', paddingRight: 90 }}
                      placeholder="Auto-fills customer name" maxLength={15}
                      value={custPhone} onChange={e => handlePhoneChange(e.target.value)} />
                    {isLookingUp && <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: C.blue, fontSize: 12, fontWeight: 600 }}>Searching...</span>}
                    {knownCustomer && <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: C.green, fontSize: 12, fontWeight: 700 }}>✓ Known</span>}
                  </div>
                  <label style={lbl}>👤 Customer Name</label>
                  <input style={{ ...inp, borderColor: knownCustomer ? 'rgba(0,230,118,0.4)' : 'rgba(255,255,255,0.08)', background: knownCustomer ? 'rgba(0,230,118,0.08)' : 'linear-gradient(135deg, rgba(0,77,64,0.45), rgba(0,45,90,0.45))' }}
                    placeholder="Type or auto-filled" value={custName} onChange={e => { setCustName(e.target.value); setKnownCustomer(false); }} />
                  {knownCustomer && <p style={{ fontSize: 12, color: C.green, marginTop: 6, fontWeight: 600 }}>⚡ Returning customer detected</p>}
                  <div style={{ height: 1, background: C.border, margin: '20px 0' }} />
                  <label style={lbl}>🌾 Select Product</label>
                  <select style={inp} value={selProduct} onChange={e => setSelProduct(e.target.value)}>
                    <option value="">— Choose feed product —</option>
                    {products.map(p => <option key={p.id} value={p.id}>{p.product_name} ({p.stock_quantity} left) · Rs.{p.price_per_sack}</option>)}
                  </select>
                  <label style={lbl}>📦 Quantity (Sacks)</label>
                  <input style={inp} type="number" min="1" value={qty} onChange={e => setQty(parseInt(e.target.value, 10))} />
                  <button className="action-btn" onMouseDown={spawnSparkles} style={btn('linear-gradient(135deg,#ff9100,#ff6d00)')} onClick={addToCart}>⚡ Add to Cart</button>
                </div>

                <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#00e676,#00b09b)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🛒</div>
                      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Cart</h2>
                    </div>
                    {cart.length > 0 && <span style={{ background: 'rgba(255,145,0,0.15)', color: C.amber, padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>{cart.length} items</span>}
                  </div>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead><tr><th style={th}>Product</th><th style={th}>Price</th><th style={th}>Qty</th><th style={th}>Sub</th><th style={th}></th></tr></thead>
                    <tbody>
                      {cart.length === 0
                        ? <tr><td colSpan={5} style={{ ...td, textAlign: 'center', color: C.muted, padding: '40px 0' }}>
                            <div style={{ fontSize: 32, marginBottom: 8 }}>🛒</div>
                            <div>Cart is empty</div>
                          </td></tr>
                        : cart.map(item => (
                          <tr key={item.productId}>
                            <td style={{ ...td, fontWeight: 600 }}>{item.name}</td>
                            <td style={td}>Rs.{item.price.toFixed(2)}</td>
                            <td style={{ ...td, color: C.green, fontWeight: 700 }}>{item.quantity}</td>
                            <td style={{ ...td, color: C.amber, fontWeight: 700 }}>Rs.{(item.price * item.quantity).toFixed(2)}</td>
                            <td style={td}><button onClick={() => setCart(c => c.filter(i => i.productId !== item.productId))} style={{ background: 'rgba(255,82,82,0.15)', color: C.red, border: '1px solid rgba(255,82,82,0.3)', padding: '4px 10px', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 13 }}>✕</button></td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, padding: '18px 20px', background: 'linear-gradient(135deg,rgba(0,230,118,0.08),rgba(0,176,155,0.08))', borderRadius: 14, border: '1px solid rgba(0,230,118,0.15)' }}>
                    <span style={{ fontWeight: 700, fontSize: 15 }}>Net Total</span>
                    <span style={{ color: C.green, fontWeight: 900, fontSize: 28 }}>Rs.{cartTotal.toFixed(2)}</span>
                  </div>
                  <button className="action-btn" onMouseDown={spawnSparkles} style={btn('linear-gradient(135deg,#00e676,#00b09b)', '#020d18')} onClick={checkout}>🧾 Generate Bill + Send SMS</button>
                  <p style={{ textAlign: 'center', color: C.muted, fontSize: 12, marginTop: 10 }}>📱 Instant SMS sent via Amuthan Cattle Feeds</p>
                </div>
              </div>
            )}

            {/* WAREHOUSE */}
            {activeTab === 'warehouse' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 28 }}>
                <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
                    <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#00e676,#00b09b)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>➕</div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Add Feed Brand</h2>
                  </div>
                  <label style={lbl}>Brand / Product Name</label>
                  <input style={inp} placeholder="e.g. Gold Cattle Mix" value={newName} onChange={e => setNewName(e.target.value)} />
                  <label style={lbl}>Starting Inventory (Sacks)</label>
                  <input style={inp} type="number" placeholder="e.g. 100" min="0" value={newStock} onChange={e => setNewStock(e.target.value)} />
                  <label style={lbl}>Selling Price Per Sack (Rs.)</label>
                  <input style={inp} type="number" placeholder="e.g. 850" min="0.01" step="0.01" value={newPrice} onChange={e => setNewPrice(e.target.value)} />
                  <button className="action-btn" onMouseDown={spawnSparkles} style={btn('linear-gradient(135deg,#00e676,#00b09b)', '#020d18')} onClick={submitNewProduct}>🚀 Deploy to Storefront</button>
                  {addError && <div style={{ color: C.red, marginTop: 12, fontSize: 13, background: 'rgba(255,82,82,0.08)', padding: '10px 14px', borderRadius: 8, border: '1px solid rgba(255,82,82,0.2)' }}>{addError}</div>}
                </div>

                <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#00b0ff,#0091ea)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>📦</div>
                      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Inventory</h2>
                    </div>
                    <span style={{ background: 'rgba(0,176,255,0.1)', color: C.blue, padding: '5px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>{products.length} products</span>
                  </div>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead><tr><th style={th}>Product</th><th style={th}>Stock</th><th style={th}>Price</th><th style={th}>Actions</th></tr></thead>
                    <tbody>
                      {products.length === 0
                        ? <tr><td colSpan={4} style={{ ...td, textAlign: 'center', color: C.muted, padding: '40px 0' }}>
                            <div style={{ fontSize: 32, marginBottom: 8 }}>📦</div>
                            <div>No products yet. Add your first feed brand!</div>
                          </td></tr>
                        : products.map(p => {
                          const low = p.stock_quantity <= 5;
                          return (
                            <tr key={p.id}>
                              <td style={{ ...td, fontWeight: 600 }}>{p.product_name}</td>
                              <td style={td}>
                                <span style={{ background: low ? 'rgba(255,82,82,0.12)' : 'rgba(0,230,118,0.1)', color: low ? C.red : C.green, padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>
                                  {low ? '⚠️ ' : ''}{p.stock_quantity} sacks
                                </span>
                              </td>
                              <td style={{ ...td, color: C.amber, fontWeight: 600 }}>Rs.{parseFloat(p.price_per_sack).toFixed(2)}</td>
                              <td style={td}>
                                <button style={miniBtn('linear-gradient(135deg,#00b0ff,#0091ea)')} onClick={() => { setRestockTarget({ id: p.id, name: p.product_name }); setRestockQty(10); setRestockModal(true); }}>📦 Restock</button>
                                <button style={miniBtn('linear-gradient(135deg,#ff5252,#d32f2f)')} onClick={() => deleteProduct(p.id, p.product_name)}>🗑️</button>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ANALYTICS */}
            {activeTab === 'analytics' && (
              <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#e040fb,#aa00ff)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>📊</div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Sales Analytics</h2>
                  </div>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                    <select style={{ ...inp, width: 'auto', marginTop: 0, minWidth: 160 }} value={filterMode} onChange={e => setFilterMode(e.target.value)}>
                      <option value="all">Entire History</option>
                      <option value="day">Day-Wise</option>
                    </select>
                    {filterMode === 'day' && <input style={{ ...inp, width: 'auto', marginTop: 0 }} type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} />}
                    <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('linear-gradient(135deg,#e040fb,#aa00ff)'), width: 'auto', marginTop: 0, padding: '12px 22px' }} onClick={loadAnalytics}>Generate</button>
                  </div>
                </div>
                {analyticsSummary && (
                  <div style={{ background: 'linear-gradient(135deg,rgba(224,64,251,0.08),rgba(170,0,255,0.05))', border: '1px solid rgba(224,64,251,0.2)', borderRadius: 12, padding: '14px 18px', marginBottom: 20, fontSize: 15, fontWeight: 600 }}>
                    📈 {analyticsSummary}
                  </div>
                )}
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr><th style={th}>Invoice</th><th style={th}>Date & Time</th><th style={th}>Customer</th><th style={th}>Items</th><th style={th}>Value</th><th style={th}>Action</th></tr></thead>
                  <tbody>
                    {analyticsRows.length === 0
                      ? <tr><td colSpan={6} style={{ ...td, textAlign: 'center', color: C.muted, padding: '50px 0' }}><div style={{ fontSize: 32, marginBottom: 8 }}>📊</div><div>No records found. Generate a report above.</div></td></tr>
                      : analyticsRows.map(r => (
                        <tr key={r.orderId}>
                          <td style={td}><span style={{ color: C.blue, fontWeight: 700 }}>#INV-{r.orderId}</span></td>
                          <td style={{ ...td, color: C.muted, fontSize: 13 }}>{r.order_date} {r.order_time}</td>
                          <td style={{ ...td, color: C.green, cursor: 'pointer', fontWeight: 600 }}
                            onClick={() => { setCrmPhone(r.phone_number); setActiveTab('crm'); setTimeout(loadMonthlyReport, 100); }}
                            title="View monthly report">{r.customer_name}</td>
                          <td style={{ ...td, maxWidth: 180, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: C.muted, fontSize: 13 }} title={r.items_summary}>{r.items_summary}</td>
                          <td style={{ ...td, color: C.amber, fontWeight: 700 }}>Rs.{parseFloat(r.total_bill).toFixed(2)}</td>
                          <td style={td}><button style={miniBtn('linear-gradient(135deg,#00b0ff,#0091ea)')} onClick={() => reprintOrder(r.orderId)}>🖨️ Print</button></td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* CRM */}
            {activeTab === 'crm' && (
              <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
                  <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#ffd600,#ff9100)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>👥</div>
                  <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Customer CRM</h2>
                </div>
                <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
                  <input style={{ ...inp, flex: 1, minWidth: 200, marginTop: 0 }} placeholder="Enter mobile number..." maxLength={15}
                    value={crmPhone} onChange={e => setCrmPhone(e.target.value)} onKeyDown={e => e.key === 'Enter' && fetchCRM()} />
                  <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('linear-gradient(135deg,#00b0ff,#0091ea)'), width: 'auto', marginTop: 0, padding: '12px 22px' }} onClick={fetchCRM}>🔍 Search</button>
                  <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('linear-gradient(135deg,#ffd600,#ff9100)', '#020d18'), width: 'auto', marginTop: 0, padding: '12px 22px' }} onClick={loadMonthlyReport}>📅 Monthly Report</button>
                </div>

                {crmView === 'list' && (
                  <>
                    {crmSummary && <div style={{ background: 'rgba(255,214,0,0.06)', border: '1px solid rgba(255,214,0,0.2)', borderRadius: 12, padding: '14px 18px', marginBottom: 18, fontSize: 15, fontWeight: 600 }}>📋 {crmSummary}</div>}
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead><tr><th style={th}>Date & Time</th><th style={th}>Items</th><th style={th}>Total</th><th style={th}>Action</th></tr></thead>
                      <tbody>
                        {crmRows.length === 0
                          ? <tr><td colSpan={4} style={{ ...td, textAlign: 'center', color: C.muted, padding: '50px 0' }}><div style={{ fontSize: 32, marginBottom: 8 }}>👥</div><div>Search a customer phone number above.</div></td></tr>
                          : crmRows.map(row => (
                            <tr key={row.orderId}>
                              <td style={{ ...td, color: C.muted, fontSize: 13 }}>{row.order_date} {row.order_time}</td>
                              <td style={td}>{row.description}</td>
                              <td style={{ ...td, color: C.amber, fontWeight: 700 }}>Rs.{parseFloat(row.total_bill).toFixed(2)}</td>
                              <td style={td}><button style={miniBtn('linear-gradient(135deg,#00b0ff,#0091ea)')} onClick={() => reprintOrder(row.orderId)}>🖨️ Bill</button></td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </>
                )}

                {crmView === 'monthly' && (
                  <>
                    {crmCustomer && (
                      <div style={{ background: 'linear-gradient(135deg,rgba(255,214,0,0.08),rgba(255,145,0,0.05))', border: '1px solid rgba(255,214,0,0.2)', borderRadius: 14, padding: '16px 20px', marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontSize: 18, fontWeight: 800 }}>{crmCustomer.customer_name}</div>
                          <div style={{ color: C.muted, fontSize: 13, marginTop: 2 }}>{crmCustomer.phone_number}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: 11, color: C.muted, textTransform: 'uppercase', letterSpacing: '1px' }}>All-Time Total</div>
                          <div style={{ color: C.gold, fontWeight: 900, fontSize: 22 }}>Rs.{crmMonthlyOrders.reduce((s, o) => s + parseFloat(o.total_bill || 0), 0).toFixed(2)}</div>
                        </div>
                      </div>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: selectedMonth ? '1fr 1.4fr' : '1fr', gap: 20 }}>
                      <div>
                        <p style={{ color: C.muted, fontSize: 11, marginBottom: 14, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 600 }}>Click a month to expand</p>
                        {crmMonthly.length === 0
                          ? <p style={{ color: C.muted }}>No purchase history.</p>
                          : crmMonthly.map(m => (
                            <div key={m.month_key}
                              onClick={() => setSelectedMonth(selectedMonth === m.month_key ? null : m.month_key)}
                              style={{ background: selectedMonth === m.month_key ? 'rgba(0,230,118,0.08)' : 'rgba(255,255,255,0.03)', border: `1px solid ${selectedMonth === m.month_key ? 'rgba(0,230,118,0.3)' : C.border}`, borderRadius: 12, padding: '14px 18px', cursor: 'pointer', marginBottom: 10, transition: 'all 0.2s' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <strong style={{ fontSize: 15 }}>{m.month_label}</strong>
                                <span style={{ color: C.green, fontWeight: 800, fontSize: 16 }}>Rs.{parseFloat(m.total_spent).toFixed(2)}</span>
                              </div>
                              <div style={{ color: C.muted, fontSize: 12, marginTop: 5 }}>{m.order_count} order{m.order_count != 1 ? 's' : ''} · {m.total_sacks} sacks</div>
                            </div>
                          ))}
                      </div>
                      {selectedMonth && (
                        <div>
                          <p style={{ color: C.muted, fontSize: 11, marginBottom: 14, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 600 }}>Orders · {crmMonthly.find(m => m.month_key === selectedMonth)?.month_label}</p>
                          {ordersForMonth.length === 0
                            ? <p style={{ color: C.muted }}>No orders this month.</p>
                            : ordersForMonth.map(o => (
                              <div key={o.orderId} style={{ background: 'rgba(255,255,255,0.03)', border: `1px solid ${C.border}`, borderRadius: 12, padding: '14px 16px', marginBottom: 10 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span style={{ color: C.blue, fontWeight: 700 }}>#INV-{o.orderId}</span>
                                  <span style={{ color: C.amber, fontWeight: 800 }}>Rs.{parseFloat(o.total_bill).toFixed(2)}</span>
                                </div>
                                <div style={{ color: C.muted, fontSize: 12, margin: '5px 0' }}>{o.order_date} · {o.order_time}</div>
                                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)' }}>{o.description}</div>
                                <button style={{ ...miniBtn('linear-gradient(135deg,#00b0ff,#0091ea)'), marginTop: 10 }} onClick={() => reprintOrder(o.orderId)}>🖨️ Print</button>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                    <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('rgba(255,255,255,0.05)'), marginTop: 20 }} onClick={() => { setCrmView('list'); setSelectedMonth(null); }}>← Back to Orders</button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div style={{ textAlign: 'center', padding: '20px', color: 'rgba(255,255,255,0.2)', fontSize: 12, borderTop: '1px solid rgba(255,255,255,0.04)' }}>
            🌾 Amuthan Cattle Feeds · Enterprise Dashboard · Madurai, Tamil Nadu
          </div>
        </div>
      </div>
    </>
  );
}
