const express = require('express');
const router = express.Router();
const {
    signUp,
    login,
    logout,
    updatePassword,
    getCurrentUser,
    refreshToken,
    socialAuth
} = require('../controllers/authController');


// Public routes
///api/auth - auth
router.post('/signup', signUp);
router.post('/login', login);
router.post('/refresh-token', refreshToken);
router.post('/social/:provider', socialAuth);

// Protected routes (require authentication)
router.post('/logout', logout);
router.put('/update-password', updatePassword);
router.get('/me', getCurrentUser);

module.exports = router;






