'use strict';

const { createTableIfMissing, addIndexIfMissing } = require('../migration-utils');

module.exports = {
  async up(queryInterface, Sequelize) {
    await createTableIfMissing(queryInterface, 'customer_activity_sessions', {
      id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false, autoIncrement: true, primaryKey: true },
      session_key: { type: Sequelize.CHAR(36), allowNull: false, unique: true },
      customer_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false, references: { model: 'customers', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      user_session_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false, unique: true, references: { model: 'user_sessions', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      started_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
      last_seen_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
      ended_at: { type: Sequelize.DATE(3), allowNull: true },
      duration_seconds: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      created_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
    });
    await addIndexIfMissing(queryInterface, 'customer_activity_sessions', ['customer_id', 'started_at'], { name: 'idx_customer_activity_sessions_customer_started' });
    await addIndexIfMissing(queryInterface, 'customer_activity_sessions', ['customer_id', 'ended_at'], { name: 'idx_customer_activity_sessions_customer_ended' });

    await createTableIfMissing(queryInterface, 'customer_activities', {
      id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false, autoIncrement: true, primaryKey: true },
      customer_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false, references: { model: 'customers', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      activity_session_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true, references: { model: 'customer_activity_sessions', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL' },
      event_key: { type: Sequelize.CHAR(36), allowNull: true, unique: true },
      view_key: { type: Sequelize.CHAR(36), allowNull: true },
      tab_key: { type: Sequelize.CHAR(36), allowNull: true },
      activity_type: { type: Sequelize.STRING(40), allowNull: false },
      description: { type: Sequelize.STRING(500), allowNull: false },
      page_name: { type: Sequelize.STRING(120), allowNull: true },
      page_url: { type: Sequelize.STRING(500), allowNull: true },
      product_type: { type: Sequelize.ENUM('SOFA', 'MATTRESS'), allowNull: true },
      product_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
      product_name: { type: Sequelize.STRING(160), allowNull: true },
      product_image_url: { type: Sequelize.STRING(500), allowNull: true },
      occurred_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
      last_seen_at: { type: Sequelize.DATE(3), allowNull: true },
      ended_at: { type: Sequelize.DATE(3), allowNull: true },
      duration_seconds: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
      details: { type: Sequelize.JSON, allowNull: true },
      created_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
    });
    await addIndexIfMissing(queryInterface, 'customer_activities', ['customer_id', 'occurred_at', 'id'], { name: 'idx_customer_activities_customer_time' });
    await addIndexIfMissing(queryInterface, 'customer_activities', ['customer_id', 'activity_type', 'occurred_at'], { name: 'idx_customer_activities_customer_type_time' });
    await addIndexIfMissing(queryInterface, 'customer_activities', ['activity_session_id', 'occurred_at'], { name: 'idx_customer_activities_session_time' });
    await addIndexIfMissing(queryInterface, 'customer_activities', ['customer_id', 'product_type', 'product_id'], { name: 'idx_customer_activities_customer_product' });
    await addIndexIfMissing(queryInterface, 'customer_activities', ['activity_session_id', 'view_key'], { name: 'idx_customer_activities_session_view' });
    await addIndexIfMissing(queryInterface, 'customer_activities', ['activity_session_id', 'tab_key', 'ended_at', 'last_seen_at'], { name: 'idx_customer_activities_tab_active' });

    await queryInterface.sequelize.query(`
      INSERT INTO customers (full_name, email, phone, is_active)
      SELECT CONCAT_WS(' ', u.first_name, u.last_name), u.email, u.phone, u.is_active
      FROM users u
      JOIN user_roles ur ON ur.user_id = u.id
      JOIN roles r ON r.id = ur.role_id AND r.name = 'customer' AND r.is_active = TRUE
      LEFT JOIN customers c ON c.email = u.email
      WHERE c.id IS NULL AND u.deleted_at IS NULL
    `);
  },

  async down() {
    throw new Error('This schema migration is irreversible in production; tables and data are not dropped.');
  },
};
