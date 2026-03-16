package com.payflow.service;

import com.payflow.domain.Payment;
import com.payflow.domain.PaymentStatus;
import com.payflow.dto.AdminStatsResponse;
import com.payflow.dto.PaymentResponse;
import com.payflow.dto.UserResponse;
import com.payflow.repository.AccountRepository;
import com.payflow.repository.PaymentRepository;
import com.payflow.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)   // all methods are read-only; keeps session open → no lazy-load issues
public class AdminService {

    private final PaymentRepository paymentRepository;
    private final UserRepository    userRepository;
    private final AccountRepository accountRepository;
    private final PaymentService    paymentService;

    public AdminStatsResponse getStats() {
        List<Payment> all = paymentRepository.findAll();

        long success    = all.stream().filter(p -> p.getStatus() == PaymentStatus.SUCCESS).count();
        long failed     = all.stream().filter(p -> p.getStatus() == PaymentStatus.FAILED).count();
        long pending    = all.stream().filter(p -> p.getStatus() == PaymentStatus.PENDING).count();
        long processing = all.stream().filter(p -> p.getStatus() == PaymentStatus.PROCESSING).count();

        BigDecimal volume = all.stream()
                .filter(p -> p.getStatus() == PaymentStatus.SUCCESS)
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return AdminStatsResponse.builder()
                .totalPayments(all.size())
                .successPayments(success)
                .failedPayments(failed)
                .pendingPayments(pending)
                .processingPayments(processing)
                .totalVolume(volume)
                .totalUsers(userRepository.count())
                .totalAccounts(accountRepository.count())
                .build();
    }

    /** Uses JOIN FETCH so senderAccount / receiverAccount are always loaded. */
    public Page<PaymentResponse> getAllPayments(Pageable pageable) {
        return paymentRepository.findAllWithAccounts(pageable)
                .map(paymentService::toResponse);
    }

    public PaymentResponse getPayment(UUID id) {
        Payment payment = paymentRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Payment not found: " + id));
        return paymentService.toResponse(payment);
    }

    public List<UserResponse> getAllUsers() {
        return userRepository.findAll().stream().map(user -> {
            var accountOpt = accountRepository.findByUser(user);
            return UserResponse.builder()
                    .id(user.getId().toString())
                    .email(user.getEmail())
                    .fullName(user.getFullName())
                    .role(user.getRole())
                    .createdAt(user.getCreatedAt())
                    .accountNumber(accountOpt.map(a -> a.getAccountNumber()).orElse(null))
                    .balance(accountOpt.map(a -> a.getBalance()).orElse(null))
                    .currency(accountOpt.map(a -> a.getCurrency()).orElse(null))
                    .build();
        }).toList();
    }
}
