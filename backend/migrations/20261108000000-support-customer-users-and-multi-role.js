'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('users', 'username', { type: Sequelize.STRING(100), allowNull: true });
    await queryInterface.changeColumn('users', 'email', { type: Sequelize.STRING(254), allowNull: true });
    await queryInterface.changeColumn('users', 'password_hash', { type: Sequelize.STRING(255), allowNull: true });
    await queryInterface.addColumn('user_sessions', 'auth_mode', { type: Sequelize.ENUM('internal', 'customer'), allowNull: false, defaultValue: 'internal' });
    const sql = queryInterface.sequelize;
    await sql.query(`CREATE TRIGGER users_internal_unique_update BEFORE UPDATE ON users FOR EACH ROW
      BEGIN
        IF EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = OLD.id AND LOWER(r.name) <> 'customer') THEN
          IF NEW.username IS NULL OR NEW.email IS NULL OR NEW.password_hash IS NULL THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Internal users require username, email, and password hash'; END IF;
          IF EXISTS (SELECT 1 FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id WHERE u.id <> OLD.id AND LOWER(r.name) <> 'customer' AND u.username = NEW.username) THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Internal username already exists'; END IF;
          IF EXISTS (SELECT 1 FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id WHERE u.id <> OLD.id AND LOWER(r.name) <> 'customer' AND u.email = NEW.email) THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Internal email already exists'; END IF;
        END IF;
      END`);
    await sql.query(`CREATE TRIGGER user_roles_internal_unique_insert BEFORE INSERT ON user_roles FOR EACH ROW
      BEGIN
        IF EXISTS (SELECT 1 FROM roles r WHERE r.id = NEW.role_id AND LOWER(r.name) <> 'customer') THEN
          IF EXISTS (SELECT 1 FROM users u WHERE u.id = NEW.user_id AND (u.username IS NULL OR u.email IS NULL OR u.password_hash IS NULL)) THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Internal users require username, email, and password hash'; END IF;
          IF EXISTS (SELECT 1 FROM users n JOIN users u ON u.username = n.username JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id WHERE n.id = NEW.user_id AND u.id <> n.id AND LOWER(r.name) <> 'customer') THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Internal username already exists'; END IF;
          IF EXISTS (SELECT 1 FROM users n JOIN users u ON u.email = n.email JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id WHERE n.id = NEW.user_id AND u.id <> n.id AND LOWER(r.name) <> 'customer') THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Internal email already exists'; END IF;
        END IF;
      END`);
    await sql.query(`CREATE TRIGGER user_roles_internal_unique_update BEFORE UPDATE ON user_roles FOR EACH ROW
      BEGIN
        IF EXISTS (SELECT 1 FROM roles r WHERE r.id = NEW.role_id AND LOWER(r.name) <> 'customer') THEN
          IF EXISTS (SELECT 1 FROM users u WHERE u.id = NEW.user_id AND (u.username IS NULL OR u.email IS NULL OR u.password_hash IS NULL)) THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Internal users require username, email, and password hash'; END IF;
          IF EXISTS (SELECT 1 FROM users n JOIN users u ON u.username = n.username JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id WHERE n.id = NEW.user_id AND u.id <> n.id AND LOWER(r.name) <> 'customer') THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Internal username already exists'; END IF;
          IF EXISTS (SELECT 1 FROM users n JOIN users u ON u.email = n.email JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id WHERE n.id = NEW.user_id AND u.id <> n.id AND LOWER(r.name) <> 'customer') THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Internal email already exists'; END IF;
        END IF;
      END`);
    await queryInterface.removeIndex('users', 'uq_users_username');
    await queryInterface.removeIndex('users', 'uq_users_email');
  },

  async down(queryInterface, Sequelize) {
    const sql = queryInterface.sequelize;
    await sql.query('DROP TRIGGER IF EXISTS users_internal_unique_update');
    await sql.query('DROP TRIGGER IF EXISTS user_roles_internal_unique_insert');
    await sql.query('DROP TRIGGER IF EXISTS user_roles_internal_unique_update');
    await queryInterface.addIndex('users', ['username'], { name: 'uq_users_username', unique: true });
    await queryInterface.addIndex('users', ['email'], { name: 'uq_users_email', unique: true });
    await queryInterface.removeColumn('user_sessions', 'auth_mode');
  }
};
