// Vercel entry: every request comes here (see vercel.json). Locally, use `npm start` instead.
const app = require('../src/app');
const connectDB = require('../src/config/db');

let ready = null;

module.exports = async (req, res) => {
  ready ??= connectDB().catch((err) => { ready = null; throw err; }); // connect once per instance
  await ready;
  return app(req, res);
};
