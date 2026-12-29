-- Additive abandoned-cart reminder outbox only. Existing cart, order, payment, wallet and inventory tables are unchanged.
CREATE TABLE [dbo].[CartReminderOutbox] (
    [id] NVARCHAR(64) NOT NULL CONSTRAINT [CartReminderOutbox_pkey] PRIMARY KEY,
    [cartId] NVARCHAR(64) NOT NULL,
    [episodeKey] NVARCHAR(191) NOT NULL,
    [channel] NVARCHAR(40) NOT NULL,
    [status] NVARCHAR(40) NOT NULL CONSTRAINT [CartReminderOutbox_status_default] DEFAULT 'PENDING',
    [provider] NVARCHAR(40) NULL,
    [payload] NVARCHAR(MAX) NULL,
    [attempts] INT NOT NULL CONSTRAINT [CartReminderOutbox_attempts_default] DEFAULT 0,
    [dueAt] DATETIME2 NOT NULL CONSTRAINT [CartReminderOutbox_dueAt_default] DEFAULT SYSUTCDATETIME(),
    [firstAttemptAt] DATETIME2 NULL,
    [sentAt] DATETIME2 NULL,
    [providerMessageId] NVARCHAR(191) NULL,
    [lastError] NVARCHAR(191) NULL,
    [leaseOwner] NVARCHAR(64) NULL,
    [leaseUntil] DATETIME2 NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [CartReminderOutbox_createdAt_default] DEFAULT SYSUTCDATETIME(),
    [updatedAt] DATETIME2 NOT NULL CONSTRAINT [CartReminderOutbox_updatedAt_default] DEFAULT SYSUTCDATETIME(),
    CONSTRAINT [CartReminderOutbox_cartId_fkey] FOREIGN KEY ([cartId]) REFERENCES [dbo].[Cart]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [CartReminderOutbox_channel_check] CHECK ([channel] IN ('EMAIL','SMS')),
    CONSTRAINT [CartReminderOutbox_status_check] CHECK ([status] IN ('PENDING','WAITING_CONFIG','RETRY','PROCESSING','SENDING','SENT','FAILED','UNKNOWN','SKIPPED'))
);
CREATE UNIQUE INDEX [CartReminderOutbox_episodeKey_channel_key] ON [dbo].[CartReminderOutbox]([episodeKey],[channel]);
CREATE INDEX [CartReminderOutbox_cartId_idx] ON [dbo].[CartReminderOutbox]([cartId]);
CREATE INDEX [CartReminderOutbox_status_dueAt_idx] ON [dbo].[CartReminderOutbox]([status],[dueAt]);
