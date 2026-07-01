import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  PieChart, Pie, Cell, BarChart, Bar, AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import {
  authApi, accountsApi, contactsApi, costCentersApi, categoriesApi,
  transactionsApi, adminApi, notificationsApi,
  setEmpresaToken, setUserToken, logout as doLogout,
} from './api/client';

/* ════════════════════════════════════════════════════════════════════
   CONSTANTES
   ════════════════════════════════════════════════════════════════════ */

const SUPER_EMAIL = 'claracg008@gmail.com';

const DEFAULT_EXPENSE_CATS = [
  { id: 'd_alimentacao', name: 'Alimentação', type: 'expense', icon: '🍔', color: '#ff6b6b', default: true },
  { id: 'd_transporte', name: 'Transporte', type: 'expense', icon: '🚗', color: '#4dabf7', default: true },
  { id: 'd_moradia', name: 'Moradia', type: 'expense', icon: '🏠', color: '#9775fa', default: true },
  { id: 'd_saude', name: 'Saúde', type: 'expense', icon: '💊', color: '#20c997', default: true },
  { id: 'd_educacao', name: 'Educação', type: 'expense', icon: '📚', color: '#f59f00', default: true },
  { id: 'd_lazer', name: 'Lazer', type: 'expense', icon: '🎮', color: '#e64980', default: true },
  { id: 'd_vestuario', name: 'Vestuário', type: 'expense', icon: '👕', color: '#22b8cf', default: true },
  { id: 'd_assinaturas', name: 'Assinaturas', type: 'expense', icon: '📺', color: '#845ef7', default: true },
  { id: 'd_cartao', name: 'Cartão de Crédito', type: 'expense', icon: '💳', color: '#fa5252', default: true },
  { id: 'd_investimentos', name: 'Investimentos', type: 'expense', icon: '📈', color: '#37b24d', default: true },
  { id: 'd_impostos', name: 'Impostos', type: 'expense', icon: '🏛️', color: '#868e96', default: true },
  { id: 'd_outros', name: 'Outros', type: 'expense', icon: '🏷️', color: '#adb5bd', default: true },
];

const DEFAULT_INCOME_CATS = [
  { id: 'r_salario', name: 'Salário', type: 'income', icon: '💼', color: '#37b24d', default: true },
  { id: 'r_freelance', name: 'Freelance', type: 'income', icon: '💻', color: '#20c997', default: true },
  { id: 'r_aluguel', name: 'Aluguel Recebido', type: 'income', icon: '🏘️', color: '#4dabf7', default: true },
  { id: 'r_dividendos', name: 'Dividendos', type: 'income', icon: '📊', color: '#9775fa', default: true },
  { id: 'r_reembolso', name: 'Reembolso', type: 'income', icon: '↩️', color: '#22b8cf', default: true },
  { id: 'r_venda', name: 'Venda', type: 'income', icon: '🏷️', color: '#f59f00', default: true },
  { id: 'r_outros', name: 'Outros', type: 'income', icon: '🏷️', color: '#adb5bd', default: true },
];

const COLOR_PALETTE = [
  '#ff6b6b', '#fa5252', '#e64980', '#9775fa', '#845ef7', '#4dabf7',
  '#22b8cf', '#20c997', '#37b24d', '#f59f00', '#868e96', '#2563eb',
];

const ICON_OPTIONS = [
  '🏷️', '🍔', '🚗', '🏠', '💊', '📚', '🎮', '👕', '📺', '💳', '📈', '🏛️',
  '💼', '💻', '🏘️', '📊', '↩️', '🛒', '✈️', '🐶', '🎁', '⚽', '🎵', '🔧',
];

const RECURRENCE_OPTIONS = [
  { value: 'none', label: 'Nenhuma' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'biweekly', label: 'Quinzenal' },
  { value: 'monthly', label: 'Mensal' },
  { value: 'bimonthly', label: 'Bimestral' },
  { value: 'quarterly', label: 'Trimestral' },
  { value: 'semiannual', label: 'Semestral' },
  { value: 'annual', label: 'Anual' },
];

const STATUS_LABELS = {
  pendente: { label: 'Pendente', bg: '#fff3bf', fg: '#996a00' },
  pago: { label: 'Pago', bg: '#d3f9d8', fg: '#2b8a3e' },
  vencido: { label: 'Vencido', bg: '#ffe3e3', fg: '#c92a2a' },
  cancelado: { label: 'Cancelado', bg: '#e9ecef', fg: '#495057' },
};

/* ════════════════════════════════════════════════════════════════════
   HELPERS
   ════════════════════════════════════════════════════════════════════ */

function fmtMoney(v) {
  const n = Number(v || 0);
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtDate(d) {
  if (!d) return '';
  const s = typeof d === 'string' ? d.slice(0, 10) : d.toISOString().slice(0, 10);
  const [y, m, day] = s.split('-');
  return `${day}/${m}/${y}`;
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function monthKey(dateStr) {
  return (dateStr || '').slice(0, 7);
}

function monthLabel(key) {
  const [y, m] = key.split('-');
  const names = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${names[parseInt(m, 10) - 1]}/${y.slice(2)}`;
}

function addMonths(key, n) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function getCatsExpense(userCats) {
  return [...DEFAULT_EXPENSE_CATS, ...(userCats || []).filter((c) => c.type === 'expense')];
}

function getCatsIncome(userCats) {
  return [...DEFAULT_INCOME_CATS, ...(userCats || []).filter((c) => c.type === 'income')];
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

/* ════════════════════════════════════════════════════════════════════
   ESTILOS
   ════════════════════════════════════════════════════════════════════ */

const COLORS = {
  bg: '#f0f4ff',
  card: '#ffffff',
  primary: '#2563eb',
  primaryDark: '#1d4ed8',
  text: '#1e293b',
  textMuted: '#64748b',
  border: '#e2e8f0',
  green: '#16a34a',
  red: '#dc2626',
  purple: '#7c3aed',
};

const S = {
  page: { display: 'flex', minHeight: '100vh', background: COLORS.bg, fontFamily: 'Segoe UI, Arial, sans-serif', color: COLORS.text },
  sidebar: (collapsed) => ({
    width: collapsed ? 64 : 220, background: '#1b1d2a', color: '#fff',
    display: 'flex', flexDirection: 'column', transition: 'width .2s', flexShrink: 0,
  }),
  sidebarItem: (active) => ({
    display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px',
    cursor: 'pointer', background: active ? COLORS.primary : 'transparent',
    color: '#fff', fontSize: 14, borderRadius: 8, margin: '2px 8px',
  }),
  main: { flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 },
  topbar: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '14px 24px', background: COLORS.card, borderBottom: `1px solid ${COLORS.border}`,
  },
  content: { padding: 24, flex: 1, overflow: 'auto' },
  card: { background: COLORS.card, borderRadius: 12, padding: 18, boxShadow: '0 1px 3px rgba(0,0,0,.06)' },
  btn: {
    padding: '9px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
    fontSize: 14, fontWeight: 600, background: COLORS.primary, color: '#fff',
  },
  btnOutline: {
    padding: '9px 16px', borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600,
    background: '#fff', color: COLORS.primary, border: `1px solid ${COLORS.primary}`,
  },
  btnDanger: {
    padding: '9px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
    fontSize: 14, fontWeight: 600, background: COLORS.red, color: '#fff',
  },
  input: {
    padding: '9px 12px', borderRadius: 8, border: `1px solid ${COLORS.border}`,
    fontSize: 14, width: '100%', boxSizing: 'border-box', background: '#fff', color: COLORS.text,
  },
  label: { fontSize: 12, fontWeight: 600, color: COLORS.textMuted, marginBottom: 4, display: 'block' },
  modalOverlay: {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', display: 'flex',
    alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
  },
  modalBox: {
    background: '#fff', borderRadius: 14, padding: 24, width: '100%', maxWidth: 560,
    maxHeight: '90vh', overflow: 'auto',
  },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 13.5 },
  th: { textAlign: 'left', padding: '10px 8px', color: COLORS.textMuted, fontWeight: 600, borderBottom: `2px solid ${COLORS.border}`, fontSize: 12 },
  td: { padding: '10px 8px', borderBottom: `1px solid ${COLORS.border}` },
  badge: (bg, fg) => ({ background: bg, color: fg, padding: '3px 10px', borderRadius: 20, fontSize: 11.5, fontWeight: 700 }),
};

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={S.label}>{label}</label>
      {children}
    </div>
  );
}

function Modal({ title, onClose, children, width }) {
  return (
    <div style={S.modalOverlay} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{ ...S.modalBox, maxWidth: width || 560 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <h3 style={{ margin: 0 }}>{title}</h3>
          <span onClick={onClose} style={{ cursor: 'pointer', fontSize: 20, color: COLORS.textMuted }}>✕</span>
        </div>
        {children}
      </div>
    </div>
  );
}

function ColorPicker({ value, onChange }) {
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {COLOR_PALETTE.map((c) => (
        <div key={c} onClick={() => onChange(c)} style={{
          width: 28, height: 28, borderRadius: '50%', background: c, cursor: 'pointer',
          border: value === c ? '3px solid #212529' : '2px solid #fff',
          boxShadow: '0 0 0 1px #ddd',
        }} />
      ))}
    </div>
  );
}

function PasswordInput({ value, onChange, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <input
        {...props}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        style={{ ...S.input, paddingRight: 40 }}
      />
      <span
        onClick={() => setShow((s) => !s)}
        style={{
          position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
          cursor: 'pointer', fontSize: 17, userSelect: 'none', color: COLORS.textMuted,
        }}
      >{show ? '🙈' : '👁️'}</span>
    </div>
  );
}

function IconPicker({ value, onChange }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 6 }}>
      {ICON_OPTIONS.map((ic) => (
        <div key={ic} onClick={() => onChange(ic)} style={{
          fontSize: 20, textAlign: 'center', padding: 6, borderRadius: 8, cursor: 'pointer',
          background: value === ic ? COLORS.primary + '33' : '#f1f3f5',
          border: value === ic ? `2px solid ${COLORS.primary}` : '2px solid transparent',
        }}>{ic}</div>
      ))}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   LOGIN / REGISTRO
   ════════════════════════════════════════════════════════════════════ */

const authStyles = {
  wrap: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: `linear-gradient(135deg, ${COLORS.primary}, #1e3a8a)` },
  box: { background: '#fff', borderRadius: 16, padding: 36, width: '100%', maxWidth: 380, boxShadow: '0 20px 60px rgba(0,0,0,.3)' },
  title: { textAlign: 'center', marginBottom: 4, fontSize: 24 },
  subtitle: { textAlign: 'center', color: COLORS.textMuted, marginBottom: 24, fontSize: 13.5 },
  error: { background: '#ffe3e3', color: COLORS.red, padding: '8px 12px', borderRadius: 8, fontSize: 13, marginBottom: 14 },
  link: { color: COLORS.primary, cursor: 'pointer', fontSize: 13.5, textAlign: 'center', display: 'block', marginTop: 16 },
};

function LoginScreen({ onLoggedIn }) {
  const [step, setStep] = useState('empresa'); // empresa | usuario | registro
  const [empresaNome, setEmpresaNome] = useState('');
  const [empresaSenha, setEmpresaSenha] = useState('');
  const [empresaInfo, setEmpresaInfo] = useState(null);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [regEmpresa, setRegEmpresa] = useState('');
  const [regNome, setRegNome] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regSenha, setRegSenha] = useState('');

  async function submitEmpresa(e) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const data = await authApi.loginEmpresa(empresaNome, empresaSenha);
      setEmpresaToken(data.token);
      setEmpresaInfo(data.empresa);
      setStep('usuario');
    } catch (err) {
      setError(err.message || 'Erro ao entrar');
    } finally { setLoading(false); }
  }

  async function submitUsuario(e) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const data = await authApi.loginUsuario(email, senha);
      setUserToken(data.token);
      localStorage.setItem('userInfo', JSON.stringify(data.user));
      onLoggedIn(data.user);
    } catch (err) {
      setError(err.message || 'Erro ao entrar');
    } finally { setLoading(false); }
  }

  async function submitRegistro(e) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await authApi.registrar(regEmpresa, regNome, regEmail, regSenha);
      setEmpresaNome(regEmpresa);
      setEmpresaSenha('');
      setStep('empresa');
      setError('');
    } catch (err) {
      setError(err.message || 'Erro ao registrar');
    } finally { setLoading(false); }
  }

  return (
    <div style={authStyles.wrap}>
      <div style={authStyles.box}>
        <h2 style={authStyles.title}>💰 Gestão Financeira</h2>
        <p style={authStyles.subtitle}>
          {step === 'empresa' && 'Entre com sua empresa'}
          {step === 'usuario' && `Entrando em ${empresaInfo?.nome || ''}`}
          {step === 'registro' && 'Cadastrar nova empresa'}
        </p>
        {error && <div style={authStyles.error}>{error}</div>}

        {step === 'empresa' && (
          <form onSubmit={submitEmpresa}>
            <Field label="Nome da empresa">
              <input style={S.input} value={empresaNome} onChange={(e) => setEmpresaNome(e.target.value)} required />
            </Field>
            <Field label="Senha">
              <PasswordInput value={empresaSenha} onChange={(e) => setEmpresaSenha(e.target.value)} required />
            </Field>
            <button style={{ ...S.btn, width: '100%' }} disabled={loading}>{loading ? 'Entrando...' : 'Continuar'}</button>
            <span style={authStyles.link} onClick={() => { setStep('registro'); setError(''); }}>Cadastrar nova empresa</span>
          </form>
        )}

        {step === 'usuario' && (
          <form onSubmit={submitUsuario}>
            <Field label="Email">
              <input style={S.input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Field label="Senha">
              <PasswordInput value={senha} onChange={(e) => setSenha(e.target.value)} required />
            </Field>
            <button style={{ ...S.btn, width: '100%' }} disabled={loading}>{loading ? 'Entrando...' : 'Entrar'}</button>
            <span style={authStyles.link} onClick={() => { setStep('empresa'); setError(''); }}>← Trocar empresa</span>
          </form>
        )}

        {step === 'registro' && (
          <form onSubmit={submitRegistro}>
            <Field label="Nome da empresa">
              <input style={S.input} value={regEmpresa} onChange={(e) => setRegEmpresa(e.target.value)} required />
            </Field>
            <Field label="Seu nome">
              <input style={S.input} value={regNome} onChange={(e) => setRegNome(e.target.value)} required />
            </Field>
            <Field label="Seu email">
              <input style={S.input} type="email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} required />
            </Field>
            <Field label="Senha">
              <PasswordInput value={regSenha} onChange={(e) => setRegSenha(e.target.value)} required minLength={6} />
            </Field>
            <button style={{ ...S.btn, width: '100%' }} disabled={loading}>{loading ? 'Cadastrando...' : 'Cadastrar empresa'}</button>
            <span style={authStyles.link} onClick={() => { setStep('empresa'); setError(''); }}>← Já tenho empresa</span>
          </form>
        )}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   SIDEBAR
   ════════════════════════════════════════════════════════════════════ */

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: '📊' },
  { key: 'lancamentos', label: 'Lançamentos', icon: '📋' },
  { key: 'contas', label: 'Contas', icon: '🏦' },
  { key: 'importar', label: 'Importar', icon: '📥' },
  { key: 'relatorios', label: 'Relatórios', icon: '📈' },
  { key: 'fluxocaixa', label: 'Fluxo de Caixa', icon: '💵' },
  { key: 'categorias', label: 'Categorias', icon: '🏷️' },
  { key: 'centroscusto', label: 'Centros de Custo', icon: '🗂️' },
  { key: 'contatos', label: 'Contatos', icon: '👥' },
];

function Sidebar({ page, setPage, collapsed, setCollapsed, isSuperAdmin }) {
  return (
    <div style={S.sidebar(collapsed)}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'space-between', padding: '18px 14px' }}>
        {!collapsed && <strong style={{ fontSize: 16 }}>💰 Financeiro</strong>}
        <span onClick={() => setCollapsed(!collapsed)} style={{ cursor: 'pointer', opacity: .7 }}>{collapsed ? '☰' : '⟨'}</span>
      </div>
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {NAV_ITEMS.map((item) => (
          <div key={item.key} style={S.sidebarItem(page === item.key)} onClick={() => setPage(item.key)} title={item.label}>
            <span>{item.icon}</span>
            {!collapsed && <span>{item.label}</span>}
          </div>
        ))}
        {isSuperAdmin && (
          <div style={S.sidebarItem(page === 'admin')} onClick={() => setPage('admin')} title="Administração">
            <span>⚙️</span>
            {!collapsed && <span>Administração</span>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   WEB PUSH BUTTON
   ════════════════════════════════════════════════════════════════════ */

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
}

function PushButton() {
  const [status, setStatus] = useState('idle'); // idle | active | blocked | unsupported
  const [showIosBanner, setShowIosBanner] = useState(false);

  useEffect(() => {
    (async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setStatus('unsupported');
        if (isIOS()) setShowIosBanner(true);
        return;
      }
      if (Notification.permission === 'denied') return setStatus('blocked');
      const reg = await navigator.serviceWorker.ready.catch(() => null);
      if (reg) {
        const sub = await reg.pushManager.getSubscription();
        if (sub) setStatus('active');
      }
    })();
  }, []);

  async function activate() {
    if (isIOS()) { setShowIosBanner(true); return; }
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return setStatus('blocked');
      const reg = await navigator.serviceWorker.ready;
      const { publicKey } = await notificationsApi.vapidKey();
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      await notificationsApi.subscribe(sub.toJSON());
      setStatus('active');
    } catch (err) {
      console.error(err);
      setStatus('blocked');
    }
  }

  const cfg = {
    idle: { label: '🔔 Ativar alertas', bg: COLORS.primary },
    active: { label: '✅ Notificações ativas', bg: COLORS.green },
    blocked: { label: '🔕 Bloqueado', bg: '#868e96' },
    unsupported: { label: '🔕 Indisponível', bg: '#868e96' },
  }[status];

  return (
    <div style={{ position: 'relative' }}>
      <button
        style={{ ...S.btn, background: cfg.bg, fontSize: 12.5, padding: '7px 12px' }}
        onClick={status === 'idle' ? activate : undefined}
        disabled={status !== 'idle'}
      >{cfg.label}</button>
      {showIosBanner && (
        <div style={{
          position: 'absolute', top: 38, right: 0, width: 260, background: '#fff', color: COLORS.text,
          padding: 12, borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,.2)', fontSize: 12.5, zIndex: 10,
        }}>
          No iPhone/iPad, abra no Safari, toque em "Compartilhar" → "Adicionar à Tela de Início" para instalar
          o app e habilitar notificações.
          <div style={{ textAlign: 'right', marginTop: 8 }}>
            <span style={{ cursor: 'pointer', color: COLORS.primary }} onClick={() => setShowIosBanner(false)}>Fechar</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   APP ROOT
   ════════════════════════════════════════════════════════════════════ */

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('userInfo') || 'null'); } catch (e) { return null; }
  });
  const [page, setPage] = useState('dashboard');
  const [collapsed, setCollapsed] = useState(false);

  const [accounts, setAccounts] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [costCenters, setCostCenters] = useState([]);
  const [categories, setCategories] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [txModal, setTxModal] = useState(null); // null | {} | tx object

  const isSuperAdmin = user && (user.email || '').toLowerCase() === SUPER_EMAIL.toLowerCase();

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [acc, con, cc, cat, tx] = await Promise.all([
        accountsApi.list(), contactsApi.list(), costCentersApi.list(),
        categoriesApi.list(), transactionsApi.list(),
      ]);
      setAccounts(acc); setContacts(con); setCostCenters(cc); setCategories(cat); setTransactions(tx);
    } catch (err) {
      console.error(err);
      if (err.status === 401) handleLogout();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (user) loadAll(); }, [user, loadAll]);

  function handleLoggedIn(u) {
    setUser(u);
  }

  function handleLogout() {
    doLogout();
    setUser(null);
  }

  if (!user) return <LoginScreen onLoggedIn={handleLoggedIn} />;

  const ctx = {
    accounts, contacts, costCenters, categories, transactions,
    reload: loadAll, openTxModal: setTxModal, user,
  };

  return (
    <div style={S.page}>
      <Sidebar page={page} setPage={setPage} collapsed={collapsed} setCollapsed={setCollapsed} isSuperAdmin={isSuperAdmin} />
      <div style={S.main}>
        <div style={S.topbar}>
          <strong style={{ fontSize: 15 }}>{NAV_ITEMS.find((n) => n.key === page)?.label || (page === 'admin' ? 'Administração' : '')}</strong>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <PushButton />
            <span style={{ fontSize: 13, color: COLORS.textMuted }}>{user.name}</span>
            <button style={S.btnOutline} onClick={handleLogout}>Sair</button>
          </div>
        </div>
        <div style={S.content}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: COLORS.textMuted }}>Carregando...</div>
          ) : (
            <>
              {page === 'dashboard' && <DashboardPage {...ctx} />}
              {page === 'lancamentos' && <TransactionsPage {...ctx} />}
              {page === 'contas' && <AccountsPage {...ctx} />}
              {page === 'importar' && <ImportPage {...ctx} />}
              {page === 'relatorios' && <ReportsPage {...ctx} />}
              {page === 'fluxocaixa' && <CashFlowPage {...ctx} />}
              {page === 'categorias' && <CategoriesPage {...ctx} />}
              {page === 'centroscusto' && <CostCentersPage {...ctx} />}
              {page === 'contatos' && <ContactsPage {...ctx} />}
              {page === 'admin' && isSuperAdmin && <AdminPage {...ctx} />}
            </>
          )}
        </div>
      </div>

      {txModal !== null && (
        <TransactionFormModal
          initial={txModal}
          accounts={accounts}
          contacts={contacts}
          costCenters={costCenters}
          categories={categories}
          onClose={() => setTxModal(null)}
          onSaved={() => { setTxModal(null); loadAll(); }}
        />
      )}

      <button
        onClick={() => setTxModal({})}
        title="Novo lançamento"
        style={{
          position: 'fixed', bottom: 28, right: 28, width: 56, height: 56, borderRadius: '50%',
          background: COLORS.primary, color: '#fff', border: 'none', fontSize: 28, cursor: 'pointer',
          boxShadow: '0 8px 24px rgba(108,99,255,.5)', lineHeight: '56px',
        }}
      >+</button>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   FORMULÁRIO DE LANÇAMENTO
   ════════════════════════════════════════════════════════════════════ */

function TransactionFormModal({ initial, accounts, contacts, costCenters, categories, onClose, onSaved }) {
  const isEdit = !!initial.id;
  const [type, setType] = useState(initial.type || 'expense');
  const [desc, setDesc] = useState(initial.desc || '');
  const [amount, setAmount] = useState(initial.amount != null ? String(initial.amount) : '');
  const [date, setDate] = useState(initial.date ? initial.date.slice(0, 10) : todayStr());
  const [status, setStatus] = useState(initial.status || 'pendente');
  const [paidAt, setPaidAt] = useState(initial.paid_at ? initial.paid_at.slice(0, 10) : todayStr());
  const [category, setCategory] = useState(initial.category || '');
  const [accountId, setAccountId] = useState(initial.account_id || (accounts[0] && accounts[0].id) || '');
  const [toAccountId, setToAccountId] = useState(initial.to_account_id || '');
  const [costCenterId, setCostCenterId] = useState(initial.cost_center_id || '');
  const [recurrence, setRecurrence] = useState(initial.recurrence_freq || 'none');
  const [installments, setInstallments] = useState(initial.recurrence_total || 1);
  const [contactId, setContactId] = useState(initial.contact_id || '');
  const [notes, setNotes] = useState(initial.notes || '');
  const [attachment, setAttachment] = useState(initial.attachment || null);
  const [attachmentName, setAttachmentName] = useState(initial.attachment_name || '');
  const [error, setError] = useState('');
  const [editScope, setEditScope] = useState(null); // null | 'ask'

  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);

  const cats = type === 'income' ? getCatsIncome(categories) : getCatsExpense(categories);

  const previewDates = useMemo(() => {
    if (recurrence === 'none' || installments <= 1) return [date];
    const out = [];
    for (let i = 0; i < Math.min(installments, 60); i++) {
      const d = new Date(date);
      switch (recurrence) {
        case 'weekly': d.setDate(d.getDate() + 7 * i); break;
        case 'biweekly': d.setDate(d.getDate() + 14 * i); break;
        case 'monthly': d.setMonth(d.getMonth() + i); break;
        case 'bimonthly': d.setMonth(d.getMonth() + 2 * i); break;
        case 'quarterly': d.setMonth(d.getMonth() + 3 * i); break;
        case 'semiannual': d.setMonth(d.getMonth() + 6 * i); break;
        case 'annual': d.setFullYear(d.getFullYear() + i); break;
        default: break;
      }
      out.push(d.toISOString().slice(0, 10));
    }
    return out;
  }, [date, recurrence, installments]);

  async function handleAttachment(e) {
    const file = e.target.files[0];
    if (!file) return;
    const b64 = await fileToBase64(file);
    setAttachment(b64);
    setAttachmentName(file.name);
  }

  function buildPayload() {
    return {
      desc, amount: parseFloat(amount || 0), type, category, date, status,
      paid_at: status === 'pago' ? paidAt : null,
      account_id: accountId || null,
      to_account_id: type === 'transfer' ? (toAccountId || null) : null,
      contact_id: contactId || null,
      cost_center_id: costCenterId || null,
      notes, attachment, attachment_name: attachmentName,
    };
  }

  async function doSave(scope) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const payload = buildPayload();
      if (!isEdit) {
        await transactionsApi.create({ ...payload, installments, recurrence_freq: recurrence });
      } else if (initial.recurrence_group_id && scope) {
        if (scope === 'all') await transactionsApi.updateGroupAll(initial.recurrence_group_id, payload);
        else if (scope === 'future') await transactionsApi.updateGroupFrom(initial.recurrence_group_id, initial.id, payload);
        else await transactionsApi.update(initial.id, payload);
      } else {
        await transactionsApi.update(initial.id, payload);
      }
      onSaved();
    } catch (err) {
      setError(err.message || 'Erro ao salvar');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!desc || !amount || !date || !category) { setError('Preencha os campos obrigatórios'); return; }
    if (isEdit && initial.recurrence_group_id) {
      setEditScope('ask');
      return;
    }
    doSave(null);
  }

  const typeColor = type === 'income' ? COLORS.green : type === 'transfer' ? COLORS.purple : COLORS.red;

  return (
    <Modal title={isEdit ? 'Editar Lançamento' : 'Novo Lançamento'} onClose={onClose} width={620}>
      {editScope === 'ask' ? (
        <div>
          <p>Esta transação faz parte de uma recorrência. O que deseja alterar?</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
            <button style={S.btnOutline} disabled={busy} onClick={() => doSave(null)}>Só esta</button>
            <button style={S.btnOutline} disabled={busy} onClick={() => doSave('future')}>Esta e futuras</button>
            <button style={S.btn} disabled={busy} onClick={() => doSave('all')}>Todas</button>
          </div>
          <div style={{ marginTop: 14, textAlign: 'right' }}>
            <span style={{ cursor: 'pointer', color: COLORS.textMuted, fontSize: 13 }} onClick={() => setEditScope(null)}>← Voltar</span>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          {error && <div style={{ ...authStyles.error }}>{error}</div>}

          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            {[
              { v: 'expense', label: '↓ Despesa', c: COLORS.red },
              { v: 'income', label: '↑ Receita', c: COLORS.green },
              { v: 'transfer', label: '⇄ Transferência', c: COLORS.purple },
            ].map((opt) => (
              <div key={opt.v} onClick={() => { setType(opt.v); setCategory(''); }} style={{
                flex: 1, textAlign: 'center', padding: '10px 6px', borderRadius: 8, cursor: 'pointer',
                fontWeight: 700, fontSize: 13, color: type === opt.v ? '#fff' : opt.c,
                background: type === opt.v ? opt.c : opt.c + '18', border: `1px solid ${opt.c}`,
              }}>{opt.label}</div>
            ))}
          </div>

          <Field label="Descrição *">
            <input style={S.input} value={desc} onChange={(e) => setDesc(e.target.value)} required />
          </Field>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label="Valor *">
              <input style={S.input} type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </Field>
            <Field label="Data de vencimento *">
              <input style={S.input} type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </Field>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label="Status">
              <select style={S.input} value={status} onChange={(e) => setStatus(e.target.value)}>
                {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </Field>
            {status === 'pago' && (
              <Field label="Data de pagamento">
                <input style={S.input} type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
              </Field>
            )}
          </div>

          {type !== 'transfer' && (
            <Field label="Categoria *">
              <select style={S.input} value={category} onChange={(e) => setCategory(e.target.value)} required>
                <option value="">Selecione...</option>
                {cats.map((c) => <option key={c.id} value={c.name}>{c.icon} {c.name}</option>)}
              </select>
            </Field>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label={type === 'transfer' ? 'Conta de origem' : 'Conta bancária'}>
              <select style={S.input} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                <option value="">Selecione...</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
            {type === 'transfer' ? (
              <Field label="Conta de destino">
                <select style={S.input} value={toAccountId} onChange={(e) => setToAccountId(e.target.value)}>
                  <option value="">Selecione...</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </Field>
            ) : (
              <Field label="Centro de custo">
                <select style={S.input} value={costCenterId} onChange={(e) => setCostCenterId(e.target.value)}>
                  <option value="">Nenhum</option>
                  {costCenters.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
                </select>
              </Field>
            )}
          </div>

          {!isEdit && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Field label="Recorrência">
                <select style={S.input} value={recurrence} onChange={(e) => setRecurrence(e.target.value)}>
                  {RECURRENCE_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </Field>
              <Field label="Quantidade de parcelas">
                <input style={S.input} type="number" min={1} max={60} value={installments}
                  disabled={recurrence === 'none'}
                  onChange={(e) => setInstallments(Math.max(1, parseInt(e.target.value || 1, 10)))} />
              </Field>
            </div>
          )}

          {!isEdit && recurrence !== 'none' && installments > 1 && (
            <div style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 14, maxHeight: 70, overflowY: 'auto' }}>
              Prévia: {previewDates.map(fmtDate).join(', ')}
            </div>
          )}

          <Field label="Contato">
            <select style={S.input} value={contactId} onChange={(e) => setContactId(e.target.value)}>
              <option value="">Nenhum</option>
              {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>

          <Field label="Anexo (PDF ou imagem)">
            <input type="file" accept="application/pdf,image/*" onChange={handleAttachment} />
            {attachmentName && <div style={{ fontSize: 12, marginTop: 4, color: COLORS.textMuted }}>📎 {attachmentName}</div>}
          </Field>

          <Field label="Observações">
            <textarea style={{ ...S.input, minHeight: 60 }} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
            <button type="button" style={S.btnOutline} onClick={onClose}>Cancelar</button>
            <button type="submit" style={{ ...S.btn, background: typeColor, opacity: busy ? .6 : 1 }} disabled={busy}>
              {busy ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

/* ════════════════════════════════════════════════════════════════════
   DASHBOARD
   ════════════════════════════════════════════════════════════════════ */

function monthStats(transactions, key) {
  const inMonth = transactions.filter((t) => monthKey(t.date) === key);
  const income = inMonth.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
  const expense = inMonth.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
  const payable = inMonth.filter((t) => t.type === 'expense' && (t.status === 'pendente' || t.status === 'vencido'))
    .reduce((s, t) => s + Number(t.amount), 0);
  return { income, expense, balance: income - expense, payable };
}

function pctChange(curr, prev) {
  if (!prev) return curr ? 100 : 0;
  return ((curr - prev) / Math.abs(prev)) * 100;
}

function SummaryCard({ title, value, pct, color }) {
  return (
    <div style={S.card}>
      <div style={{ fontSize: 12.5, color: COLORS.textMuted, fontWeight: 600 }}>{title}</div>
      <div style={{ fontSize: 24, fontWeight: 700, color, margin: '6px 0' }}>{fmtMoney(value)}</div>
      {pct !== undefined && (
        <div style={{ fontSize: 12, color: pct >= 0 ? COLORS.green : COLORS.red }}>
          {pct >= 0 ? '▲' : '▼'} {Math.abs(pct).toFixed(1)}% vs mês anterior
        </div>
      )}
    </div>
  );
}

function DashboardPage({ accounts, transactions, openTxModal }) {
  const [curMonth, setCurMonth] = useState(monthKey(todayStr()));
  const [selectedDay, setSelectedDay] = useState(null);
  const [accMonth, setAccMonth] = useState(monthKey(todayStr()));

  const stats = monthStats(transactions, curMonth);
  const prevStats = monthStats(transactions, addMonths(curMonth, -1));

  const pieData = useMemo(() => {
    const inMonth = transactions.filter((t) => monthKey(t.date) === curMonth && t.type === 'expense');
    const byCat = {};
    inMonth.forEach((t) => { byCat[t.category] = (byCat[t.category] || 0) + Number(t.amount); });
    return Object.entries(byCat).map(([name, value]) => ({ name, value }));
  }, [transactions, curMonth]);

  const barData = useMemo(() => {
    const months = [];
    for (let i = 5; i >= 0; i--) months.push(addMonths(curMonth, -i));
    return months.map((m) => {
      const s = monthStats(transactions, m);
      return { month: monthLabel(m), Receitas: s.income, Despesas: s.expense };
    });
  }, [transactions, curMonth]);

  const areaData = useMemo(() => {
    const months = [];
    for (let i = 5; i >= 0; i--) months.push(addMonths(curMonth, -i));
    let acc = 0;
    return months.map((m) => {
      const s = monthStats(transactions, m);
      acc += s.balance;
      return { month: monthLabel(m), Saldo: acc };
    });
  }, [transactions, curMonth]);

  const dayMarks = useMemo(() => {
    const marks = {};
    transactions.filter((t) => monthKey(t.date) === curMonth).forEach((t) => {
      const day = t.date.slice(8, 10);
      if (!marks[day]) marks[day] = { expense: false, income: false };
      if (t.type === 'expense') marks[day].expense = true;
      if (t.type === 'income') marks[day].income = true;
    });
    return marks;
  }, [transactions, curMonth]);

  const [y, m] = curMonth.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const firstWeekday = new Date(y, m - 1, 1).getDay();

  const dayTx = selectedDay ? transactions.filter((t) => t.date.slice(0, 10) === selectedDay) : [];
  const dayExpenses = dayTx.filter((t) => t.type === 'expense');
  const dayIncomes = dayTx.filter((t) => t.type === 'income');

  function accName(id) { return (accounts.find((a) => a.id === id) || {}).name || '-'; }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <button style={S.btnOutline} onClick={() => setCurMonth(addMonths(curMonth, -1))}>←</button>
        <strong>{monthLabel(curMonth)}</strong>
        <button style={S.btnOutline} onClick={() => setCurMonth(addMonths(curMonth, 1))}>→</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 20 }}>
        <SummaryCard title="Receitas" value={stats.income} pct={pctChange(stats.income, prevStats.income)} color={COLORS.green} />
        <SummaryCard title="Despesas" value={stats.expense} pct={pctChange(stats.expense, prevStats.expense)} color={COLORS.red} />
        <SummaryCard title="Saldo" value={stats.balance} pct={pctChange(stats.balance, prevStats.balance)} color={stats.balance >= 0 ? COLORS.green : COLORS.red} />
        <SummaryCard title="A Pagar" value={stats.payable} color={COLORS.primary} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
        <div style={S.card}>
          <h4 style={{ marginTop: 0 }}>Despesas por categoria</h4>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                {pieData.map((_, i) => <Cell key={i} fill={COLOR_PALETTE[i % COLOR_PALETTE.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => fmtMoney(v)} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div style={S.card}>
          <h4 style={{ marginTop: 0 }}>Receitas vs Despesas (6 meses)</h4>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={barData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip formatter={(v) => fmtMoney(v)} />
              <Legend />
              <Bar dataKey="Receitas" fill={COLORS.green} />
              <Bar dataKey="Despesas" fill={COLORS.red} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div style={{ ...S.card, marginBottom: 20 }}>
        <h4 style={{ marginTop: 0 }}>Saldo acumulado</h4>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={areaData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip formatter={(v) => fmtMoney(v)} />
            <Area type="monotone" dataKey="Saldo" stroke={COLORS.primary} fill={COLORS.primary} fillOpacity={.25} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 16, marginBottom: 20 }}>
        <div style={S.card}>
          <h4 style={{ marginTop: 0 }}>Calendário financeiro</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, fontSize: 11, textAlign: 'center', color: COLORS.textMuted, marginBottom: 6 }}>
            {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <div key={i}>{d}</div>)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
            {Array.from({ length: firstWeekday }).map((_, i) => <div key={'b' + i} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = String(i + 1).padStart(2, '0');
              const dateStr = `${curMonth}-${dayNum}`;
              const mark = dayMarks[dayNum];
              const selected = selectedDay === dateStr;
              return (
                <div key={i} onClick={() => setSelectedDay(selected ? null : dateStr)} style={{
                  textAlign: 'center', padding: '6px 0', borderRadius: 8, cursor: 'pointer', fontSize: 12.5,
                  background: selected ? COLORS.primary : '#f8f9fa', color: selected ? '#fff' : COLORS.text,
                }}>
                  <div>{i + 1}</div>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 2, height: 6 }}>
                    {mark?.expense && <span style={{ width: 5, height: 5, borderRadius: '50%', background: selected ? '#fff' : COLORS.red, display: 'inline-block' }} />}
                    {mark?.income && <span style={{ width: 5, height: 5, borderRadius: '50%', background: selected ? '#fff' : COLORS.green, display: 'inline-block' }} />}
                  </div>
                </div>
              );
            })}
          </div>

          {selectedDay && (
            <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 12.5, color: COLORS.red, marginBottom: 6 }}>A Pagar / Despesas</div>
                {dayExpenses.length === 0 && <div style={{ fontSize: 12, color: COLORS.textMuted }}>Nenhuma</div>}
                {dayExpenses.map((t) => (
                  <div key={t.id} style={{ fontSize: 12.5, padding: '4px 0', borderBottom: `1px solid ${COLORS.border}` }} onClick={() => openTxModal(t)}>
                    <div style={{ cursor: 'pointer' }}>{t.desc} — {fmtMoney(t.amount)}</div>
                    <div style={{ color: COLORS.textMuted, fontSize: 11 }}>{accName(t.account_id)}</div>
                  </div>
                ))}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 12.5, color: COLORS.green, marginBottom: 6 }}>A Receber / Receitas</div>
                {dayIncomes.length === 0 && <div style={{ fontSize: 12, color: COLORS.textMuted }}>Nenhuma</div>}
                {dayIncomes.map((t) => (
                  <div key={t.id} style={{ fontSize: 12.5, padding: '4px 0', borderBottom: `1px solid ${COLORS.border}` }} onClick={() => openTxModal(t)}>
                    <div style={{ cursor: 'pointer' }}>{t.desc} — {fmtMoney(t.amount)}</div>
                    <div style={{ color: COLORS.textMuted, fontSize: 11 }}>{accName(t.account_id)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div style={S.card}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <h4 style={{ margin: 0 }}>Contas Bancárias</h4>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button style={S.btnOutline} onClick={() => setAccMonth(addMonths(accMonth, -1))}>←</button>
              <span style={{ fontSize: 13 }}>{monthLabel(accMonth)}</span>
              <button style={S.btnOutline} onClick={() => setAccMonth(addMonths(accMonth, 1))}>→</button>
            </div>
          </div>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Conta</th>
                <th style={S.th}>Receitas</th>
                <th style={S.th}>Despesas</th>
                <th style={S.th}>A Pagar</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => {
                const accTx = transactions.filter((t) => t.account_id === a.id && monthKey(t.date) === accMonth);
                const inc = accTx.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
                const exp = accTx.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
                const pay = accTx.filter((t) => t.type === 'expense' && t.status !== 'pago' && t.status !== 'cancelado').reduce((s, t) => s + Number(t.amount), 0);
                return (
                  <tr key={a.id}>
                    <td style={S.td}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: a.color, marginRight: 6 }} />{a.name}</td>
                    <td style={{ ...S.td, color: COLORS.green }}>{fmtMoney(inc)}</td>
                    <td style={{ ...S.td, color: COLORS.red }}>{fmtMoney(exp)}</td>
                    <td style={S.td}>{fmtMoney(pay)}</td>
                  </tr>
                );
              })}
              {accounts.length === 0 && <tr><td style={S.td} colSpan={4}>Nenhuma conta cadastrada</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   LANÇAMENTOS
   ════════════════════════════════════════════════════════════════════ */

function TransactionsPage({ accounts, contacts, costCenters, categories, transactions, reload, openTxModal }) {
  const [tab, setTab] = useState('expense'); // expense | income
  const [month, setMonth] = useState(monthKey(todayStr()));
  const [accFilter, setAccFilter] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [ccFilter, setCcFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState([]);
  const [bulkAction, setBulkAction] = useState(null);

  function accName(id) { return (accounts.find((a) => a.id === id) || {}).name || '-'; }
  function contactName(id) { return (contacts.find((c) => c.id === id) || {}).name || '-'; }

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      if (t.type !== tab && !(tab === 'expense' && t.type === 'transfer')) {
        if (t.type !== tab) return false;
      }
      if (t.type !== tab) return false;
      if (month && monthKey(t.date) !== month) return false;
      if (accFilter && t.account_id !== accFilter) return false;
      if (catFilter && t.category !== catFilter) return false;
      if (ccFilter && t.cost_center_id !== ccFilter) return false;
      if (statusFilter && t.status !== statusFilter) return false;
      if (search && !t.desc.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    }).sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [transactions, tab, month, accFilter, catFilter, ccFilter, statusFilter, search]);

  const cats = tab === 'income' ? getCatsIncome(categories) : getCatsExpense(categories);

  function toggleSelect(id) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }
  function toggleSelectAll() {
    setSelected(selected.length === filtered.length ? [] : filtered.map((t) => t.id));
  }

  async function markPaid(tx) {
    await transactionsApi.pay(tx.id, todayStr());
    reload();
  }
  async function duplicate(tx) {
    await transactionsApi.duplicate(tx.id);
    reload();
  }
  async function remove(tx) {
    if (!window.confirm('Remover este lançamento?')) return;
    if (tx.recurrence_group_id) {
      const choice = window.prompt('Digite: 1 = só esta, 2 = todo o grupo de recorrência', '1');
      if (choice === '2') { await transactionsApi.removeGroup(tx.recurrence_group_id); reload(); return; }
    }
    await transactionsApi.remove(tx.id);
    reload();
  }

  async function applyBulk(action, value) {
    if (!selected.length) return;
    let changes = {};
    if (action === 'pay') {
      for (const id of selected) await transactionsApi.pay(id, todayStr());
    } else {
      if (action === 'status') changes = { status: value };
      if (action === 'category') changes = { category: value };
      if (action === 'account') changes = { account_id: value };
      if (Object.keys(changes).length) await transactionsApi.bulk(selected, changes);
    }
    setSelected([]); setBulkAction(null); reload();
  }
  async function bulkDelete() {
    if (!window.confirm(`Remover ${selected.length} lançamento(s)?`)) return;
    for (const id of selected) await transactionsApi.remove(id);
    setSelected([]); reload();
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <div onClick={() => setTab('expense')} style={{
          padding: '8px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 700,
          background: tab === 'expense' ? COLORS.red : '#fff', color: tab === 'expense' ? '#fff' : COLORS.red,
          border: `1px solid ${COLORS.red}`,
        }}>A Pagar</div>
        <div onClick={() => setTab('income')} style={{
          padding: '8px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 700,
          background: tab === 'income' ? COLORS.green : '#fff', color: tab === 'income' ? '#fff' : COLORS.green,
          border: `1px solid ${COLORS.green}`,
        }}>A Receber</div>
      </div>

      <div style={{ ...S.card, marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
        <Field label="Mês"><input style={S.input} type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></Field>
        <Field label="Conta">
          <select style={S.input} value={accFilter} onChange={(e) => setAccFilter(e.target.value)}>
            <option value="">Todas</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
        <Field label="Categoria">
          <select style={S.input} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="">Todas</option>
            {cats.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Centro de custo">
          <select style={S.input} value={ccFilter} onChange={(e) => setCcFilter(e.target.value)}>
            <option value="">Todos</option>
            {costCenters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select style={S.input} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </Field>
        <Field label="Buscar">
          <input style={S.input} placeholder="Descrição..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </Field>
      </div>

      {selected.length > 0 && (
        <div style={{ ...S.card, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <strong>{selected.length} selecionado(s)</strong>
          <button style={S.btnOutline} onClick={() => applyBulk('pay')}>Marcar pago</button>
          <select style={{ ...S.input, width: 160 }} onChange={(e) => e.target.value && applyBulk('status', e.target.value)} defaultValue="">
            <option value="" disabled>Alterar status</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <select style={{ ...S.input, width: 180 }} onChange={(e) => e.target.value && applyBulk('category', e.target.value)} defaultValue="">
            <option value="" disabled>Alterar categoria</option>
            {cats.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select>
          <select style={{ ...S.input, width: 160 }} onChange={(e) => e.target.value && applyBulk('account', e.target.value)} defaultValue="">
            <option value="" disabled>Alterar conta</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <button style={S.btnDanger} onClick={bulkDelete}>Excluir</button>
        </div>
      )}

      <div style={S.card}>
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}><input type="checkbox" checked={selected.length === filtered.length && filtered.length > 0} onChange={toggleSelectAll} /></th>
              <th style={S.th}>Data</th>
              <th style={S.th}>Descrição</th>
              <th style={S.th}>Categoria</th>
              <th style={S.th}>Contato</th>
              <th style={S.th}>Valor</th>
              <th style={S.th}>Status</th>
              <th style={S.th}>Pagamento</th>
              <th style={S.th}>Conta</th>
              <th style={S.th}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((t) => {
              const st = STATUS_LABELS[t.status] || STATUS_LABELS.pendente;
              const valColor = t.type === 'income' ? COLORS.green : t.type === 'transfer' ? COLORS.purple : COLORS.red;
              return (
                <tr key={t.id}>
                  <td style={S.td}><input type="checkbox" checked={selected.includes(t.id)} onChange={() => toggleSelect(t.id)} /></td>
                  <td style={S.td}>{fmtDate(t.date)}</td>
                  <td style={S.td}>{t.desc}{t.recurrence_total > 1 && <span style={{ color: COLORS.textMuted, fontSize: 11 }}> ({t.recurrence_index}/{t.recurrence_total})</span>}</td>
                  <td style={S.td}>{t.category}</td>
                  <td style={S.td}>{contactName(t.contact_id)}</td>
                  <td style={{ ...S.td, color: valColor, fontWeight: 700 }}>{t.type === 'transfer' ? '⇄ ' : ''}{fmtMoney(t.amount)}</td>
                  <td style={S.td}><span style={S.badge(st.bg, st.fg)}>{st.label}</span></td>
                  <td style={S.td}>{t.paid_at ? fmtDate(t.paid_at) : '-'}</td>
                  <td style={S.td}>{accName(t.account_id)}</td>
                  <td style={S.td}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <span title="Editar" style={{ cursor: 'pointer' }} onClick={() => openTxModal(t)}>✏️</span>
                      {t.status !== 'pago' && <span title="Marcar pago" style={{ cursor: 'pointer' }} onClick={() => markPaid(t)}>✅</span>}
                      <span title="Duplicar" style={{ cursor: 'pointer' }} onClick={() => duplicate(t)}>📄</span>
                      <span title="Excluir" style={{ cursor: 'pointer' }} onClick={() => remove(t)}>🗑️</span>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && <tr><td style={S.td} colSpan={10}>Nenhum lançamento encontrado</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   CONTAS BANCÁRIAS
   ════════════════════════════════════════════════════════════════════ */

function AccountFormModal({ initial, onClose, onSaved }) {
  const [name, setName] = useState(initial.name || '');
  const [bank, setBank] = useState(initial.bank || '');
  const [type, setType] = useState(initial.type || 'corrente');
  const [balance, setBalance] = useState(initial.balance != null ? String(initial.balance) : '0');
  const [color, setColor] = useState(initial.color || COLOR_PALETTE[0]);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = { name, bank, type, balance: parseFloat(balance || 0), color };
      if (initial.id) await accountsApi.update(initial.id, payload);
      else await accountsApi.create(payload);
      onSaved();
    } finally { setBusy(false); }
  }

  return (
    <Modal title={initial.id ? 'Editar Conta' : 'Nova Conta'} onClose={onClose} width={420}>
      <form onSubmit={submit}>
        <Field label="Nome *"><input style={S.input} value={name} onChange={(e) => setName(e.target.value)} required /></Field>
        <Field label="Banco"><input style={S.input} value={bank} onChange={(e) => setBank(e.target.value)} /></Field>
        <Field label="Tipo">
          <select style={S.input} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="corrente">Conta Corrente</option>
            <option value="poupanca">Poupança</option>
            <option value="carteira">Carteira</option>
            <option value="investimento">Investimento</option>
          </select>
        </Field>
        <Field label="Saldo inicial"><input style={S.input} type="number" step="0.01" value={balance} onChange={(e) => setBalance(e.target.value)} /></Field>
        <Field label="Cor"><ColorPicker value={color} onChange={setColor} /></Field>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
          <button type="button" style={S.btnOutline} onClick={onClose}>Cancelar</button>
          <button type="submit" style={S.btn} disabled={busy}>{busy ? 'Salvando...' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  );
}

function AccountsPage({ accounts, transactions, reload }) {
  const [modal, setModal] = useState(null);
  const [month, setMonth] = useState(monthKey(todayStr()));

  async function remove(a) {
    if (!window.confirm(`Remover a conta "${a.name}"?`)) return;
    await accountsApi.remove(a.id);
    reload();
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button style={S.btnOutline} onClick={() => setMonth(addMonths(month, -1))}>←</button>
          <strong>{monthLabel(month)}</strong>
          <button style={S.btnOutline} onClick={() => setMonth(addMonths(month, 1))}>→</button>
        </div>
        <button style={S.btn} onClick={() => setModal({})}>+ Nova Conta</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
        {accounts.map((a) => {
          const accTx = transactions.filter((t) => t.account_id === a.id && monthKey(t.date) === month);
          const inc = accTx.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
          const exp = accTx.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
          const pay = accTx.filter((t) => t.type === 'expense' && t.status !== 'pago' && t.status !== 'cancelado').reduce((s, t) => s + Number(t.amount), 0);
          return (
            <div key={a.id} style={{ ...S.card, borderTop: `4px solid ${a.color}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{a.name}</div>
                  <div style={{ fontSize: 12, color: COLORS.textMuted }}>{a.bank || '-'} · {a.type}</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <span style={{ cursor: 'pointer' }} onClick={() => setModal(a)}>✏️</span>
                  <span style={{ cursor: 'pointer' }} onClick={() => remove(a)}>🗑️</span>
                </div>
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, margin: '10px 0' }}>{fmtMoney(a.balance)}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, fontSize: 12 }}>
                <div><div style={{ color: COLORS.textMuted }}>Receitas</div><div style={{ color: COLORS.green, fontWeight: 700 }}>{fmtMoney(inc)}</div></div>
                <div><div style={{ color: COLORS.textMuted }}>Despesas</div><div style={{ color: COLORS.red, fontWeight: 700 }}>{fmtMoney(exp)}</div></div>
                <div><div style={{ color: COLORS.textMuted }}>A Pagar</div><div style={{ fontWeight: 700 }}>{fmtMoney(pay)}</div></div>
              </div>
            </div>
          );
        })}
        {accounts.length === 0 && <div style={{ color: COLORS.textMuted }}>Nenhuma conta cadastrada.</div>}
      </div>

      {modal !== null && <AccountFormModal initial={modal} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   IMPORTAÇÃO
   ════════════════════════════════════════════════════════════════════ */

const XLSX_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

const CATEGORY_KEYWORDS = [
  { kw: ['mercado', 'supermercado', 'ifood', 'restaurante', 'lanchonete', 'padaria'], cat: 'Alimentação' },
  { kw: ['uber', '99', 'posto', 'combustivel', 'estacionamento', 'pedagio'], cat: 'Transporte' },
  { kw: ['aluguel', 'condominio', 'energia', 'agua', 'gas'], cat: 'Moradia' },
  { kw: ['farmacia', 'drogaria', 'hospital', 'clinica', 'plano de saude'], cat: 'Saúde' },
  { kw: ['escola', 'faculdade', 'curso', 'udemy'], cat: 'Educação' },
  { kw: ['cinema', 'netflix', 'spotify', 'show', 'ingresso'], cat: 'Lazer' },
  { kw: ['loja', 'roupas', 'calcado'], cat: 'Vestuário' },
  { kw: ['assinatura', 'mensalidade'], cat: 'Assinaturas' },
  { kw: ['cartao', 'fatura'], cat: 'Cartão de Crédito' },
  { kw: ['salario', 'pagamento de salario'], cat: 'Salário' },
  { kw: ['pix recebido', 'transferencia recebida'], cat: 'Reembolso' },
];

function guessCategory(desc, defaultCat) {
  const lower = desc.toLowerCase();
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.kw.some((k) => lower.includes(k))) return entry.cat;
  }
  return defaultCat;
}

function normalizePdfText(text) {
  return text
    .replace(/(\d)\s*\/\s*(\d)/g, '$1/$2')
    .replace(/R\s*\$\s*/g, 'R$')
    .replace(/(\d)\s*,\s*(\d)/g, '$1,$2')
    .replace(/-\s*R\$/g, '-R$')
    .replace(/\s{2,}/g, ' ');
}

function parsePdfStatementText(rawText) {
  const text = normalizePdfText(rawText);
  const lineRegex = /(\d{2}\/\d{2}\/\d{4})\s*(?:às\s*\d{2}:\d{2}:\d{2})?\s*([^\d\n][^\n]*?)\s*(-?R\$\s?-?[\d.,]+)(?:\s*R\$\s?-?[\d.,]+)?/g;
  const rows = [];
  let match;
  while ((match = lineRegex.exec(text)) !== null) {
    const [, dateStr, desc, amountStr] = match;
    const [d, m, y] = dateStr.split('/');
    const isoDate = `${y}-${m}-${d}`;
    const negative = amountStr.trim().startsWith('-');
    const numeric = parseFloat(amountStr.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));
    if (Number.isNaN(numeric) || numeric === 0) continue;
    const type = negative || numeric < 0 ? 'expense' : 'income';
    const cleanDesc = desc.trim().replace(/\s{2,}/g, ' ');
    rows.push({
      date: isoDate,
      desc: cleanDesc,
      amount: Math.abs(numeric),
      type,
      category: guessCategory(cleanDesc, type === 'income' ? 'Outros' : 'Outros'),
      cost_center_id: '',
    });
  }
  return rows;
}

function detectBank(text) {
  const lower = text.toLowerCase();
  if (lower.includes('nubank')) return 'Nubank';
  if (lower.includes('itaú') || lower.includes('itau')) return 'Itaú';
  if (lower.includes('bradesco')) return 'Bradesco';
  if (lower.includes('banco do brasil')) return 'Banco do Brasil';
  if (lower.includes('santander')) return 'Santander';
  if (lower.includes('caixa')) return 'Caixa';
  if (lower.includes('inter')) return 'Inter';
  return 'Banco não identificado';
}

function ImportPreviewTable({ rows, setRows, categories }) {
  function updateRow(i, field, value) {
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)));
  }
  function toggleRow(i) {
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, _checked: !r._checked } : r)));
  }
  const allCats = [...getCatsExpense(categories), ...getCatsIncome(categories)];

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={S.table}>
        <thead>
          <tr>
            <th style={S.th}><input type="checkbox" checked={rows.every((r) => r._checked)} onChange={(e) => setRows((rs) => rs.map((r) => ({ ...r, _checked: e.target.checked })))} /></th>
            <th style={S.th}>Data</th>
            <th style={S.th}>Descrição</th>
            <th style={S.th}>Tipo</th>
            <th style={S.th}>Valor</th>
            <th style={S.th}>Categoria</th>
            <th style={S.th}>Centro de custo</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td style={S.td}><input type="checkbox" checked={!!r._checked} onChange={() => toggleRow(i)} /></td>
              <td style={S.td}><input style={{ ...S.input, width: 130 }} type="date" value={r.date} onChange={(e) => updateRow(i, 'date', e.target.value)} /></td>
              <td style={S.td}><input style={{ ...S.input, width: 200 }} value={r.desc} onChange={(e) => updateRow(i, 'desc', e.target.value)} /></td>
              <td style={S.td}>
                <select style={{ ...S.input, width: 100 }} value={r.type} onChange={(e) => updateRow(i, 'type', e.target.value)}>
                  <option value="expense">Despesa</option>
                  <option value="income">Receita</option>
                </select>
              </td>
              <td style={S.td}><input style={{ ...S.input, width: 100 }} type="number" step="0.01" value={r.amount} onChange={(e) => updateRow(i, 'amount', e.target.value)} /></td>
              <td style={S.td}>
                <select style={{ ...S.input, width: 150 }} value={r.category} onChange={(e) => updateRow(i, 'category', e.target.value)}>
                  {allCats.filter((c) => c.type === r.type).map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                </select>
              </td>
              <td style={S.td}><input style={{ ...S.input, width: 130 }} value={r.cost_center || ''} onChange={(e) => updateRow(i, 'cost_center', e.target.value)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ImportPage({ categories, reload }) {
  const [subTab, setSubTab] = useState('sheet'); // sheet | pdf
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [bankDetected, setBankDetected] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const fileInputRef = useRef(null);

  async function handleSheetFile(file) {
    setError(''); setResult(null);
    try {
      await loadScript(XLSX_CDN);
      const buf = await file.arrayBuffer();
      const wb = window.XLSX.read(buf, { type: 'array', cellDates: true });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const json = window.XLSX.utils.sheet_to_json(sheet, { defval: '' });
      const parsed = json.map((row) => {
        const dateRaw = row.data || row.Data || row.date || row.Date || '';
        let date = todayStr();
        if (dateRaw instanceof Date) date = dateRaw.toISOString().slice(0, 10);
        else if (typeof dateRaw === 'string' && dateRaw.includes('/')) {
          const [d, m, y] = dateRaw.split('/');
          date = `${y}-${m}-${d}`;
        } else if (typeof dateRaw === 'string' && dateRaw) date = dateRaw.slice(0, 10);

        const amount = parseFloat(String(row.valor || row.Valor || row.amount || row.Amount || 0).replace(',', '.'));
        const desc = row.descricao || row.Descrição || row.desc || row.Descricao || '';
        const category = row.categoria || row.Categoria || row.category || guessCategory(desc, amount >= 0 ? 'Outros' : 'Outros');
        const cost_center = row.centro_custo || row['Centro de Custo'] || '';
        return {
          date, desc: String(desc), amount: Math.abs(amount),
          type: amount < 0 ? 'expense' : 'income',
          category: String(category), cost_center, _checked: true,
        };
      }).filter((r) => r.desc);
      setRows(parsed);
    } catch (err) {
      console.error(err);
      setError('Erro ao processar planilha: ' + err.message);
    }
  }

  async function handlePdfFile(file) {
    setError(''); setResult(null);
    try {
      await loadScript(PDFJS_CDN);
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
      const buf = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        fullText += content.items.map((it) => it.str).join(' ') + '\n';
      }
      setBankDetected(detectBank(fullText));
      const parsedRows = parsePdfStatementText(fullText).map((r) => ({ ...r, _checked: true }));
      setRows(parsedRows);
      if (!parsedRows.length) setError('Nenhuma transação foi reconhecida neste PDF.');
    } catch (err) {
      console.error(err);
      setError('Erro ao processar PDF: ' + err.message);
    }
  }

  function onDrop(e) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file) return;
    if (subTab === 'sheet') handleSheetFile(file); else handlePdfFile(file);
  }

  async function doImport() {
    setBusy(true); setError('');
    try {
      const checked = rows.filter((r) => r._checked);
      const batchId = uid().replace(/[^a-z0-9]/g, '').padEnd(32, '0').slice(0, 32);
      const payload = checked.map((r) => ({
        desc: r.desc, amount: parseFloat(r.amount), type: r.type, category: r.category,
        date: r.date, status: 'pendente', source: 'import',
      }));
      const res = await transactionsApi.import(payload, crypto.randomUUID ? crypto.randomUUID() : batchId);
      setResult(res);
      setRows([]);
      reload();
    } catch (err) {
      setError(err.message || 'Erro ao importar');
    } finally { setBusy(false); }
  }

  async function undoImport() {
    if (!result || !result.batchId) return;
    await transactionsApi.removeBatch(result.batchId);
    setResult(null);
    reload();
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <div onClick={() => { setSubTab('sheet'); setRows([]); setResult(null); setError(''); }} style={{
          padding: '8px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 700,
          background: subTab === 'sheet' ? COLORS.primary : '#fff', color: subTab === 'sheet' ? '#fff' : COLORS.primary,
          border: `1px solid ${COLORS.primary}`,
        }}>Planilha / CSV</div>
        <div onClick={() => { setSubTab('pdf'); setRows([]); setResult(null); setError(''); }} style={{
          padding: '8px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 700,
          background: subTab === 'pdf' ? COLORS.primary : '#fff', color: subTab === 'pdf' ? '#fff' : COLORS.primary,
          border: `1px solid ${COLORS.primary}`,
        }}>Fatura PDF</div>
      </div>

      {error && <div style={authStyles.error}>{error}</div>}

      {result ? (
        <div style={S.card}>
          <h4>Importação concluída</h4>
          <p>{result.created.length} transações importadas com sucesso.</p>
          <button style={S.btnDanger} onClick={undoImport}>Desfazer importação</button>
        </div>
      ) : (
        <>
          <div
            onDrop={onDrop} onDragOver={(e) => e.preventDefault()}
            onClick={() => fileInputRef.current?.click()}
            style={{
              ...S.card, border: `2px dashed ${COLORS.primary}`, textAlign: 'center', padding: 40,
              cursor: 'pointer', marginBottom: 16, color: COLORS.textMuted,
            }}
          >
            Arraste o arquivo aqui ou clique para selecionar {subTab === 'sheet' ? '(.xlsx, .csv)' : '(.pdf)'}
            <input
              ref={fileInputRef} type="file" style={{ display: 'none' }}
              accept={subTab === 'sheet' ? '.xlsx,.xls,.csv' : '.pdf'}
              onChange={(e) => { const f = e.target.files[0]; if (f) (subTab === 'sheet' ? handleSheetFile(f) : handlePdfFile(f)); }}
            />
          </div>

          {bankDetected && subTab === 'pdf' && <div style={{ marginBottom: 12, fontSize: 13 }}>Banco detectado: <strong>{bankDetected}</strong></div>}

          {rows.length > 0 && (
            <div style={S.card}>
              <ImportPreviewTable rows={rows} setRows={setRows} categories={categories} />
              <div style={{ marginTop: 16, textAlign: 'right' }}>
                <button style={S.btn} disabled={busy} onClick={doImport}>
                  {busy ? 'Importando...' : `Importar ${rows.filter((r) => r._checked).length} transações`}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   RELATÓRIOS / FLUXO DE CAIXA
   ════════════════════════════════════════════════════════════════════ */

function buildMonthlySeries(transactions, count = 12) {
  const cur = monthKey(todayStr());
  const months = [];
  for (let i = count - 1; i >= 0; i--) months.push(addMonths(cur, -i));
  return months.map((m) => {
    const s = monthStats(transactions, m);
    const pct = s.income ? (s.balance / s.income) * 100 : 0;
    return { month: m, label: monthLabel(m), income: s.income, expense: s.expense, balance: s.balance, pct };
  });
}

function ReportsPage({ transactions }) {
  const series = useMemo(() => buildMonthlySeries(transactions, 12), [transactions]);

  return (
    <div>
      <div style={{ ...S.card, marginBottom: 20 }}>
        <h4 style={{ marginTop: 0 }}>Saldo mensal</h4>
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={series}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="label" fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip formatter={(v) => fmtMoney(v)} />
            <Area type="monotone" dataKey="balance" name="Saldo" stroke={COLORS.primary} fill={COLORS.primary} fillOpacity={.25} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div style={S.card}>
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}>Mês</th><th style={S.th}>Receitas</th><th style={S.th}>Despesas</th>
              <th style={S.th}>Saldo</th><th style={S.th}>% Resultado</th>
            </tr>
          </thead>
          <tbody>
            {series.map((s) => (
              <tr key={s.month}>
                <td style={S.td}>{s.label}</td>
                <td style={{ ...S.td, color: COLORS.green }}>{fmtMoney(s.income)}</td>
                <td style={{ ...S.td, color: COLORS.red }}>{fmtMoney(s.expense)}</td>
                <td style={{ ...S.td, fontWeight: 700, color: s.balance >= 0 ? COLORS.green : COLORS.red }}>{fmtMoney(s.balance)}</td>
                <td style={S.td}>{s.pct.toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CashFlowPage({ transactions }) {
  return <ReportsPage transactions={transactions} />;
}

/* ════════════════════════════════════════════════════════════════════
   CATEGORIAS
   ════════════════════════════════════════════════════════════════════ */

function CategoryFormModal({ type, existing, onClose, onSaved }) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🏷️');
  const [color, setColor] = useState(COLOR_PALETTE[0]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    const dup = existing.some((c) => c.type === type && c.name.toLowerCase() === name.trim().toLowerCase());
    if (dup) { setError('Já existe uma categoria com esse nome neste tipo'); return; }
    setBusy(true);
    try {
      await categoriesApi.create({ name: name.trim(), type, icon, color });
      onSaved();
    } catch (err) {
      setError(err.message || 'Erro ao salvar');
    } finally { setBusy(false); }
  }

  return (
    <Modal title={`Nova categoria de ${type === 'expense' ? 'despesa' : 'receita'}`} onClose={onClose} width={420}>
      <form onSubmit={submit}>
        {error && <div style={authStyles.error}>{error}</div>}
        <Field label="Nome *"><input style={S.input} value={name} onChange={(e) => setName(e.target.value)} required /></Field>
        <Field label="Ícone"><IconPicker value={icon} onChange={setIcon} /></Field>
        <Field label="Cor"><ColorPicker value={color} onChange={setColor} /></Field>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
          <button type="button" style={S.btnOutline} onClick={onClose}>Cancelar</button>
          <button type="submit" style={S.btn} disabled={busy}>{busy ? 'Salvando...' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  );
}

function CategoriesPage({ categories, reload }) {
  const [tab, setTab] = useState('expense');
  const [modal, setModal] = useState(false);
  const list = tab === 'expense' ? getCatsExpense(categories) : getCatsIncome(categories);

  async function remove(c) {
    if (!window.confirm(`Remover a categoria "${c.name}"?`)) return;
    await categoriesApi.remove(c.id);
    reload();
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <div onClick={() => setTab('expense')} style={{
            padding: '8px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 700,
            background: tab === 'expense' ? COLORS.red : '#fff', color: tab === 'expense' ? '#fff' : COLORS.red, border: `1px solid ${COLORS.red}`,
          }}>Despesas</div>
          <div onClick={() => setTab('income')} style={{
            padding: '8px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 700,
            background: tab === 'income' ? COLORS.green : '#fff', color: tab === 'income' ? '#fff' : COLORS.green, border: `1px solid ${COLORS.green}`,
          }}>Receitas</div>
        </div>
        <button style={S.btn} onClick={() => setModal(true)}>+ Nova Categoria</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
        {list.map((c) => (
          <div key={c.id} style={{ ...S.card, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 22 }}>{c.icon}</span>
              <div>
                <div style={{ fontWeight: 600 }}>{c.name}</div>
                {c.default && <span style={S.badge('#e9ecef', '#495057')}>PADRÃO</span>}
              </div>
            </div>
            {!c.default && <span style={{ cursor: 'pointer' }} onClick={() => remove(c)}>🗑️</span>}
          </div>
        ))}
      </div>

      {modal && <CategoryFormModal type={tab} existing={categories} onClose={() => setModal(false)} onSaved={() => { setModal(false); reload(); }} />}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   CENTROS DE CUSTO
   ════════════════════════════════════════════════════════════════════ */

function CostCenterFormModal({ initial, onClose, onSaved }) {
  const [name, setName] = useState(initial.name || '');
  const [icon, setIcon] = useState(initial.icon || '🏷️');
  const [color, setColor] = useState(initial.color || COLOR_PALETTE[0]);
  const [active, setActive] = useState(initial.active != null ? initial.active : true);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = { name, icon, color, active };
      if (initial.id) await costCentersApi.update(initial.id, payload);
      else await costCentersApi.create(payload);
      onSaved();
    } finally { setBusy(false); }
  }

  return (
    <Modal title={initial.id ? 'Editar Centro de Custo' : 'Novo Centro de Custo'} onClose={onClose} width={420}>
      <form onSubmit={submit}>
        <Field label="Nome *"><input style={S.input} value={name} onChange={(e) => setName(e.target.value)} required /></Field>
        <Field label="Ícone"><IconPicker value={icon} onChange={setIcon} /></Field>
        <Field label="Cor"><ColorPicker value={color} onChange={setColor} /></Field>
        <Field label="Status">
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Ativo
          </label>
        </Field>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
          <button type="button" style={S.btnOutline} onClick={onClose}>Cancelar</button>
          <button type="submit" style={S.btn} disabled={busy}>{busy ? 'Salvando...' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  );
}

function CostCentersPage({ costCenters, transactions, reload }) {
  const [modal, setModal] = useState(null);

  const chartData = useMemo(() => costCenters.map((c) => ({
    name: c.name,
    total: transactions.filter((t) => t.cost_center_id === c.id && t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0),
  })), [costCenters, transactions]);

  async function remove(c) {
    if (!window.confirm(`Remover o centro de custo "${c.name}"?`)) return;
    await costCentersApi.remove(c.id);
    reload();
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <button style={S.btn} onClick={() => setModal({})}>+ Novo Centro de Custo</button>
      </div>

      <div style={{ ...S.card, marginBottom: 20 }}>
        <h4 style={{ marginTop: 0 }}>Despesas por centro de custo</h4>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip formatter={(v) => fmtMoney(v)} />
            <Bar dataKey="total" fill={COLORS.primary} name="Despesas" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
        {costCenters.map((c) => (
          <div key={c.id} style={{ ...S.card, display: 'flex', alignItems: 'center', justifyContent: 'space-between', opacity: c.active ? 1 : .5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 22 }}>{c.icon}</span>
              <div>
                <div style={{ fontWeight: 600 }}>{c.name}</div>
                <div style={{ fontSize: 11, color: COLORS.textMuted }}>{c.active ? 'Ativo' : 'Inativo'}</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <span style={{ cursor: 'pointer' }} onClick={() => setModal(c)}>✏️</span>
              <span style={{ cursor: 'pointer' }} onClick={() => remove(c)}>🗑️</span>
            </div>
          </div>
        ))}
        {costCenters.length === 0 && <div style={{ color: COLORS.textMuted }}>Nenhum centro de custo cadastrado.</div>}
      </div>

      {modal !== null && <CostCenterFormModal initial={modal} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   CONTATOS
   ════════════════════════════════════════════════════════════════════ */

const CONTACT_TYPES = [
  { v: 'cliente', label: 'Cliente' },
  { v: 'fornecedor', label: 'Fornecedor' },
  { v: 'funcionario', label: 'Funcionário' },
  { v: 'outro', label: 'Outro' },
];

function ContactFormModal({ initial, onClose, onSaved }) {
  const [name, setName] = useState(initial.name || '');
  const [type, setType] = useState(initial.type || 'outro');
  const [email, setEmail] = useState(initial.email || '');
  const [phone, setPhone] = useState(initial.phone || '');
  const [notes, setNotes] = useState(initial.notes || '');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = { name, type, email, phone, notes };
      if (initial.id) await contactsApi.update(initial.id, payload);
      else await contactsApi.create(payload);
      onSaved();
    } finally { setBusy(false); }
  }

  return (
    <Modal title={initial.id ? 'Editar Contato' : 'Novo Contato'} onClose={onClose} width={420}>
      <form onSubmit={submit}>
        <Field label="Nome *"><input style={S.input} value={name} onChange={(e) => setName(e.target.value)} required /></Field>
        <Field label="Tipo">
          <select style={S.input} value={type} onChange={(e) => setType(e.target.value)}>
            {CONTACT_TYPES.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}
          </select>
        </Field>
        <Field label="Email"><input style={S.input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Telefone"><input style={S.input} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        <Field label="Observações"><textarea style={{ ...S.input, minHeight: 60 }} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
          <button type="button" style={S.btnOutline} onClick={onClose}>Cancelar</button>
          <button type="submit" style={S.btn} disabled={busy}>{busy ? 'Salvando...' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  );
}

function ContactsPage({ contacts, transactions, reload }) {
  const [modal, setModal] = useState(null);

  async function remove(c) {
    if (!window.confirm(`Remover o contato "${c.name}"?`)) return;
    await contactsApi.remove(c.id);
    reload();
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <button style={S.btn} onClick={() => setModal({})}>+ Novo Contato</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 14 }}>
        {contacts.map((c) => {
          const tx = transactions.filter((t) => t.contact_id === c.id);
          const inc = tx.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
          const exp = tx.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
          const saldo = inc - exp;
          return (
            <div key={c.id} style={S.card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{c.name}</div>
                  <div style={{ fontSize: 11, color: COLORS.textMuted }}>{CONTACT_TYPES.find((t) => t.v === c.type)?.label}</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <span style={{ cursor: 'pointer' }} onClick={() => setModal(c)}>✏️</span>
                  <span style={{ cursor: 'pointer' }} onClick={() => remove(c)}>🗑️</span>
                </div>
              </div>
              <div style={{ fontSize: 12, color: COLORS.textMuted, margin: '8px 0' }}>{c.email}{c.email && c.phone ? ' · ' : ''}{c.phone}</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: saldo >= 0 ? COLORS.green : COLORS.red }}>{fmtMoney(saldo)}</div>
            </div>
          );
        })}
        {contacts.length === 0 && <div style={{ color: COLORS.textMuted }}>Nenhum contato cadastrado.</div>}
      </div>

      {modal !== null && <ContactFormModal initial={modal} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════
   ADMINISTRAÇÃO (super admin)
   ════════════════════════════════════════════════════════════════════ */

function AdminPage({ user }) {
  const [company, setCompany] = useState(null);
  const [users, setUsers] = useState([]);
  const [newName, setNewName] = useState('');
  const [modal, setModal] = useState(null); // null | {} | user object
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [c, u] = await Promise.all([adminApi.getCompany(), adminApi.listUsers()]);
        setCompany(c); setNewName(c.nome || c.name || ''); setUsers(u);
      } catch (err) { console.error(err); }
      finally { setLoading(false); }
    })();
  }, []);

  async function renameCompany(e) {
    e.preventDefault();
    try {
      await adminApi.updateCompany(newName);
      setMsg('Empresa renomeada com sucesso!');
    } catch (err) { setMsg('Erro: ' + err.message); }
  }

  async function removeUser(u) {
    if ((u.email || '').toLowerCase() === (user.email || '').toLowerCase()) {
      alert('Não é possível remover seu próprio usuário.'); return;
    }
    if (!window.confirm(`Remover o usuário "${u.nome || u.name}"?`)) return;
    await adminApi.removeUser(u.id);
    setUsers((us) => us.filter((x) => x.id !== u.id));
  }

  if (loading) return <div style={{ color: COLORS.textMuted }}>Carregando...</div>;

  return (
    <div>
      <div style={{ ...S.card, marginBottom: 20 }}>
        <h4 style={{ marginTop: 0 }}>Renomear empresa</h4>
        {msg && <div style={{ ...authStyles.error, color: COLORS.green, background: '#d3f9d8', marginBottom: 12 }}>{msg}</div>}
        <form onSubmit={renameCompany} style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <label style={S.label}>Nome da empresa</label>
            <input style={S.input} value={newName} onChange={(e) => setNewName(e.target.value)} required />
          </div>
          <button type="submit" style={S.btn}>Salvar</button>
        </form>
      </div>

      <div style={S.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h4 style={{ margin: 0 }}>Usuários da empresa</h4>
          <button style={S.btn} onClick={() => setModal({})}>+ Novo Usuário</button>
        </div>
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}>Nome</th><th style={S.th}>Email</th><th style={S.th}>Tipo</th><th style={S.th}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td style={S.td}>{u.nome || u.name}</td>
                <td style={S.td}>{u.email}</td>
                <td style={S.td}>{u.tipo || u.role}</td>
                <td style={S.td}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <span style={{ cursor: 'pointer' }} onClick={() => setModal(u)}>✏️</span>
                    <span style={{ cursor: 'pointer' }} onClick={() => removeUser(u)}>🗑️</span>
                  </div>
                </td>
              </tr>
            ))}
            {users.length === 0 && <tr><td style={S.td} colSpan={4}>Nenhum usuário</td></tr>}
          </tbody>
        </table>
      </div>

      {modal !== null && (
        <AdminUserModal
          initial={modal}
          onClose={() => setModal(null)}
          onSaved={async () => {
            setModal(null);
            const u = await adminApi.listUsers();
            setUsers(u);
          }}
        />
      )}
    </div>
  );
}

function AdminUserModal({ initial, onClose, onSaved }) {
  const [name, setName] = useState(initial.nome || initial.name || '');
  const [email, setEmail] = useState(initial.email || '');
  const [tipo, setTipo] = useState(initial.tipo || initial.role || 'usuario');
  const [senha, setSenha] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const payload = { nome: name, email, tipo, ...(senha ? { senha } : {}) };
      if (initial.id) await adminApi.updateUser(initial.id, payload);
      else await adminApi.createUser({ ...payload, senha: senha || undefined });
      onSaved();
    } catch (err) {
      setError(err.message || 'Erro');
    } finally { setBusy(false); }
  }

  return (
    <Modal title={initial.id ? 'Editar Usuário' : 'Novo Usuário'} onClose={onClose} width={420}>
      <form onSubmit={submit}>
        {error && <div style={authStyles.error}>{error}</div>}
        <Field label="Nome *"><input style={S.input} value={name} onChange={(e) => setName(e.target.value)} required /></Field>
        <Field label="Email *"><input style={S.input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
        <Field label="Tipo">
          <select style={S.input} value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="usuario">Usuário</option>
            <option value="admin">Admin</option>
          </select>
        </Field>
        <Field label={initial.id ? 'Nova senha (deixe em branco para não alterar)' : 'Senha *'}>
          <input style={S.input} type="password" value={senha} onChange={(e) => setSenha(e.target.value)} minLength={initial.id ? 0 : 6} required={!initial.id} />
        </Field>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
          <button type="button" style={S.btnOutline} onClick={onClose}>Cancelar</button>
          <button type="submit" style={S.btn} disabled={busy}>{busy ? 'Salvando...' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  );
}

