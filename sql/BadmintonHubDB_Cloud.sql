CREATE TABLE Roles
(
    RoleID INT IDENTITY(1,1) PRIMARY KEY,
    RoleName NVARCHAR(50) NOT NULL UNIQUE,
    Description NVARCHAR(255) NULL
);
GO

/* =========================================================
   4. BẢNG USERS (NGƯỜI DÙNG)
   ========================================================= */
CREATE TABLE Users
(
    UserID INT IDENTITY(1,1) PRIMARY KEY,
    RoleID INT NOT NULL,
    FullName NVARCHAR(100) NOT NULL,
    Email VARCHAR(100) NOT NULL UNIQUE,
    PasswordHash VARCHAR(255) NOT NULL,
    Phone VARCHAR(20) NULL,
    Address NVARCHAR(255) NULL,
    Status BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_Users_Roles
        FOREIGN KEY (RoleID)
        REFERENCES Roles(RoleID)
);
GO

/* =========================================================
   5. BẢNG COURTTYPES (LOẠI SÂN)
   ========================================================= */
CREATE TABLE CourtTypes
(
    CourtTypeID INT IDENTITY(1,1) PRIMARY KEY,
    TypeName NVARCHAR(100) NOT NULL UNIQUE,
    Description NVARCHAR(255) NULL
);
GO

/* =========================================================
   6. BẢNG COURTS (SÂN CẦU LÔNG)
   ========================================================= */
CREATE TABLE Courts
(
    CourtID INT IDENTITY(1,1) PRIMARY KEY,
    CourtTypeID INT NOT NULL,
    CourtName NVARCHAR(100) NOT NULL UNIQUE,
    Description NVARCHAR(255) NULL,
    ImageURL VARCHAR(500) NULL,
    Status VARCHAR(20) NOT NULL DEFAULT 'Available',
    CreatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_Courts_CourtTypes
        FOREIGN KEY (CourtTypeID)
        REFERENCES CourtTypes(CourtTypeID),
    CONSTRAINT CK_Courts_Status
        CHECK (Status IN ('Available', 'Maintenance', 'Inactive'))
);
GO

/* =========================================================
   7. BẢNG TIMESLOTS (KHUNG GIỜ - ĐƠN VỊ 1 GIỜ)
   ========================================================= */
CREATE TABLE TimeSlots
(
    TimeSlotID INT IDENTITY(1,1) PRIMARY KEY,
    StartTime TIME NOT NULL,
    EndTime TIME NOT NULL,
    CONSTRAINT CK_TimeSlots_Time
        CHECK (StartTime < EndTime),
    CONSTRAINT UQ_TimeSlots
        UNIQUE (StartTime, EndTime)
);
GO

/* =========================================================
   8. BẢNG COURTPRICES (GIÁ SÂN THEO KHUNG GIỜ)
   ========================================================= */
CREATE TABLE CourtPrices
(
    PriceID INT IDENTITY(1,1) PRIMARY KEY,
    CourtID INT NOT NULL,
    TimeSlotID INT NOT NULL,
    Price DECIMAL(18,2) NOT NULL,
    EffectiveDate DATE NOT NULL,
    EndDate DATE NULL,
    CONSTRAINT FK_CourtPrices_Courts
        FOREIGN KEY (CourtID)
        REFERENCES Courts(CourtID),
    CONSTRAINT FK_CourtPrices_TimeSlots
        FOREIGN KEY (TimeSlotID)
        REFERENCES TimeSlots(TimeSlotID),
    CONSTRAINT CK_CourtPrices_Price
        CHECK (Price >= 0),
    CONSTRAINT CK_CourtPrices_Date
        CHECK (EndDate IS NULL OR EndDate >= EffectiveDate)
);
GO

/* =========================================================
   9. BẢNG BOOKINGS (PHIẾU ĐẶT SÂN)
   ========================================================= */
CREATE TABLE Bookings
(
    BookingID INT IDENTITY(1,1) PRIMARY KEY,
    UserID INT NOT NULL,
    BookingDate DATE NOT NULL,
    TotalAmount DECIMAL(18,2) NOT NULL DEFAULT 0,
    Status VARCHAR(20) NOT NULL DEFAULT 'Pending',
    PaymentStatus VARCHAR(20) NOT NULL DEFAULT 'Pending',
    CreatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_Bookings_Users
        FOREIGN KEY (UserID)
        REFERENCES Users(UserID),
    CONSTRAINT CK_Bookings_TotalAmount
        CHECK (TotalAmount >= 0),
    CONSTRAINT CK_Bookings_Status
        CHECK (Status IN ('Pending', 'Confirmed', 'Completed', 'Cancelled')),
    CONSTRAINT CK_Bookings_PaymentStatus
        CHECK (PaymentStatus IN ('Pending', 'Paid', 'Failed', 'Refunded'))
);
GO

/* =========================================================
   10. BẢNG BOOKINGDETAILS (CHI TIẾT ĐẶT SÂN)
   ========================================================= */
CREATE TABLE BookingDetails
(
    BookingDetailID INT IDENTITY(1,1) PRIMARY KEY,
    BookingID INT NOT NULL,
    CourtID INT NOT NULL,
    TimeSlotID INT NOT NULL,
    Price DECIMAL(18,2) NOT NULL,
    CONSTRAINT FK_BookingDetails_Bookings
        FOREIGN KEY (BookingID)
        REFERENCES Bookings(BookingID)
        ON DELETE CASCADE,
    CONSTRAINT FK_BookingDetails_Courts
        FOREIGN KEY (CourtID)
        REFERENCES Courts(CourtID),
    CONSTRAINT FK_BookingDetails_TimeSlots
        FOREIGN KEY (TimeSlotID)
        REFERENCES TimeSlots(TimeSlotID),
    CONSTRAINT CK_BookingDetails_Price
        CHECK (Price >= 0),
    CONSTRAINT UQ_BookingDetails_Item
        UNIQUE (BookingID, CourtID, TimeSlotID)
);
GO

/* =========================================================
   11. BẢNG CATEGORIES (DANH MỤC SẢN PHẨM)
   ========================================================= */
CREATE TABLE Categories
(
    CategoryID INT IDENTITY(1,1) PRIMARY KEY,
    CategoryName NVARCHAR(100) NOT NULL UNIQUE,
    Description NVARCHAR(255) NULL,
    Status BIT NOT NULL DEFAULT 1
);
GO

/* =========================================================
   12. BẢNG PRODUCTS (SẢN PHẨM)
   ========================================================= */
CREATE TABLE Products
(
    ProductID INT IDENTITY(1,1) PRIMARY KEY,
    CategoryID INT NOT NULL,
    ProductName NVARCHAR(150) NOT NULL,
    Price DECIMAL(18,2) NOT NULL,
    Description NVARCHAR(500) NULL,
    ImageURL VARCHAR(500) NULL,
    Status BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_Products_Categories
        FOREIGN KEY (CategoryID)
        REFERENCES Categories(CategoryID),
    CONSTRAINT CK_Products_Price
        CHECK (Price >= 0)
);
GO

/* =========================================================
   13. BẢNG INVENTORY (TỒN KHO - QUAN HỆ 1-1 VỚI PRODUCTS)
   ========================================================= */
CREATE TABLE Inventory
(
    InventoryID INT IDENTITY(1,1) PRIMARY KEY,
    ProductID INT NOT NULL UNIQUE,
    Quantity INT NOT NULL DEFAULT 0,
    MinThreshold INT NOT NULL DEFAULT 10,
    UpdatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_Inventory_Products
        FOREIGN KEY (ProductID)
        REFERENCES Products(ProductID),
    CONSTRAINT CK_Inventory_Quantity
        CHECK (Quantity >= 0),
    CONSTRAINT CK_Inventory_MinThreshold
        CHECK (MinThreshold >= 0)
);
GO

/* =========================================================
   14. BẢNG INVENTORYTRANSACTIONS (LỊCH SỬ NHẬP/XUẤT KHO)
   ========================================================= */
CREATE TABLE InventoryTransactions
(
    TransactionID INT IDENTITY(1,1) PRIMARY KEY,
    ProductID INT NOT NULL,
    UserID INT NULL,
    TransactionType VARCHAR(20) NOT NULL,
    Quantity INT NOT NULL,
    Note NVARCHAR(255) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_InventoryTransactions_Products
        FOREIGN KEY (ProductID)
        REFERENCES Products(ProductID),
    CONSTRAINT FK_InventoryTransactions_Users
        FOREIGN KEY (UserID)
        REFERENCES Users(UserID),
    CONSTRAINT CK_InventoryTransactions_Type
        CHECK (TransactionType IN ('Import', 'Export')),
    CONSTRAINT CK_InventoryTransactions_Quantity
        CHECK (Quantity > 0)
);
GO

/* =========================================================
   15. BẢNG CARTS (GIỎ HÀNG - QUAN HỆ 1-1 VỚI USERS)
   ========================================================= */
CREATE TABLE Carts
(
    CartID INT IDENTITY(1,1) PRIMARY KEY,
    UserID INT NOT NULL UNIQUE,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    UpdatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_Carts_Users
        FOREIGN KEY (UserID)
        REFERENCES Users(UserID)
        ON DELETE CASCADE
);
GO

/* =========================================================
   16. BẢNG CARTITEMS (CHI TIẾT GIỎ HÀNG)
   ========================================================= */
CREATE TABLE CartItems
(
    CartItemID INT IDENTITY(1,1) PRIMARY KEY,
    CartID INT NOT NULL,
    ProductID INT NOT NULL,
    Quantity INT NOT NULL,
    Price DECIMAL(18,2) NOT NULL,
    CONSTRAINT FK_CartItems_Carts
        FOREIGN KEY (CartID)
        REFERENCES Carts(CartID)
        ON DELETE CASCADE,
    CONSTRAINT FK_CartItems_Products
        FOREIGN KEY (ProductID)
        REFERENCES Products(ProductID),
    CONSTRAINT CK_CartItems_Quantity
        CHECK (Quantity > 0),
    CONSTRAINT CK_CartItems_Price
        CHECK (Price >= 0),
    CONSTRAINT UQ_CartItems
        UNIQUE (CartID, ProductID)
);
GO

/* =========================================================
   17. BẢNG ORDERS (ĐƠN HÀNG)
   ========================================================= */
CREATE TABLE Orders
(
    OrderID INT IDENTITY(1,1) PRIMARY KEY,
    UserID INT NOT NULL,
    OrderDate DATETIME2 NOT NULL DEFAULT GETDATE(),
    TotalAmount DECIMAL(18,2) NOT NULL DEFAULT 0,
    Status VARCHAR(30) NOT NULL DEFAULT 'Pending',
    PaymentStatus VARCHAR(20) NOT NULL DEFAULT 'Pending',
    ShippingAddress NVARCHAR(255) NULL,
    Note NVARCHAR(500) NULL,
    CONSTRAINT FK_Orders_Users
        FOREIGN KEY (UserID)
        REFERENCES Users(UserID),
    CONSTRAINT CK_Orders_TotalAmount
        CHECK (TotalAmount >= 0),
    CONSTRAINT CK_Orders_Status
        CHECK (Status IN ('Pending', 'Confirmed', 'Processing', 'Shipping', 'Completed', 'Cancelled')),
    CONSTRAINT CK_Orders_PaymentStatus
        CHECK (PaymentStatus IN ('Pending', 'Paid', 'Failed', 'Refunded'))
);
GO

/* =========================================================
   18. BẢNG ORDERDETAILS (CHI TIẾT ĐƠN HÀNG)
   ========================================================= */
CREATE TABLE OrderDetails
(
    OrderDetailID INT IDENTITY(1,1) PRIMARY KEY,
    OrderID INT NOT NULL,
    ProductID INT NOT NULL,
    Quantity INT NOT NULL,
    Price DECIMAL(18,2) NOT NULL,
    CONSTRAINT FK_OrderDetails_Orders
        FOREIGN KEY (OrderID)
        REFERENCES Orders(OrderID)
        ON DELETE CASCADE,
    CONSTRAINT FK_OrderDetails_Products
        FOREIGN KEY (ProductID)
        REFERENCES Products(ProductID),
    CONSTRAINT CK_OrderDetails_Quantity
        CHECK (Quantity > 0),
    CONSTRAINT CK_OrderDetails_Price
        CHECK (Price >= 0)
);
GO

/* =========================================================
   19. BẢNG PAYMENTS (THANH TOÁN - TẠO SAU BOOKINGS & ORDERS)
   ========================================================= */
CREATE TABLE Payments
(
    PaymentID INT IDENTITY(1,1) PRIMARY KEY,
    BookingID INT NULL,
    OrderID INT NULL,
    ConfirmedBy INT NULL,
    Amount DECIMAL(18,2) NOT NULL,
    PaymentMethod VARCHAR(30) NOT NULL,
    PaymentStatus VARCHAR(20) NOT NULL DEFAULT 'Pending',
    TransactionCode VARCHAR(100) NULL,
    PaymentDate DATETIME2 NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_Payments_Bookings
        FOREIGN KEY (BookingID)
        REFERENCES Bookings(BookingID),
    CONSTRAINT FK_Payments_Orders
        FOREIGN KEY (OrderID)
        REFERENCES Orders(OrderID),
    CONSTRAINT FK_Payments_ConfirmedBy
        FOREIGN KEY (ConfirmedBy)
        REFERENCES Users(UserID),
    CONSTRAINT CK_Payments_Amount
        CHECK (Amount >= 0),
    CONSTRAINT CK_Payments_Method
        CHECK (PaymentMethod IN ('Cash', 'BankTransfer', 'EWallet', 'Online')),
    CONSTRAINT CK_Payments_Status
        CHECK (PaymentStatus IN ('Pending', 'Paid', 'Failed', 'Refunded')),
    CONSTRAINT CK_Payments_Reference_XOR
        CHECK (
            (BookingID IS NOT NULL AND OrderID IS NULL)
            OR
            (BookingID IS NULL AND OrderID IS NOT NULL)
        )
);
GO

/* =========================================================
   20. TRIGGER CHỐNG TRÙNG LỊCH ĐẶT SÂN (NGHIỆP VỤ RQ18)
       Kiểm tra chồng lấn: Sân + Ngày đặt + StartTime < EndTime
   ========================================================= */
CREATE TRIGGER TRG_BookingDetails_PreventOverlap
ON BookingDetails
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN Bookings bi ON bi.BookingID = i.BookingID
        JOIN TimeSlots tsi ON tsi.TimeSlotID = i.TimeSlotID
        JOIN BookingDetails bd ON bd.CourtID = i.CourtID
            AND bd.BookingDetailID <> i.BookingDetailID
        JOIN Bookings b ON b.BookingID = bd.BookingID
        JOIN TimeSlots ts ON ts.TimeSlotID = bd.TimeSlotID
        WHERE bi.Status <> 'Cancelled'
          AND b.Status <> 'Cancelled'
          AND bi.BookingDate = b.BookingDate
          AND tsi.StartTime < ts.EndTime
          AND tsi.EndTime > ts.StartTime
    )
    BEGIN
        RAISERROR (N'Lỗi trùng lịch (RQ18): Sân đã được đặt trong khung giờ này. Vui lòng chọn sân hoặc khung giờ khác.', 16, 1);
        ROLLBACK TRANSACTION;
        RETURN;
    END
END;
GO

CREATE TRIGGER TRG_Bookings_PreventOverlap
ON Bookings
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF UPDATE(BookingDate) OR UPDATE(Status)
    BEGIN
        IF EXISTS (
            SELECT 1
            FROM inserted bi
            JOIN BookingDetails bdi ON bdi.BookingID = bi.BookingID
            JOIN TimeSlots tsi ON tsi.TimeSlotID = bdi.TimeSlotID
            JOIN BookingDetails bd ON bd.CourtID = bdi.CourtID
                AND bd.BookingDetailID <> bdi.BookingDetailID
            JOIN Bookings b ON b.BookingID = bd.BookingID
            JOIN TimeSlots ts ON ts.TimeSlotID = bd.TimeSlotID
            WHERE bi.Status <> 'Cancelled'
              AND b.Status <> 'Cancelled'
              AND bi.BookingDate = b.BookingDate
              AND tsi.StartTime < ts.EndTime
              AND tsi.EndTime > ts.StartTime
        )
        BEGIN
            RAISERROR (N'Lỗi trùng lịch (RQ18): Không thể cập nhật ngày hoặc khôi phục lịch đặt vì bị chồng lấn với lịch đặt khác.', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END
    END
END;
GO

/* =========================================================
   21. INDEX TỐI ƯU TRUY VẤN
   ========================================================= */
CREATE INDEX IX_Bookings_UserID ON Bookings(UserID);
GO
CREATE INDEX IX_Bookings_BookingDate ON Bookings(BookingDate);
GO
CREATE INDEX IX_BookingDetails_Court_Time ON BookingDetails(CourtID, TimeSlotID);
GO
CREATE INDEX IX_Products_CategoryID ON Products(CategoryID);
GO
CREATE INDEX IX_Orders_UserID ON Orders(UserID);
GO
CREATE INDEX IX_Orders_OrderDate ON Orders(OrderDate);
GO
CREATE INDEX IX_Payments_BookingID ON Payments(BookingID);
GO
CREATE INDEX IX_Payments_OrderID ON Payments(OrderID);
GO

/* =========================================================
   22. DỮ LIỆU MẪU - ROLES
   ========================================================= */
INSERT INTO Roles (RoleName, Description)
VALUES
    (N'Customer', N'Khách hàng đặt sân và mua sản phẩm'),
    (N'Staff', N'Nhân viên hỗ trợ vận hành và xác nhận thanh toán'),
    (N'Admin', N'Quản trị viên toàn hệ thống');
GO

/* =========================================================
   23. DỮ LIỆU MẪU - USERS (Mật khẩu mẫu ở dạng hash minh họa)
   ========================================================= */
INSERT INTO Users (RoleID, FullName, Email, PasswordHash, Phone, Address, Status)
VALUES
    (3, N'Nguyễn Duy Lân', 'admin@badmintonhub.vn', 'pbkdf2_sha256$600000$sampleadminhash', '0901234567', N'TP. Hồ Chí Minh', 1),
    (2, N'Trần Minh Quân', 'staff@badmintonhub.vn', 'pbkdf2_sha256$600000$samplestaffhash', '0902345678', N'TP. Hồ Chí Minh', 1),
    (1, N'Nguyễn Văn A', 'nguyenvana@gmail.com', 'pbkdf2_sha256$600000$sampleuserahash', '0903456789', N'Quận Tân Bình, TP.HCM', 1),
    (1, N'Trần Văn B', 'tranvanb@gmail.com', 'pbkdf2_sha256$600000$sampleuserbhash', '0904567890', N'Quận 7, TP.HCM', 1),
    (1, N'Lê Văn C', 'levanc@gmail.com', 'pbkdf2_sha256$600000$sampleuserchash', '0905678901', N'Quận Bình Thạnh, TP.HCM', 1);
GO

/* =========================================================
   24. DỮ LIỆU MẪU - COURTTYPES
   ========================================================= */
INSERT INTO CourtTypes (TypeName, Description)
VALUES
    (N'Sân tiêu chuẩn', N'Sân cầu lông tiêu chuẩn, không gian rộng rãi'),
    (N'Sân VIP', N'Sân cầu lông chất lượng cao, ánh sáng và thảm thi đấu');
GO

/* =========================================================
   25. DỮ LIỆU MẪU - COURTS (Đồng bộ với giao diện Badminton Hub)
   ========================================================= */
INSERT INTO Courts (CourtTypeID, CourtName, Description, ImageURL, Status)
VALUES
    (1, N'Sân cầu lông 1', N'Sân tiêu chuẩn, không gian rộng rãi.', '/images/courts/court-01.jpg', 'Available'),
    (1, N'Sân cầu lông 2', N'Sân tiêu chuẩn, không gian rộng rãi.', '/images/courts/court-02.jpg', 'Available'),
    (2, N'Sân cầu lông 3', N'Sân VIP, thảm thi đấu đạt chuẩn.', '/images/courts/court-03.jpg', 'Available');
GO

/* =========================================================
   26. DỮ LIỆU MẪU - TIMESLOTS (Khung 1 giờ đồng bộ với giao diện)
   ========================================================= */
INSERT INTO TimeSlots (StartTime, EndTime)
VALUES
    ('06:00', '07:00'), ('07:00', '08:00'), ('08:00', '09:00'), ('09:00', '10:00'),
    ('10:00', '11:00'), ('11:00', '12:00'), ('13:00', '14:00'), ('14:00', '15:00'),
    ('15:00', '16:00'), ('16:00', '17:00'), ('17:00', '18:00'), ('18:00', '19:00'),
    ('19:00', '20:00'), ('20:00', '21:00'), ('21:00', '22:00');
GO

/* =========================================================
   27. DỮ LIỆU MẪU - COURTPRICES (80.000đ/giờ tiêu chuẩn; 120.000đ/giờ VIP; giờ vàng tăng giá)
   ========================================================= */
INSERT INTO CourtPrices (CourtID, TimeSlotID, Price, EffectiveDate)
SELECT
    c.CourtID,
    ts.TimeSlotID,
    CASE
        WHEN c.CourtTypeID = 1 AND ts.StartTime >= '17:00' AND ts.StartTime < '21:00' THEN 100000
        WHEN c.CourtTypeID = 1 THEN 80000
        WHEN c.CourtTypeID = 2 AND ts.StartTime >= '17:00' AND ts.StartTime < '21:00' THEN 150000
        ELSE 120000
    END AS Price,
    '2026-01-01' AS EffectiveDate
FROM Courts c
CROSS JOIN TimeSlots ts;
GO

/* =========================================================
   28. DỮ LIỆU MẪU - CATEGORIES
   ========================================================= */
INSERT INTO Categories (CategoryName, Description)
VALUES
    (N'Vợt cầu lông', N'Các dòng vợt cầu lông chính hãng'),
    (N'Giày', N'Giày cầu lông chuyên dụng bám sân'),
    (N'Quả cầu', N'Ống cầu lông tập luyện và thi đấu'),
    (N'Phụ kiện', N'Quấn cán, cước đan, túi vợt và quần áo thể thao');
GO

/* =========================================================
   29. DỮ LIỆU MẪU - PRODUCTS (Đồng bộ với giao diện bán sản phẩm)
   ========================================================= */
INSERT INTO Products (CategoryID, ProductName, Price, Description, ImageURL, Status)
VALUES
    (1, N'Vợt cầu lông Yonex', 1500000, N'Vợt cầu lông Yonex trợ lực tốt, phù hợp người chơi phong trào và bán chuyên', '/images/products/yonex-racket.jpg', 1),
    (2, N'Giày cầu lông', 1200000, N'Giày cầu lông đế cao su chống trượt, êm chân', '/images/products/badminton-shoes.jpg', 1),
    (3, N'Ống cầu lông', 350000, N'Ống cầu lông 12 quả bay ổn định cho thi đấu', '/images/products/shuttlecock-tube.jpg', 1),
    (1, N'Vợt cầu lông Li-Ning', 1800000, N'Vợt cầu lông Li-Ning khung carbon bền bỉ', '/images/products/lining-racket.jpg', 1),
    (4, N'Áo cầu lông thể thao', 320000, N'Áo thể thao thấm hút mồ hôi nhanh', '/images/products/badminton-shirt.jpg', 1);
GO

/* =========================================================
   30. DỮ LIỆU MẪU - INVENTORY & INVENTORYTRANSACTIONS
   ========================================================= */
INSERT INTO Inventory (ProductID, Quantity, MinThreshold)
VALUES
    (1, 20, 5),
    (2, 15, 5),
    (3, 40, 10),
    (4, 12, 5),
    (5, 30, 10);
GO

INSERT INTO InventoryTransactions (ProductID, UserID, TransactionType, Quantity, Note)
VALUES
    (1, 1, 'Import', 20, N'Nhập lô hàng đầu kỳ'),
    (2, 1, 'Import', 15, N'Nhập lô hàng đầu kỳ'),
    (3, 1, 'Import', 40, N'Nhập lô hàng đầu kỳ'),
    (4, 1, 'Import', 12, N'Nhập lô hàng đầu kỳ'),
    (5, 1, 'Import', 30, N'Nhập lô hàng đầu kỳ');
GO

/* =========================================================
   31. KIỂM TRA DANH SÁCH 17 BẢNG VÀ KHÓA NGOẠI
   ========================================================= */
SELECT TABLE_NAME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_TYPE = 'BASE TABLE'
ORDER BY TABLE_NAME;
GO

-- === PHAN BO SUNG EMAIL OTP ===
IF COL_LENGTH('dbo.Users', 'EmailVerified') IS NULL
BEGIN
    ALTER TABLE dbo.Users
    ADD EmailVerified BIT NOT NULL CONSTRAINT DF_Users_EmailVerified DEFAULT 0;

    -- Danh dau da xac thuc cho cac tai khoan Admin, Staff va tai khoan mau da ton tai truoc do
    UPDATE dbo.Users
    SET EmailVerified = 1;
END
GO

IF OBJECT_ID('dbo.EmailOTPs', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.EmailOTPs
    (
        OTPID INT IDENTITY(1,1) PRIMARY KEY,
        UserID INT NOT NULL,
        Purpose VARCHAR(30) NOT NULL,
        OTPHash VARCHAR(255) NOT NULL,
        ExpiresAt DATETIME2 NOT NULL,
        UsedAt DATETIME2 NULL,
        AttemptCount INT NOT NULL DEFAULT 0,
        CreatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
        CONSTRAINT FK_EmailOTPs_Users
            FOREIGN KEY (UserID) REFERENCES dbo.Users(UserID) ON DELETE CASCADE,
        CONSTRAINT CK_EmailOTPs_Purpose
            CHECK (Purpose IN ('REGISTER', 'CHANGE_PASSWORD'))
    );

    CREATE INDEX IX_EmailOTPs_User_Purpose ON dbo.EmailOTPs(UserID, Purpose, CreatedAt DESC);
END
GO