'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('enquiry_quotation_attachments', {
      id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false, autoIncrement: true, primaryKey: true },
      quotation_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false },
      file_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false },
      created_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') }
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('enquiry_quotation_attachments', ['quotation_id'], { name: 'idx_enquiry_quotation_attachments_quotation_id' });
    await queryInterface.addIndex('enquiry_quotation_attachments', ['file_id'], { name: 'idx_enquiry_quotation_attachments_file_id' });
    await queryInterface.addConstraint('enquiry_quotation_attachments', {
      fields: ['quotation_id'], type: 'foreign key', name: 'fk_enquiry_quotation_attachments_quotation_id',
      references: { table: 'enquiry_quotations', field: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE'
    });
    await queryInterface.addConstraint('enquiry_quotation_attachments', {
      fields: ['file_id'], type: 'foreign key', name: 'fk_enquiry_quotation_attachments_file_id',
      references: { table: 'files', field: 'id' }, onDelete: 'RESTRICT', onUpdate: 'CASCADE'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('enquiry_quotation_attachments');
  }
};
