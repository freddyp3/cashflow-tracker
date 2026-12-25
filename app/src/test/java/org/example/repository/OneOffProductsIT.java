package org.example.repository;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import javax.sql.DataSource;

import org.example.AbstractPostgresIT;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * One-off products (kind='one_off') count in the analytics views, unlike
 * personal ones, and every product query the UI uses reports their kind.
 */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class OneOffProductsIT extends AbstractPostgresIT {

    private static final String PLATFORM = "One-off Platform";
    private static final String ONE_OFF = "One-off Dragon Polo";

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private StatsRepository stats;

    @Autowired
    private DataSource dataSource;

    private Integer productId;

    @BeforeAll
    void seed() {
        jdbc.update("TRUNCATE order_items, orders, products RESTART IDENTITY CASCADE");
        productId = jdbc.queryForObject(
                "INSERT INTO products (product_name, cost, stock_quantity, kind) VALUES (?, 100, 1, 'one_off') RETURNING product_id",
                Integer.class, ONE_OFF);
        Integer orderId = jdbc.queryForObject(
                "INSERT INTO orders (platform, shipping, revenue, shipping_location, order_date)"
                        + " VALUES (?, 10, 95, 'Toronto, ON, CAN', '2024-02-10') RETURNING order_id",
                Integer.class, PLATFORM);
        jdbc.update("INSERT INTO order_items (order_id, product_id, item_paid) VALUES (?, ?, 20)", orderId, productId);
    }

    @AfterAll
    void cleanup() {
        jdbc.update("TRUNCATE order_items, orders, products RESTART IDENTITY CASCADE");
    }

    private static void assertOneOffRow(List<Map<String, Object>> rows, String revenueColumn) {
        assertEquals(1, rows.size());
        assertEquals("one_off", rows.get(0).get("kind"));
        assertEquals(0, new BigDecimal("95").compareTo((BigDecimal) rows.get(0).get(revenueColumn)));
    }

    @Test
    void productQueriesIncludeOneOffsWithTheirKind() {
        assertOneOffRow(stats.getProductStats(), "product_total_revenue");
        assertOneOffRow(stats.getProductStatsByCountry("CAN"), "product_total_revenue");
        assertOneOffRow(stats.getProductMonth(productId, null), "month_revenue");
        assertOneOffRow(stats.getProductMonth(productId, "CAN"), "month_revenue");
        assertOneOffRow(stats.getProductDay(null, null), "day_revenue");
        assertOneOffRow(stats.getProductDay(null, "CAN"), "day_revenue");
    }

    @Test
    void platformAndOverallTotalsIncludeOneOffs() {
        assertEquals(1, stats.getPlatformStats().size());
        assertEquals(0, new BigDecimal("65").compareTo(
                (BigDecimal) stats.getOverallMonth().get(0).get("month_profit")));
    }

    @Test
    void migration006IsIdempotent() throws Exception {
        String sql = Files.readString(Path.of("database", "migrations", "006_one_off_products.sql"));
        try (var conn = dataSource.getConnection(); var stmt = conn.createStatement()) {
            stmt.execute(sql);
            stmt.execute(sql);
        }
    }

    /** An existing database gets the new columns by re-running create_views.sql. */
    @Test
    void viewsCanBeReplacedInPlace() throws Exception {
        String sql = Files.readString(Path.of("database", "create_views.sql"));
        try (var conn = dataSource.getConnection(); var stmt = conn.createStatement()) {
            stmt.execute(sql);
        }
    }
}
