# ---- Builder ----
FROM node:26-alpine AS builder

WORKDIR /app

ENV NODE_ENV=production

ARG ENV
ARG LOG_LEVEL
ARG API_URL
ARG WEBAPP_URL
ARG VERSION
ARG RUM_APP_MONITOR_ID
ARG RUM_IDENTITY_POOL_ID
ARG RUM_REGION

ENV VITE_ENV=$ENV
ENV VITE_LOG_LEVEL=$LOG_LEVEL
ENV VITE_RUM_APP_MONITOR_ID=$RUM_APP_MONITOR_ID
ENV VITE_RUM_IDENTITY_POOL_ID=$RUM_IDENTITY_POOL_ID
ENV VITE_RUM_REGION=$RUM_REGION
ENV VITE_API_URL=$API_URL
ENV VITE_WEBAPP_URL=$WEBAPP_URL
ENV VITE_VERSION=$VERSION

COPY package.json package-lock.json .npmrc ./
RUN npm ci --include=dev

COPY . .

RUN npm run build

# ---- Runner ----

FROM nginx:alpine AS runner

RUN apk add --no-cache curl

COPY --from=builder /app/dist /usr/share/nginx/html
COPY entrypoint.sh /entrypoint.sh
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

RUN chmod +x /entrypoint.sh
ENTRYPOINT ["/entrypoint.sh"]