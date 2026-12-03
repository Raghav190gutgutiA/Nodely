package com.nodely.userService.dto;

/** Public view of a user (no email / password). */
public record PublicProfileDto(Long id, String name) {
}
