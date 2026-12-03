package com.nodely.userService.controller;

import com.nodely.userService.dto.PublicProfileDto;
import com.nodely.userService.exception.ResourceNotFoundException;
import com.nodely.userService.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/profile")
@RequiredArgsConstructor
public class ProfileController {

    private final UserRepository userRepository;

    @GetMapping("/{userId}")
    public ResponseEntity<PublicProfileDto> getProfile(@PathVariable Long userId) {
        return userRepository.findById(userId)
                .map(u -> ResponseEntity.ok(new PublicProfileDto(u.getId(), u.getName())))
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + userId));
    }

    @GetMapping("/search")
    public ResponseEntity<List<PublicProfileDto>> search(@RequestParam String name) {
        List<PublicProfileDto> result = userRepository.findTop20ByNameContainingIgnoreCase(name).stream()
                .map(u -> new PublicProfileDto(u.getId(), u.getName()))
                .toList();
        return ResponseEntity.ok(result);
    }
}
