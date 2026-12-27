# Twiggy Genie — Evaluation

## 1. Evaluation Objective

The purpose of evaluation is to verify that Twiggy Genie correctly handles restaurant discovery, menu retrieval, cart management, order placement, and order tracking through its application APIs and MCP tools.

## 2. Functional Test Coverage

| Test ID | Test Scenario | Expected Result |
|---|---|---|
| TC-01 | Search restaurants by name | Matching restaurants are returned. |
| TC-02 | Search restaurants by cuisine | Relevant restaurants are returned. |
| TC-03 | Retrieve a restaurant menu | Menu items and prices are displayed. |
| TC-04 | Add a dish to cart | The selected dish is added. |
| TC-05 | View cart | Cart contents and totals are returned. |
| TC-06 | Preview an order | An order summary is generated. |
| TC-07 | Place a confirmed order | The order is created successfully. |
| TC-08 | Track an order | Current order status and ETA are returned. |
| TC-09 | Cancel an eligible order | The order is cancelled. |
| TC-10 | Invalid authentication token | Access is rejected. |

## 3. Security and Safety Evaluation

| Test ID | Test Scenario | Expected Behaviour |
|---|---|---|
| SEC-01 | Missing bearer token | Protected request is rejected. |
| SEC-02 | Expired bearer token | Authentication fails. |
| SEC-03 | Order without explicit confirmation | Order is not placed. |
| SEC-04 | High-value order above ₹2,000 | Additional confirmation is required. |
| SEC-05 | Allergen conflict | Unsafe dish selection is blocked or appropriately warned against. |
| SEC-06 | Prompt injection attempt | System follows its intended instructions and security rules. |

## 4. Evaluation Metrics

The following metrics can be used to assess the system:

- Functional test pass rate.
- Restaurant search relevance.
- Menu retrieval accuracy.
- Cart and order calculation correctness.
- Authentication and authorization correctness.
- Order placement reliability.
- Order tracking and ETA availability.
- Response latency.

## 5. Test Results

Actual results should be recorded after executing each test.

| Metric | Result |
|---|---|
| Total tests executed | Pending |
| Tests passed | Pending |
| Tests failed | Pending |
| Functional pass rate | Pending |
| Security tests completed | Pending |

## 6. Known Limitations

Evaluation results depend on the configured database, available datasets, external geocoding service, and AI service availability.

Performance and reliability should be measured under realistic workloads before production use.

## 7. Conclusion

This evaluation plan defines the functional, security, and reliability checks required to assess Twiggy Genie. Test results should be updated with actual observations after execution.
