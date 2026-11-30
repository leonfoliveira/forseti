package com.forsetijudge.core.port.output.concurrency

import java.util.UUID

interface LeaderboardBuilderLocker {
    /**
     * Acquires a lock for the given contestId. If the lock is already held by another thread, the current thread will wait until the lock is released.
     *
     * @param contestId The unique identifier of the contest for which the lock is to be acquired.
     * @throws InterruptedException If the current thread is interrupted while waiting for the lock.
     */
    fun acquire(contestId: UUID)

    /**
     * Releases the lock for the given contestId. If the current thread does not hold the lock, an IllegalMonitorStateException will be thrown.
     *
     * @param contestId The unique identifier of the contest for which the lock is to be released.
     * @throws IllegalMonitorStateException If the current thread does not hold the lock for the given key.
     */
    fun release(contestId: UUID)
}
