'use strict';

const fs = require('fs');
const path = require('path');
const Sequelize = require('sequelize');
const basename = path.basename(__filename);
const config = require('../config/database')[(process.env.NODE_ENV || 'development')];
const db = {};

const sequelize = new Sequelize(config.database, config.username, config.password, config);

for (const file of fs.readdirSync(__dirname)) {
  if (file === basename || !file.endsWith('.js')) continue;
  const model = require(path.join(__dirname, file))(sequelize, Sequelize.DataTypes, Sequelize);
  db[model.name] = model;
}

// Explicit FK associations; database constraints are created by the migration.
if (db.User && db.File) db.User.belongsTo(db.File, { foreignKey: 'avatar_file_id', as: 'AvatarFileId', constraints: false });
if (db.UserRole && db.User) db.UserRole.belongsTo(db.User, { foreignKey: 'user_id', as: 'UserId', constraints: false });
if (db.UserRole && db.Role) db.UserRole.belongsTo(db.Role, { foreignKey: 'role_id', as: 'RoleId', constraints: false });
if (db.UserRole && db.User) db.UserRole.belongsTo(db.User, { foreignKey: 'assigned_by', as: 'AssignedBy', constraints: false });
if (db.User && db.Role && db.UserRole) {
  db.User.belongsToMany(db.Role, { through: db.UserRole, foreignKey: 'user_id', otherKey: 'role_id', as: 'Roles', constraints: false });
  db.Role.belongsToMany(db.User, { through: db.UserRole, foreignKey: 'role_id', otherKey: 'user_id', as: 'Users', constraints: false });
}
if (db.RolePermission && db.Role) db.RolePermission.belongsTo(db.Role, { foreignKey: 'role_id', as: 'RoleId', constraints: false });
if (db.RolePermission && db.Permission) db.RolePermission.belongsTo(db.Permission, { foreignKey: 'permission_id', as: 'PermissionId', constraints: false });
if (db.RolePermission && db.User) db.RolePermission.belongsTo(db.User, { foreignKey: 'granted_by', as: 'GrantedBy', constraints: false });
if (db.Permission && db.Role && db.RolePermission) {
  db.Permission.belongsToMany(db.Role, { through: db.RolePermission, foreignKey: 'permission_id', otherKey: 'role_id', as: 'Roles', constraints: false });
  db.Role.belongsToMany(db.Permission, { through: db.RolePermission, foreignKey: 'role_id', otherKey: 'permission_id', as: 'Permissions', constraints: false });
}
if (db.UserPermission && db.User && db.Permission) {
  db.User.belongsToMany(db.Permission, { through: db.UserPermission, foreignKey: 'user_id', otherKey: 'permission_id', as: 'DirectPermissions', constraints: false });
  db.Permission.belongsToMany(db.User, { through: db.UserPermission, foreignKey: 'permission_id', otherKey: 'user_id', as: 'UsersWithDirectPermission', constraints: false });
}
if (db.UserPermission && db.User) db.UserPermission.belongsTo(db.User, { foreignKey: 'user_id', as: 'UserId', constraints: false });
if (db.UserPermission && db.Permission) db.UserPermission.belongsTo(db.Permission, { foreignKey: 'permission_id', as: 'PermissionId', constraints: false });
if (db.UserPermission && db.User) db.UserPermission.belongsTo(db.User, { foreignKey: 'updated_by', as: 'UpdatedBy', constraints: false });
if (db.UserSession && db.User) db.UserSession.belongsTo(db.User, { foreignKey: 'user_id', as: 'UserId', constraints: false });
if (db.PasswordResetToken && db.User) db.PasswordResetToken.belongsTo(db.User, { foreignKey: 'user_id', as: 'UserId', constraints: false });
if (db.File && db.User) db.File.belongsTo(db.User, { foreignKey: 'uploaded_by', as: 'UploadedBy', constraints: false });
if (db.FileRoleAccess && db.File) db.FileRoleAccess.belongsTo(db.File, { foreignKey: 'file_id', as: 'FileId', constraints: false });
if (db.FileRoleAccess && db.Role) db.FileRoleAccess.belongsTo(db.Role, { foreignKey: 'role_id', as: 'RoleId', constraints: false });
if (db.FileRoleAccess && db.User) db.FileRoleAccess.belongsTo(db.User, { foreignKey: 'granted_by', as: 'GrantedBy', constraints: false });
if (db.Color && db.ColorGroup) db.Color.belongsTo(db.ColorGroup, { foreignKey: 'color_group_id', as: 'ColorGroupId', constraints: false });
if (db.SofaModel && db.User) db.SofaModel.belongsTo(db.User, { foreignKey: 'created_by', as: 'CreatedBy', constraints: false });
if (db.SofaImage && db.SofaModel) db.SofaImage.belongsTo(db.SofaModel, { foreignKey: 'sofa_model_id', as: 'SofaModelId', constraints: false });
if (db.SofaImage && db.File) db.SofaImage.belongsTo(db.File, { foreignKey: 'file_id', as: 'FileId', constraints: false });
if (db.SofaConfiguration && db.SofaModel) db.SofaConfiguration.belongsTo(db.SofaModel, { foreignKey: 'sofa_model_id', as: 'SofaModelId', constraints: false });
if (db.SofaConfiguration && db.Variant) db.SofaConfiguration.belongsTo(db.Variant, { foreignKey: 'variant_id', as: 'VariantId', constraints: false });
if (db.SofaConfiguration && db.Quality) db.SofaConfiguration.belongsTo(db.Quality, { foreignKey: 'quality_id', as: 'QualityId', constraints: false });
if (db.SofaConfiguration && db.Size) db.SofaConfiguration.belongsTo(db.Size, { foreignKey: 'size_id', as: 'SizeId', constraints: false });
if (db.SofaColor && db.SofaModel) db.SofaColor.belongsTo(db.SofaModel, { foreignKey: 'sofa_model_id', as: 'SofaModelId', constraints: false });
if (db.SofaColor && db.Color) db.SofaColor.belongsTo(db.Color, { foreignKey: 'color_id', as: 'ColorId', constraints: false });
if (db.Mattress && db.MattressCategory) db.Mattress.belongsTo(db.MattressCategory, { foreignKey: 'category_id', as: 'CategoryId', constraints: false });
if (db.Mattress && db.Size) db.Mattress.belongsTo(db.Size, { foreignKey: 'size_id', as: 'SizeId', constraints: false });
if (db.Mattress && db.Variant) db.Mattress.belongsTo(db.Variant, { foreignKey: 'variant_id', as: 'VariantId', constraints: false });
if (db.Mattress && db.File) db.Mattress.belongsTo(db.File, { foreignKey: 'image_file_id', as: 'ImageFileId', constraints: false });
if (db.Mattress && db.User) db.Mattress.belongsTo(db.User, { foreignKey: 'created_by', as: 'CreatedBy', constraints: false });
if (db.Price && db.SofaModel) db.Price.belongsTo(db.SofaModel, { foreignKey: 'sofa_model_id', as: 'SofaModelId', constraints: false });
if (db.Price && db.Mattress) db.Price.belongsTo(db.Mattress, { foreignKey: 'mattress_id', as: 'MattressId', constraints: false });
if (db.Price && db.Variant) db.Price.belongsTo(db.Variant, { foreignKey: 'variant_id', as: 'VariantId', constraints: false });
if (db.Price && db.Quality) db.Price.belongsTo(db.Quality, { foreignKey: 'quality_id', as: 'QualityId', constraints: false });
if (db.Price && db.Size) db.Price.belongsTo(db.Size, { foreignKey: 'size_id', as: 'SizeId', constraints: false });
if (db.Price && db.ColorGroup) db.Price.belongsTo(db.ColorGroup, { foreignKey: 'color_group_id', as: 'ColorGroupId', constraints: false });
if (db.Price && db.User) db.Price.belongsTo(db.User, { foreignKey: 'created_by', as: 'CreatedBy', constraints: false });
if (db.PriceHistory && db.Price) db.PriceHistory.belongsTo(db.Price, { foreignKey: 'price_id', as: 'PriceId', constraints: false });
if (db.PriceHistory && db.User) db.PriceHistory.belongsTo(db.User, { foreignKey: 'changed_by', as: 'ChangedBy', constraints: false });
if (db.CustomerAddress && db.Customer) db.CustomerAddress.belongsTo(db.Customer, { foreignKey: 'customer_id', as: 'CustomerId', constraints: false });
if (db.Order && db.Customer) db.Order.belongsTo(db.Customer, { foreignKey: 'customer_id', as: 'CustomerId', constraints: false });
if (db.Order && db.CustomerAddress) db.Order.belongsTo(db.CustomerAddress, { foreignKey: 'shipping_address_id', as: 'ShippingAddressId', constraints: false });
if (db.Order && db.CustomEnquiry) db.Order.belongsTo(db.CustomEnquiry, { foreignKey: 'enquiry_id', as: 'EnquiryId', constraints: false });
if (db.Order && db.Coupon) db.Order.belongsTo(db.Coupon, { foreignKey: 'coupon_id', as: 'CouponId', constraints: false });
if (db.Order && db.User) db.Order.belongsTo(db.User, { foreignKey: 'created_by', as: 'CreatedBy', constraints: false });
if (db.OrderItem && db.Order) db.OrderItem.belongsTo(db.Order, { foreignKey: 'order_id', as: 'OrderId', constraints: false });
if (db.OrderItem && db.SofaModel) db.OrderItem.belongsTo(db.SofaModel, { foreignKey: 'sofa_model_id', as: 'SofaModelId', constraints: false });
if (db.OrderItem && db.SofaConfiguration) db.OrderItem.belongsTo(db.SofaConfiguration, { foreignKey: 'sofa_configuration_id', as: 'SofaConfigurationId', constraints: false });
if (db.OrderItem && db.Mattress) db.OrderItem.belongsTo(db.Mattress, { foreignKey: 'mattress_id', as: 'MattressId', constraints: false });
if (db.OrderItem && db.Color) db.OrderItem.belongsTo(db.Color, { foreignKey: 'color_id', as: 'ColorId', constraints: false });
if (db.Payment && db.Order) db.Payment.belongsTo(db.Order, { foreignKey: 'order_id', as: 'OrderId', constraints: false });
if (db.Payment && db.User) db.Payment.belongsTo(db.User, { foreignKey: 'recorded_by', as: 'RecordedBy', constraints: false });
if (db.Delivery && db.Order) db.Delivery.belongsTo(db.Order, { foreignKey: 'order_id', as: 'OrderId', constraints: false });
if (db.Delivery && db.User) db.Delivery.belongsTo(db.User, { foreignKey: 'updated_by', as: 'UpdatedBy', constraints: false });
if (db.OrderStatusHistory && db.Order) db.OrderStatusHistory.belongsTo(db.Order, { foreignKey: 'order_id', as: 'OrderId', constraints: false });
if (db.OrderStatusHistory && db.User) db.OrderStatusHistory.belongsTo(db.User, { foreignKey: 'changed_by', as: 'ChangedBy', constraints: false });
if (db.ProductionOrder && db.OrderItem) db.ProductionOrder.belongsTo(db.OrderItem, { foreignKey: 'order_item_id', as: 'OrderItemId', constraints: false });
if (db.ProductionOrder && db.ProductionStage) db.ProductionOrder.belongsTo(db.ProductionStage, { foreignKey: 'production_stage_id', as: 'ProductionStageId', constraints: false });
if (db.ProductionOrder && db.ProductionTeam) db.ProductionOrder.belongsTo(db.ProductionTeam, { foreignKey: 'production_team_id', as: 'ProductionTeamId', constraints: false });
if (db.ProductionStageLog && db.ProductionOrder) db.ProductionStageLog.belongsTo(db.ProductionOrder, { foreignKey: 'production_order_id', as: 'ProductionOrderId', constraints: false });
if (db.ProductionStageLog && db.ProductionStage) db.ProductionStageLog.belongsTo(db.ProductionStage, { foreignKey: 'production_stage_id', as: 'ProductionStageId', constraints: false });
if (db.ProductionStageLog && db.User) db.ProductionStageLog.belongsTo(db.User, { foreignKey: 'updated_by', as: 'UpdatedBy', constraints: false });
if (db.CustomEnquiry && db.Customer) db.CustomEnquiry.belongsTo(db.Customer, { foreignKey: 'customer_id', as: 'CustomerId', constraints: false });
if (db.CustomEnquiry && db.User) db.CustomEnquiry.belongsTo(db.User, { foreignKey: 'quoted_by', as: 'QuotedBy', constraints: false });
if (db.Review && db.Customer) db.Review.belongsTo(db.Customer, { foreignKey: 'customer_id', as: 'CustomerId', constraints: false });
if (db.Review && db.Order) db.Review.belongsTo(db.Order, { foreignKey: 'order_id', as: 'OrderId', constraints: false });
if (db.Review && db.SofaModel) db.Review.belongsTo(db.SofaModel, { foreignKey: 'sofa_model_id', as: 'SofaModelId', constraints: false });
if (db.Review && db.Mattress) db.Review.belongsTo(db.Mattress, { foreignKey: 'mattress_id', as: 'MattressId', constraints: false });
if (db.Review && db.User) db.Review.belongsTo(db.User, { foreignKey: 'replied_by', as: 'RepliedBy', constraints: false });
if (db.AuditLog && db.User) db.AuditLog.belongsTo(db.User, { foreignKey: 'user_id', as: 'UserId', constraints: false });
if (db.Cart && db.Customer) db.Cart.belongsTo(db.Customer, { foreignKey: 'customer_id', as: 'CustomerId', constraints: false });
if (db.Cart && db.Coupon) db.Cart.belongsTo(db.Coupon, { foreignKey: 'coupon_id', as: 'CouponId', constraints: false });
if (db.CartItem && db.Cart) db.CartItem.belongsTo(db.Cart, { foreignKey: 'cart_id', as: 'CartId', constraints: false });
if (db.CartItem && db.SofaModel) db.CartItem.belongsTo(db.SofaModel, { foreignKey: 'sofa_model_id', as: 'SofaModelId', constraints: false });
if (db.CartItem && db.SofaConfiguration) db.CartItem.belongsTo(db.SofaConfiguration, { foreignKey: 'sofa_configuration_id', as: 'SofaConfigurationId', constraints: false });
if (db.CartItem && db.Mattress) db.CartItem.belongsTo(db.Mattress, { foreignKey: 'mattress_id', as: 'MattressId', constraints: false });
if (db.CartItem && db.Color) db.CartItem.belongsTo(db.Color, { foreignKey: 'color_id', as: 'ColorId', constraints: false });
if (db.Wishlist && db.Customer) db.Wishlist.belongsTo(db.Customer, { foreignKey: 'customer_id', as: 'CustomerId', constraints: false });
if (db.Wishlist && db.SofaModel) db.Wishlist.belongsTo(db.SofaModel, { foreignKey: 'sofa_model_id', as: 'SofaModelId', constraints: false });
if (db.Wishlist && db.Mattress) db.Wishlist.belongsTo(db.Mattress, { foreignKey: 'mattress_id', as: 'MattressId', constraints: false });
if (db.Coupon && db.User) db.Coupon.belongsTo(db.User, { foreignKey: 'created_by', as: 'CreatedBy', constraints: false });
if (db.Invoice && db.Order) db.Invoice.belongsTo(db.Order, { foreignKey: 'order_id', as: 'OrderId', constraints: false });
if (db.Invoice && db.Customer) db.Invoice.belongsTo(db.Customer, { foreignKey: 'customer_id', as: 'CustomerId', constraints: false });
if (db.Invoice && db.File) db.Invoice.belongsTo(db.File, { foreignKey: 'pdf_file_id', as: 'PdfFileId', constraints: false });
if (db.Invoice && db.User) db.Invoice.belongsTo(db.User, { foreignKey: 'issued_by', as: 'IssuedBy', constraints: false });
if (db.PaymentGatewayEvent && db.Payment) db.PaymentGatewayEvent.belongsTo(db.Payment, { foreignKey: 'payment_id', as: 'PaymentId', constraints: false });
if (db.EnquiryAttachment && db.CustomEnquiry) db.EnquiryAttachment.belongsTo(db.CustomEnquiry, { foreignKey: 'enquiry_id', as: 'EnquiryId', constraints: false });
if (db.EnquiryAttachment && db.File) db.EnquiryAttachment.belongsTo(db.File, { foreignKey: 'file_id', as: 'FileId', constraints: false });
if (db.EnquiryMessage && db.CustomEnquiry) db.EnquiryMessage.belongsTo(db.CustomEnquiry, { foreignKey: 'enquiry_id', as: 'EnquiryId', constraints: false });
if (db.EnquiryMessage && db.Customer) db.EnquiryMessage.belongsTo(db.Customer, { foreignKey: 'customer_id', as: 'CustomerId', constraints: false });
if (db.EnquiryMessage && db.User) db.EnquiryMessage.belongsTo(db.User, { foreignKey: 'user_id', as: 'UserId', constraints: false });
if (db.EnquiryQuotation && db.CustomEnquiry) db.EnquiryQuotation.belongsTo(db.CustomEnquiry, { foreignKey: 'enquiry_id', as: 'EnquiryId', constraints: false });
if (db.EnquiryQuotation && db.User) db.EnquiryQuotation.belongsTo(db.User, { foreignKey: 'quoted_by', as: 'QuotedBy', constraints: false });
if (db.ServiceRequest && db.Order) db.ServiceRequest.belongsTo(db.Order, { foreignKey: 'order_id', as: 'OrderId', constraints: false });
if (db.ServiceRequest && db.OrderItem) db.ServiceRequest.belongsTo(db.OrderItem, { foreignKey: 'order_item_id', as: 'OrderItemId', constraints: false });
if (db.ServiceRequest && db.Customer) db.ServiceRequest.belongsTo(db.Customer, { foreignKey: 'customer_id', as: 'CustomerId', constraints: false });
if (db.ServiceRequest && db.User) db.ServiceRequest.belongsTo(db.User, { foreignKey: 'assigned_to', as: 'AssignedTo', constraints: false });
if (db.Notification && db.Customer) db.Notification.belongsTo(db.Customer, { foreignKey: 'customer_id', as: 'CustomerId', constraints: false });
if (db.Notification && db.User) db.Notification.belongsTo(db.User, { foreignKey: 'user_id', as: 'UserId', constraints: false });
if (db.OtpCode && db.Customer) db.OtpCode.belongsTo(db.Customer, { foreignKey: 'customer_id', as: 'CustomerId', constraints: false });
if (db.OtpCode && db.User) db.OtpCode.belongsTo(db.User, { foreignKey: 'user_id', as: 'UserId', constraints: false });
if (db.Material && db.Supplier) db.Material.belongsTo(db.Supplier, { foreignKey: 'supplier_id', as: 'SupplierId', constraints: false });
if (db.PurchaseOrder && db.Supplier) db.PurchaseOrder.belongsTo(db.Supplier, { foreignKey: 'supplier_id', as: 'SupplierId', constraints: false });
if (db.PurchaseOrder && db.User) db.PurchaseOrder.belongsTo(db.User, { foreignKey: 'created_by', as: 'CreatedBy', constraints: false });
if (db.PurchaseOrderItem && db.PurchaseOrder) db.PurchaseOrderItem.belongsTo(db.PurchaseOrder, { foreignKey: 'purchase_order_id', as: 'PurchaseOrderId', constraints: false });
if (db.PurchaseOrderItem && db.Material) db.PurchaseOrderItem.belongsTo(db.Material, { foreignKey: 'material_id', as: 'MaterialId', constraints: false });
if (db.SiteBanner && db.File) db.SiteBanner.belongsTo(db.File, { foreignKey: 'image_file_id', as: 'ImageFileId', constraints: false });
if (db.SiteBanner && db.User) db.SiteBanner.belongsTo(db.User, { foreignKey: 'created_by', as: 'CreatedBy', constraints: false });
if (db.SystemSetting && db.User) db.SystemSetting.belongsTo(db.User, { foreignKey: 'updated_by', as: 'UpdatedBy', constraints: false });
if (db.AdminCustomization && db.File) db.AdminCustomization.belongsTo(db.File, { foreignKey: 'logo_file_id', as: 'LogoFileId', constraints: false });
if (db.AdminCustomization && db.User) db.AdminCustomization.belongsTo(db.User, { foreignKey: 'updated_by', as: 'UpdatedBy', constraints: false });
if (db.ReviewImage && db.Review) db.ReviewImage.belongsTo(db.Review, { foreignKey: 'review_id', as: 'ReviewId', constraints: false });
if (db.ReviewImage && db.File) db.ReviewImage.belongsTo(db.File, { foreignKey: 'file_id', as: 'FileId', constraints: false });

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
