package com.nodely.postsService.repository;

import com.nodely.postsService.entity.Post;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface PostRepository extends JpaRepository<Post, Long> {
    List<Post> findByUserId(Long userId);

    List<Post> findTop50ByUserIdInOrderByCreatedAtDesc(Collection<Long> userIds);
}
