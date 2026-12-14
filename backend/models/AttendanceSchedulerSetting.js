"use strict";

module.exports = (sequelize, DataTypes, Sequelize) =>
  sequelize.define(
    "AttendanceSchedulerSetting",
    {
      setting_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      run_time: {
        type: DataTypes.TIME,
        allowNull: false,
        defaultValue: "01:00:00",
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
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
      tableName: "attendance_scheduler_settings",
      timestamps: false,
      underscored: true,
      freezeTableName: true,
    },
  );
