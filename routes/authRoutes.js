const express = require('express');
const router = express.Router();
const Staff = require('../models/Staff');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const sendEmail = require('../utils/sendEmail');

// @desc    Login staff
// @route   POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).send({ status: 'error', msg: 'Please provide an email and password' });
  }

  try {
    // Check for user (include password field)
    const staff = await Staff.findOne({ email }).select('+password');

    if (!staff) {
      return res.status(401).send({ status: 'error', msg: 'Invalid credentials' });
    }

    // Check if password matches (Manual check for beginners)
    const isMatch = await bcrypt.compare(password, staff.password);

    if (!isMatch) {
      return res.status(401).send({ status: 'error', msg: 'Invalid credentials' });
    }

    // Create token manually
    const token = jwt.sign({ id: staff._id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRE || '30d'
    });

    return res.status(200).send({
      status: 'ok',
      msg: 'Logged in successfully',
      token,
      data: {
        id: staff._id,
        name: staff.name,
        email: staff.email,
        role: staff.role
      }
    });
  } catch (e) {
    console.error(e);
    return res.status(500).send({ status: 'error', msg: 'some error occurred', error: e.message });
  }
});

// @desc    Forgot password
// @route   POST /api/auth/forgotpassword
router.post('/forgotpassword', async (req, res) => {
  const { email } = req.body;

  try {
    const staff = await Staff.findOne({ email });

    if (!staff) {
      return res.status(404).send({ status: 'error', msg: 'There is no staff with that email' });
    }

    // Generate reset token manually
    const resetToken = crypto.randomBytes(20).toString('hex');

    // Hash token and set to resetPasswordToken field
    staff.resetPasswordToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    // Set expire (10 mins)
    staff.resetPasswordExpire = Date.now() + 10 * 60 * 1000;

    await staff.save();

    // Create reset url (pointing to frontend)
    const resetUrl = `${process.env.FRONTEND_URL || `${req.protocol}://${req.get('host')}`}/reset-password/${resetToken}`;

    const message = `You are receiving this email because you (or someone else) has requested the reset of a password. Please click on the link below to reset your password:\n\n${resetUrl}\n\nIf you did not request this, please ignore this email.`;

    try {
      await sendEmail({
        email: staff.email,
        subject: 'Password reset token',
        message
      });

      return res.status(200).send({ status: 'ok', msg: 'Email sent' });
    } catch (err) {
      console.log(err);
      staff.resetPasswordToken = undefined;
      staff.resetPasswordExpire = undefined;
      await staff.save();

      return res.status(500).send({ status: 'error', msg: 'Email could not be sent' });
    }
  } catch (e) {
    console.error(e);
    return res.status(500).send({ status: 'error', msg: 'some error occurred', error: e.message });
  }
});

// @desc    Reset password
// @route   PUT /api/auth/resetpassword/:resettoken
router.put('/resetpassword/:resettoken', async (req, res) => {
  // Get hashed token from URL
  const resetPasswordToken = crypto
    .createHash('sha256')
    .update(req.params.resettoken)
    .digest('hex');

  try {
    const staff = await Staff.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() }
    });

    if (!staff) {
      return res.status(400).send({ status: 'error', msg: 'Invalid token' });
    }

    // Hash new password manually
    const salt = await bcrypt.genSalt(10);
    staff.password = await bcrypt.hash(req.body.password, salt);
    
    staff.resetPasswordToken = undefined;
    staff.resetPasswordExpire = undefined;
    await staff.save();

    // Create token
    const token = jwt.sign({ id: staff._id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRE || '30d'
    });

    return res.status(200).send({ status: 'ok', msg: 'Password reset success', token });
  } catch (e) {
    console.error(e);
    return res.status(500).send({ status: 'error', msg: 'some error occurred', error: e.message });
  }
});

module.exports = router;
