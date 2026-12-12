USE BadmintonHubDB;
GO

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