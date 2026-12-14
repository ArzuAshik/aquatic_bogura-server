const mongoose = require('mongoose');
const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const Review = require('../models/Review');
const Product = require('../models/Product');
const Order = require('../models/Order');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');

const router = Router();

// Create review (customer)
router.post(
  '/',
  authenticate,
  authorize('customer'),
  asyncHandler(async (req, res) => {
    const { product, rating, title, comment } = req.body;
    if (!mongoose.isValidObjectId(product) || !(await Product.exists({ _id: product, status: 'active' }))) {
      throw ApiError.notFound('Product not found');
    }
    // Only buyers review: the customer must have a delivered order with this product.
    if (!(await Order.exists({ customer: req.user._id, 'items.product': product, status: 'delivered' }))) {
      throw ApiError.forbidden('You can review a product after you receive it');
    }
    const existing = await Review.findOne({ customer: req.user._id, product });
    if (existing) throw ApiError.conflict('You already reviewed this product');
    const review = await Review.create({
      customer: req.user._id,
      product,
      rating,
      title,
      comment,
    });
    ApiResponse.created(res, review, 'Review submitted');
  })
);

// Get reviews for a product (public)
router.get(
  '/product/:productId',
  asyncHandler(async (req, res) => {
    const { page = 1, limit = 20 } = req.query;
    const filter = { product: req.params.productId, status: 'approved' };
    const total = await Review.countDocuments(filter);
    const reviews = await Review.find(filter)
      .populate('customer', 'name avatar')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    ApiResponse.paginated(res, reviews, total, parseInt(page), parseInt(limit));
  })
);

// Approve/reject review (admin)
router.patch(
  '/:id/status',
  authenticate,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const { status } = req.body;
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true } // enum: pending/approved/rejected
    );
    if (!review) throw ApiError.notFound('Review not found');
    ApiResponse.success(res, review, `Review ${status}`);
  })
);

// List all reviews (admin)
router.get(
  '/',
  authenticate,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const { status, product, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (product) filter.product = product;
    const total = await Review.countDocuments(filter);
    const reviews = await Review.find(filter)
      .populate('customer', 'name email')
      .populate('product', 'name slug')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    ApiResponse.paginated(res, reviews, total, parseInt(page), parseInt(limit));
  })
);

module.exports = router;
