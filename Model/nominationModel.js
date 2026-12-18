const mongoose = require('mongoose');

const nominationSchema = new mongoose.Schema(
  {
    nominationId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'users',
      required: true,
    },
    awardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'awards',
      required: true,
    },
    nominationType: {
      type: String,
      enum: ['Self', 'Someone'],
      required: [true, 'Nomination type is required'],
    },
    nomineeName: {
      type: String,
      required: [true, 'Nominee name is required'],
      trim: true,
      minlength: [2, 'Nominee name must be at least 2 characters'],
    },
    ageGroup: {
      type: String,
      enum: ['8-17', '18-25', '26-40', '41+'],
      required: [true, 'Age group is required'],
    },
    mobile: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true,
      match: [/^[0-9+\-\s]{7,15}$/, 'Please provide a valid mobile number'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    socialUrl: {
      type: String,
      required: [true, 'Social media profile URL is required'],
      trim: true,
    },
    bio: {
      type: String,
      required: [true, 'Introduction or short biography is required'],
      trim: true,
      minlength: [10, 'Biography must be at least 10 characters'],
      maxlength: [1500, 'Biography cannot exceed 1500 characters'],
    },
    guardianName: {
      type: String,
      trim: true,
      default: '',
    },
    guardianContact: {
      type: String,
      trim: true,
      default: '',
    },
    guardianRelation: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['Pending', 'Accepted', 'Rejected'],
      default: 'Pending',
    },
    adminRemarks: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate nominations for the same user in the same award category
nominationSchema.index({ userId: 1, awardId: 1 }, { unique: true });

const nominations = mongoose.model('nominations', nominationSchema);

module.exports = nominations;
