# ---- Builder ----
FROM node:26-alpine AS builder

WORKDIR /app

ENV NODE_ENV=production

ARG ENV
ARG LOG_LEVEL
ARG API_URL
ARG VERSION
ARG FARO_URL

ENV VITE_ENV=$ENV
ENV VITE_LOG_LEVEL=$LOG_LEVEL
ENV VITE_FARO_URL=$FARO_URL
ENV VITE_API_URL=$API_URL
ENV VITE_VERSION=$VERSION

COPY package.json package-lock.json ./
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