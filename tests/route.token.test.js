const request = require('supertest');
jest.mock('../src/services/coingecko');
jest.mock('../src/services/ai');
jest.mock('../src/services/supabase');

const express = require('express');
const tokenRouter = require('../src/routes/token');
const { fetchTokenDetails, fetchMarketChart } = require('../src/services/coingecko');
const { generateInsight } = require('../src/services/ai');

const app = express();
app.use(express.json());
app.use('/api/token', tokenRouter);

beforeEach(() => {
  jest.resetAllMocks();
});

test('returns 400 for invalid body', async () => {
  const res = await request(app)
    .post('/api/token/chainlink/insight')
    .set('Content-Type', 'application/json')
    .send('{bad json');
  expect(res.status).toBe(400);
});

test('returns 404 for unknown token', async () => {
  fetchTokenDetails.mockResolvedValueOnce(null);
  const res = await request(app).post('/api/token/unknown/insight').send({});
  expect(res.status).toBe(404);
});

test('returns 503 when CoinGecko unavailable', async () => {
  const err = new Error('Market data unavailable');
  err.isCoingeckoUnavailable = true;
  err.statusCode = 503;
  fetchTokenDetails.mockRejectedValueOnce(err);
  const res = await request(app).post('/api/token/chainlink/insight').send({});
  expect(res.status).toBe(503);
});

test('returns 200 with insight on success', async () => {
  fetchTokenDetails.mockResolvedValueOnce({
    id: 'chainlink',
    symbol: 'link',
    name: 'Chainlink',
    current_price: 10,
    market_cap: 1000,
    total_volume: 100,
    price_change_percentage_24h: 1.23,
  });
  fetchMarketChart.mockResolvedValueOnce({ prices: [[1, 1], [2, 1.1]] });
  generateInsight.mockResolvedValueOnce({ reasoning: 'ok', sentiment: 'Neutral' });

  const res = await request(app)
    .post('/api/token/chainlink/insight')
    .send({ vs_currency: 'usd', history_days: 7 });
  expect(res.status).toBe(200);
  expect(res.body).toHaveProperty('token');
  expect(res.body).toHaveProperty('insight');
  expect(res.body.insight.sentiment).toBe('Neutral');
});


