package com.payflow.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminStatsResponse {
    private long totalPayments;
    private long successPayments;
    private long failedPayments;
    private long pendingPayments;
    private long processingPayments;
    private BigDecimal totalVolume;
    private long totalUsers;
    private long totalAccounts;
}
