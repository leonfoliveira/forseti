create table if not exists print_request
(
    id            uuid      not null primary key,
    created_at    timestamp not null,
    updated_at    timestamp not null,
    deleted_at    timestamp,
    version       bigint    not null default 1,
    submission_id uuid      not null,
    status        text      not null,
    constraint fk_print_request_submission_id foreign key (submission_id) references submission (id)
);

create index if not exists idx_print_request_submission_id on print_request (submission_id);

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
    submission_id  uuid      not null,
    status         text      not null,
    status_mod     boolean   not null default false,
    primary key (rev, id),
    constraint fk_print_request_submission_id foreign key (submission_id) references submission (id),
    constraint fk_rev foreign key (rev) references revinfo (rev)
);