'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const AdminCustomization = sequelize.define('AdminCustomization', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "company_name": { type: DataTypes.STRING(150), allowNull: false },
    "logo_file_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "email": { type: DataTypes.STRING(254), allowNull: false },
    "phone": { type: DataTypes.STRING(20), allowNull: false },
    "updated_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'admin_customization',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return AdminCustomization;
};
