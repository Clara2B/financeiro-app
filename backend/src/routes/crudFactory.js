const express = require('express');
const pool = require('../db/pool');
const { requireAuth } = require('../middleware/auth');

// Builds a simple org-scoped CRUD router for a table with fixed column set.
function buildCrudRouter({ table, columns, defaults = {} }) {
  const router = express.Router();
  router.use(requireAuth);

  router.get('/', async (req, res) => {
    try {
      const { rows } = await pool.query(
        `SELECT * FROM ${table} WHERE organization_id = $1 ORDER BY created_at DESC`,
        [req.user.organizationId]
      );
      res.json(rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: `Erro ao listar ${table}` });
    }
  });

  router.post('/', async (req, res) => {
    try {
      const data = { ...defaults, ...req.body };
      const cols = columns.filter((c) => data[c] !== undefined);
      const values = cols.map((c) => data[c]);
      const placeholders = cols.map((_, i) => `$${i + 2}`);
      const { rows } = await pool.query(
        `INSERT INTO ${table} (organization_id, ${cols.join(', ')})
         VALUES ($1, ${placeholders.join(', ')}) RETURNING *`,
        [req.user.organizationId, ...values]
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: `Erro ao criar registro em ${table}` });
    }
  });

  router.put('/:id', async (req, res) => {
    try {
      const cols = columns.filter((c) => req.body[c] !== undefined);
      if (!cols.length) return res.status(400).json({ error: 'Nenhum campo para atualizar' });
      const setClause = cols.map((c, i) => `${c} = $${i + 3}`).join(', ');
      const values = cols.map((c) => req.body[c]);
      const { rows } = await pool.query(
        `UPDATE ${table} SET ${setClause} WHERE id = $1 AND organization_id = $2 RETURNING *`,
        [req.params.id, req.user.organizationId, ...values]
      );
      if (!rows[0]) return res.status(404).json({ error: 'Registro não encontrado' });
      res.json(rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: `Erro ao atualizar registro em ${table}` });
    }
  });

  router.delete('/:id', async (req, res) => {
    try {
      const { rowCount } = await pool.query(
        `DELETE FROM ${table} WHERE id = $1 AND organization_id = $2`,
        [req.params.id, req.user.organizationId]
      );
      if (!rowCount) return res.status(404).json({ error: 'Registro não encontrado' });
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: `Erro ao remover registro em ${table}` });
    }
  });

  return router;
}

module.exports = buildCrudRouter;
