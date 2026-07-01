const buildCrudRouter = require('./crudFactory');

module.exports = buildCrudRouter({
  table: 'contacts',
  columns: ['name', 'type', 'email', 'phone', 'notes'],
  defaults: { type: 'outro' },
});
