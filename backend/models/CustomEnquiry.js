'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const CustomEnquiry = sequelize.define('CustomEnquiry', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "enquiry_no": { type: DataTypes.STRING(20), allowNull: false, unique: true },
    "customer_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "product_type": { type: DataTypes.ENUM("SOFA", "MATTRESS", "OTHER"), allowNull: false, defaultValue: "SOFA" },
    "requirement": { type: DataTypes.TEXT, allowNull: false },
    "material": { type: DataTypes.STRING(80), allowNull: true },
    "color": { type: DataTypes.STRING(80), allowNull: true },
    "width_in": { type: DataTypes.DECIMAL(6, 2), allowNull: true },
    "depth_in": { type: DataTypes.DECIMAL(6, 2), allowNull: true },
    "height_in": { type: DataTypes.DECIMAL(6, 2), allowNull: true },
    "quantity": { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 1 },
    "budget_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: true },
    "needed_by": { type: DataTypes.DATEONLY, allowNull: true },
    "city": { type: DataTypes.STRING(80), allowNull: true },
    "status": { type: DataTypes.ENUM("NEW", "IN_DISCUSSION", "QUOTED", "ACCEPTED", "REJECTED", "CLOSED"), allowNull: false, defaultValue: "NEW" },
    "quotation_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: true },
    "quotation_message": { type: DataTypes.TEXT, allowNull: true },
    "quoted_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "quoted_at": { type: DataTypes.DATE, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'custom_enquiries',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return CustomEnquiry;
};
