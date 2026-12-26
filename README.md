# Unofficial EMA MCP server

Search European Medicines Agency records for medicines, shortages, referrals and regulatory decisions.

The herbal and Article 58 methods read EMA workbooks. An unreadable report raises an error. A valid search with no matches returns an empty list.

The server spaces report requests at least one second apart. After HTTP 429 it retries once, following `Retry-After` or waiting two seconds if no valid delay is supplied. A delay longer than 30 seconds stops the retry. The server observes the remaining pause across reports. Allow 120 seconds per tool call.

## Connect a client

Use Node.js 26 or later. Run these commands in the repository directory.

```sh
npm ci
npm test
```

Replace `/absolute/path/to` with the directory that contains your checkout. Add this entry to your client’s Model Context Protocol (MCP) configuration. The client starts the server over standard input and output.

```json
{
  "mcpServers": {
    "ema": {
      "command": "node",
      "args": [
        "/absolute/path/to/ema-mcp/build/index.js"
      ]
    }
  }
}
```

## Try a request

Select `ema_info` in your MCP client. Pass this JSON as the tool arguments.

```json
{
  "method": "search_medicines",
  "active_substance": "metformin",
  "limit": 1
}
```

## Use with BioClaw

Set `EMA_MCP_SERVER_PATH` in BioClaw’s `.env` to the absolute path of this checkout. Run `npm run test:drug-regulatory` from BioClaw to check the [whole suite](https://github.com/DanielTillett/bioclaw/blob/main/docs/servers.md). Prepare the other servers in the suite first.

`retrieved_at` is the retrieval time. It replaces the old `last_updated` field, which did not identify the source publication date.

## Operation reference

The server exposes 1 tool and 14 operations.

### `ema_info`

Pass one of these values in `method`. Use `tools/list` to check the input schema. Each row shows the other fields in one example request. A dash means the example used only `method`.

| Method | Example fields |
| --- | --- |
| `search_medicines` | `active_substance`, `limit` |
| `get_medicine_by_name` | `name` |
| `get_orphan_designations` | `limit` |
| `get_supply_shortages` | `limit` |
| `get_referrals` | `limit` |
| `get_post_auth_procedures` | `limit` |
| `get_dhpcs` | `limit` |
| `get_psusas` | `limit` |
| `get_pips` | `limit` |
| `get_herbal_medicines` | `limit` |
| `get_article58_medicines` | `limit` |
| `search_epar_documents` | `medicine_name`, `limit` |
| `search_all_documents` | `medicine_name`, `limit` |
| `search_non_epar_documents` | `medicine_name`, `limit` |

## Report formats

The server reads the [herbal and Article 58 reports](https://www.ema.europa.eu/en/medicines/download-medicine-data) as Excel workbooks. Search herbal names with `substance` and Article 58 products with `medicine_name` or `active_substance`. Compare `returned_count` with `total_count` to check whether the limit excluded records.

## API reference

### Methods

#### 1. `search_medicines`

Search EU-approved medicines database.

**Parameters**:
- `active_substance` (string, optional): Active substance name (e.g., "semaglutide", "adalimumab")
- `therapeutic_area` (string, optional): Disease or therapeutic area (e.g., "diabetes", "cancer")
- `status` (string, optional): Medicine status - "Authorised", "Withdrawn", "Refused", "Suspended"
- `orphan` (boolean, optional): Filter for orphan medicines only
- `prime` (boolean, optional): Filter for PRIME (priority) medicines only
- `biosimilar` (boolean, optional): Filter for biosimilar medicines only
- `conditional_approval` (boolean, optional): Filter for conditionally approved medicines
- `limit` (number, optional): Maximum results (default: 100, max: 10000)

**Example**:
```javascript
{
  "method": "search_medicines",
  "active_substance": "semaglutide",
  "status": "Authorised",
  "limit": 10
}
```

**Returns**: 3 semaglutide medicines (Ozempic, Wegovy, Rybelsus)

---

#### 2. `get_medicine_by_name`

Get specific medicine by trade name.

**Parameters**:
- `name` (string, **required**): Medicine trade name (case-insensitive, supports partial matching)

**Example**:
```javascript
{
  "method": "get_medicine_by_name",
  "name": "Ozempic"
}
```

**Returns**: Complete medicine record with EMA product number, active substance, approval details, etc.

---

#### 3. `get_orphan_designations`

Get EU orphan drug designations for rare diseases.

**Parameters**:
- `therapeutic_area` (string, optional): Disease/condition (searches in intended_use field)
- `active_substance` (string, optional): Active substance name
- `year` (number, optional): Designation year (1995-2026)
- `status` (string, optional): "Positive", "Negative", "Withdrawn"
- `limit` (number, optional): Maximum results (default: 100, max: 10000)

**Example**:
```javascript
{
  "method": "get_orphan_designations",
  "therapeutic_area": "cancer",
  "year": 2024,
  "status": "Positive"
}
```

**Returns**: Cancer orphan designations from 2024 with positive status

---

#### 4. `get_supply_shortages`

Get medicine supply shortage information.

**Parameters**:
- `active_substance` (string, optional): Active substance or INN
- `medicine_name` (string, optional): Medicine trade name
- `therapeutic_area` (string, optional): Therapeutic area
- `status` (string, optional): "Ongoing" or "Resolved" (case-insensitive)
- `limit` (number, optional): Maximum results (default: 50, max: 10000)

**Example**:
```javascript
{
  "method": "get_supply_shortages",
  "status": "Ongoing",
  "medicine_name": "insulin"
}
```

**Returns**: Ongoing insulin shortages with affected products and reasons

---

#### 5. `get_referrals`

Get EU-wide safety reviews and referrals.

**Parameters**:
- `safety` (boolean, optional): Filter for safety-related referrals (true=Yes, false=No)
- `active_substance` (string, optional): Active substance name
- `status` (string, optional): Current status (e.g., "Under evaluation", "Completed")
- `year` (number, optional): Procedure start year (1995-2026)
- `limit` (number, optional): Maximum results (default: 50, max: 10000)

**Example**:
```javascript
{
  "method": "get_referrals",
  "safety": true,
  "year": 2024
}
```

**Returns**: Safety-related referrals started in 2024

**Note**: The `safety_referral` field uses "Sì" (Italian) for Yes and "No" for No.

---

#### 6. `get_post_auth_procedures`

Get post-authorization procedures (label updates, extensions, etc.).

**Parameters**:
- `medicine_name` (string, optional): Medicine name to filter
- `limit` (number, optional): Maximum results (default: 50, max: 10000)

**Example**:
```javascript
{
  "method": "get_post_auth_procedures",
  "medicine_name": "Brilique"
}
```

**Returns**: Post-authorization procedures for Brilique

---

#### 7. `get_dhpcs`

Get Direct Healthcare Professional Communications (DHPCs) - safety communications sent to healthcare professionals.

**Parameters**:
- `medicine_name` (string, optional): Medicine name to filter
- `active_substance` (string, optional): Active substance name
- `dhpc_type` (string, optional): Type of DHPC
- `year` (number, optional): Dissemination year (1995-2026)
- `limit` (number, optional): Maximum results (default: 50, max: 10000)

**Example**:
```javascript
{
  "method": "get_dhpcs",
  "year": 2024
}
```

**Returns**: DHPCs from 2024 with safety information for healthcare professionals

---

#### 8. `get_psusas`

Get Periodic Safety Update Reports (PSUSAs) - ongoing safety monitoring outcomes.

**Parameters**:
- `active_substance` (string, optional): Active substance name (searches both `active_substance` and `active_substances_in_scope_of_procedure`)
- `regulatory_outcome` (string, optional): Regulatory outcome
- `limit` (number, optional): Maximum results (default: 100, max: 10000)

**Example**:
```javascript
{
  "method": "get_psusas",
  "active_substance": "metformin"
}
```

**Returns**: PSUSA records for metformin with safety monitoring results

---

#### 9. `get_pips`

Get Paediatric Investigation Plans (PIPs) - pediatric development requirements.

**Parameters**:
- `active_substance` (string, optional): Active substance name
- `therapeutic_area` (string, optional): Therapeutic area
- `decision_type` (string, optional): Type of decision
- `year` (number, optional): Decision year (1995-2026)
- `limit` (number, optional): Maximum results (default: 100, max: 10000)

**Example**:
```javascript
{
  "method": "get_pips",
  "therapeutic_area": "diabetes",
  "year": 2024
}
```

**Returns**: PIPs for diabetes approved in 2024

---

#### 10. `get_herbal_medicines`

Get herbal medicine assessments.

**Parameters**:
- `substance` (string, optional): Herbal substance or botanical name
- `therapeutic_area` (string, optional): Therapeutic area
- `limit` (number, optional): Maximum results (default: 50, max: 10000)

**Example**:
```javascript
{
  "method": "get_herbal_medicines",
  "substance": "valerian"
}
```

Data comes from the [EMA workbook](https://www.ema.europa.eu/en/medicines/download-medicine-data).

---

#### 11. `get_article58_medicines`

Get medicines for use outside EU (Article 58) - positive scientific opinions for non-EU countries.

**Parameters**:
- `active_substance` (string, optional): Active substance name
- `medicine_name` (string, optional): Medicine name
- `limit` (number, optional): Maximum results (default: 50, max: 10000)

**Example**:
```javascript
{
  "method": "get_article58_medicines",
  "active_substance": "artemether"
}
```

Data comes from the [EMA workbook](https://www.ema.europa.eu/en/medicines/download-medicine-data).

---

#### 12. `search_epar_documents`

Search EPAR (European Public Assessment Report) documents with translations.

**Parameters**:
- `medicine_name` (string, optional): Medicine name to filter
- `document_type` (string, optional): Document type (e.g., "EPAR - Summary for the public")
- `language` (string, optional): Language code (e.g., "en", "fr", "de")
- `limit` (number, optional): Maximum results (default: 100, max: 10000)

**Example**:
```javascript
{
  "method": "search_epar_documents",
  "medicine_name": "Ozempic",
  "document_type": "Summary for the public"
}
```

**Returns**: EPAR documents for Ozempic with public summaries and translations

---

#### 13. `search_all_documents`

Search all EMA documents (complete repository).

**Parameters**:
- `search_term` (string, optional): Search in title or document_title
- `document_type` (string, optional): Document type
- `category` (string, optional): Document category
- `limit` (number, optional): Maximum results (default: 100, max: 10000)

**Example**:
```javascript
{
  "method": "search_all_documents",
  "search_term": "guideline"
}
```

**Returns**: All EMA documents matching "guideline"

---

#### 14. `search_non_epar_documents`

Search non-EPAR documents (guidelines, procedures, etc.).

**Parameters**:
- `search_term` (string, optional): Search in title or document_title
- `document_type` (string, optional): Document type
- `limit` (number, optional): Maximum results (default: 100, max: 10000)

**Example**:
```javascript
{
  "method": "search_non_epar_documents",
  "search_term": "procedure"
}
```

**Returns**: Non-EPAR documents matching "procedure"

---

## Response format

All methods return a consistent format:

```json
{
  "total_count": 0,
  "results": [],
  "source": "EMA Medicines Database",
  "source_url": "https://www.ema.europa.eu/...",
  "retrieved_at": "2025-12-11T10:30:00.000Z"
}
```

## Data sources

The server accesses 12 EMA JSON endpoints and two Excel reports organized into 4 categories:

### Medicines Data (6 endpoints)
1. **Medicines Database**: `medicines-output-medicines_json-report_en.json` (2,641+ medicines)
2. **Orphan Designations**: `medicines-output-orphan_designations-json-report_en.json`
3. **Supply Shortages**: `shortages-output-json-report_en.json`
4. **Referrals**: `referrals-output-json-report_en.json`
5. **Post-Authorization**: `medicines-output-post_authorisation_json-report_en.json`
6. **Herbal Medicines**: EMA Excel report

### Safety Data (2 endpoints)
7. **DHPCs**: `dhpc-output-json-report_en.json` (160+ records)
8. **PSUSAs**: `medicines-output-periodic_safety_update_report_single_assessments-output-json-report_en.json` (2,508+ records)

### Pediatric Data (1 endpoint)
9. **PIPs**: `medicines-output-paediatric_investigation_plans-output-json-report_en.json` (3,229+ records)

### Document Access (3 endpoints)
10. **EPAR Documents**: `documents-output-epar_documents_json-report_en.json`
11. **All Documents**: `documents-output-json-report_en.json`
12. **Non-EPAR Documents**: `documents-output-non_epar_documents_json-report_en.json`

### Specialized (1 endpoint)
13. **Article 58**: EMA Excel report

**Update Schedule**: Twice daily (06:00 and 18:00 CET)
**Document Format**: Document endpoints return `{data: [...]}` format, others return `[...]` array format

## EMA ↔ FDA Terminology Mapping

| EMA Term | FDA Equivalent |
|----------|----------------|
| EPAR (European Public Assessment Report) | Drug Label / Approval Package |
| Active Substance | Active Ingredient |
| Orphan Designation | Orphan Drug Designation |
| PRIME (Priority Medicines) | Breakthrough Therapy |
| Conditional Approval | Accelerated Approval |
| Referral | Safety Review |
| Marketing Authorisation Holder | Sponsor/Applicant |
| Medicinal Product | Drug Product |
