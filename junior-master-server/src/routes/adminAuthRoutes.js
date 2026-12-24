const express = require('express');
const {
    signUp,
    login,
    refreshToken,
    logout,
    updatePassword,
    getCurrentUser } = require("../controllers/adminAuthController");
const { authMiddleware } = require('../middlewares/authMiddleware');
const router = express.Router();

// only a logged-in admin can create another admin account (no email OTP step)
const requireAdmin = (req, res, next) =>
    req.user?.role === 'admin' ? next() : res.status(403).json({ success: false, error: 'Only admins can create admin accounts' });


// Public routes
///api/admin-auth - auth
router.post('/signup', authMiddleware, requireAdmin, signUp);
router.post('/login', login);
router.post('/refresh-token', refreshToken);


// Protected routes (require authentication)
router.post('/logout', logout);
router.put('/update-password', updatePassword);
router.get('/me', getCurrentUser);

module.exports = router;






