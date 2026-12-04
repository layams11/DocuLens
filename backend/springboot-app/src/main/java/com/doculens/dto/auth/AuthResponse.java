package com.doculens.dto.auth;

public record AuthResponse(
    UserResponse user,
    String message
) {}
