package com.payflow.service;

import com.payflow.domain.Account;
import com.payflow.domain.User;
import com.payflow.dto.AccountResponse;
import com.payflow.repository.AccountRepository;
import com.payflow.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AccountService {

    private final AccountRepository accountRepository;
    private final UserRepository userRepository;

    public Account getAccountForUser(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + email));
        return accountRepository.findByUser(user)
                .orElseThrow(() -> new IllegalArgumentException("Account not found for user: " + email));
    }

    public AccountResponse toResponse(Account account) {
        return AccountResponse.builder()
                .id(account.getId().toString())
                .accountNumber(account.getAccountNumber())
                .balance(account.getBalance())
                .currency(account.getCurrency())
                .ownerEmail(account.getUser().getEmail())
                .ownerName(account.getUser().getFullName())
                .build();
    }

    public Account createAccount(User user) {
        String accountNumber = "PF" + System.currentTimeMillis() + UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase();
        Account account = Account.builder()
                .user(user)
                .accountNumber(accountNumber)
                .balance(BigDecimal.ZERO)
                .currency("USD")
                .build();
        return accountRepository.save(account);
    }
}
