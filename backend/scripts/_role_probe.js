require('dotenv').config();
const { Sequelize } = require('sequelize');
const c = require('../config/database').development;
const s = new Sequelize(c.database, c.username, c.password, { host: c.host, port: c.port, dialect: 'mysql', logging: false });

(async () => {
  try {
    await s.authenticate();
    console.log('DB CONNECTED');
    const [tables] = await s.query('SHOW TABLES');
    const names = tables.map(t => Object.values(t)[0]);
    console.log('roles:', names.includes('roles'));
    console.log('role_permissions:', names.includes('role_permissions'));
    console.log('user_roles:', names.includes('user_roles'));
    console.log('permissions:', names.includes('permissions'));
    const [roles] = await s.query('SELECT id, name, display_name, description, is_system, is_active, created_at FROM roles');
    console.log('ROLES_COUNT:', roles.length);
    console.log(JSON.stringify(roles, null, 2));
    const [ur] = await s.query('SELECT user_id, role_id FROM user_roles LIMIT 5');
    console.log('USER_ROLES_SAMPLE:', JSON.stringify(ur));
  } catch (e) {
    console.error('DB ERROR:', e.message);
  } finally {
    await s.close();
  }
})();
