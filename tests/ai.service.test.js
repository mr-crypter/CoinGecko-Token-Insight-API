jest.mock('@google/generative-ai', () => {
  return {
    GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
      getGenerativeModel: jest.fn().mockImplementation(() => ({
        generateContent: jest.fn().mockResolvedValue({ response: { text: () => '{"reasoning":"ok","sentiment":"Neutral"}' } })
      }))
    }))
  };
});

process.env.GOOGLE_API_KEY = 'test-key';

const { generateInsight } = require('../src/services/ai');

test('generateInsight parses valid JSON', async () => {
  const token = { id: 'chainlink', name: 'Chainlink', symbol: 'link', current_price: 1, market_cap: 1, price_change_percentage_24h: 0 };
  const out = await generateInsight({ token, history: { prices: [[1, 1], [2, 1.2]] }, vs_currency: 'usd' });
  expect(out).toEqual({ reasoning: 'ok', sentiment: 'Neutral' });
});

test('generateInsight falls back on malformed JSON', async () => {
  const { GoogleGenerativeAI } = require('@google/generative-ai');
  GoogleGenerativeAI.mockImplementation(() => ({
    getGenerativeModel: () => ({
      generateContent: async () => ({ response: { text: () => 'not json' } }),
    }),
  }));

  const token = { id: 'chainlink', name: 'Chainlink', symbol: 'link', current_price: 1, market_cap: 1, price_change_percentage_24h: 0 };
  const out = await generateInsight({ token, history: { prices: [] }, vs_currency: 'usd' });
  expect(out).toEqual({ reasoning: 'AI response could not be parsed reliably.', sentiment: 'Neutral' });
});


