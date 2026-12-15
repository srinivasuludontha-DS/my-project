# ---- build the dashboard ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- run the dashboard server ----
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=5173
ENV DATA_DIR=/app/storage
COPY --from=build /app/dist ./dist
COPY server ./server
RUN mkdir -p /app/storage
# Uploaded data lives here – mount persistent storage on this path so it survives redeploys
VOLUME ["/app/storage"]
EXPOSE 5173
CMD ["node", "server/index.mjs"]
