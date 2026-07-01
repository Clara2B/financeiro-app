const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db/pool');
const { requireAuth, requireSuperAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth, requireSuperAdmin);

// GET /api/admin/company
router.get('/company', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT id, nome, criado_em FROM empresas WHERE id = $1', [req.user.empresaId]);
    res.json(rows[0] || {});
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao buscar empresa' });
  }
});

// PATCH /api/admin/company
router.patch('/company', async (req, res) => {
  const client = await pool.connect();
  try {
    const { nome } = req.body;
    if (!nome) return res.status(400).json({ error: 'Nome é obrigatório' });
    await client.query('BEGIN');
    await client.query('UPDATE empresas SET nome = $1 WHERE id = $2', [nome, req.user.empresaId]);
    await client.query('UPDATE organizations SET name = $1 WHERE id = $2', [nome, req.user.organizationId]);
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro ao renomear empresa' });
  } finally {
    client.release();
  }
});

// GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, nome, email, tipo, criado_em FROM usuarios WHERE empresa_id = $1 ORDER BY criado_em',
      [req.user.empresaId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao listar usuários' });
  }
});

// POST /api/admin/users
router.post('/users', async (req, res) => {
  const client = await pool.connect();
  try {
    const { nome, email, senha, tipo = 'usuario' } = req.body;
    if (!nome || !email || !senha) return res.status(400).json({ error: 'nome, email e senha são obrigatórios' });
    const hash = await bcrypt.hash(senha, 10);
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO usuarios (empresa_id, nome, email, senha_hash, tipo)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, nome, email, tipo`,
      [req.user.empresaId, nome, email.toLowerCase(), hash, tipo]
    );
    await client.query(
      `INSERT INTO users (organization_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (organization_id, email) DO NOTHING`,
      [req.user.organizationId, nome, email.toLowerCase(), hash, tipo === 'admin' ? 'admin' : 'member']
    );
    await client.query('COMMIT');
    res.status(201).json(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    if (err.constraint && err.constraint.includes('email')) {
      return res.status(409).json({ error: 'Email já cadastrado nesta empresa' });
    }
    res.status(500).json({ error: 'Erro ao criar usuário' });
  } finally {
    client.release();
  }
});

// PATCH /api/admin/users/:id
router.patch('/users/:id', async (req, res) => {
  const client = await pool.connect();
  try {
    const { nome, email, senha, tipo } = req.body;
    const updates = [];
    const values = [];

    if (nome)  { values.push(nome);              updates.push(`nome = $${values.length}`); }
    if (email) { values.push(email.toLowerCase()); updates.push(`email = $${values.length}`); }
    if (tipo)  { values.push(tipo);               updates.push(`tipo = $${values.length}`); }
    if (senha) {
      const hash = await bcrypt.hash(senha, 10);
      values.push(hash); updates.push(`senha_hash = $${values.length}`);
    }
    if (!updates.length) return res.status(400).json({ error: 'Nada para atualizar' });

    values.push(req.params.id);
    values.push(req.user.empresaId);

    await client.query('BEGIN');

    const { rows } = await client.query(
      `UPDATE usuarios SET ${updates.join(', ')}
       WHERE id = $${values.length - 1} AND empresa_id = $${values.length} RETURNING *`,
      values
    );
    if (!rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    // mirror update in users table
    const uUpdates = [];
    const uValues = [];
    if (nome)  { uValues.push(nome);                 uUpdates.push(`name = $${uValues.length}`); }
    if (email) { uValues.push(email.toLowerCase());  uUpdates.push(`email = $${uValues.length}`); }
    if (tipo)  { uValues.push(tipo === 'admin' ? 'admin' : 'member'); uUpdates.push(`role = $${uValues.length}`); }
    if (senha) {
      const h = await bcrypt.hash(senha, 10);
      uValues.push(h); uUpdates.push(`password_hash = $${uValues.length}`);
    }
    if (uUpdates.length) {
      uValues.push(req.user.organizationId);
      uValues.push(rows[0].email);
      await client.query(
        `UPDATE users SET ${uUpdates.join(', ')}
         WHERE organization_id = $${uValues.length - 1} AND email = $${uValues.length}`,
        uValues
      );
    }
    await client.query('COMMIT');
    res.json(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro ao editar usuário' });
  } finally {
    client.release();
  }
});

// DELETE /api/admin/users/:id
router.delete('/users/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM usuarios WHERE id = $1 AND empresa_id = $2',
      [req.params.id, req.user.empresaId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Usuário não encontrado' });
    if ((rows[0].email || '').toLowerCase() === (req.user.email || '').toLowerCase()) {
      return res.status(403).json({ error: 'Não é possível remover seu próprio usuário' });
    }
    await pool.query('DELETE FROM usuarios WHERE id = $1 AND empresa_id = $2', [req.params.id, req.user.empresaId]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao remover usuário' });
  }
});

module.exports = router;
