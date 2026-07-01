const express = require('express');
const crypto = require('crypto');
const pool = require('../db/pool');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const TX_COLUMNS = [
  'desc', 'amount', 'type', 'category', 'date', 'status', 'paid_at',
  'account_id', 'to_account_id', 'contact_id', 'cost_center_id',
  'recurrence', 'recurrence_group_id', 'recurrence_group_name',
  'recurrence_index', 'recurrence_total', 'recurrence_mode', 'recurrence_freq',
  'notes', 'source', 'attachment', 'attachment_name', 'import_batch_id',
];

function colSql(c) {
  return c === 'desc' ? '"desc"' : c;
}

function addInterval(date, freq, n) {
  const d = new Date(date);
  switch (freq) {
    case 'weekly': d.setDate(d.getDate() + 7 * n); break;
    case 'biweekly': d.setDate(d.getDate() + 14 * n); break;
    case 'monthly': d.setMonth(d.getMonth() + n); break;
    case 'bimonthly': d.setMonth(d.getMonth() + 2 * n); break;
    case 'quarterly': d.setMonth(d.getMonth() + 3 * n); break;
    case 'semiannual': d.setMonth(d.getMonth() + 6 * n); break;
    case 'annual': d.setFullYear(d.getFullYear() + n); break;
    default: break;
  }
  return d;
}

// GET /api/transactions
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM transactions WHERE organization_id = $1 ORDER BY date DESC, created_at DESC',
      [req.user.organizationId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao listar transações' });
  }
});

// POST /api/transactions
router.post('/', async (req, res) => {
  const client = await pool.connect();
  try {
    const body = req.body;
    const installments = Math.max(1, parseInt(body.installments || body.recurrence_total || 1, 10));
    const freq = body.recurrence_freq || body.recurrence;
    const groupId = installments > 1 ? crypto.randomUUID() : null;
    const groupName = installments > 1 ? body.desc : null;

    await client.query('BEGIN');
    const created = [];
    for (let i = 0; i < installments; i++) {
      const date = i === 0 ? body.date : addInterval(body.date, freq, i);
      const dateStr = date instanceof Date ? date.toISOString().slice(0, 10) : date;
      const data = {
        ...body,
        date: dateStr,
        recurrence_group_id: groupId,
        recurrence_group_name: groupName,
        recurrence_index: installments > 1 ? i + 1 : null,
        recurrence_total: installments > 1 ? installments : null,
        recurrence_mode: installments > 1 ? 'installments' : null,
        recurrence_freq: installments > 1 ? freq : null,
      };
      const cols = TX_COLUMNS.filter((c) => data[c] !== undefined);
      const values = cols.map((c) => data[c]);
      const placeholders = cols.map((_, idx) => `$${idx + 2}`);
      const { rows } = await client.query(
        `INSERT INTO transactions (organization_id, ${cols.map(colSql).join(', ')})
         VALUES ($1, ${placeholders.join(', ')}) RETURNING *`,
        [req.user.organizationId, ...values]
      );
      created.push(rows[0]);
    }
    await client.query('COMMIT');
    res.status(201).json(installments > 1 ? { created } : created[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro ao criar transação' });
  } finally {
    client.release();
  }
});

// PUT /api/transactions/:id
router.put('/:id', async (req, res) => {
  try {
    const cols = TX_COLUMNS.filter((c) => req.body[c] !== undefined);
    if (!cols.length) return res.status(400).json({ error: 'Nenhum campo para atualizar' });
    const setClause = cols.map((c, i) => `${colSql(c)} = $${i + 3}`).join(', ');
    const values = cols.map((c) => req.body[c]);
    const { rows } = await pool.query(
      `UPDATE transactions SET ${setClause}, updated_at = NOW()
       WHERE id = $1 AND organization_id = $2 RETURNING *`,
      [req.params.id, req.user.organizationId, ...values]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Transação não encontrada' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao atualizar transação' });
  }
});

// PATCH /api/transactions/:id/pay
router.patch('/:id/pay', async (req, res) => {
  try {
    const paidAt = req.body.paid_at || new Date().toISOString().slice(0, 10);
    const { rows } = await pool.query(
      `UPDATE transactions SET status = 'pago', paid_at = $3, updated_at = NOW()
       WHERE id = $1 AND organization_id = $2 RETURNING *`,
      [req.params.id, req.user.organizationId, paidAt]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Transação não encontrada' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao marcar como pago' });
  }
});

// POST /api/transactions/:id/duplicate
router.post('/:id/duplicate', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM transactions WHERE id = $1 AND organization_id = $2',
      [req.params.id, req.user.organizationId]
    );
    const tx = rows[0];
    if (!tx) return res.status(404).json({ error: 'Transação não encontrada' });

    const cols = TX_COLUMNS.filter((c) => tx[c] !== undefined && tx[c] !== null);
    const values = cols.map((c) => (c === 'status' ? 'pendente' : tx[c]));
    const placeholders = cols.map((_, idx) => `$${idx + 2}`);
    const { rows: created } = await pool.query(
      `INSERT INTO transactions (organization_id, ${cols.map(colSql).join(', ')})
       VALUES ($1, ${placeholders.join(', ')}) RETURNING *`,
      [req.user.organizationId, ...values]
    );
    res.status(201).json(created[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao duplicar transação' });
  }
});

// PATCH /api/transactions/bulk
router.patch('/bulk', async (req, res) => {
  try {
    const { ids, changes } = req.body;
    if (!Array.isArray(ids) || !ids.length) return res.status(400).json({ error: 'ids é obrigatório' });
    const cols = TX_COLUMNS.filter((c) => changes && changes[c] !== undefined);
    if (!cols.length) return res.status(400).json({ error: 'changes é obrigatório' });
    const setClause = cols.map((c, i) => `${colSql(c)} = $${i + 3}`).join(', ');
    const values = cols.map((c) => changes[c]);
    const { rows } = await pool.query(
      `UPDATE transactions SET ${setClause}, updated_at = NOW()
       WHERE organization_id = $2 AND id = ANY($1::uuid[]) RETURNING *`,
      [ids, req.user.organizationId, ...values]
    );
    res.json({ updated: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro na edição em massa' });
  }
});

// DELETE /api/transactions/:id
router.delete('/:id', async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM transactions WHERE id = $1 AND organization_id = $2',
      [req.params.id, req.user.organizationId]
    );
    if (!rowCount) return res.status(404).json({ error: 'Transação não encontrada' });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao remover transação' });
  }
});

// DELETE /api/transactions/batch/:batchId
router.delete('/batch/:batchId', async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM transactions WHERE import_batch_id = $1 AND organization_id = $2',
      [req.params.batchId, req.user.organizationId]
    );
    res.json({ removed: rowCount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao remover lote' });
  }
});

// DELETE /api/transactions/group/:groupId
router.delete('/group/:groupId', async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM transactions WHERE recurrence_group_id = $1 AND organization_id = $2',
      [req.params.groupId, req.user.organizationId]
    );
    res.json({ removed: rowCount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao remover grupo de recorrência' });
  }
});

// PATCH /api/transactions/group/:groupId/from/:txId
router.patch('/group/:groupId/from/:txId', async (req, res) => {
  try {
    const { rows: anchorRows } = await pool.query(
      'SELECT date FROM transactions WHERE id = $1 AND organization_id = $2',
      [req.params.txId, req.user.organizationId]
    );
    if (!anchorRows[0]) return res.status(404).json({ error: 'Transação não encontrada' });

    const cols = TX_COLUMNS.filter((c) => req.body[c] !== undefined && c !== 'date');
    if (!cols.length) return res.status(400).json({ error: 'Nenhum campo para atualizar' });
    const setClause = cols.map((c, i) => `${colSql(c)} = $${i + 4}`).join(', ');
    const values = cols.map((c) => req.body[c]);
    const { rows } = await pool.query(
      `UPDATE transactions SET ${setClause}, updated_at = NOW()
       WHERE recurrence_group_id = $1 AND organization_id = $2 AND date >= $3 RETURNING *`,
      [req.params.groupId, req.user.organizationId, anchorRows[0].date, ...values]
    );
    res.json({ updated: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao atualizar recorrência a partir da data' });
  }
});

// PATCH /api/transactions/group/:groupId/all
router.patch('/group/:groupId/all', async (req, res) => {
  try {
    const cols = TX_COLUMNS.filter((c) => req.body[c] !== undefined && c !== 'date');
    if (!cols.length) return res.status(400).json({ error: 'Nenhum campo para atualizar' });
    const setClause = cols.map((c, i) => `${colSql(c)} = $${i + 3}`).join(', ');
    const values = cols.map((c) => req.body[c]);
    const { rows } = await pool.query(
      `UPDATE transactions SET ${setClause}, updated_at = NOW()
       WHERE recurrence_group_id = $1 AND organization_id = $2 RETURNING *`,
      [req.params.groupId, req.user.organizationId, ...values]
    );
    res.json({ updated: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao atualizar toda a recorrência' });
  }
});

// POST /api/transactions/import
router.post('/import', async (req, res) => {
  const client = await pool.connect();
  try {
    const { rows: inputRows, batchId } = req.body;
    if (!Array.isArray(inputRows) || !inputRows.length) {
      return res.status(400).json({ error: 'rows é obrigatório' });
    }
    const batch = batchId || crypto.randomUUID();

    await client.query('BEGIN');
    const created = [];
    for (const row of inputRows) {
      const data = { ...row, import_batch_id: batch, source: row.source || 'import' };
      const cols = TX_COLUMNS.filter((c) => data[c] !== undefined);
      const values = cols.map((c) => data[c]);
      const placeholders = cols.map((_, idx) => `$${idx + 2}`);
      const { rows } = await client.query(
        `INSERT INTO transactions (organization_id, ${cols.map(colSql).join(', ')})
         VALUES ($1, ${placeholders.join(', ')}) RETURNING *`,
        [req.user.organizationId, ...values]
      );
      created.push(rows[0]);
    }
    await client.query('COMMIT');
    res.status(201).json({ created, batchId: batch });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro ao importar transações' });
  } finally {
    client.release();
  }
});

module.exports = router;
