package com.payflow.service;

import com.payflow.domain.AuditLog;
import com.payflow.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public void log(String paymentId, String event, BigDecimal amount,
                    String senderId, String receiverId, Map<String, Object> metadata) {
        AuditLog log = AuditLog.builder()
                .paymentId(paymentId)
                .event(event)
                .amount(amount)
                .senderId(senderId)
                .receiverId(receiverId)
                .timestamp(LocalDateTime.now())
                .metadata(metadata)
                .build();
        auditLogRepository.save(log);
    }

    public List<AuditLog> getAuditLogs(String paymentId) {
        return auditLogRepository.findByPaymentIdOrderByTimestampAsc(paymentId);
    }
}
