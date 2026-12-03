package com.nodely.uploader_service;

import com.nodely.uploader_service.service.LocalUploaderService;
import com.nodely.uploader_service.service.UploaderService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequiredArgsConstructor
@RequestMapping("/file")
public class UploaderController {

    private final UploaderService uploaderService;
    private final ObjectProvider<LocalUploaderService> localUploader;

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ResponseEntity<String> uploadFile(@RequestPart("file") MultipartFile file) {
        String url = uploaderService.upload(file);
        return ResponseEntity.ok(url);
    }

    /** Serves files when the local storage provider is active. */
    @GetMapping("/{fileName:.+}")
    ResponseEntity<Resource> getFile(@PathVariable String fileName) {
        LocalUploaderService local = localUploader.getIfAvailable();
        if (local == null) {
            return ResponseEntity.notFound().build();
        }
        Resource resource = local.load(fileName);
        if (!resource.exists()) {
            return ResponseEntity.notFound().build();
        }
        MediaType type = MediaTypeFactory.getMediaType(resource).orElse(MediaType.APPLICATION_OCTET_STREAM);
        return ResponseEntity.ok().contentType(type).body(resource);
    }
}
