package com.payflow.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.payflow.dto.PaymentResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class IdempotencyService {

    private static final String KEY_PREFIX = "idem:";
    private static final Duration TTL = Duration.ofHours(24);

    private final RedisTemplate<String, Object> redisTemplate;
    private final ObjectMapper objectMapper;

    public Optional<PaymentResponse> get(String idempotencyKey) {
        Object value = redisTemplate.opsForValue().get(KEY_PREFIX + idempotencyKey);
        if (value == null) return Optional.empty();
        try {
            PaymentResponse response = objectMapper.convertValue(value, PaymentResponse.class);
            return Optional.of(response);
        } catch (Exception e) {
            log.warn("Failed to deserialize idempotency cache for key={}", idempotencyKey, e);
            return Optional.empty();
        }
    }

    public void store(String idempotencyKey, PaymentResponse response) {
        redisTemplate.opsForValue().set(KEY_PREFIX + idempotencyKey, response, TTL);
    }

    public void update(String idempotencyKey, PaymentResponse response) {
        String key = KEY_PREFIX + idempotencyKey;
        Boolean exists = redisTemplate.hasKey(key);
        if (Boolean.TRUE.equals(exists)) {
            redisTemplate.opsForValue().set(key, response, TTL);
        }
    }
}
