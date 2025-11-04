## Token Insight API

Node.js Express service that fetches token market data (CoinGecko), calls a Gemini model to generate insights, and optionally persists results to Supabase.

### Prerequisites

- Node.js 20+
- npm 10+
- (Optional) Docker 24+

### Environment variables

Create a `.env` file in the project root:

```
PORT=3000
GOOGLE_API_KEY=your_gemini_key
GEMINI_MODEL=gemini-pro
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_service_or_anon_key
```

Notes:
- `GOOGLE_API_KEY` is required for generating insights.
- `SUPABASE_*` are optional; if provided, insights are saved best-effort.

### Local development

1) Install dependencies
```
npm install
```

2) Start the dev server (auto-restart)
```
npm run dev
```

3) Health check
```
curl http://localhost:3000/health
```

### Running tests

```
npm test
```

Or run in a throwaway container (no local Node required):

```
docker run --rm -w /app -v "$PWD:/app" node:20-alpine sh -lc "npm ci && npm test"
```

### Docker

Build the image:
```
docker build -t token-insight .
```

Run the container:
```
docker run --rm -p 3000:3000 \
  -e PORT=3000 \
  -e SUPABASE_URL=your_value \
  -e SUPABASE_KEY=your_value \
  -e GOOGLE_API_KEY=your_value \
  --name token-insight \
  token-insight
```

Health check:
```
curl http://localhost:3000/health
```

### API

- Health: `GET /health`
- Generate insight: `POST /api/token/:id/insight`

Request body (optional):
```
{
  "vs_currency": "usd",
  "history_days": 30
}
```

Example:
```
curl -X POST http://localhost:3000/api/token/chainlink/insight \
  -H "Content-Type: application/json" \
  -d '{ "vs_currency": "usd", "history_days": 7 }'
```

### Example response

```
{
  "source": "coingecko",
  "token": {
    "id": "chainlink",
    "symbol": "link",
    "name": "Chainlink",
    "market_data": {
      "current_price_usd": 7.23,
      "market_cap_usd": 3500000000,
      "total_volume_usd": 120000000,
      "price_change_percentage_24h": -1.2
    }
  },
  "insight": {
    "reasoning": "...",
    "sentiment": "Neutral"
  },
  "model": { "provider": "gemini", "model": "gemini-pro" }
}
```

### Postman collection

Import `Token_Insight_API.postman_collection.json` and use the pre-defined requests for quick testing.

### Supabase table

See `supabase_schema.sql` for the `token_insights` table schema.

