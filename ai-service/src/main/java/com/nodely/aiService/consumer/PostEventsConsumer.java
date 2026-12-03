package com.nodely.aiService.consumer;

import com.nodely.aiService.service.PostIndexingService;
import com.nodely.postsService.event.PostLiked;
import com.nodely.postsService.event.PostPublished;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/** Keeps the knowledge graph in sync with posts-service via Kafka (event-driven ingestion). */
@Slf4j
@Component
@RequiredArgsConstructor
public class PostEventsConsumer {

    private final PostIndexingService indexingService;

    @KafkaListener(topics = "post_published_topic")
    public void onPostPublished(PostPublished event) {
        log.info("Indexing post {} of user {}", event.getPostId(), event.getOwnerUserId());
        indexingService.index(event.getPostId(), event.getOwnerUserId(), event.getContent(), event.getImageUrl());
    }

    @KafkaListener(topics = "post_liked_topic")
    public void onPostLiked(PostLiked event) {
        log.info("Recording like of post {} by user {}", event.getPostId(), event.getLikedByUserId());
        indexingService.recordLike(event.getPostId(), event.getLikedByUserId());
    }
}
