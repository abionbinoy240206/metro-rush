# Metro Rush

Original 3-lane endless runner (Three.js) served by a Cloudflare Worker, with an online leaderboard stored in KV.

## Run / deploy

```bash
npm install
npx wrangler dev        # local test at http://localhost:8787
npx wrangler deploy     # publish
```

`wrangler.jsonc` already binds your KV namespace as `KV`.

## Controls

- Left / Right (or A / D): change lane
- Up / W / Space: jump (you can land on low cargo cars and ride them)
- Down / S: roll under overhead bars (in the air: fast-fall)
- Touch: swipe, tap to jump

## API

- `GET /api/leaderboard?n=10` returns the top scores
- `POST /api/score` with `{name, score, coins, duration, ch}` saves a score (kept only if it beats that name's best)

## Notes

- KV free plan allows 1,000 writes/day. The game only posts when a run beats the local best, and each save costs about 3 writes.
- Names are not authenticated; anyone can post under any name. Add a login or signed tokens if you need real anti-cheat.
