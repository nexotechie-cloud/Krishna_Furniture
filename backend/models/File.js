'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const File = sequelize.define('File', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "stored_name": { type: DataTypes.STRING(255), allowNull: false, unique: true },
    "original_name": { type: DataTypes.STRING(255), allowNull: false },
    "storage_path": { type: DataTypes.STRING(500), allowNull: false },
    "mime_type": { type: DataTypes.STRING(100), allowNull: false },
    "size_bytes": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "checksum_sha256": { type: DataTypes.CHAR(64), allowNull: false },
    "category": { type: DataTypes.ENUM("PRODUCT_IMAGE", "PROFILE_IMAGE", "ORDER_DOCUMENT", "INVOICE", "ENQUIRY_ATTACHMENT", "PRODUCTION_PHOTO", "REVIEW_IMAGE", "SERVICE_PHOTO", "BANNER", "COMPANY_LOGO", "OTHER"), allowNull: false },
    "entity_type": { type: DataTypes.STRING(50), allowNull: true },
    "entity_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "visibility": { type: DataTypes.ENUM("PUBLIC", "ROLE_RESTRICTED", "PRIVATE"), allowNull: false, defaultValue: "ROLE_RESTRICTED" },
    "uploaded_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "deleted_at": { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'files',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return File;
};
