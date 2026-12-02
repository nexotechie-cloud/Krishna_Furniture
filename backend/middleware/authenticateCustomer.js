'use strict';

const { authenticate } = require('./authenticate');
const { findCustomerForUser } = require('../services/customerActivityService');

async function authenticateCustomer(req, res, next) {
  return authenticate(req, res, async (error) => {
    if (error) return next(error);
    try {
      const customer = await findCustomerForUser(req.user);
      if (!customer) return res.status(403).json({ success: false, message: 'A signed-in customer account is required' });
      req.customer = customer;
      return next();
    } catch (failure) {
      console.error('Customer authentication failed:', failure);
      return res.status(500).json({ success: false, message: 'Unable to verify customer account' });
    }
  });
}

module.exports = { authenticateCustomer };
