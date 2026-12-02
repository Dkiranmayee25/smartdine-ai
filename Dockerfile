# SmartDine AI - Cloud Run image (Node 20, builds React + server, then runs it)
FROM node:20-slim

WORKDIR /app

# Install all dependencies first (needed to build TypeScript and Vite)
COPY package*.json ./
RUN npm ci

# Copy the project and build it
COPY . .
RUN npm run build

# Remove dev-only packages to keep the image small
RUN npm prune --omit=dev

ENV NODE_ENV=production
# Cloud Run sets PORT automatically; 8080 is the fallback
ENV PORT=8080
EXPOSE 8080

CMD ["npm", "start"]
