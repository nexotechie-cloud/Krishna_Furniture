'use strict';

const express = require('express');
const router = express.Router();
const roleController = require('../controllers/roleController');
const { requireCsrfProtection } = require('../middleware/requestSecurity');

// Temporary UI development mode: Role Master endpoints are public until
// authentication and authorization are brought back in a later phase.
router.use(requireCsrfProtection);

router.get('/permissions', roleController.getPermissions);
router.get('/:id/permissions', roleController.getRolePermissions);
router.put('/:id/permissions', roleController.updateRolePermissions);
router.get('/', roleController.getAllRoles);
router.get('/:id', roleController.getRoleById);
router.post('/', roleController.createRole);
router.put('/:id', roleController.updateRole);
router.delete('/:id', roleController.deleteRole);

module.exports = router;
