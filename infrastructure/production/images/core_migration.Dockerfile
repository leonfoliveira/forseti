FROM flyway/flyway:11.9.2-alpine

# The migrations folder, passed as the named build context "migration".
COPY --from=migration --chmod=444 . /flyway/sql
