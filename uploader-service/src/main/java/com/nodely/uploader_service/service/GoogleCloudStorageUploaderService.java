package com.nodely.uploader_service.service;

import com.google.cloud.storage.BlobInfo;
import com.google.cloud.storage.Storage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.UUID;

@Service
@ConditionalOnProperty(name = "uploader.provider", havingValue = "gcs")
public class GoogleCloudStorageUploaderService implements UploaderService {

    private final Storage storage;
    private final String bucketName;

    public GoogleCloudStorageUploaderService(Storage storage,
                                             @Value("${gcloud.storage-bucket-name}") String bucketName) {
        this.storage = storage;
        this.bucketName = bucketName;
    }

    @Override
    public String upload(MultipartFile file) {
        String fileName = UUID.randomUUID() + "-" + file.getOriginalFilename();
        BlobInfo blobInfo = BlobInfo.newBuilder(bucketName, fileName).build();
        try {
            storage.create(blobInfo, file.getBytes());
        } catch (IOException e) {
            throw new RuntimeException("GCS upload failed", e);
        }
        return String.format("https://storage.googleapis.com/%s/%s", bucketName, fileName);
    }
}
