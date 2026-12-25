package org.example.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Inbound DTO for creating or updating an order via {@code POST /api/orders}
 * or {@code PUT /api/orders/{id}}.
 *
 * <p>Shipping and revenue are in CAD; {@code refunded}/{@code refundedUsed} are in CNY.
 * Contains a nested list of {@link OrderItemRequest}s for the line items.</p>
 */
public class OrderRequest {
    private String platform;
    private BigDecimal shipping = BigDecimal.ZERO;
    private BigDecimal revenue = BigDecimal.ZERO;
    /** Null means unknown: an existing order keeps the fees it has. */
    private BigDecimal platformFees;
    private BigDecimal refunded = BigDecimal.ZERO;
    private BigDecimal refundedUsed = BigDecimal.ZERO;
    private String customerName = "TBD";
    private String shippingLocation = "TBD";
    private BigDecimal latitude;
    private BigDecimal longitude;
    private Boolean disputed = false;
    private Boolean draft = false;
    private LocalDate orderDate;
    private LocalDate deliveredDate;
    private String note;
    private List<OrderItemRequest> items;

    public String getPlatform() { return platform; }
    public void setPlatform(String platform) { this.platform = platform; }

    public BigDecimal getShipping() { return shipping; }
    public void setShipping(BigDecimal shipping) { this.shipping = shipping; }

    public BigDecimal getRevenue() { return revenue; }
    public void setRevenue(BigDecimal revenue) { this.revenue = revenue; }

    public BigDecimal getPlatformFees() { return platformFees; }
    public void setPlatformFees(BigDecimal platformFees) { this.platformFees = platformFees; }

    public BigDecimal getRefunded() { return refunded; }
    public void setRefunded(BigDecimal refunded) { this.refunded = refunded; }

    public BigDecimal getRefundedUsed() { return refundedUsed; }
    public void setRefundedUsed(BigDecimal refundedUsed) { this.refundedUsed = refundedUsed; }

    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }

    public String getShippingLocation() { return shippingLocation; }
    public void setShippingLocation(String shippingLocation) { this.shippingLocation = shippingLocation; }

    public BigDecimal getLatitude() { return latitude; }
    public void setLatitude(BigDecimal latitude) { this.latitude = latitude; }

    public BigDecimal getLongitude() { return longitude; }
    public void setLongitude(BigDecimal longitude) { this.longitude = longitude; }

    public Boolean getDisputed() { return disputed; }
    public void setDisputed(Boolean disputed) { this.disputed = disputed; }

    public Boolean getDraft() { return draft; }
    public void setDraft(Boolean draft) { this.draft = draft; }

    public LocalDate getOrderDate() { return orderDate; }
    public void setOrderDate(LocalDate orderDate) { this.orderDate = orderDate; }

    public LocalDate getDeliveredDate() { return deliveredDate; }
    public void setDeliveredDate(LocalDate deliveredDate) { this.deliveredDate = deliveredDate; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }

    public List<OrderItemRequest> getItems() { return items; }
    public void setItems(List<OrderItemRequest> items) { this.items = items; }
}
