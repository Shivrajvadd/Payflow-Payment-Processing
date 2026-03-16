package com.payflow.kafka;

import com.payflow.config.KafkaConfig;
import com.payflow.domain.Account;
import com.payflow.domain.Payment;
import com.payflow.domain.PaymentStatus;
import com.payflow.kafka.events.PaymentInitiatedEvent;
import com.payflow.kafka.events.PaymentProcessedEvent;
import com.payflow.repository.AccountRepository;
import com.payflow.repository.PaymentRepository;
import com.payflow.service.AuditService;
import com.payflow.service.IdempotencyService;
import com.payflow.service.PaymentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;

/**
 * Consumes PaymentInitiatedEvent messages from Kafka.
 *
 * Error strategy (configured in KafkaConfig):
 *   3 retries × 2 s → then publish to payments.dlq via DefaultErrorHandler.
 *
 * NOTE: @RetryableTopic is intentionally NOT used here because it conflicts
 * with @Transactional — the Spring Kafka DefaultErrorHandler handles retries
 * and DLQ routing at the container level, outside the transaction boundary.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PaymentConsumer {

    private final PaymentRepository  paymentRepository;
    private final AccountRepository  accountRepository;
    private final PaymentProducer    paymentProducer;
    private final AuditService       auditService;
    private final IdempotencyService idempotencyService;
    private final PaymentService     paymentService;

    @KafkaListener(
        topics   = KafkaConfig.TOPIC_PAYMENTS_INITIATED,
        groupId  = "payment-processor"
    )
    @Transactional
    public void processPayment(PaymentInitiatedEvent event) {
        log.info("Received PaymentInitiatedEvent paymentId={}", event.getPaymentId());

        Payment payment = paymentRepository
                .findById(UUID.fromString(event.getPaymentId()))
                .orElseThrow(() -> new IllegalStateException(
                        "Payment not found: " + event.getPaymentId()));

        if (payment.getStatus() != PaymentStatus.PENDING) {
            log.warn("Payment {} already in status {}, skipping",
                    event.getPaymentId(), payment.getStatus());
            return;
        }

        payment.setStatus(PaymentStatus.PROCESSING);
        paymentRepository.save(payment);

        auditService.log(event.getPaymentId(), "INITIATED", event.getAmount(),
                event.getSenderAccountId(), event.getReceiverAccountId(),
                Map.of("currency", event.getCurrency()));

        try {
            Account sender = accountRepository
                    .findByIdWithLock(UUID.fromString(event.getSenderAccountId()))
                    .orElseThrow(() -> new IllegalStateException("Sender account not found"));
            Account receiver = accountRepository
                    .findByIdWithLock(UUID.fromString(event.getReceiverAccountId()))
                    .orElseThrow(() -> new IllegalStateException("Receiver account not found"));

            if (sender.getBalance().compareTo(event.getAmount()) < 0) {
                throw new IllegalStateException("Insufficient funds at processing time");
            }

            sender.setBalance(sender.getBalance().subtract(event.getAmount()));
            receiver.setBalance(receiver.getBalance().add(event.getAmount()));
            accountRepository.save(sender);
            accountRepository.save(receiver);

            payment.setStatus(PaymentStatus.SUCCESS);
            paymentRepository.save(payment);

            paymentProducer.sendPaymentProcessed(PaymentProcessedEvent.builder()
                    .paymentId(event.getPaymentId())
                    .senderAccountId(event.getSenderAccountId())
                    .receiverAccountId(event.getReceiverAccountId())
                    .amount(event.getAmount())
                    .currency(event.getCurrency())
                    .status(PaymentStatus.SUCCESS)
                    .build());

            auditService.log(event.getPaymentId(), "PROCESSED", event.getAmount(),
                    event.getSenderAccountId(), event.getReceiverAccountId(),
                    Map.of("status", "SUCCESS", "currency", event.getCurrency()));

            idempotencyService.update(event.getIdempotencyKey(),
                    paymentService.toResponse(payment));

            log.info("Payment {} processed successfully", event.getPaymentId());

        } catch (Exception ex) {
            log.error("Payment {} failed: {}", event.getPaymentId(), ex.getMessage());

            payment.setStatus(PaymentStatus.FAILED);
            payment.setFailureReason(ex.getMessage());
            paymentRepository.save(payment);

            paymentProducer.sendPaymentProcessed(PaymentProcessedEvent.builder()
                    .paymentId(event.getPaymentId())
                    .senderAccountId(event.getSenderAccountId())
                    .receiverAccountId(event.getReceiverAccountId())
                    .amount(event.getAmount())
                    .currency(event.getCurrency())
                    .status(PaymentStatus.FAILED)
                    .failureReason(ex.getMessage())
                    .build());

            auditService.log(event.getPaymentId(), "FAILED", event.getAmount(),
                    event.getSenderAccountId(), event.getReceiverAccountId(),
                    Map.of("status", "FAILED", "reason", ex.getMessage()));

            idempotencyService.update(event.getIdempotencyKey(),
                    paymentService.toResponse(payment));
        }
    }
}
