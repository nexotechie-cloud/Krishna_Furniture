'use strict';

const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { requireCsrfProtection } = require('../middleware/requestSecurity');
router.use(require('../middleware/authorizeModule')('users'));
router.use(requireCsrfProtection);

router.get('/', userController.getAllUsers);
router.get('/:id/roles', userController.getUserRoles);
router.put('/:id/roles', require('../middleware/authorizePermission')('pages.roles.edit'), userController.updateUserRoles);
router.post('/', userController.createUser);
router.put('/:id', userController.updateUser);
router.delete('/:id', userController.deleteUser);
router.get('/:id', userController.getUserById);

module.exports = router;
