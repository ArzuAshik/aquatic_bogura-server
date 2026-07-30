const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {},
  { collection: "user", strict: false },
);

module.exports = mongoose.model("User", userSchema);
