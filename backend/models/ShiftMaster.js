"use strict";

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "ShiftMaster",
    {
      shift_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      shift_name: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
      },
      is_week_off: {
        type: DataTypes.CHAR(1),
        allowNull: false,
        defaultValue: "N",
      },
      week_off_days: { type: DataTypes.STRING(30), allowNull: true },
      start_time: { type: DataTypes.TIME, allowNull: true },
      end_time: { type: DataTypes.TIME, allowNull: true },
      break_start: { type: DataTypes.TIME, allowNull: true },
      break_end: { type: DataTypes.TIME, allowNull: true },
      total_hours: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
      min_work_hour: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
      min_halfday_hour: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
      grace_in_mins: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      grace_out_mins: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      status: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: "ACTIVE",
      },
    },
    {
      tableName: "shift_master",
      timestamps: false,
      underscored: true,
      freezeTableName: true,
    },
  );
