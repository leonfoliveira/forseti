FROM node:24-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY tsconfig.json build.mjs ./
COPY src ./src
RUN npm run build

FROM public.ecr.aws/lambda/nodejs:24

ADD https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /opt/rds-ca/global-bundle.pem
RUN chmod 644 /opt/rds-ca/global-bundle.pem
ENV NODE_EXTRA_CA_CERTS=/opt/rds-ca/global-bundle.pem \
    NODE_OPTIONS=--enable-source-maps

COPY --from=builder /app/dist/ ${LAMBDA_TASK_ROOT}/
