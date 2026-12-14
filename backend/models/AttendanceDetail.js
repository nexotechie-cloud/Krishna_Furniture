"use strict";

module.exports = (sequelize, DataTypes, Sequelize) =>
  sequelize.define(
    "AttendanceDetail",
    {
      attendance_id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        allowNull: false,
      },
      in_time: { type: DataTypes.TIME, allowNull: true },
      out_time: { type: DataTypes.TIME, allowNull: true },
      first_half_minutes: { type: DataTypes.INTEGER, allowNull: true },
      second_half_minutes: { type: DataTypes.INTEGER, allowNull: true },
      worked_minutes: { type: DataTypes.INTEGER, allowNull: true },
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
      tableName: "attendance_details",
      timestamps: false,
      underscored: true,
      freezeTableName: true,
    },
  );
