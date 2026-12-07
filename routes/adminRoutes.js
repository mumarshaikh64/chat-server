const express = require('express');
const adminController = require('../controllers/adminController');

const router = express.Router();

router.use(adminController.requireAdmin);
router.get('/users', adminController.listUsers);
router.delete('/users/:userId', adminController.deleteUser);

module.exports = router;
