const jwt = require('jsonwebtoken');
const Staff = require('../models/Staff');

const validate_user = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      // Get token from header
      token = req.headers.authorization.split(' ')[1];

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Get user from the token
      req.user = await Staff.findById(decoded.id).select('-password');

      if (!req.user) {
        return res.status(401).send({ status: 'error', msg: 'Not authorized, user not found' });
      }

      next();
    } catch (error) {
      console.error(error);
      return res.status(401).send({ status: 'error', msg: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    return res.status(401).send({ status: 'error', msg: 'Not authorized, no token' });
  }
};

module.exports = { validate_user };
