package com.payflow.kafka;

import com.payflow.config.KafkaConfig;
import com.payflow.kafka.events.PaymentInitiatedEvent;
import com.payflow.kafka.events.PaymentProcessedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class PaymentProducer {

    private final KafkaTemplate<String, Object> kafkaTemplate;

    public void sendPaymentInitiated(PaymentInitiatedEvent event) {
        log.info("Publishing PaymentInitiatedEvent for paymentId={}", event.getPaymentId());
        kafkaTemplate.send(KafkaConfig.TOPIC_PAYMENTS_INITIATED, event.getPaymentId(), event);
    }

    public void sendPaymentProcessed(PaymentProcessedEvent event) {
        log.info("Publishing PaymentProcessedEvent for paymentId={} status={}", event.getPaymentId(), event.getStatus());
        kafkaTemplate.send(KafkaConfig.TOPIC_PAYMENTS_PROCESSED, event.getPaymentId(), event);
    }

    public void sendToDlq(Object event, String paymentId) {
        log.warn("Sending to DLQ paymentId={}", paymentId);
        kafkaTemplate.send(KafkaConfig.TOPIC_PAYMENTS_DLQ, paymentId, event);
    }
}
