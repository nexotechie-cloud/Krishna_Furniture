'use strict';

const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { requireCsrfProtection } = require('../middleware/requestSecurity');

// Temporary UI development mode: User Master endpoints are public until
// authentication and authorization are brought back in a later phase.
router.use(requireCsrfProtection);

router.get('/', userController.getAllUsers);
router.get('/:id/roles', userController.getUserRoles);
router.put('/:id/roles', userController.updateUserRoles);
router.post('/', userController.createUser);
router.put('/:id', userController.updateUser);
router.delete('/:id', userController.deleteUser);
router.get('/:id', userController.getUserById);

module.exports = router;
