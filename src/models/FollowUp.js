const mongoose = require('mongoose');

const followUpSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productSnapshot: {
      name: String,
      quantity: Number,
      expectedConsumptionDays: Number,
      reminderOffset: { type: Number, default: 10 },
    },
    purchaseDate: {
      type: Date,
      required: true,
    },
    expectedFinishDate: {
      type: Date,
      required: true,
    },
    daysRemaining: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'contacted', 'snoozed'],
      default: 'pending',
    },
    notes: [
      {
        text: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
    contactedAt: Date,
    snoozedUntil: Date,
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

followUpSchema.index({ customer: 1, status: 1 });
followUpSchema.index({ expectedFinishDate: 1 });
followUpSchema.index({ status: 1, expectedFinishDate: 1 });

module.exports = mongoose.model('FollowUp', followUpSchema);
