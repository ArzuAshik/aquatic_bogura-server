const { Router } = require('express');
const { authenticate } = require('../middleware/auth.middleware');
const { validate } = require('../validators/validate.middleware');
const { changePassword: changePassVal, forgotPassword: forgotPassVal, resetPassword: resetPassVal } = require('../validators/auth.validator');
const authController = require('../controllers/auth.controller');

const router = Router();

// NOTE: Core auth flows (signup, signin, signout, forgot/reset password)
// are handled by better-auth at /api/auth/* via authMiddleware in app.js.
// Client should use better-auth endpoints directly.
//
// These custom routes provide backward compat for password mgmt.
// Change-password requires authentication — better-auth validates session.

router.post('/logout', authenticate, authController.logout);
router.patch('/change-password', authenticate, validate(changePassVal), authController.changePassword);
router.post('/forgot-password', validate(forgotPassVal), authController.forgotPassword);
router.post('/reset-password', validate(resetPassVal), authController.resetPassword);

module.exports = router;
