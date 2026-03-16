package com.payflow.service;

import com.payflow.domain.Account;
import com.payflow.domain.Payment;
import com.payflow.domain.PaymentStatus;
import com.payflow.dto.PaymentRequest;
import com.payflow.dto.PaymentResponse;
import com.payflow.exception.InsufficientFundsException;
import com.payflow.kafka.PaymentProducer;
import com.payflow.kafka.events.PaymentInitiatedEvent;
import com.payflow.repository.AccountRepository;
import com.payflow.repository.PaymentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final AccountRepository accountRepository;
    private final AccountService accountService;
    private final IdempotencyService idempotencyService;
    private final PaymentProducer paymentProducer;

    @Transactional
    public PaymentResponse initiatePayment(String email, String idempotencyKey, PaymentRequest request) {
        // Check idempotency
        var cached = idempotencyService.get(idempotencyKey);
        if (cached.isPresent()) {
            log.info("Idempotent hit for key={}", idempotencyKey);
            return cached.get();
        }

        Account sender = accountService.getAccountForUser(email);
        Account receiver = accountRepository.findByAccountNumber(request.getReceiverAccountNumber())
                .orElseThrow(() -> new IllegalArgumentException("Receiver account not found: " + request.getReceiverAccountNumber()));

        if (sender.getId().equals(receiver.getId())) {
            throw new IllegalArgumentException("Cannot send payment to own account");
        }

        if (sender.getBalance().compareTo(request.getAmount()) < 0) {
            throw new InsufficientFundsException("Insufficient funds: available " + sender.getBalance() + " " + sender.getCurrency());
        }

        Payment payment = Payment.builder()
                .senderAccount(sender)
                .receiverAccount(receiver)
                .amount(request.getAmount())
                .currency(request.getCurrency())
                .status(PaymentStatus.PENDING)
                .idempotencyKey(idempotencyKey)
                .build();
        payment = paymentRepository.save(payment);

        PaymentResponse response = toResponse(payment);
        idempotencyService.store(idempotencyKey, response);

        paymentProducer.sendPaymentInitiated(PaymentInitiatedEvent.builder()
                .paymentId(payment.getId().toString())
                .senderAccountId(sender.getId().toString())
                .receiverAccountId(receiver.getId().toString())
                .amount(request.getAmount())
                .currency(request.getCurrency())
                .idempotencyKey(idempotencyKey)
                .build());

        return response;
    }

    @Transactional(readOnly = true)
    public PaymentResponse getPayment(String email, UUID paymentId) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new IllegalArgumentException("Payment not found: " + paymentId));
        Account userAccount = accountService.getAccountForUser(email);
        if (!payment.getSenderAccount().getId().equals(userAccount.getId()) &&
            !payment.getReceiverAccount().getId().equals(userAccount.getId())) {
            throw new IllegalArgumentException("Payment not found: " + paymentId);
        }
        return toResponse(payment);
    }

    @Transactional(readOnly = true)
    public Page<PaymentResponse> getPaymentsForUser(String email, Pageable pageable) {
        Account account = accountService.getAccountForUser(email);
        return paymentRepository.findAllByAccount(account, pageable).map(this::toResponse);
    }

    public PaymentResponse toResponse(Payment payment) {
        return PaymentResponse.builder()
                .id(payment.getId().toString())
                .senderAccountNumber(payment.getSenderAccount().getAccountNumber())
                .receiverAccountNumber(payment.getReceiverAccount().getAccountNumber())
                .amount(payment.getAmount())
                .currency(payment.getCurrency())
                .status(payment.getStatus())
                .idempotencyKey(payment.getIdempotencyKey())
                .failureReason(payment.getFailureReason())
                .createdAt(payment.getCreatedAt())
                .updatedAt(payment.getUpdatedAt())
                .build();
    }
}
