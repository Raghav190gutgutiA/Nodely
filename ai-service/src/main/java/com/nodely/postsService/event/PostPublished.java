package com.nodely.postsService.event;

import lombok.Data;

/** Mirror of posts-service's event; package must match the producer's Kafka type header. */
@Data
public class PostPublished {
    private Long postId;
    private Long ownerUserId;
    private String content;
    private String imageUrl;
}
