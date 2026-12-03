package com.nodely.uploader_service.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

/**
 * Stores files on the local filesystem (a Docker volume in compose).
 * Default provider so the platform works without any cloud credentials.
 */
@Slf4j
@Service
@ConditionalOnProperty(name = "uploader.provider", havingValue = "local", matchIfMissing = true)
public class LocalUploaderService implements UploaderService {

    private final Path root;
    private final String publicBaseUrl;

    public LocalUploaderService(@Value("${uploader.local.directory}") String directory,
                                @Value("${uploader.local.public-base-url}") String publicBaseUrl) throws IOException {
        this.root = Path.of(directory).toAbsolutePath().normalize();
        this.publicBaseUrl = publicBaseUrl;
        Files.createDirectories(root);
        log.info("Local uploader storing files in {}", root);
    }

    @Override
    public String upload(MultipartFile file) {
        String original = StringUtils.cleanPath(file.getOriginalFilename() == null ? "file" : file.getOriginalFilename());
        String fileName = UUID.randomUUID() + "-" + original.replaceAll("[^A-Za-z0-9._-]", "_");
        try {
            Files.copy(file.getInputStream(), root.resolve(fileName), StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new RuntimeException("Local upload failed", e);
        }
        return publicBaseUrl + "/" + fileName;
    }

    public Resource load(String fileName) {
        Path path = root.resolve(fileName).normalize();
        if (!path.startsWith(root)) {
            throw new IllegalArgumentException("Invalid file name");
        }
        try {
            return new UrlResource(path.toUri());
        } catch (MalformedURLException e) {
            throw new IllegalArgumentException("Invalid file name", e);
        }
    }
}
