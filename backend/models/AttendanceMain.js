"use strict";

module.exports = (sequelize, DataTypes, Sequelize) =>
  sequelize.define(
    "AttendanceMain",
    {
      attendance_id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      emp_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      attendance_date: { type: DataTypes.DATEONLY, allowNull: false },
      shift_id: { type: DataTypes.INTEGER, allowNull: true },
      first_half_status: {
        type: DataTypes.CHAR(1),
        allowNull: false,
        defaultValue: "A",
      },
      second_half_status: {
        type: DataTypes.CHAR(1),
        allowNull: false,
        defaultValue: "A",
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "ABSENT",
      },
      attendance_type: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: "AUTO",
      },
      remarks: { type: DataTypes.STRING(100), allowNull: true },
      created_by: {
        type: DataTypes.STRING(100),
        allowNull: false,
        defaultValue: "SYSTEM",
      },
      created_time: {
        type: DataTypes.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(6)"),
      },
      last_updated_by: {
        type: DataTypes.STRING(100),
        allowNull: false,
        defaultValue: "SYSTEM",
      },
      last_updated_time: {
        type: DataTypes.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(6)"),
      },
    },
    {
      tableName: "attendance_main",
      timestamps: false,
      underscored: true,
      freezeTableName: true,
    },
  );
