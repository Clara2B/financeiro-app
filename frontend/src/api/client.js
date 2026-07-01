const API_URL = import.meta.env.VITE_API_URL || '/api';

function getEmpresaToken() {
  return localStorage.getItem('empresaToken');
}

function getUserToken() {
  return localStorage.getItem('userToken');
}

export function setEmpresaToken(token) {
  localStorage.setItem('empresaToken', token);
}

export function setUserToken(token) {
  localStorage.setItem('userToken', token);
}

export function logout() {
  localStorage.removeItem('empresaToken');
  localStorage.removeItem('userToken');
  localStorage.removeItem('userInfo');
}

async function request(path, options = {}, useEmpresaToken = false) {
  const token = useEmpresaToken ? getEmpresaToken() : getUserToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

const get = (path) => request(path);
const post = (path, body) => request(path, { method: 'POST', body });
const put = (path, body) => request(path, { method: 'PUT', body });
const patch = (path, body) => request(path, { method: 'PATCH', body });
const del = (path) => request(path, { method: 'DELETE' });

// ── Auth ────────────────────────────────────────────────────────────────────
export const authApi = {
  loginEmpresa: (nome, senha) =>
    request('/auth/empresa', { method: 'POST', body: { nome, senha } }, false),
  loginUsuario: (email, senha) =>
    request('/auth/usuario', { method: 'POST', body: { email, senha } }, true),
  registrar: (empresaNome, nome, email, senha) =>
    post('/auth/registrar', { empresaNome, nome, email, senha }),
  me: () => get('/auth/me'),
  changePassword: (senhaAtual, novaSenha) =>
    post('/auth/change-password', { senhaAtual, novaSenha }),
};

// ── Accounts ───────────────────────────────────────────────────────────────
export const accountsApi = {
  list: () => get('/accounts'),
  create: (data) => post('/accounts', data),
  update: (id, data) => put(`/accounts/${id}`, data),
  remove: (id) => del(`/accounts/${id}`),
};

// ── Contacts ──────────────────────────────────────────────────────────────
export const contactsApi = {
  list: () => get('/contacts'),
  create: (data) => post('/contacts', data),
  update: (id, data) => put(`/contacts/${id}`, data),
  remove: (id) => del(`/contacts/${id}`),
};

// ── Cost Centers ──────────────────────────────────────────────────────────
export const costCentersApi = {
  list: () => get('/cost-centers'),
  create: (data) => post('/cost-centers', data),
  update: (id, data) => put(`/cost-centers/${id}`, data),
  remove: (id) => del(`/cost-centers/${id}`),
};

// ── Categories ────────────────────────────────────────────────────────────
export const categoriesApi = {
  list: () => get('/categories'),
  create: (data) => post('/categories', data),
  update: (id, data) => put(`/categories/${id}`, data),
  remove: (id) => del(`/categories/${id}`),
};

// ── Transactions ──────────────────────────────────────────────────────────
export const transactionsApi = {
  list: () => get('/transactions'),
  create: (data) => post('/transactions', data),
  update: (id, data) => put(`/transactions/${id}`, data),
  pay: (id, paid_at) => patch(`/transactions/${id}/pay`, { paid_at }),
  duplicate: (id) => post(`/transactions/${id}/duplicate`, {}),
  bulk: (ids, changes) => patch('/transactions/bulk', { ids, changes }),
  remove: (id) => del(`/transactions/${id}`),
  removeBatch: (batchId) => del(`/transactions/batch/${batchId}`),
  removeGroup: (groupId) => del(`/transactions/group/${groupId}`),
  updateGroupFrom: (groupId, txId, data) => patch(`/transactions/group/${groupId}/from/${txId}`, data),
  updateGroupAll: (groupId, data) => patch(`/transactions/group/${groupId}/all`, data),
  import: (rows, batchId) => post('/transactions/import', { rows, batchId }),
};

// ── Admin ─────────────────────────────────────────────────────────────────
export const adminApi = {
  getCompany: () => get('/admin/company'),
  updateCompany: (nome) => patch('/admin/company', { nome }),
  listUsers: () => get('/admin/users'),
  createUser: (data) => post('/admin/users', data),
  updateUser: (id, data) => patch(`/admin/users/${id}`, data),
  removeUser: (id) => del(`/admin/users/${id}`),
};

// ── Notifications ─────────────────────────────────────────────────────────
export const notificationsApi = {
  vapidKey: () => get('/notifications/vapid-public-key'),
  subscribe: (sub) => post('/notifications/subscribe', sub),
  unsubscribe: (endpoint) => post('/notifications/unsubscribe', { endpoint }),
};
