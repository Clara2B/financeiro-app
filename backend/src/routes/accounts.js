const buildCrudRouter = require('./crudFactory');

module.exports = buildCrudRouter({
  table: 'accounts',
  columns: ['name', 'bank', 'type', 'balance', 'color'],
  defaults: { type: 'corrente', balance: 0, color: '#6c63ff' },
});
