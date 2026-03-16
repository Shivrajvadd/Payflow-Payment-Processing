package com.payflow;

import com.payflow.domain.Account;
import com.payflow.domain.User;
import com.payflow.repository.AccountRepository;
import com.payflow.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Slf4j
@Component
@RequiredArgsConstructor
public class DataSeeder implements ApplicationRunner {

    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        seedAdmin("admin@payflow.com", "PayFlow Admin");
        seedUser("alice@payflow.com", "Alice Johnson", "ACC-ALICE-001");
        seedUser("bob@payflow.com",   "Bob Smith",     "ACC-BOB-002");
        log.info("Seed complete — admin@payflow.com/admin123  |  alice@payflow.com/password123  |  bob@payflow.com/password123");
    }

    private void seedAdmin(String email, String fullName) {
        if (userRepository.existsByEmail(email)) return;
        User user = User.builder()
                .email(email)
                .password(passwordEncoder.encode("admin123"))
                .fullName(fullName)
                .role("ROLE_ADMIN")
                .build();
        userRepository.save(user);
        log.info("Seeded admin user: {}", email);
    }

    private void seedUser(String email, String fullName, String accountNumber) {
        if (userRepository.existsByEmail(email)) return;
        User user = User.builder()
                .email(email)
                .password(passwordEncoder.encode("password123"))
                .fullName(fullName)
                .role("ROLE_USER")
                .build();
        user = userRepository.save(user);

        Account account = Account.builder()
                .user(user)
                .accountNumber(accountNumber)
                .balance(new BigDecimal("10000.00"))
                .currency("USD")
                .build();
        accountRepository.save(account);
        log.info("Seeded user {} with account {} balance 10000.00 USD", email, accountNumber);
    }
}
