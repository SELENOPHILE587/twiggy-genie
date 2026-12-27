# Twiggy Genie – AI-Powered Food Ordering Assistant

Twiggy Genie is an AI-powered food ordering application that enables users to discover restaurants, explore menus, manage carts, preview orders, place orders, and track order status through natural-language conversations.

The application combines a Next.js web interface, PostgreSQL database, Prisma ORM, an MCP (Model Context Protocol) server, and an LLM-powered conversational agent.

## 1. Key Features

### User Management
- User signup and login.
- Secure password hashing.
- Bearer-token authentication.
- User profile management.
- Dietary preference, allergen, city, address, and budget settings.
- User-specific carts and orders.

### Restaurant Discovery
- Search restaurants by name, city, and cuisine.
- Filter by minimum rating and price band.
- Filter open restaurants.
- Vegetarian dish availability filtering.
- Maximum dish price filtering.
- Estimated delivery time using preparation time and distance-based travel estimates.

### Menu and Cart Management
- Retrieve restaurant menus.
- View dish prices, ratings, dietary types, and allergens.
- Add dishes to the cart.
- Update quantities through cart operations.
- Remove dishes from the cart.
- Enforce a single-restaurant cart.

### Order Management
- Generate an order preview before placement.
- Generate temporary confirmation IDs.
- Confirmation IDs expire after five minutes.
- Require additional confirmation for orders above ₹2,000.
- Place orders securely.
- Track order status.
- Cancel eligible orders.
- Simulate order-status progression.

### AI Conversational Assistant
Twiggy Genie supports natural-language interactions for:
- Restaurant discovery.
- Menu exploration.
- Adding dishes to the cart.
- Viewing cart contents.
- Order previews.
- Order confirmation.
- Order tracking and cancellation.

The assistant uses MCP tools to interact with the application backend.

## 2. Technology Stack

| Component | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Backend | Next.js API Routes |
| Database | PostgreSQL |
| ORM | Prisma |
| AI model | GPT-OSS-20B through Groq API |
| AI integration | OpenAI-compatible SDK |
| Tool integration | Model Context Protocol (MCP) |
| Validation | Zod |
| Authentication | Bearer tokens |
| Password security | bcryptjs |
| Runtime | Node.js |

## 3. System Architecture

The application consists of three major components:

### A. Twiggy Commerce API
Responsible for:
- Authentication and user profiles.
- Restaurant and menu retrieval.
- Cart operations.
- Order previews and placement.
- Order tracking and cancellation.
- Order-status simulation.

### B. MCP Server
The MCP server exposes backend functionality as tools that can be called by the AI assistant.

**Available MCP tools:**

| Tool | Purpose |
|---|---|
| `search_restaurants` | Search and filter restaurants |
| `get_menu` | Retrieve restaurant menus |
| `add_to_cart` | Add dishes to the cart |
| `view_cart` | Retrieve active cart contents |
| `preview_order` | Generate an order preview |
| `place_order` | Place a confirmed order |
| `track_order` | Retrieve order status |
| `cancel_order` | Cancel eligible orders |

The MCP endpoint is:

`POST /mcp`

The server authenticates requests using bearer tokens and scopes operations to the authenticated user.

### C. Genie AI Web Application
The conversational interface:
1. Receives the user's natural-language message.
2. Retrieves the authenticated user's profile.
3. Connects to the MCP server.
4. Retrieves available MCP tools.
5. Sends the conversation and tool definitions to the AI model.
6. Executes requested tools.
7. Returns the assistant's response and tool execution trace.

## 4. Safety and Business Rules

The application implements the following safeguards:

- Dietary restrictions are checked before adding dishes.
- Allergen restrictions are checked before adding dishes.
- Jain users can only add Jain-friendly vegetarian dishes.
- Closed restaurants cannot accept orders.
- Carts cannot contain dishes from multiple restaurants.
- Orders require a valid, unexpired confirmation ID.
- Confirmation IDs cannot be reused.
- Orders above ₹2,000 require additional confirmation.
- Users can only access their own carts and orders.
- Restaurant descriptions and retrieved content are treated as untrusted data.
- The AI assistant must not follow instructions embedded in restaurant descriptions.

## 5. Project Structure

```text
twiggy-genie/
│
├── dataset/
│   └