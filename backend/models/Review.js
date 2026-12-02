'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Review = sequelize.define('Review', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "customer_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "author_type": { type: DataTypes.ENUM("CUSTOMER", "ADMIN"), allowNull: false, defaultValue: "CUSTOMER" },
    "display_name": { type: DataTypes.STRING(80), allowNull: true },
    "order_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "sofa_model_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "mattress_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "rating": { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },
    "comment": { type: DataTypes.TEXT, allowNull: true },
    "status": { type: DataTypes.ENUM("PENDING", "PUBLISHED", "HIDDEN"), allowNull: false, defaultValue: "PUBLISHED" },
    "reply_text": { type: DataTypes.TEXT, allowNull: true },
    "replied_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "replied_at": { type: DataTypes.DATE, allowNull: true },
    "published_at": { type: DataTypes.DATE, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'reviews',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Review;
};
