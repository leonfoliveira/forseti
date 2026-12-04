FROM flyway/flyway:11.9.2-alpine

COPY . /flyway/sql

CMD ["migrate"]
