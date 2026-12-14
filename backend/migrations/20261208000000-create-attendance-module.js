"use strict";

/**
 * Attendance module tables.
 * - Reuses the existing `employees` table (no duplicate employee master).
 * - Creates a table only when it does not already exist and never touches existing rows.
 * - Default shifts / scheduler settings are inserted only when the target table is empty.
 */
const tableExists = async (queryInterface, name) => {
  const tables = await queryInterface.showAllTables();
  return tables
    .map((table) =>
      String(
        typeof table === "object" ? Object.values(table)[0] : table,
      ).toLowerCase(),
    )
    .includes(name);
};

const rowCount = async (queryInterface, table, transaction) => {
  const [rows] = await queryInterface.sequelize.query(
    `SELECT COUNT(*) AS total FROM \`${table}\``,
    { transaction },
  );
  return Number(rows[0].total);
};

module.exports = {
  async up(queryInterface, Sequelize) {
    const now6 = Sequelize.literal("CURRENT_TIMESTAMP(6)");

    if (!(await tableExists(queryInterface, "shift_master"))) {
      await queryInterface.createTable("shift_master", {
        shift_id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        shift_name: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true,
        },
        is_week_off: {
          type: Sequelize.CHAR(1),
          allowNull: false,
          defaultValue: "N",
        },
        week_off_days: { type: Sequelize.STRING(30), allowNull: true },
        start_time: { type: Sequelize.TIME, allowNull: true },
        end_time: { type: Sequelize.TIME, allowNull: true },
        break_start: { type: Sequelize.TIME, allowNull: true },
        break_end: { type: Sequelize.TIME, allowNull: true },
        total_hours: { type: Sequelize.DECIMAL(5, 2), allowNull: true },
        min_work_hour: { type: Sequelize.DECIMAL(5, 2), allowNull: true },
        min_halfday_hour: { type: Sequelize.DECIMAL(5, 2), allowNull: true },
        grace_in_mins: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        grace_out_mins: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        status: {
          type: Sequelize.STRING(10),
          allowNull: false,
          defaultValue: "ACTIVE",
        },
      });
      await queryInterface.sequelize.query(
        "ALTER TABLE `shift_master` ADD CONSTRAINT `chk_shift_master_is_week_off` CHECK (`is_week_off` IN ('Y','N'))",
      );
    }

    if (!(await tableExists(queryInterface, "attendance_main"))) {
      await queryInterface.createTable("attendance_main", {
        attendance_id: {
          type: Sequelize.BIGINT,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        emp_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: "employees", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "RESTRICT",
        },
        attendance_date: { type: Sequelize.DATEONLY, allowNull: false },
        shift_id: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: "shift_master", key: "shift_id" },
          onUpdate: "CASCADE",
          onDelete: "SET NULL",
        },
        first_half_status: {
          type: Sequelize.CHAR(1),
          allowNull: false,
          defaultValue: "A",
        },
        second_half_status: {
          type: Sequelize.CHAR(1),
          allowNull: false,
          defaultValue: "A",
        },
        status: {
          type: Sequelize.STRING(20),
          allowNull: false,
          defaultValue: "ABSENT",
        },
        attendance_type: {
          type: Sequelize.STRING(10),
          allowNull: false,
          defaultValue: "AUTO",
        },
        remarks: { type: Sequelize.STRING(100), allowNull: true },
        created_by: {
          type: Sequelize.STRING(100),
          allowNull: false,
          defaultValue: "SYSTEM",
        },
        created_time: {
          type: Sequelize.DATE(6),
          allowNull: false,
          defaultValue: now6,
        },
        last_updated_by: {
          type: Sequelize.STRING(100),
          allowNull: false,
          defaultValue: "SYSTEM",
        },
        last_updated_time: {
          type: Sequelize.DATE(6),
          allowNull: false,
          defaultValue: now6,
        },
      });
      await queryInterface.addConstraint("attendance_main", {
        fields: ["emp_id", "attendance_date"],
        type: "unique",
        name: "uq_attendance_main_emp_date",
      });
      await queryInterface.addIndex(
        "attendance_main",
        ["attendance_date", "shift_id"],
        { name: "idx_attendance_main_date_shift" },
      );
      await queryInterface.sequelize.query(
        "ALTER TABLE `attendance_main` ADD CONSTRAINT `chk_attendance_main_status` CHECK (`status` IN ('PRESENT','HALF_DAY','ABSENT','HOLIDAY','WEEK_OFF','PAID_LEAVE'))",
      );
      await queryInterface.sequelize.query(
        "ALTER TABLE `attendance_main` ADD CONSTRAINT `chk_attendance_main_type` CHECK (`attendance_type` IN ('AUTO','MANUAL'))",
      );
      await queryInterface.sequelize.query(
        "ALTER TABLE `attendance_main` ADD CONSTRAINT `chk_attendance_main_halves` CHECK (`first_half_status` IN ('P','A') AND `second_half_status` IN ('P','A'))",
      );
    }

    if (!(await tableExists(queryInterface, "attendance_details"))) {
      await queryInterface.createTable("attendance_details", {
        attendance_id: {
          type: Sequelize.BIGINT,
          primaryKey: true,
          allowNull: false,
          references: { model: "attendance_main", key: "attendance_id" },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
        },
        in_time: { type: Sequelize.TIME, allowNull: true },
        out_time: { type: Sequelize.TIME, allowNull: true },
        first_half_minutes: { type: Sequelize.INTEGER, allowNull: true },
        second_half_minutes: { type: Sequelize.INTEGER, allowNull: true },
        worked_minutes: { type: Sequelize.INTEGER, allowNull: true },
        last_updated_by: {
          type: Sequelize.STRING(100),
          allowNull: false,
          defaultValue: "SYSTEM",
        },
        last_updated_time: {
          type: Sequelize.DATE(6),
          allowNull: false,
          defaultValue: now6,
        },
      });
    }

    if (!(await tableExists(queryInterface, "attendance_scheduler_log"))) {
      await queryInterface.createTable("attendance_scheduler_log", {
        sch_id: {
          type: Sequelize.BIGINT,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        sch_start: {
          type: Sequelize.DATE(6),
          allowNull: false,
          defaultValue: now6,
        },
        sch_end: { type: Sequelize.DATE(6), allowNull: true },
        sch_duration: {
          type: Sequelize.INTEGER,
          allowNull: true,
          comment: "seconds",
        },
        attendance_start: { type: Sequelize.DATE(6), allowNull: true },
        attendance_end: { type: Sequelize.DATE(6), allowNull: true },
        run_date: { type: Sequelize.DATEONLY, allowNull: false },
        records_created: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        run_status: {
          type: Sequelize.STRING(20),
          allowNull: false,
          defaultValue: "RUNNING",
        },
        error_message: { type: Sequelize.TEXT, allowNull: true },
      });
      await queryInterface.addIndex(
        "attendance_scheduler_log",
        ["run_date", "run_status"],
        { name: "idx_attendance_scheduler_log_run" },
      );
    }

    if (!(await tableExists(queryInterface, "attendance_scheduler_settings"))) {
      await queryInterface.createTable("attendance_scheduler_settings", {
        setting_id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        run_time: {
          type: Sequelize.TIME,
          allowNull: false,
          defaultValue: "01:00:00",
        },
        is_active: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: true,
        },
        last_updated_by: {
          type: Sequelize.STRING(100),
          allowNull: false,
          defaultValue: "SYSTEM",
        },
        last_updated_time: {
          type: Sequelize.DATE(6),
          allowNull: false,
          defaultValue: now6,
        },
      });
    }

    // Default configuration: only when the tables hold no rows.
    await queryInterface.sequelize.transaction(async (transaction) => {
      if ((await rowCount(queryInterface, "shift_master", transaction)) === 0) {
        await queryInterface.bulkInsert(
          "shift_master",
          [
            {
              shift_name: "General",
              is_week_off: "N",
              week_off_days: null,
              start_time: "09:00:00",
              end_time: "18:00:00",
              break_start: "13:00:00",
              break_end: "14:00:00",
              total_hours: 9,
              min_work_hour: 8,
              min_halfday_hour: 4,
              grace_in_mins: 0,
              grace_out_mins: 0,
              status: "ACTIVE",
            },
            {
              shift_name: "Week off",
              is_week_off: "Y",
              week_off_days: "SUN",
              start_time: null,
              end_time: null,
              break_start: null,
              break_end: null,
              total_hours: null,
              min_work_hour: null,
              min_halfday_hour: null,
              grace_in_mins: 0,
              grace_out_mins: 0,
              status: "ACTIVE",
            },
          ],
          { transaction },
        );
      }
      if (
        (await rowCount(
          queryInterface,
          "attendance_scheduler_settings",
          transaction,
        )) === 0
      ) {
        await queryInterface.bulkInsert(
          "attendance_scheduler_settings",
          [
            {
              run_time: "01:00:00",
              is_active: true,
              last_updated_by: "SYSTEM",
            },
          ],
          { transaction },
        );
      }
    });
  },

  // Only the five tables created above are removed, and only when this migration is explicitly undone.
  async down(queryInterface) {
    await queryInterface.dropTable("attendance_scheduler_settings");
    await queryInterface.dropTable("attendance_scheduler_log");
    await queryInterface.dropTable("attendance_details");
    await queryInterface.dropTable("attendance_main");
    await queryInterface.dropTable("shift_master");
  },
};
