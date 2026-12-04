package com.doculens.security;

import com.doculens.config.DocuLensProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;

@Service
public class CookieService {

    public static final String ACCESS_COOKIE_NAME = "doculens_access";
    public static final String REFRESH_COOKIE_NAME = "doculens_refresh";

    private final DocuLensProperties properties;

    public CookieService(DocuLensProperties properties) {
        this.properties = properties;
    }

    public void attachAuthCookies(
        HttpServletResponse response,
        String accessToken,
        String refreshToken
    ) {
        long accessSec = Math.max(60, properties.getSecurity().getAccessExpirationMs() / 1000);
        long refreshSec = Math.max(60, properties.getSecurity().getRefreshExpirationMs() / 1000);

        response.addHeader(
            HttpHeaders.SET_COOKIE,
            buildCookie(ACCESS_COOKIE_NAME, accessToken, accessSec).toString()
        );
        response.addHeader(
            HttpHeaders.SET_COOKIE,
            buildCookie(REFRESH_COOKIE_NAME, refreshToken, refreshSec).toString()
        );
    }

    public void clearAuthCookies(HttpServletResponse response) {
        response.addHeader(
            HttpHeaders.SET_COOKIE,
            buildCookie(ACCESS_COOKIE_NAME, "", 0).toString()
        );
        response.addHeader(
            HttpHeaders.SET_COOKIE,
            buildCookie(REFRESH_COOKIE_NAME, "", 0).toString()
        );
    }

    public String extractCookie(HttpServletRequest request, String cookieName) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie cookie : cookies) {
            if (cookieName.equals(cookie.getName()) && cookie.getValue() != null && !cookie.getValue().isBlank()) {
                return cookie.getValue();
            }
        }
        return null;
    }

    private ResponseCookie buildCookie(String name, String value, long maxAgeSeconds) {
        boolean secure = properties.getSecurity().isCookieSecure();
        return ResponseCookie.from(name, value)
            .httpOnly(true)
            .secure(secure)
            .sameSite(secure ? "None" : "Lax")
            .path("/api")
            .maxAge(Duration.ofSeconds(maxAgeSeconds))
            .build();
    }
}
