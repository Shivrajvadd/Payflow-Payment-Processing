package com.payflow.domain;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

@Document(collection = "audit_logs")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuditLog {

    @Id
    private String id;

    private String paymentId;
    private String event;
    private BigDecimal amount;
    private String senderId;
    private String receiverId;
    private LocalDateTime timestamp;
    private Map<String, Object> metadata;
}
