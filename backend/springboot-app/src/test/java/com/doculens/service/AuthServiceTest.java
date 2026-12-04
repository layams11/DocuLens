package com.doculens.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.doculens.dto.auth.AuthResponse;
import com.doculens.dto.auth.LoginRequest;
import com.doculens.dto.auth.RegisterRequest;
import com.doculens.entity.UserEntity;
import com.doculens.exception.EmailAlreadyExistsException;
import com.doculens.exception.InvalidCredentialsException;
import com.doculens.exception.PasswordValidationException;
import com.doculens.repository.UserRepository;
import com.doculens.security.CookieService;
import com.doculens.security.JwtService;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class AuthServiceTest {

    private UserRepository userRepository;
    private PasswordEncoder passwordEncoder;
    private JwtService jwtService;
    private CookieService cookieService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        passwordEncoder = new BCryptPasswordEncoder(4);
        jwtService = mock(JwtService.class);
        cookieService = mock(CookieService.class);
        authService = new AuthService(userRepository, passwordEncoder, jwtService, cookieService);

        when(jwtService.generateAccessToken(any(), any())).thenReturn("access-jwt");
        when(jwtService.generateRefreshToken(any(), any())).thenReturn("refresh-jwt");
    }

    @Test
    void registerHashesPasswordAndIssuesCookies() {
        HttpServletResponse response = mock(HttpServletResponse.class);
        RegisterRequest req = new RegisterRequest(
            "Elena Vance",
            "Elena@DocuLens.ai",
            "Research2026",
            "Research2026"
        );

        when(userRepository.existsByEmailIgnoreCase("elena@doculens.ai")).thenReturn(false);
        when(userRepository.save(any(UserEntity.class))).thenAnswer(inv -> {
            UserEntity entity = inv.getArgument(0);
            entity.setUserId(UUID.randomUUID());
            return entity;
        });

        AuthResponse res = authService.register(req, response);

        assertNotNull(res.user().userId());
        assertEquals("elena@doculens.ai", res.user().email());
        verify(cookieService).attachAuthCookies(response, "access-jwt", "refresh-jwt");
    }

    @Test
    void registerRejectsMismatchedPasswords() {
        HttpServletResponse response = mock(HttpServletResponse.class);
        RegisterRequest req = new RegisterRequest(
            "Elena Vance",
            "elena@doculens.ai",
            "Research2026",
            "Mismatch2026"
        );

        assertThrows(PasswordValidationException.class, () -> authService.register(req, response));
    }

    @Test
    void registerRejectsDuplicateEmail() {
        HttpServletResponse response = mock(HttpServletResponse.class);
        RegisterRequest req = new RegisterRequest(
            "Elena Vance",
            "elena@doculens.ai",
            "Research2026",
            "Research2026"
        );
        when(userRepository.existsByEmailIgnoreCase("elena@doculens.ai")).thenReturn(true);

        assertThrows(EmailAlreadyExistsException.class, () -> authService.register(req, response));
    }

    @Test
    void loginRejectsWrongPasswordWithGenericError() {
        HttpServletResponse response = mock(HttpServletResponse.class);
        UserEntity user = new UserEntity();
        user.setUserId(UUID.randomUUID());
        user.setEmail("elena@doculens.ai");
        user.setName("Elena Vance");
        user.setPasswordHash(passwordEncoder.encode("Research2026"));

        when(userRepository.findByEmailIgnoreCase("elena@doculens.ai")).thenReturn(Optional.of(user));

        assertThrows(
            InvalidCredentialsException.class,
            () -> authService.login(new LoginRequest("elena@doculens.ai", "WrongPass99"), response)
        );
    }
}
