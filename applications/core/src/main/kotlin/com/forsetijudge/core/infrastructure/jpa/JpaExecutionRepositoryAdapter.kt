package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Execution
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import org.springframework.stereotype.Repository

interface JpaExecutionRepository : JpaBaseRepository<Execution>

@Repository
class JpaExecutionRepositoryAdapter(
    jpaExecutionRepository: JpaExecutionRepository,
) : JpaBaseRepositoryAdapter<Execution>(jpaExecutionRepository),
    ExecutionRepository
