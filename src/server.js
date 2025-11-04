require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pino = require('pino');

const tokenRouter = require('./routes/token');

const app = express();
const logger = pino();

app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/token', tokenRouter);

// Global error handler
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  logger.error({ err }, 'Unhandled error');
  const status = err.statusCode || 500;
  const message = err.publicMessage || 'Internal server error';
  res.status(status).json({ error: message });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  logger.info(`Server listening on port ${PORT}`);
});


