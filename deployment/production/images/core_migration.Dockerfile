FROM flyway/flyway:11.9.2-alpine

COPY --chmod=444 . /flyway/sql
