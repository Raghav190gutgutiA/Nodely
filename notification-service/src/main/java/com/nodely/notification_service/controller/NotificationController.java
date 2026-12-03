package com.nodely.notification_service.controller;

import com.nodely.notification_service.entity.Notification;
import com.nodely.notification_service.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/core")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationRepository notificationRepository;

    /** Latest notifications of the authenticated user (X-User-Id is set by the API Gateway). */
    @GetMapping
    public ResponseEntity<List<Notification>> getMyNotifications(@RequestHeader("X-User-Id") Long userId) {
        return ResponseEntity.ok(notificationRepository.findTop50ByUserIdOrderByCreatedAtDesc(userId));
    }
}
