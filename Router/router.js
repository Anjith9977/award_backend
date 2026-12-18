const express = require('express');
const userController = require('../Controller/userController');
const awardController = require('../Controller/awardController');
const nominationController = require('../Controller/nominationController');
const adminController = require('../Controller/adminController');
const { jwtMiddleware, adminMiddleware } = require('../Middleware/jwtMiddleware');

const router = express.Router();

// Authentication routes
router.post('/auth/register', userController.registerController);
router.post('/auth/login', userController.loginController);
router.get('/auth/profile', jwtMiddleware, userController.getProfileController);

// Customer award & nomination routes
router.get('/awards', awardController.getAwardsController);
router.post('/nominations', jwtMiddleware, nominationController.submitNominationController);
router.get('/nominations/me', jwtMiddleware, nominationController.getMyNominationsController);

// Admin routes
router.get('/admin/dashboard', jwtMiddleware, adminMiddleware, adminController.getDashboardStatsController);
router.get('/admin/nominations', jwtMiddleware, adminMiddleware, adminController.getAllNominationsController);
router.patch(
  '/admin/nominations/:id/status',
  jwtMiddleware,
  adminMiddleware,
  adminController.updateNominationStatusController
);
router.get('/admin/awards', jwtMiddleware, adminMiddleware, awardController.getAdminAwardsController);
router.post('/admin/awards', jwtMiddleware, adminMiddleware, awardController.createAwardController);
router.patch('/admin/awards/:id', jwtMiddleware, adminMiddleware, awardController.updateAwardController);
router.get('/admin/users', jwtMiddleware, adminMiddleware, adminController.getAllUsersController);
router.get('/admin/users/:id', jwtMiddleware, adminMiddleware, adminController.getUserDetailsController);

module.exports = router;
