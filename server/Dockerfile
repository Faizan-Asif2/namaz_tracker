FROM node:22-slim

WORKDIR /app

# Install server dependencies and generate Prisma client
COPY package*.json ./
RUN npm ci --omit=dev

COPY prisma ./prisma
RUN npx prisma generate

COPY src ./src

ENV NODE_ENV=production
EXPOSE 5000

# Run pending migrations on startup and start the Express server + node-cron scheduler
CMD ["sh", "-c", "npx prisma migrate deploy && node src/server.js"]
