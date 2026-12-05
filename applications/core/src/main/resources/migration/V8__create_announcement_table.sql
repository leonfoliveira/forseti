create table if not exists announcement
(
    id         uuid      not null primary key,
    created_at timestamp not null,
    updated_at timestamp not null,
    deleted_at timestamp,
    version    bigint    not null default 1,
    contest_id uuid      not null,
    member_id  uuid      not null,
    text       text      not null,
    constraint fk_announcement_contest_id foreign key (contest_id) references contest (id),
    constraint fk_announcement_member_id foreign key (member_id) references member (id)
);

create index if not exists idx_announcement_contest_id on announcement (contest_id);
create index if not exists idx_announcement_member_id on announcement (member_id);

create table if not exists announcement_aud
(
    rev            bigint    not null,
    revtype        smallint  not null,
    id             uuid      not null,
    created_at     timestamp not null,
    updated_at     timestamp not null,
    deleted_at     timestamp,
    deleted_at_mod boolean   not null default false,
    version        bigint    not null default 1,
    contest_id     uuid      not null,
    member_id      uuid      not null,
    text           text      not null,
    primary key (rev, id),
    constraint fk_announcement_contest_id foreign key (contest_id) references contest (id),
    constraint fk_announcement_member_id foreign key (member_id) references member (id),
    constraint fk_rev foreign key (rev) references revinfo (rev)
);