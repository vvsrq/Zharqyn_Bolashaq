# ---- builder ----
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Если фронт читает API URL на этапе сборки через VITE_API_URL —
# передавайте его через --build-arg при docker compose build
ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}

RUN npm run build

# ---- runtime ----
FROM nginx:1.27-alpine

# non-root пользователь уже создан в образе nginx как nginx:nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
