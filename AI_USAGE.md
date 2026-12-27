# Twiggy Genie — AI Usage Documentation

## 1. Overview

Twiggy Genie uses generative AI to support conversational food discovery and ordering. The AI layer helps interpret user requests and interact with application functionality through defined tools.

## 2. AI Technology

- **AI Provider:** Google Gemini
- **Integration:** Backend API integration
- **Tool Interface:** Model Context Protocol (MCP)
- **Application Language:** TypeScript

## 3. AI-Assisted Features

The AI assistant is intended to support:

- Understanding natural-language food requests.
- Restaurant discovery.
- Menu exploration.
- Food selection and cart operations.
- Order previews.
- Order tracking and status enquiries.

## 4. MCP Tool Integration

The assistant can use application tools for structured operations:

| Tool | Purpose |
|---|---|
| `search_restaurants` | Find restaurants. |
| `get_menu` | Retrieve menus. |
| `add_to_cart` | Add selected dishes. |
| `view_cart` | Retrieve cart contents. |
| `preview_order` | Prepare an order summary. |
| `place_order` | Submit a confirmed order. |
| `track_order` | Retrieve order status. |
| `cancel_order` | Request order cancellation. |

## 5. Safety and Responsible AI

- The assistant should not claim that an order has been placed unless the backend confirms success.
- Explicit confirmation is required before order placement.
- High-value orders require additional confirmation.
- Allergen restrictions must be respected.
- Tool operations must be authenticated.
- User input must not override application security rules.
- The assistant should communicate errors instead of inventing results.

## 6. Human Oversight

Users remain responsible for reviewing their selected dishes, cart contents, and order summary before confirming an order.

## 7. Limitations

AI responses depend on the configured model, prompt instructions, application data, and tool availability. AI-generated responses should not be treated as a substitute for verified backend information.
