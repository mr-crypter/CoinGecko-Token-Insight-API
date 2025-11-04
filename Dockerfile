# Use a lightweight Node.js image
FROM node:20-alpine AS base

ENV NODE_ENV=production
WORKDIR /app

# Install only production dependencies
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy application source
COPY src ./src

# Expose the application port
EXPOSE 3000

# Optional healthcheck hitting /health
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:${PORT:-3000}/health || exit 1

# Run the server
CMD ["node", "src/server.js"]


