create table if not exists member
(
    id         uuid      not null primary key,
    created_at timestamp not null,
    updated_at timestamp not null,
    deleted_at timestamp,
    version    bigint    not null default 1,
    contest_id uuid,
    type       text      not null,
    name       text      not null,
    login      text      not null,
    password   text      not null,
    ip         text,
    constraint fk_contest_id foreign key (contest_id) references contest (id),
    constraint uq_member_id_contest_id unique (id, contest_id)
);

create unique index if not exists idx_member_login_contest_active on member (login, contest_id) where deleted_at is null;
create index if not exists idx_member_contest_id on member (contest_id);
create index if not exists idx_member_login on member (login);

create table if not exists member_aud
(
    rev            bigint    not null,
    revtype        smallint  not null,
    id             uuid      not null,
    created_at     timestamp not null,
    updated_at     timestamp not null,
    deleted_at     timestamp,
    deleted_at_mod boolean   not null default false,
    version        bigint    not null,
    contest_id     uuid,
    type           text      not null,
    type_mod       boolean   not null default false,
    name           text      not null,
    name_mod       boolean   not null default false,
    login          text      not null,
    login_mod      boolean   not null default false,
    password       text      not null,
    password_mod   boolean   not null default false,
    ip             text,
    ip_mod         boolean   not null default false,
    primary key (rev, id),
    constraint fk_contest_id foreign key (contest_id) references contest (id),
    constraint fk_rev foreign key (rev) references revinfo (rev)
);

WITH inserted_member AS (
    INSERT INTO member (id, created_at, updated_at, contest_id, type, name, login, password, version)
    VALUES ('00000000-0000-0000-0000-000000000000', now(), now(), null, 'ROOT', 'Root', 'root', '', 1)
    ON CONFLICT (id) DO NOTHING
    RETURNING id, created_at, updated_at, contest_id, type, name, login, password, version
),
inserted_revinfo AS (
    INSERT INTO revinfo (rev, "timestamp")
    SELECT nextval('revinfo_seq'), now()
    FROM inserted_member
    WHERE NOT EXISTS (
        SELECT 1
        FROM member_aud ma
        JOIN inserted_member im ON ma.id = im.id
        WHERE ma.revtype = 0
    )
    RETURNING rev, "timestamp"
)
INSERT INTO member_aud (rev, revtype, id, created_at, updated_at, contest_id, type, name, login, password, version)
SELECT
    ir.rev,
    0,
    im.id,
    im.created_at,
    im.updated_at,
    im.contest_id,
    im.type,
    im.name,
    im.login,
    im.password,
    im.version
FROM inserted_member im
CROSS JOIN inserted_revinfo ir
WHERE NOT EXISTS (
    SELECT 1
    FROM member_aud ma
    WHERE ma.id = im.id
      AND ma.rev = ir.rev
      AND ma.revtype = 0
);
