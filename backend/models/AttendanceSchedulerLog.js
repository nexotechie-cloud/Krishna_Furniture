"use strict";

module.exports = (sequelize, DataTypes, Sequelize) =>
  sequelize.define(
    "AttendanceSchedulerLog",
    {
      sch_id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      sch_start: {
        type: DataTypes.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(6)"),
      },
      sch_end: { type: DataTypes.DATE(6), allowNull: true },
      sch_duration: { type: DataTypes.INTEGER, allowNull: true },
      attendance_start: { type: DataTypes.DATE(6), allowNull: true },
      attendance_end: { type: DataTypes.DATE(6), allowNull: true },
      run_date: { type: DataTypes.DATEONLY, allowNull: false },
      records_created: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      run_status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "RUNNING",
      },
      error_message: { type: DataTypes.TEXT, allowNull: true },
    },
    {
      tableName: "attendance_scheduler_log",
      timestamps: false,
      underscored: true,
      freezeTableName: true,
    },
  );
