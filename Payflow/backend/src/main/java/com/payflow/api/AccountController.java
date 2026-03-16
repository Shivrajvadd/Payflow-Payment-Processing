package com.payflow.api;

import com.payflow.dto.AccountResponse;
import com.payflow.service.AccountService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AccountController {

    private final AccountService accountService;

    @GetMapping("/accounts/me")
    public ResponseEntity<AccountResponse> getMyAccount(@AuthenticationPrincipal UserDetails user) {
        var account = accountService.getAccountForUser(user.getUsername());
        return ResponseEntity.ok(accountService.toResponse(account));
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> health() {
        return ResponseEntity.ok(Map.of("status", "UP"));
    }
}
