const express = require('express');
const webpush = require('web-push');
const pool = require('../db/pool');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Hardcoded VAPID keys as fallback (generate your own for production)
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY
  || 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY
  || 'UUxI4O8-FbRouAevSmBQ6o18hgE4nSG3qwvJTfKc-ls';
const CRON_SECRET = process.env.CRON_SECRET || 'dev-cron-secret';

webpush.setVapidDetails(
  'mailto:admin@financeiro.app',
  VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY
);

// GET /api/notifications/vapid-public-key
router.get('/vapid-public-key', (req, res) => {
  res.json({ publicKey: VAPID_PUBLIC_KEY });
});

// POST /api/notifications/subscribe
router.post('/subscribe', requireAuth, async (req, res) => {
  try {
    const { endpoint, keys } = req.body;
    const { p256dh, auth } = keys || {};
    if (!endpoint || !p256dh || !auth) return res.status(400).json({ error: 'Dados de subscription inválidos' });

    await pool.query(
      `INSERT INTO push_subscriptions (organization_id, user_id, endpoint, p256dh, auth)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`,
      [req.user.empresaId || req.user.organizationId, req.user.id, endpoint, p256dh, auth]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao salvar subscription' });
  }
});

// POST /api/notifications/unsubscribe
router.post('/unsubscribe', requireAuth, async (req, res) => {
  try {
    const { endpoint } = req.body;
    await pool.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [endpoint]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao remover subscription' });
  }
});

// POST /api/notifications/send-daily  (protected by x-cron-secret header)
router.post('/send-daily', async (req, res) => {
  if (req.headers['x-cron-secret'] !== CRON_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const today = new Date().toISOString().slice(0, 10);
    const { rows: subs } = await pool.query('SELECT * FROM push_subscriptions');

    let sent = 0;
    for (const sub of subs) {
      const { rows: txs } = await pool.query(
        `SELECT COUNT(*) as count FROM transactions
         WHERE organization_id::TEXT = $1 AND date = $2
           AND type = 'expense' AND status IN ('pendente','vencido')`,
        [sub.organization_id, today]
      );
      const count = parseInt(txs[0].count, 10);
      if (count === 0) continue;

      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({
            title: 'Gestão Financeira',
            body: `Você tem ${count} lançamento(s) vencendo hoje.`,
            icon: '/favicon.ico',
          })
        );
        sent++;
      } catch (pushErr) {
        if (pushErr.statusCode === 410) {
          await pool.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [sub.endpoint]);
        }
      }
    }
    res.json({ sent });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao enviar notificações' });
  }
});

module.exports = router;
