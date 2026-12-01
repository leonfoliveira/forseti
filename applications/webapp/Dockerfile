# ---- Builder ----
FROM node:26-alpine AS builder

WORKDIR /app

ENV NODE_ENV=production

ARG VITE_ENV
ARG VITE_API_URL
ARG VITE_VERSION
ARG VITE_FARO_URL
ARG VITE_FARO_SERVICE_NAME
ARG VITE_FARO_NAMESPACE

ENV VITE_ENV=$VITE_ENV
ENV VITE_FARO_URL=$VITE_FARO_URL
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_VERSION=$VITE_VERSION
ENV VITE_FARO_SERVICE_NAME=$VITE_FARO_SERVICE_NAME
ENV VITE_FARO_NAMESPACE=$VITE_FARO_NAMESPACE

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