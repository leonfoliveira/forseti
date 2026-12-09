create table if not exists attachment
(
    id           uuid      not null primary key,
    created_at   timestamp not null,
    updated_at   timestamp not null,
    deleted_at   timestamp,
    version      bigint    not null default 1,
    contest_id   uuid      not null,
    member_id    uuid,
    filename     text      not null,
    content_type text      not null,
    context      text      not null,
    is_commited  boolean   not null default false,
    constraint fk_contest_id foreign key (contest_id) references contest (id),
    constraint fk_member_id foreign key (member_id) references member (id),
    constraint uq_attachment_id_contest_id unique (id, contest_id)
);

create index if not exists idx_attachment_contest_id on attachment (contest_id);
create index if not exists idx_attachment_member_id on attachment (member_id);

create table if not exists attachment_aud
(
    rev             bigint    not null,
    revtype         smallint  not null,
    id              uuid      not null,
    created_at      timestamp not null,
    updated_at      timestamp not null,
    deleted_at      timestamp,
    deleted_at_mod  boolean   not null default false,
    version         bigint    not null,
    contest_id      uuid      not null,
    member_id       uuid,
    filename        text      not null,
    content_type    text      not null,
    context         text      not null,
    is_commited     boolean   not null default false,
    is_commited_mod boolean   not null default false,
    primary key (rev, id),
    constraint fk_rev foreign key (rev) references revinfo (rev),
    constraint fk_contest_id foreign key (contest_id) references contest (id),
    constraint fk_member_id foreign key (member_id) references member (id)
);
