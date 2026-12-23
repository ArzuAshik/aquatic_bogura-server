# Aquatic Bogura — API server

Express + MongoDB API for the Aquatic Bogura shop. Login is handled by Better Auth in the
client app; this server reads the same login cookie and the same database.

Data model: [ER diagram](docs/er-diagram.pdf) (A4). Open `docs/er-diagram.html` for the
interactive version. Rebuild after model changes: `node docs/er-diagram.build.mjs docs/er-diagram.html`.

## Run locally

Needs Node 20+ and MongoDB.

```bash
# 1. MongoDB (skip if you already have one)
docker run -d --name arzu-mongo -p 27017:27017 -v arzu-mongo-data:/data/db mongo:7

# 2. Settings
cp .env.example .env        # BETTER_AUTH_SECRET must match the client's

# 3. Install, create the admin + categories, start
npm install
npm run seed                # admin@aquaticbogura.com / admin123
npm run seed:fake           # optional demo data: 91 products, 80 customers, 600 orders
                            # (--reset replaces it; PIXABAY_KEY=... for real product photos)
npm start                   # http://localhost:5000  (npm run dev = auto-restart)
```

Start the client too (see the client README). Open the shop at http://localhost:3000.

## Tests

Tests run against a throwaway database, never the real one:

```bash
PORT=5050 MONGO_URI=mongodb://localhost:27017/aquatic_test npm start &
MONGO_URI=mongodb://localhost:27017/aquatic_test npm run seed
BASE_URL=http://localhost:5050 node --test test/smoke.test.js test/image.test.js
node --test test/agent.test.js   # starts its own server and fake AI
```

## Deploy on Vercel

1. Create a MongoDB Atlas database. Copy its connection string with the database name in it:
   `mongodb+srv://USER:PASS@cluster.xxxx.mongodb.net/aquatic_bogura`.
   In Atlas → Network Access, allow `0.0.0.0/0` (Vercel has no fixed IP).
2. Import this repo in Vercel. Framework preset: **Other**. No build command needed.
   `vercel.json` sends every request to `api/index.js`.
3. Add the environment variables:

   | Name | Value |
   |---|---|
   | `MONGO_URI` | Atlas connection string |
   | `BETTER_AUTH_SECRET` | same value as the client |
   | `BETTER_AUTH_URL` | the client URL, e.g. `https://aquatic-bogura.vercel.app` |
   | `CORS_ORIGIN` | the client URL |
   | `NODE_ENV` | `production` |
   | `DEEPSEEK_API_KEY` | for the AI assistant (optional) |

4. Deploy. Then run the seed once from your computer against Atlas:
   `MONGO_URI="<atlas string>" npm run seed`.
5. Put this server's URL in the client's `API_URL` (see the client README).

Notes:
- Vercel limits a request body to 4.5 MB. Product images are shrunk before saving, so this is fine for normal photos.
- The AI assistant calls this API on the production domain. If you turn on Vercel Deployment Protection
  for production, set `API_SELF_URL` to a URL it can reach.
