const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Payment = require('../models/Payment');
const { initializeTransaction, verifyTransaction } = require('../utils/payment');

// @desc    Initialize Paystack transaction
// @route   POST /api/payments/initialize
router.post('/initialize', async (req, res) => {
  const { email, amount } = req.body;

  if (!email || !amount) {
    return res.status(400).json({ status: 'error', msg: 'Email and amount are required' });
  }

  try {
    const result = await initializeTransaction(email, amount);

    if (!result.status) {
      return res.status(400).json({ status: 'error', msg: result.message });
    }

    // Save pending transaction to database
    const newPayment = new Payment({
      email,
      amount,
      reference: result.data.reference,
      status: 'pending',
    });
    
    await newPayment.save();

    return res.status(200).json({
      status: 'success',
      msg: 'Transaction initialized',
      data: result.data,
    });
  } catch (error) {
    console.error('Paystack initialization error:', error);
    return res.status(500).json({ status: 'error', msg: 'Server Error', error: error.message });
  }
});

// @desc    Verify Paystack transaction
// @route   GET /api/payments/verify/:reference
router.get('/verify/:reference', async (req, res) => {
  const { reference } = req.params;

  try {
    const result = await verifyTransaction(reference);

    if (!result.status) {
      return res.status(400).json({ status: 'error', msg: result.message });
    }

    const paystackData = result.data;

    // Find the payment record
    const payment = await Payment.findOne({ reference });

    if (!payment) {
      return res.status(404).json({ status: 'error', msg: 'Payment record not found' });
    }

    // Update the status based on Paystack's response
    if (paystackData.status === 'success') {
      payment.status = 'success';
    } else if (paystackData.status === 'abandoned' || paystackData.status === 'failed') {
      payment.status = 'failed';
    }

    await payment.save();

    return res.status(200).json({
      status: 'success',
      msg: 'Transaction verified',
      data: {
        paymentStatus: payment.status,
        paystackStatus: paystackData.status,
        amount: payment.amount,
        reference: payment.reference
      },
    });
  } catch (error) {
    console.error('Paystack verification error:', error);
    return res.status(500).json({ status: 'error', msg: 'Server Error', error: error.message });
  }
});

// @desc    Paystack Webhook
// @route   POST /api/payments/webhook
router.post('/webhook', async (req, res) => {
  try {
    const signature = req.headers['x-paystack-signature'];

    if (!signature) {
      return res.sendStatus(400);
    }

    // Verify signature
    const hash = crypto
      .createHmac('sha512', process.env.PAYSTACK_SECRET_KEY)
      .update(req.rawBody)
      .digest('hex');

    if (hash !== signature) {
      return res.sendStatus(400);
    }

    const event = req.body;

    // Handle the charge.success event
    if (event.event === 'charge.success') {
      const { reference } = event.data;

      // Update the payment record
      const payment = await Payment.findOne({ reference });

      if (payment && payment.status !== 'success') {
        payment.status = 'success';
        await payment.save();
        console.log(`Payment ${reference} successfully updated via webhook.`);
      }
    }

    return res.sendStatus(200);
  } catch (error) {
    console.error('Webhook error:', error);
    return res.sendStatus(500);
  }
});

module.exports = router;
