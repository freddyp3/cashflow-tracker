package org.example;

import java.nio.file.Path;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

/**
 * Base class for integration tests that need a real PostgreSQL database.
 *
 * <p>Starts one shared Testcontainers postgres:16-alpine container for the
 * whole test JVM (static initializer, so it stays up across test classes and
 * the shared application context) and initialises it with the canonical
 * schema + analytics views from {@code app/database/*.sql} via
 * {@code /docker-entrypoint-initdb.d/}. {@link ServiceConnection} wires the
 * datasource automatically, and
 * {@code spring.jpa.hibernate.ddl-auto=validate} still validates entities
 * against the real schema.</p>
 */
@SpringBootTest
public abstract class AbstractPostgresIT {

    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine")
            .withCopyFileToContainer(
                    MountableFile.forHostPath(Path.of("database", "create_tables.sql")),
                    "/docker-entrypoint-initdb.d/01-tables.sql")
            .withCopyFileToContainer(
                    MountableFile.forHostPath(Path.of("database", "create_views.sql")),
                    "/docker-entrypoint-initdb.d/02-views.sql")
            .withCopyFileToContainer(
                    MountableFile.forHostPath(Path.of("database", "migrations", "002_external_ref.sql")),
                    "/docker-entrypoint-initdb.d/03-migration-002.sql")
            .withCopyFileToContainer(
                    MountableFile.forHostPath(Path.of("database", "migrations", "003_coordinates_platforms.sql")),
                    "/docker-entrypoint-initdb.d/04-migration-003.sql")
            .withCopyFileToContainer(
                    MountableFile.forHostPath(Path.of("database", "migrations", "004_drop_personal_hauls.sql")),
                    "/docker-entrypoint-initdb.d/05-migration-004.sql")
            .withCopyFileToContainer(
                    MountableFile.forHostPath(Path.of("database", "migrations", "005_product_kind.sql")),
                    "/docker-entrypoint-initdb.d/06-migration-005.sql")
            .withCopyFileToContainer(
                    MountableFile.forHostPath(Path.of("database", "migrations", "006_one_off_products.sql")),
                    "/docker-entrypoint-initdb.d/07-migration-006.sql")
            .withCopyFileToContainer(
                    MountableFile.forHostPath(Path.of("database", "migrations", "007_platform_fees.sql")),
                    "/docker-entrypoint-initdb.d/08-migration-007.sql");

    @ServiceConnection
    static GenericContainer<?> redis = new GenericContainer<>("redis:7-alpine").withExposedPorts(6379);

    static {
        postgres.start();
        redis.start();
    }
}
