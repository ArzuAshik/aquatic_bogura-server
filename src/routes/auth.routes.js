import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../validators/validate.middleware.js';
import { changePassword as changePassVal, forgotPassword as forgotPassVal, resetPassword as resetPassVal } from '../validators/auth.validator.js';
import authController from '../controllers/auth.controller.js';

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

export default router;
