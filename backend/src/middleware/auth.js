const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const SUPER_ADMIN_EMAIL = (process.env.SUPER_ADMIN_EMAIL || 'admin@example.com').toLowerCase();

function signEmpresaToken(payload) {
  return jwt.sign({ ...payload, etapa: 'empresa' }, JWT_SECRET, { expiresIn: '15m' });
}

function signUsuarioToken(payload) {
  return jwt.sign({ ...payload, etapa: 'usuario' }, JWT_SECRET, { expiresIn: '7d' });
}

function requireEmpresaToken(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Token ausente' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.etapa !== 'empresa') return res.status(401).json({ error: 'Token inválido para esta etapa' });
    req.empresa = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido ou expirado' });
  }
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Token ausente' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.etapa !== 'usuario') return res.status(401).json({ error: 'Token inválido para esta etapa' });
    req.user = {
      id: decoded.id,
      organizationId: decoded.organizationId,
      empresaId: decoded.empresaId,
      role: decoded.role,
      email: decoded.email,
      name: decoded.name,
    };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido ou expirado' });
  }
}

function requireSuperAdmin(req, res, next) {
  if (!req.user || (req.user.email || '').toLowerCase() !== SUPER_ADMIN_EMAIL) {
    return res.status(403).json({ error: 'Acesso restrito ao administrador' });
  }
  next();
}

module.exports = {
  JWT_SECRET,
  SUPER_ADMIN_EMAIL,
  signEmpresaToken,
  signUsuarioToken,
  requireEmpresaToken,
  requireAuth,
  requireSuperAdmin,
};
