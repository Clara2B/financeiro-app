const buildCrudRouter = require('./crudFactory');

module.exports = buildCrudRouter({
  table: 'cost_centers',
  columns: ['name', 'icon', 'color', 'active'],
  defaults: { icon: '🏷️', color: '#6c63ff', active: true },
});
