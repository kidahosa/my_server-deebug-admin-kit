const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please add a name'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Please add an email'],
    unique: true,
    match: [
      /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
      'Please add a valid email'
    ]
  },
  password: {
    type: String,
    required: [true, 'Please add a password'],
    minlength: 6,
    select: false, //This is a security feature. By default, MongoDB queries will NOT return the password field.
  },
  role: {
    type: String,
    enum: ['ADMIN', 'MANAGER', 'STAFF'],
    default: 'STAFF'
  },
  department: {
    type: String,
    required: [true, 'Please add a department']
  },
  resetPasswordToken: String,
  resetPasswordExpire: Date,
}, { timestamps: true });
/**
 * Here, you did NOT specify a collection name.
 * So Mongoose automatically creates one based on the model name:
 * Mongoose converts it to:
 * - lowercase
 * - pluralized
 * So the collection becomes: staffs
 */
module.exports = mongoose.model('Staff', staffSchema);
