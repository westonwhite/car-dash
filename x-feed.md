# Mission Control X feed

`x-feed.json` is a public-post snapshot for [x.html](x.html). It is not produced by a GitHub Action, the Cloudflare worker, or a box cron.

Refresh it about once an hour with Grok Bot (X search tools, not a stored X API token and not `api.x.com` from a script):

1. Search the accounts listed in `x-feed.json` with a start time of 48 hours ago, `sort_order` recency, replies omitted.
2. Keep posts from roughly the last 24 hours. If a section would have fewer than about 5 posts, widen that section to 36 and then 48 hours.
3. Cap busy accounts so Tesla is not only Elon or Whole Mars, and Deals is not an unbounded dump. About 30 posts per section is enough.
4. Write `x-feed.json` in the existing schema (`updated`, `source`, `accounts`, `posts` with `id`, `url`, `text`, `created_at`, `name`, `username`, `avatar`, `image`, `category`, `likes`, `reposts`; `quotes` optional).
5. Commit and push (or open a PR) so GitHub Pages can serve the new snapshot.

The page itself drops anything older than the cutoff, sorts Deals by recency, and sorts the other sections by recency with popular posts boosted. Do not put X tokens in this repo, in GitHub Actions, or in the Tesla worker.
