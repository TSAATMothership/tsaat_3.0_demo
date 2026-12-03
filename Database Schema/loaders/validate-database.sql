SET NOCOUNT ON;
SET XACT_ABORT ON;
IF OBJECT_ID(N'tsaat.dataset_snapshot',N'U') IS NULL THROW 52000, 'Missing retained table: dataset_snapshot', 1;
IF OBJECT_ID(N'tsaat.managed_network',N'U') IS NULL THROW 52000, 'Missing retained table: managed_network', 1;
IF OBJECT_ID(N'tsaat.managed_network_hierarchy',N'U') IS NULL THROW 52000, 'Missing retained table: managed_network_hierarchy', 1;
IF OBJECT_ID(N'tsaat.ict_system',N'U') IS NULL THROW 52000, 'Missing retained table: ict_system', 1;
IF OBJECT_ID(N'tsaat.ict_system_hierarchy',N'U') IS NULL THROW 52000, 'Missing retained table: ict_system_hierarchy', 1;
IF OBJECT_ID(N'tsaat.network_declared_system',N'U') IS NULL THROW 52000, 'Missing retained table: network_declared_system', 1;
IF OBJECT_ID(N'tsaat.system_mission_capability',N'U') IS NULL THROW 52000, 'Missing retained table: system_mission_capability', 1;
IF OBJECT_ID(N'tsaat.system_business_service',N'U') IS NULL THROW 52000, 'Missing retained table: system_business_service', 1;
IF OBJECT_ID(N'tsaat.system_environment',N'U') IS NULL THROW 52000, 'Missing retained table: system_environment', 1;
IF OBJECT_ID(N'tsaat.cmdb_attribute_definition',N'U') IS NULL THROW 52000, 'Missing retained table: cmdb_attribute_definition', 1;
IF OBJECT_ID(N'tsaat.cmdb_asset_type_attribute',N'U') IS NULL THROW 52000, 'Missing retained table: cmdb_asset_type_attribute', 1;
IF OBJECT_ID(N'tsaat.asset',N'U') IS NULL THROW 52000, 'Missing retained table: asset', 1;
IF OBJECT_ID(N'tsaat.network_declared_asset',N'U') IS NULL THROW 52000, 'Missing retained table: network_declared_asset', 1;
IF OBJECT_ID(N'tsaat.system_environment_asset',N'U') IS NULL THROW 52000, 'Missing retained table: system_environment_asset', 1;
IF OBJECT_ID(N'tsaat.ci_dependency',N'U') IS NULL THROW 52000, 'Missing retained table: ci_dependency', 1;
IF OBJECT_ID(N'tsaat.asset_operating_system',N'U') IS NULL THROW 52000, 'Missing retained table: asset_operating_system', 1;
IF OBJECT_ID(N'tsaat.asset_network_os',N'U') IS NULL THROW 52000, 'Missing retained table: asset_network_os', 1;
IF OBJECT_ID(N'tsaat.asset_patch_state',N'U') IS NULL THROW 52000, 'Missing retained table: asset_patch_state', 1;
IF OBJECT_ID(N'tsaat.asset_installed_software',N'U') IS NULL THROW 52000, 'Missing retained table: asset_installed_software', 1;
IF OBJECT_ID(N'tsaat.asset_vulnerability',N'U') IS NULL THROW 52000, 'Missing retained table: asset_vulnerability', 1;
IF OBJECT_ID(N'tsaat.discovery_tools_settings_version',N'U') IS NULL THROW 52000, 'Missing retained table: discovery_tools_settings_version', 1;
IF OBJECT_ID(N'tsaat.discovery_tool',N'U') IS NULL THROW 52000, 'Missing retained table: discovery_tool', 1;
IF OBJECT_ID(N'tsaat.discovery_tool_asset_scope',N'U') IS NULL THROW 52000, 'Missing retained table: discovery_tool_asset_scope', 1;
IF OBJECT_ID(N'tsaat.discovery_coverage_source',N'U') IS NULL THROW 52000, 'Missing retained table: discovery_coverage_source', 1;
IF OBJECT_ID(N'tsaat.discovery_tool_detection_definition',N'U') IS NULL THROW 52000, 'Missing retained table: discovery_tool_detection_definition', 1;
IF OBJECT_ID(N'tsaat.discovery_tool_detection_rule',N'U') IS NULL THROW 52000, 'Missing retained table: discovery_tool_detection_rule', 1;
IF OBJECT_ID(N'tsaat.discovery_tool_detection_rule_value',N'U') IS NULL THROW 52000, 'Missing retained table: discovery_tool_detection_rule_value', 1;
IF OBJECT_ID(N'tsaat.storage_schema_version',N'U') IS NULL THROW 52000, 'Missing retained table: storage_schema_version', 1;
IF OBJECT_ID(N'tsaat.persona_settings_version',N'U') IS NULL THROW 52000, 'Missing retained table: persona_settings_version', 1;
IF NOT EXISTS(SELECT 1 FROM tsaat.storage_schema_version WHERE version=2) THROW 52000, 'Storage v2 is required.', 1;
IF OBJECT_ID(N'tsaat.finding',N'U') IS NOT NULL THROW 52000, 'Retired table remains: finding', 1;
IF OBJECT_ID(N'tsaat.finding_bucket_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: finding_bucket_definition', 1;
IF OBJECT_ID(N'tsaat.finding_evidence_field_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: finding_evidence_field_definition', 1;
IF OBJECT_ID(N'tsaat.finding_generation_policy',N'U') IS NOT NULL THROW 52000, 'Retired table remains: finding_generation_policy', 1;
IF OBJECT_ID(N'tsaat.finding_priority_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: finding_priority_definition', 1;
IF OBJECT_ID(N'tsaat.finding_register_column_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: finding_register_column_definition', 1;
IF OBJECT_ID(N'tsaat.finding_severity_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: finding_severity_definition', 1;
IF OBJECT_ID(N'tsaat.finding_source_policy',N'U') IS NOT NULL THROW 52000, 'Retired table remains: finding_source_policy', 1;
IF OBJECT_ID(N'tsaat.finding_workflow_status_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: finding_workflow_status_definition', 1;
IF OBJECT_ID(N'tsaat.kpi_calculation_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: kpi_calculation_definition', 1;
IF OBJECT_ID(N'tsaat.kpi_calculation_parameter',N'U') IS NOT NULL THROW 52000, 'Retired table remains: kpi_calculation_parameter', 1;
IF OBJECT_ID(N'tsaat.kpi_calculation_source',N'U') IS NOT NULL THROW 52000, 'Retired table remains: kpi_calculation_source', 1;
IF OBJECT_ID(N'tsaat.kpi_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: kpi_definition', 1;
IF OBJECT_ID(N'tsaat.kpi_report_detail_binding',N'U') IS NOT NULL THROW 52000, 'Retired table remains: kpi_report_detail_binding', 1;
IF OBJECT_ID(N'tsaat.kpi_report_detail_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: kpi_report_detail_definition', 1;
IF OBJECT_ID(N'tsaat.kpi_tasking_action_template',N'U') IS NOT NULL THROW 52000, 'Retired table remains: kpi_tasking_action_template', 1;
IF OBJECT_ID(N'tsaat.kpi_tasking_condition_template',N'U') IS NOT NULL THROW 52000, 'Retired table remains: kpi_tasking_condition_template', 1;
IF OBJECT_ID(N'tsaat.kpi_tasking_team',N'U') IS NOT NULL THROW 52000, 'Retired table remains: kpi_tasking_team', 1;
IF OBJECT_ID(N'tsaat.measures_priority_matrix',N'U') IS NOT NULL THROW 52000, 'Retired table remains: measures_priority_matrix', 1;
IF OBJECT_ID(N'tsaat.measures_settings_version',N'U') IS NOT NULL THROW 52000, 'Retired table remains: measures_settings_version', 1;
IF OBJECT_ID(N'tsaat.measures_severity_matrix',N'U') IS NOT NULL THROW 52000, 'Retired table remains: measures_severity_matrix', 1;
IF OBJECT_ID(N'tsaat.network_target_state_asset',N'U') IS NOT NULL THROW 52000, 'Retired table remains: network_target_state_asset', 1;
IF OBJECT_ID(N'tsaat.reference_os_current_major',N'U') IS NOT NULL THROW 52000, 'Retired table remains: reference_os_current_major', 1;
IF OBJECT_ID(N'tsaat.reference_software_supported_version',N'U') IS NOT NULL THROW 52000, 'Retired table remains: reference_software_supported_version', 1;
IF OBJECT_ID(N'tsaat.reference_version_set',N'U') IS NOT NULL THROW 52000, 'Retired table remains: reference_version_set', 1;
IF OBJECT_ID(N'tsaat.server_patch_observation',N'U') IS NOT NULL THROW 52000, 'Retired table remains: server_patch_observation', 1;
IF OBJECT_ID(N'tsaat.spi_applicable_asset_type',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_applicable_asset_type', 1;
IF OBJECT_ID(N'tsaat.spi_calculation_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_calculation_definition', 1;
IF OBJECT_ID(N'tsaat.spi_calculation_evidence_expression',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_calculation_evidence_expression', 1;
IF OBJECT_ID(N'tsaat.spi_calculation_source',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_calculation_source', 1;
IF OBJECT_ID(N'tsaat.spi_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_definition', 1;
IF OBJECT_ID(N'tsaat.spi_feature_binding',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_feature_binding', 1;
IF OBJECT_ID(N'tsaat.spi_finding_classification_rule',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_finding_classification_rule', 1;
IF OBJECT_ID(N'tsaat.spi_report_detail_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_report_detail_definition', 1;
IF OBJECT_ID(N'tsaat.spi_rule_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_rule_definition', 1;
IF OBJECT_ID(N'tsaat.spi_rule_outcome_template',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_rule_outcome_template', 1;
IF OBJECT_ID(N'tsaat.spi_rule_parameter',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_rule_parameter', 1;
IF OBJECT_ID(N'tsaat.spi_rule_parameter_definition',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_rule_parameter_definition', 1;
IF OBJECT_ID(N'tsaat.spi_tasking_action_template',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_tasking_action_template', 1;
IF OBJECT_ID(N'tsaat.spi_tasking_condition_template',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_tasking_condition_template', 1;
IF OBJECT_ID(N'tsaat.spi_tasking_team',N'U') IS NOT NULL THROW 52000, 'Retired table remains: spi_tasking_team', 1;
IF OBJECT_ID(N'tsaat.vw_spi_asset_evaluation_context') IS NOT NULL THROW 52000, 'Retired routine remains: vw_spi_asset_evaluation_context', 1;
IF OBJECT_ID(N'tsaat.fn_spi_string_parameter') IS NOT NULL THROW 52000, 'Retired routine remains: fn_spi_string_parameter', 1;
IF OBJECT_ID(N'tsaat.fn_spi_number_parameter') IS NOT NULL THROW 52000, 'Retired routine remains: fn_spi_number_parameter', 1;
IF OBJECT_ID(N'tsaat.fn_spi_boolean_parameter') IS NOT NULL THROW 52000, 'Retired routine remains: fn_spi_boolean_parameter', 1;
IF OBJECT_ID(N'tsaat.fn_spi_vulnerability_count') IS NOT NULL THROW 52000, 'Retired routine remains: fn_spi_vulnerability_count', 1;
IF OBJECT_ID(N'tsaat.fn_spi_installed_software_count') IS NOT NULL THROW 52000, 'Retired routine remains: fn_spi_installed_software_count', 1;
IF OBJECT_ID(N'tsaat.fn_spi_software_support_status_count') IS NOT NULL THROW 52000, 'Retired routine remains: fn_spi_software_support_status_count', 1;
IF OBJECT_ID(N'tsaat.usp_evaluate_spi_snapshot') IS NOT NULL THROW 52000, 'Retired routine remains: usp_evaluate_spi_snapshot', 1;
IF OBJECT_ID(N'tsaat.usp_evaluate_kpi_snapshot') IS NOT NULL THROW 52000, 'Retired routine remains: usp_evaluate_kpi_snapshot', 1;
IF OBJECT_ID(N'tsaat.usp_evaluate_kpi_snapshot_bulk') IS NOT NULL THROW 52000, 'Retired routine remains: usp_evaluate_kpi_snapshot_bulk', 1;
IF OBJECT_ID(N'tsaat.vw_persisted_finding_normalized') IS NOT NULL THROW 52000, 'Retired routine remains: vw_persisted_finding_normalized', 1;
IF OBJECT_ID(N'tsaat.fn_finding_hash_int') IS NOT NULL THROW 52000, 'Retired routine remains: fn_finding_hash_int', 1;
IF OBJECT_ID(N'tsaat.usp_generate_spi_findings_snapshot') IS NOT NULL THROW 52000, 'Retired routine remains: usp_generate_spi_findings_snapshot', 1;
IF OBJECT_ID(N'tsaat.usp_get_effective_findings_snapshot') IS NOT NULL THROW 52000, 'Retired routine remains: usp_get_effective_findings_snapshot', 1;
IF OBJECT_ID(N'tsaat.usp_get_finding_history_snapshot') IS NOT NULL THROW 52000, 'Retired routine remains: usp_get_finding_history_snapshot', 1;
IF OBJECT_ID(N'tsaat.usp_get_finding_spi_history_snapshot') IS NOT NULL THROW 52000, 'Retired routine remains: usp_get_finding_spi_history_snapshot', 1;
IF OBJECT_ID(N'tsaat.fn_kpi_stable_hash') IS NOT NULL THROW 52000, 'Retired routine remains: fn_kpi_stable_hash', 1;
IF NOT EXISTS(SELECT 1 FROM tsaat.cmdb_attribute_definition) THROW 52000, 'CMDB catalogue is empty.', 1;
IF NOT EXISTS(SELECT 1 FROM tsaat.persona_settings_version) THROW 52000, 'Persona settings are empty.', 1;
IF NOT EXISTS(SELECT 1 FROM tsaat.discovery_tools_settings_version) THROW 52000, 'Discovery settings are empty.', 1;
IF (SELECT COUNT(*) FROM tsaat.dataset_snapshot)<5 OR (SELECT DATEDIFF(day,MIN(snapshot_date),MAX(snapshot_date)) FROM tsaat.dataset_snapshot)<28
 THROW 52000, 'At least four complete weeks of evidence are required.', 1;
IF EXISTS(SELECT 1 FROM (
 SELECT snapshot_date, LAG(snapshot_date) OVER(ORDER BY snapshot_date) previous_date,
   MAX(snapshot_date) OVER() last_date, COUNT(*) OVER() capture_count
 FROM tsaat.dataset_snapshot
) d WHERE DATEDIFF(day,previous_date,snapshot_date)<>7
 AND NOT (snapshot_date=last_date AND capture_count>=6 AND DATEDIFF(day,previous_date,snapshot_date) BETWEEN 1 AND 6))
 THROW 52000, 'Evidence snapshots must be weekly.', 1;
IF EXISTS(SELECT 1 FROM tsaat.dataset_snapshot s WHERE NOT EXISTS(SELECT 1 FROM tsaat.asset a WHERE a.snapshot_id=s.snapshot_id))
 THROW 52000, 'An inventory snapshot is empty.', 1;
IF EXISTS(SELECT 1 FROM tsaat.asset_vulnerability v JOIN tsaat.dataset_snapshot s ON s.snapshot_id=v.snapshot_id WHERE v.detected_date>s.snapshot_date OR CONVERT(date,v.captured_at)>s.snapshot_date)
 THROW 52000, 'Vulnerability evidence is newer than its snapshot.', 1;
IF EXISTS(SELECT 1 FROM sys.foreign_keys WHERE schema_id=SCHEMA_ID(N'tsaat') AND (is_disabled=1 OR is_not_trusted=1))
 THROW 52000, 'Inventory relationships must have enabled, trusted foreign keys.', 1;
DECLARE @snapshot bigint;
DECLARE checks CURSOR LOCAL FAST_FORWARD FOR SELECT snapshot_id FROM tsaat.dataset_snapshot ORDER BY snapshot_id;
OPEN checks; FETCH NEXT FROM checks INTO @snapshot;
WHILE @@FETCH_STATUS=0 BEGIN
 EXEC tsaat.usp_evaluate_discovery_coverage_snapshot @snapshot_id=@snapshot;
 FETCH NEXT FROM checks INTO @snapshot;
END;
CLOSE checks; DEALLOCATE checks;
PRINT 'Inventory v2 schema and weekly evidence validation passed.';
