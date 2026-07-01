const buildCrudRouter = require('./crudFactory');

module.exports = buildCrudRouter({
  table: 'categories',
  columns: ['name', 'type', 'icon', 'color'],
  defaults: { icon: '🏷️', color: '' },
});
