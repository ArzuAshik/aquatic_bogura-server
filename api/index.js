// Vercel entry: every request comes here (see vercel.json). Locally, use `npm start` instead.
import app from '../src/app.js';
import connectDB from '../src/config/db.js';

let ready = null;

export default async (req, res) => {
  ready ??= connectDB().catch((err) => { ready = null; throw err; }); // connect once per instance
  await ready;
  return app(req, res);
};
