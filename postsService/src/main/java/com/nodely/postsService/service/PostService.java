package com.nodely.postsService.service;

import com.nodely.postsService.auth.AuthContextHolder;
import com.nodely.postsService.client.ConnectionsServiceClient;
import com.nodely.postsService.client.UploaderServiceClient;
import com.nodely.postsService.dto.PersonDto;
import com.nodely.postsService.dto.PostCreateRequestDto;
import com.nodely.postsService.dto.PostDto;
import com.nodely.postsService.entity.Post;
import com.nodely.postsService.event.PostCreated;
import com.nodely.postsService.event.PostPublished;
import com.nodely.postsService.exception.ResourceNotFoundException;
import com.nodely.postsService.repository.PostRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.modelmapper.ModelMapper;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class PostService {

    private final PostRepository postRepository;
    private final ModelMapper modelMapper;
    private final ConnectionsServiceClient connectionsServiceClient;
    private final KafkaTemplate<Long, PostCreated> postCreatedKafkaTemplate;
    private final KafkaTemplate<Long, PostPublished> postPublishedKafkaTemplate;
    private final UploaderServiceClient uploaderServiceClient;

    public PostDto createPost(PostCreateRequestDto postCreateRequestDto, MultipartFile file) {
        Long userId = AuthContextHolder.getCurrentUserId();
        log.info("Creating post for user with id: {}", userId);

        Post post = modelMapper.map(postCreateRequestDto, Post.class);
        post.setUserId(userId);
        if (file != null && !file.isEmpty()) {
            post.setImageUrl(uploaderServiceClient.uploadFile(file).getBody());
        }
        post = postRepository.save(post);

        // One event per post -> AI service indexes it into the knowledge graph
        postPublishedKafkaTemplate.send("post_published_topic", post.getId(), PostPublished.builder()
                .postId(post.getId())
                .ownerUserId(userId)
                .content(post.getContent())
                .imageUrl(post.getImageUrl())
                .build());

        // One event per connection -> notification service notifies each connection
        List<PersonDto> personDtoList = connectionsServiceClient.getFirstDegreeConnections(userId);
        for (PersonDto person : personDtoList) {
            PostCreated postCreated = PostCreated.builder()
                    .postId(post.getId())
                    .content(post.getContent())
                    .userId(person.getUserId())
                    .ownerUserId(userId)
                    .build();
            postCreatedKafkaTemplate.send("post_created_topic", postCreated);
        }

        return modelMapper.map(post, PostDto.class);
    }

    public PostDto getPostById(Long postId) {
        log.info("Getting the post with ID: {}", postId);
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResourceNotFoundException("Post not found with ID: " + postId));
        return modelMapper.map(post, PostDto.class);
    }

    public List<PostDto> getAllPostsOfUser(Long userId) {
        log.info("Getting all the posts of a user with ID: {}", userId);
        return postRepository.findByUserId(userId).stream()
                .map(element -> modelMapper.map(element, PostDto.class))
                .toList();
    }

    /** Latest posts of the current user and their first-degree connections. */
    public List<PostDto> getFeed() {
        Long userId = AuthContextHolder.getCurrentUserId();
        log.info("Building feed for user with ID: {}", userId);
        List<Long> authorIds = new ArrayList<>();
        authorIds.add(userId);
        connectionsServiceClient.getFirstDegreeConnections(userId)
                .forEach(person -> authorIds.add(person.getUserId()));
        return postRepository.findTop50ByUserIdInOrderByCreatedAtDesc(authorIds).stream()
                .map(element -> modelMapper.map(element, PostDto.class))
                .toList();
    }
}
