const nock = require('nock');
const { fetchTokenDetails, fetchMarketChart } = require('../src/services/coingecko');

const BASE = 'https://api.coingecko.com';

afterEach(() => {
  nock.cleanAll();
});

test('fetchTokenDetails returns mapped data on success', async () => {
  nock(BASE)
    .get('/api/v3/coins/chainlink')
    .query(true)
    .reply(200, {
      id: 'chainlink',
      symbol: 'link',
      name: 'Chainlink',
      market_data: {
        current_price: { usd: 10 },
        market_cap: { usd: 1000 },
        total_volume: { usd: 500 },
        price_change_percentage_24h: 1.23,
      },
    });

  const data = await fetchTokenDetails('chainlink', 'usd');
  expect(data).toMatchObject({
    id: 'chainlink',
    symbol: 'link',
    name: 'Chainlink',
    current_price: 10,
    market_cap: 1000,
    total_volume: 500,
    price_change_percentage_24h: 1.23,
  });
});

test('fetchTokenDetails returns null for 404', async () => {
  nock(BASE).get('/api/v3/coins/unknown-token').query(true).reply(404);
  const data = await fetchTokenDetails('unknown-token', 'usd');
  expect(data).toBeNull();
});

test('fetchTokenDetails throws 503 on rate limit', async () => {
  nock(BASE).get('/api/v3/coins/chainlink').query(true).reply(429);
  await expect(fetchTokenDetails('chainlink', 'usd')).rejects.toMatchObject({ statusCode: 503 });
});

test('fetchMarketChart returns prices array', async () => {
  nock(BASE)
    .get('/api/v3/coins/chainlink/market_chart')
    .query(true)
    .reply(200, { prices: [[1, 10], [2, 11]] });

  const chart = await fetchMarketChart('chainlink', 'usd', 7);
  expect(chart.prices).toHaveLength(2);
});


