const mongoose = require("mongoose");

// Shares the "user" collection with Better Auth (which owns password,
// sessions, emailVerified, image, timestamps). Fields the app writes
// must be declared here, or `doc.field = x; doc.save()` is not persisted.
const userSchema = new mongoose.Schema(
  {
    name: String,
    email: String,
    phone: String,
    avatar: String,
    role: { type: String, enum: ["admin", "customer"], default: "customer" },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    addresses: { type: Array, default: undefined },
    deletedAt: { type: Date, default: null },
  },
  { collection: "user", strict: false },
);

module.exports = mongoose.model("User", userSchema);
