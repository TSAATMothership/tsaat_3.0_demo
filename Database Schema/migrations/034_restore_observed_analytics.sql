SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF OBJECT_ID(N'tsaat.observed_measures_configuration', N'U') IS NULL
BEGIN
  CREATE TABLE [tsaat].[observed_measures_configuration] (
    [configuration_version] int IDENTITY(1, 1) NOT NULL CONSTRAINT [PK_observed_measures_configuration] PRIMARY KEY,
    [created_at] datetime2(0) NOT NULL CONSTRAINT [DF_observed_measures_configuration_created_at] DEFAULT SYSUTCDATETIME(),
    [payload_json] nvarchar(max) NOT NULL CONSTRAINT [CK_observed_measures_configuration_payload] CHECK (ISJSON([payload_json]) = 1)
  );
END;

IF OBJECT_ID(N'tsaat.snapshot_analytics_evidence', N'U') IS NULL
BEGIN
  CREATE TABLE [tsaat].[snapshot_analytics_evidence] (
    [snapshot_id] bigint NOT NULL CONSTRAINT [PK_snapshot_analytics_evidence] PRIMARY KEY,
    [payload_json] nvarchar(max) NOT NULL CONSTRAINT [CK_snapshot_analytics_evidence_payload] CHECK (ISJSON([payload_json]) = 1),
    CONSTRAINT [FK_snapshot_analytics_evidence_snapshot] FOREIGN KEY ([snapshot_id]) REFERENCES [tsaat].[dataset_snapshot] ([snapshot_id]) ON DELETE CASCADE
  );
END;

COMMIT TRANSACTION;
