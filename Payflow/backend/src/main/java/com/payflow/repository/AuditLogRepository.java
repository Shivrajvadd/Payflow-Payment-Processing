package com.payflow.repository;

import com.payflow.domain.AuditLog;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface AuditLogRepository extends MongoRepository<AuditLog, String> {
    List<AuditLog> findByPaymentIdOrderByTimestampAsc(String paymentId);
}
