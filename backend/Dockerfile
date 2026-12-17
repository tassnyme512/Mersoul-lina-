FROM node:22-alpine

WORKDIR /app

# The Prisma schema is copied before installing: npm ci generates the Prisma client (postinstall).
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci --legacy-peer-deps

COPY . .

EXPOSE 3001

CMD ["npm", "run", "start:dev"]
