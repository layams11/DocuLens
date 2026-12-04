package com.doculens.storage;

import com.doculens.config.DocuLensProperties;
import com.doculens.exception.StorageException;
import java.io.InputStream;
import java.net.URI;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3ClientBuilder;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

/**
 * S3-compatible (AWS S3 / MinIO) implementation of DocumentStorageService.
 */
@Service
@ConditionalOnProperty(prefix = "doculens.storage", name = "provider", havingValue = "s3")
public class S3DocumentStorageService implements DocumentStorageService {

    private final S3Client s3Client;
    private final String bucketName;

    @Autowired
    public S3DocumentStorageService(DocuLensProperties properties) {
        DocuLensProperties.Storage storage = properties.getStorage();
        this.bucketName = storage.getBucketName();
        S3ClientBuilder builder = S3Client.builder()
            .region(Region.of(storage.getRegion()))
            .forcePathStyle(true);

        if (storage.getEndpoint() != null && !storage.getEndpoint().isBlank()) {
            builder.endpointOverride(URI.create(storage.getEndpoint()));
        }

        if (storage.getAccessKey() != null && !storage.getAccessKey().isBlank()
            && storage.getSecretKey() != null && !storage.getSecretKey().isBlank()) {
            builder.credentialsProvider(
                StaticCredentialsProvider.create(
                    AwsBasicCredentials.create(storage.getAccessKey(), storage.getSecretKey())
                )
            );
        } else {
            builder.credentialsProvider(DefaultCredentialsProvider.create());
        }

        this.s3Client = builder.build();
    }

    S3DocumentStorageService(S3Client s3Client, String bucketName) {
        this.s3Client = s3Client;
        this.bucketName = bucketName;
    }

    @Override
    public void store(String storageKey, InputStream content, long contentLength, String contentType) {
        try {
            PutObjectRequest request = PutObjectRequest.builder()
                .bucket(bucketName)
                .key(storageKey)
                .contentType(contentType)
                .contentLength(contentLength)
                .build();
            s3Client.putObject(request, RequestBody.fromInputStream(content, contentLength));
        } catch (S3Exception ex) {
            throw new StorageException("Failed to upload document to S3 storage.", ex);
        }
    }

    @Override
    public InputStream load(String storageKey) {
        try {
            GetObjectRequest request = GetObjectRequest.builder()
                .bucket(bucketName)
                .key(storageKey)
                .build();
            return s3Client.getObject(request);
        } catch (NoSuchKeyException ex) {
            throw new StorageException("Stored document binary not found in S3 storage.", ex);
        } catch (S3Exception ex) {
            throw new StorageException("Failed to read document from S3 storage.", ex);
        }
    }

    @Override
    public void delete(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) {
            return;
        }
        try {
            DeleteObjectRequest request = DeleteObjectRequest.builder()
                .bucket(bucketName)
                .key(storageKey)
                .build();
            s3Client.deleteObject(request);
        } catch (S3Exception ex) {
            throw new StorageException("Failed to delete document from S3 storage.", ex);
        }
    }

    @Override
    public boolean exists(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) {
            return false;
        }
        try {
            HeadObjectRequest request = HeadObjectRequest.builder()
                .bucket(bucketName)
                .key(storageKey)
                .build();
            s3Client.headObject(request);
            return true;
        } catch (NoSuchKeyException ex) {
            return false;
        } catch (S3Exception ex) {
            throw new StorageException("Failed to inspect document in S3 storage.", ex);
        }
    }
}
