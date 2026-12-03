package com.nodely.postsService.event;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Emitted exactly once per new post (unlike PostCreated, which is fanned out per connection).
 * Consumed by ai-service to index the post into the knowledge graph.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PostPublished {
    private Long postId;
    private Long ownerUserId;
    private String content;
    private String imageUrl;
}
