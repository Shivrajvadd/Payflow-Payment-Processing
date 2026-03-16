package com.payflow.repository;

import com.payflow.domain.Account;
import com.payflow.domain.Payment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface PaymentRepository extends JpaRepository<Payment, UUID> {

    Optional<Payment> findByIdempotencyKey(String idempotencyKey);

    /** Per-user history — accounts are JOIN FETCHed to avoid lazy-load issues. */
    @Query("""
        SELECT p FROM Payment p
        JOIN FETCH p.senderAccount
        JOIN FETCH p.receiverAccount
        WHERE p.senderAccount = :account OR p.receiverAccount = :account
        ORDER BY p.createdAt DESC
        """)
    Page<Payment> findAllByAccount(Account account, Pageable pageable);

    /** Admin — all payments with accounts eagerly loaded. */
    @Query(value = """
        SELECT p FROM Payment p
        JOIN FETCH p.senderAccount
        JOIN FETCH p.receiverAccount
        ORDER BY p.createdAt DESC
        """,
        countQuery = "SELECT COUNT(p) FROM Payment p")
    Page<Payment> findAllWithAccounts(Pageable pageable);
}
