const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db/pool');
const {
  signEmpresaToken,
  signUsuarioToken,
  requireEmpresaToken,
  requireAuth,
} = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/empresa
router.post('/empresa', async (req, res) => {
  try {
    const { nome, senha } = req.body;
    if (!nome || !senha) return res.status(400).json({ error: 'Nome e senha são obrigatórios' });

    const { rows } = await pool.query('SELECT * FROM empresas WHERE nome = $1', [nome]);
    const empresa = rows[0];
    if (!empresa) return res.status(401).json({ error: 'Empresa ou senha inválida' });

    const ok = await bcrypt.compare(senha, empresa.senha_hash);
    if (!ok) return res.status(401).json({ error: 'Empresa ou senha inválida' });

    const token = signEmpresaToken({ empresaId: empresa.id, nome: empresa.nome });
    res.json({ token, empresa: { id: empresa.id, nome: empresa.nome } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao autenticar empresa' });
  }
});

// POST /api/auth/usuario
router.post('/usuario', requireEmpresaToken, async (req, res) => {
  try {
    const { email, senha } = req.body;
    if (!email || !senha) return res.status(400).json({ error: 'Email e senha são obrigatórios' });
    const empresaId = req.empresa.empresaId;

    const { rows } = await pool.query(
      'SELECT * FROM usuarios WHERE empresa_id = $1 AND email = $2',
      [empresaId, email.toLowerCase()]
    );
    const usuario = rows[0];
    if (!usuario) return res.status(401).json({ error: 'Email ou senha inválida' });

    const ok = await bcrypt.compare(senha, usuario.senha_hash);
    if (!ok) return res.status(401).json({ error: 'Email ou senha inválida' });

    const { rows: orgRows } = await pool.query(
      'SELECT u.id as user_id, u.organization_id FROM users u JOIN usuarios us ON us.email = u.email WHERE us.id = $1 LIMIT 1',
      [usuario.id]
    );
    let organizationId = orgRows[0] && orgRows[0].organization_id;
    let userId = orgRows[0] && orgRows[0].user_id;

    if (!organizationId) {
      // fallback: find by org name match if mirror missing
      const { rows: orgByName } = await pool.query(
        'SELECT id FROM organizations WHERE name = (SELECT nome FROM empresas WHERE id = $1)',
        [empresaId]
      );
      organizationId = orgByName[0] && orgByName[0].id;
    }

    const token = signUsuarioToken({
      id: userId || usuario.id,
      organizationId,
      empresaId,
      role: usuario.tipo === 'admin' ? 'admin' : 'member',
      email: usuario.email,
      name: usuario.nome,
    });

    res.json({
      token,
      user: {
        id: userId || usuario.id,
        organizationId,
        name: usuario.nome,
        email: usuario.email,
        role: usuario.tipo,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao autenticar usuário' });
  }
});

// POST /api/auth/registrar
router.post('/registrar', async (req, res) => {
  const client = await pool.connect();
  try {
    const { empresaNome, nome, email, senha } = req.body;
    if (!empresaNome || !nome || !email || !senha) {
      return res.status(400).json({ error: 'Todos os campos são obrigatórios' });
    }

    await client.query('BEGIN');

    const senhaHash = await bcrypt.hash(senha, 10);

    const { rows: empresaExist } = await client.query('SELECT id FROM empresas WHERE nome = $1', [empresaNome]);
    if (empresaExist.length) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Já existe uma empresa com esse nome' });
    }

    const { rows: empresaRows } = await client.query(
      'INSERT INTO empresas (nome, senha_hash) VALUES ($1, $2) RETURNING id, nome',
      [empresaNome, senhaHash]
    );
    const empresa = empresaRows[0];

    const { rows: orgRows } = await client.query(
      'INSERT INTO organizations (name) VALUES ($1) RETURNING id, name',
      [empresaNome]
    );
    const org = orgRows[0];

    const { rows: usuarioRows } = await client.query(
      `INSERT INTO usuarios (empresa_id, nome, email, senha_hash, tipo)
       VALUES ($1, $2, $3, $4, 'admin') RETURNING id, nome, email`,
      [empresa.id, nome, email.toLowerCase(), senhaHash]
    );
    const usuario = usuarioRows[0];

    await client.query(
      `INSERT INTO users (organization_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, 'admin')
       ON CONFLICT (organization_id, email) DO NOTHING`,
      [org.id, nome, email.toLowerCase(), senhaHash]
    );

    await client.query(
      'INSERT INTO configuracoes (empresa_id) VALUES ($1) ON CONFLICT DO NOTHING',
      [empresa.id]
    );

    await client.query('COMMIT');

    res.status(201).json({
      empresa: { id: empresa.id, nome: empresa.nome },
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro ao registrar empresa' });
  } finally {
    client.release();
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: req.user });
});

// POST /api/auth/change-password
router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const { senhaAtual, novaSenha } = req.body;
    if (!senhaAtual || !novaSenha) return res.status(400).json({ error: 'Campos obrigatórios' });

    const { rows } = await pool.query('SELECT * FROM usuarios WHERE id = $1', [req.user.id]);
    let usuario = rows[0];

    // user.id is mirrored users table id; resolve usuarios row by email+empresaId
    if (!usuario) {
      const { rows: byEmail } = await pool.query(
        'SELECT * FROM usuarios WHERE empresa_id = $1 AND email = $2',
        [req.user.empresaId, req.user.email]
      );
      usuario = byEmail[0];
    }
    if (!usuario) return res.status(404).json({ error: 'Usuário não encontrado' });

    const ok = await bcrypt.compare(senhaAtual, usuario.senha_hash);
    if (!ok) return res.status(401).json({ error: 'Senha atual incorreta' });

    const novaHash = await bcrypt.hash(novaSenha, 10);
    await pool.query('UPDATE usuarios SET senha_hash = $1 WHERE id = $2', [novaHash, usuario.id]);
    await pool.query('UPDATE users SET password_hash = $1 WHERE organization_id = $2 AND email = $3', [
      novaHash,
      req.user.organizationId,
      req.user.email,
    ]);

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao alterar senha' });
  }
});

module.exports = router;
