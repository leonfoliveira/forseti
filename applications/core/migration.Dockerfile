FROM flyway/flyway:11.20.3-alpine

COPY . /flyway/sql

CMD ["migrate"]
