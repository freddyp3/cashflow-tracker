package org.example.dto;

import org.example.entity.Order;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Outbound DTO returned from order endpoints.
 *
 * <p>Mirrors the {@link Order} entity but includes denormalized product names
 * in each {@link OrderItemResponse} for frontend convenience. Created via
 * the static {@link #from(Order)} factory method.</p>
 */
public class OrderResponse {
    private Integer orderId;
    private String platform;
    private BigDecimal shipping;
    private BigDecimal revenue;
    private BigDecimal platformFees;
    private BigDecimal refunded;
    private BigDecimal refundedUsed;
    private String customerName;
    private String shippingLocation;
    private BigDecimal latitude;
    private BigDecimal longitude;
    private Boolean disputed;
    private Boolean draft;
    private LocalDate orderDate;
    private LocalDate deliveredDate;
    private String note;
    private String externalRef;
    private List<OrderItemResponse> items;

    public static OrderResponse from(Order order) {
        OrderResponse r = new OrderResponse();
        r.orderId = order.getOrderId();
        r.platform = order.getPlatform();
        r.shipping = order.getShipping();
        r.revenue = order.getRevenue();
        r.platformFees = order.getPlatformFees();
        r.refunded = order.getRefunded();
        r.refundedUsed = order.getRefundedUsed();
        r.customerName = order.getCustomerName();
        r.shippingLocation = order.getShippingLocation();
        r.latitude = order.getLatitude();
        r.longitude = order.getLongitude();
        r.disputed = order.getDisputed();
        r.draft = order.getDraft();
        r.orderDate = order.getOrderDate();
        r.deliveredDate = order.getDeliveredDate();
        r.note = order.getNote();
        r.externalRef = order.getExternalRef();
        r.items = order.getItems().stream()
                .map(OrderItemResponse::from)
                .toList();
        return r;
    }

    public Integer getOrderId() { return orderId; }
    public String getPlatform() { return platform; }
    public BigDecimal getShipping() { return shipping; }
    public BigDecimal getRevenue() { return revenue; }
    public BigDecimal getPlatformFees() { return platformFees; }
    public BigDecimal getRefunded() { return refunded; }
    public BigDecimal getRefundedUsed() { return refundedUsed; }
    public String getCustomerName() { return customerName; }
    public String getShippingLocation() { return shippingLocation; }
    public BigDecimal getLatitude() { return latitude; }
    public BigDecimal getLongitude() { return longitude; }
    public Boolean getDisputed() { return disputed; }
    public Boolean getDraft() { return draft; }
    public LocalDate getOrderDate() { return orderDate; }
    public LocalDate getDeliveredDate() { return deliveredDate; }
    public String getNote() { return note; }
    public String getExternalRef() { return externalRef; }
    public List<OrderItemResponse> getItems() { return items; }
}
