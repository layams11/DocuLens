package com.doculens.security;

import com.doculens.config.DocuLensProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);
    private static final String CLAIM_TOKEN_TYPE = "tokenType";
    private static final String CLAIM_EMAIL = "email";
    private static final String TYPE_ACCESS = "access";
    private static final String TYPE_REFRESH = "refresh";

    private final DocuLensProperties properties;
    private final SecretKey signingKey;

    public JwtService(DocuLensProperties properties) {
        this.properties = properties;
        this.signingKey = initializeKey(properties.getSecurity().getJwtSecret());
    }

    private SecretKey initializeKey(String configuredSecret) {
        if (configuredSecret == null || configuredSecret.isBlank()) {
            log.warn(
                "JWT_SECRET is not set; using an ephemeral in-memory HS256 signing key. "
                    + "Configure JWT_SECRET (>= 32 bytes) before deploying to production."
            );
            return Jwts.SIG.HS256.key().build();
        }

        byte[] keyBytes;
        try {
            keyBytes = Decoders.BASE64.decode(configuredSecret.trim());
        } catch (IllegalArgumentException ex) {
            keyBytes = configuredSecret.trim().getBytes(StandardCharsets.UTF_8);
        }

        if (keyBytes.length < 32) {
            throw new IllegalStateException(
                "JWT_SECRET must be at least 32 bytes (256 bits) for HS256 signing."
            );
        }
        return Keys.hmacShaKeyFor(keyBytes);
    }

    public String generateAccessToken(UUID userId, String email) {
        return buildToken(userId, email, TYPE_ACCESS, properties.getSecurity().getAccessExpirationMs());
    }

    public String generateRefreshToken(UUID userId, String email) {
        return buildToken(userId, email, TYPE_REFRESH, properties.getSecurity().getRefreshExpirationMs());
    }

    private String buildToken(UUID userId, String email, String tokenType, long ttlMs) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + ttlMs);
        return Jwts.builder()
            .subject(userId.toString())
            .claim(CLAIM_EMAIL, email)
            .claim(CLAIM_TOKEN_TYPE, tokenType)
            .issuedAt(now)
            .expiration(expiry)
            .signWith(signingKey)
            .compact();
    }

    public UUID validateAccessTokenAndGetUserId(String token) {
        return validateTokenAndGetUserId(token, TYPE_ACCESS);
    }

    public UUID validateRefreshTokenAndGetUserId(String token) {
        return validateTokenAndGetUserId(token, TYPE_REFRESH);
    }

    private UUID validateTokenAndGetUserId(String token, String expectedType) {
        Claims claims = Jwts.parser()
            .verifyWith(signingKey)
            .build()
            .parseSignedClaims(token)
            .getPayload();

        String actualType = claims.get(CLAIM_TOKEN_TYPE, String.class);
        if (!expectedType.equals(actualType)) {
            throw new JwtException("Unexpected token type");
        }
        return UUID.fromString(claims.getSubject());
    }
}
