'use strict';
module.exports = {
  async up(q, S) {
    await q.addColumn('sofa_models', 'quality_id', {
      type: S.BIGINT.UNSIGNED, allowNull: true,
      references: { model: 'qualities', key: 'id' }, onDelete: 'RESTRICT', onUpdate: 'CASCADE',
    });
    await q.sequelize.query('UPDATE sofa_models sm JOIN (SELECT sofa_model_id, MIN(quality_id) AS quality_id FROM sofa_configurations GROUP BY sofa_model_id HAVING COUNT(DISTINCT quality_id) = 1) sc ON sc.sofa_model_id = sm.id SET sm.quality_id = sc.quality_id WHERE sm.quality_id IS NULL');
  },
  async down(q) {
    const refs = await q.getForeignKeyReferencesForTable('sofa_models');
    for (const ref of refs.filter(r => r.columnName === 'quality_id'))
      await q.removeConstraint('sofa_models', ref.constraintName);
    await q.removeColumn('sofa_models', 'quality_id');
  },
};
