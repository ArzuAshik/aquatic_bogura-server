const cartService = require('../services/cart.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');

const getCart = asyncHandler(async (req, res) => {
  const cart = await cartService.getCart(req.user._id);
  ApiResponse.success(res, cart);
});

const addItem = asyncHandler(async (req, res) => {
  const { productId, quantity } = req.body;
  const cart = await cartService.addItem(req.user._id, productId, quantity);
  ApiResponse.success(res, cart, 'Item added to cart');
});

const updateItem = asyncHandler(async (req, res) => {
  const { quantity } = req.body;
  const cart = await cartService.updateItem(req.user._id, req.params.productId, quantity);
  ApiResponse.success(res, cart, 'Cart updated');
});

const removeItem = asyncHandler(async (req, res) => {
  const cart = await cartService.removeItem(req.user._id, req.params.productId);
  ApiResponse.success(res, cart, 'Item removed from cart');
});

const clearCart = asyncHandler(async (req, res) => {
  const cart = await cartService.clearCart(req.user._id);
  ApiResponse.success(res, cart, 'Cart cleared');
});

module.exports = { getCart, addItem, updateItem, removeItem, clearCart };
