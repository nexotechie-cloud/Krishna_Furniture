'use strict';

module.exports = {
  async up(q, S) {
    // A failed deployment may have already created the column.
    const columns = await q.describeTable('sofa_models');
    if (!columns.quality_id) {
      await q.addColumn('sofa_models', 'quality_id', {
        type: S.BIGINT.UNSIGNED,
        allowNull: true,
      });
    }

    // Copy only unambiguous, existing quality references.
    await q.sequelize.query(
      'UPDATE sofa_models sm JOIN (SELECT sc.sofa_model_id, MIN(sc.quality_id) AS quality_id FROM sofa_configurations sc JOIN qualities q ON q.id = sc.quality_id GROUP BY sc.sofa_model_id HAVING COUNT(DISTINCT sc.quality_id) = 1) sc ON sc.sofa_model_id = sm.id SET sm.quality_id = sc.quality_id WHERE sm.quality_id IS NULL'
    );

    const references = await q.getForeignKeyReferencesForTable('sofa_models');
    if (!references.some(ref => ref.columnName === 'quality_id' && ref.referencedTableName === 'qualities')) {
      await q.sequelize.query(
        'ALTER TABLE sofa_models ADD CONSTRAINT fk_sofa_models_quality_id FOREIGN KEY (quality_id) REFERENCES qualities (id) ON DELETE RESTRICT ON UPDATE CASCADE'
      );
    }
  },

  async down(q) {
    const columns = await q.describeTable('sofa_models');
    if (!columns.quality_id) return;
    const references = await q.getForeignKeyReferencesForTable('sofa_models');
    for (const ref of references.filter(ref => ref.columnName === 'quality_id')) {
      await q.removeConstraint('sofa_models', ref.constraintName);
    }
    await q.removeColumn('sofa_models', 'quality_id');
  },
};
