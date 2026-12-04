package com.doculens.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.doculens.security.CookieService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void unauthenticatedMeEndpointReturns401() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void registerLoginMeAndLogoutFlowWorksEndToEnd() throws Exception {
        String registerPayload = """
            {
              "name": "Dr. Alex Mercer",
              "email": "alex.mercer@doculens.ai",
              "password": "Research2026",
              "confirmPassword": "Research2026"
            }
            """;

        MvcResult regResult = mockMvc.perform(
                post("/api/auth/register")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(registerPayload)
            )
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.user.email").value("alex.mercer@doculens.ai"))
            .andExpect(cookie().exists(CookieService.ACCESS_COOKIE_NAME))
            .andExpect(cookie().httpOnly(CookieService.ACCESS_COOKIE_NAME, true))
            .andReturn();

        Cookie accessCookie = regResult.getResponse().getCookie(CookieService.ACCESS_COOKIE_NAME);

        mockMvc.perform(get("/api/auth/me").cookie(accessCookie))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Dr. Alex Mercer"))
            .andExpect(jsonPath("$.passwordHash").doesNotExist());

        String loginPayload = """
            {
              "email": "alex.mercer@doculens.ai",
              "password": "Research2026"
            }
            """;

        mockMvc.perform(
                post("/api/auth/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(loginPayload)
            )
            .andExpect(status().isOk())
            .andExpect(cookie().exists(CookieService.ACCESS_COOKIE_NAME));

        mockMvc.perform(post("/api/auth/logout"))
            .andExpect(status().isOk())
            .andExpect(cookie().maxAge(CookieService.ACCESS_COOKIE_NAME, 0));
    }
}
