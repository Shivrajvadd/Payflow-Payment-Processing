package com.payflow.config;

import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.common.TopicPartition;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.ConcurrentKafkaListenerContainerFactory;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.ConsumerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.util.backoff.FixedBackOff;

@Configuration
public class KafkaConfig {

    public static final String TOPIC_PAYMENTS_INITIATED = "payments.initiated";
    public static final String TOPIC_PAYMENTS_PROCESSED = "payments.processed";
    public static final String TOPIC_PAYMENTS_DLQ       = "payments.dlq";

    @Bean
    public NewTopic paymentsInitiatedTopic() {
        return TopicBuilder.name(TOPIC_PAYMENTS_INITIATED).partitions(3).replicas(1).build();
    }

    @Bean
    public NewTopic paymentsProcessedTopic() {
        return TopicBuilder.name(TOPIC_PAYMENTS_PROCESSED).partitions(3).replicas(1).build();
    }

    @Bean
    public NewTopic paymentsDlqTopic() {
        return TopicBuilder.name(TOPIC_PAYMENTS_DLQ).partitions(1).replicas(1).build();
    }

    /**
     * Custom listener container factory:
     *  - On failure, retries 3× with 2 s delay, then publishes to DLQ.
     *  - This replaces @RetryableTopic (which conflicts with @Transactional).
     */
    @Bean
    public ConcurrentKafkaListenerContainerFactory<String, Object> kafkaListenerContainerFactory(
            ConsumerFactory<String, Object> consumerFactory,
            KafkaTemplate<String, Object> kafkaTemplate) {

        DeadLetterPublishingRecoverer recoverer = new DeadLetterPublishingRecoverer(
                kafkaTemplate,
                (record, ex) -> new TopicPartition(TOPIC_PAYMENTS_DLQ, 0));

        DefaultErrorHandler errorHandler = new DefaultErrorHandler(
                recoverer,
                new FixedBackOff(2_000L, 3L));   // 3 retries × 2 s

        ConcurrentKafkaListenerContainerFactory<String, Object> factory =
                new ConcurrentKafkaListenerContainerFactory<>();
        factory.setConsumerFactory(consumerFactory);
        factory.setCommonErrorHandler(errorHandler);
        return factory;
    }
}
