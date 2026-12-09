create table if not exists print_request
(
    id            uuid      not null primary key,
    created_at    timestamp not null,
    updated_at    timestamp not null,
    deleted_at    timestamp,
    version       bigint    not null default 1,
    contest_id    uuid      not null,
    member_id     uuid      not null,
    attachment_id uuid      not null,
    status        text      not null,
    constraint fk_print_request_contest_id foreign key (contest_id) references contest (id),
    constraint fk_print_request_member_id foreign key (member_id, contest_id) references member (id, contest_id),
    constraint fk_print_request_attachment_id foreign key (attachment_id, contest_id) references attachment (id, contest_id)
);

create index if not exists idx_print_request_contest_id on print_request (contest_id);
create index if not exists idx_print_request_contest_id_member_id on print_request (contest_id, member_id);

create table if not exists print_request_aud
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
    attachment_id  uuid      not null,
    status         text      not null,
    status_mod     boolean   not null default false,
    primary key (rev, id),
    constraint fk_print_request_contest_id foreign key (contest_id) references contest (id),
    constraint fk_print_request_member_id foreign key (member_id) references member (id),
    constraint fk_print_request_attachment_id foreign key (attachment_id) references attachment (id),
    constraint fk_rev foreign key (rev) references revinfo (rev)
);