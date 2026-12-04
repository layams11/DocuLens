package com.doculens.service;

import com.doculens.dto.auth.AuthResponse;
import com.doculens.dto.auth.LoginRequest;
import com.doculens.dto.auth.RegisterRequest;
import com.doculens.dto.auth.UpdateProfileRequest;
import com.doculens.dto.auth.UserResponse;
import com.doculens.entity.UserEntity;
import com.doculens.exception.EmailAlreadyExistsException;
import com.doculens.exception.InvalidCredentialsException;
import com.doculens.exception.PasswordValidationException;
import com.doculens.exception.ResourceNotFoundException;
import com.doculens.repository.UserRepository;
import com.doculens.security.CookieService;
import com.doculens.security.JwtService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Locale;
import java.util.UUID;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final CookieService cookieService;

    public AuthService(
        UserRepository userRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService,
        CookieService cookieService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.cookieService = cookieService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request, HttpServletResponse response) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        validatePasswordStrength(request.password(), request.confirmPassword());

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new EmailAlreadyExistsException("An account with this email address already exists.");
        }

        UserEntity user = new UserEntity();
        user.setName(request.name().trim());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));

        UserEntity saved = userRepository.save(user);
        issueSessionCookies(saved, response);

        return new AuthResponse(toUserResponse(saved), "Registration successful.");
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request, HttpServletResponse response) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        UserEntity user = userRepository
            .findByEmailIgnoreCase(normalizedEmail)
            .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password."));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new InvalidCredentialsException("Invalid email or password.");
        }

        issueSessionCookies(user, response);
        return new AuthResponse(toUserResponse(user), "Authentication successful.");
    }

    @Transactional(readOnly = true)
    public AuthResponse refresh(HttpServletRequest request, HttpServletResponse response) {
        String refreshToken = cookieService.extractCookie(request, CookieService.REFRESH_COOKIE_NAME);
        if (refreshToken == null) {
            throw new InvalidCredentialsException("Refresh token is missing or expired.");
        }

        UUID userId;
        try {
            userId = jwtService.validateRefreshTokenAndGetUserId(refreshToken);
        } catch (Exception ex) {
            throw new InvalidCredentialsException("Refresh token is invalid or expired.");
        }

        UserEntity user = userRepository
            .findById(userId)
            .orElseThrow(() -> new InvalidCredentialsException("User session is no longer valid."));

        issueSessionCookies(user, response);
        return new AuthResponse(toUserResponse(user), "Session refreshed.");
    }

    public void logout(HttpServletResponse response) {
        cookieService.clearAuthCookies(response);
    }

    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(UUID userId) {
        UserEntity user = userRepository
            .findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        return toUserResponse(user);
    }

    @Transactional
    public UserResponse updateProfile(UUID userId, UpdateProfileRequest request) {
        UserEntity user = userRepository
            .findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        user.setName(request.name().trim());
        UserEntity saved = userRepository.save(user);
        return toUserResponse(saved);
    }

    private void issueSessionCookies(UserEntity user, HttpServletResponse response) {
        String accessToken = jwtService.generateAccessToken(user.getUserId(), user.getEmail());
        String refreshToken = jwtService.generateRefreshToken(user.getUserId(), user.getEmail());
        cookieService.attachAuthCookies(response, accessToken, refreshToken);
    }

    private void validatePasswordStrength(String password, String confirmPassword) {
        if (!password.equals(confirmPassword)) {
            throw new PasswordValidationException("Password and confirm password do not match.");
        }
        boolean hasUpper = password.chars().anyMatch(Character::isUpperCase);
        boolean hasLower = password.chars().anyMatch(Character::isLowerCase);
        boolean hasDigit = password.chars().anyMatch(Character::isDigit);
        if (password.length() < 8 || !hasUpper || !hasLower || !hasDigit) {
            throw new PasswordValidationException(
                "Password must be at least 8 characters and include uppercase, lowercase, and a number."
            );
        }
    }

    private UserResponse toUserResponse(UserEntity user) {
        return new UserResponse(
            user.getUserId(),
            user.getName(),
            user.getEmail(),
            user.getCreatedAt(),
            user.getUpdatedAt()
        );
    }
}
