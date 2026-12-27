# Twiggy Genie — System Architecture

## 1. Project Overview

Twiggy Genie is an AI-powered food ordering application built with Next.js, TypeScript, Prisma, and a Model Context Protocol (MCP) server.

It allows users to discover restaurants, explore menus, manage their carts, place orders, and track deliveries through a conversational AI interface and application APIs.

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Backend | Next.js API Routes |
| Database ORM | Prisma |
| Database | Configured through `DATABASE_URL` |
| AI Integration | Google Gemini |
| Tool Integration | Model Context Protocol (MCP) |
| Authentication | Bearer token authentication |
| Geocoding | Nominatim-based geocoding |

## 3. High-Level Architecture

The application consists of the following major components:

1. **Frontend:** Provides the user interface for interacting with Twiggy Genie.
2. **API Layer:** Handles application requests, authentication, cart operations, and order management.
3. **AI Layer:** Processes conversational requests and supports natural-language food ordering.
4. **MCP Server:** Exposes restaurant and ordering capabilities as tools through a Streamable HTTP endpoint.
5. **Database Layer:** Uses Prisma to access and manage application data.
6. **Dataset Layer:** Contains restaurant, dish, and intent datasets.

## 4. MCP Server

The MCP server is exposed through:

`/mcp`

It uses Streamable HTTP transport and authenticates requests using bearer tokens.

The available tool operations include:

- `search_restaurants` — Search for restaurants.
- `get_menu` — Retrieve a restaurant's menu.
- `add_to_cart` — Add dishes to the cart.
- `view_cart` — View the current cart.
- `preview_order` — Preview an order before placement.
- `place_order` — Place an order.
- `track_order` — Retrieve order tracking information.
- `cancel_order` — Cancel an eligible order.

## 5. Order Processing Flow

1. The user requests a restaurant or food item.
2. The application searches available restaurants and menus.
3. The user selects dishes and adds them to the cart.
4. The application provides an order preview.
5. The user confirms the order.
6. The backend validates the request and creates the order.
7. Delivery ETA is calculated using preparation time and estimated travel distance.
8. The order is stored in the database.
9. The user can track the order through the tracking functionality.

## 6. Authentication and Security

- Protected operations use bearer token authentication.
- Token values are hashed before database verification.
- Authentication checks token validity and expiry.
- Environment variables are used for sensitive configuration.
- Actual API keys and database credentials must never be committed to the public repository.
- Order placement requires explicit user confirmation.

## 7. Database Design

The Prisma data model includes the following core entities:

- **User:** Stores user information and associated account data.
- **Restaurant:** Stores restaurant details and location information.
- **Dish:** Stores menu items, pricing, and preparation information.
- **Order:** Stores order details, status, and delivery ETA.
- **OrderItem:** Stores individual dishes associated with an order.

Relationships between these entities are managed through Prisma.

## 8. Delivery ETA Calculation

The application estimates delivery time using:

- Geocoded delivery and restaurant locations.
- Distance between the locations.
- A road-distance adjustment factor.
- An estimated average travel speed.
- Maximum dish preparation time.

The calculated ETA is stored with the order and made available through order tracking.

## 9. Dataset Structure

The project includes the following dataset directory:

`dataset/raw/`

It contains restaurant data, dish data, and intent information in CSV and JSON formats.

## 10. Environment Configuration

Create an environment file using the supplied `.env.example` template.

Required configuration variables:

- `DATABASE_URL`
- `GEMINI_API_KEY`
- `MCP_SERVER_URL`

Never publish actual secret values.

## 11. Project Structure

```text
twiggy-genie/
├── apps/
│   └── web/
│       ├── src/
│       │   └── app/
│       ├── lib/
│       ├── prisma/
│       ├── public/
│       ├── scripts/
│       ├── .env.example
│       ├── package.json
│       └── README.md
├── dataset/
│   └── raw/
├── .gitignore
├── README.md
└── ARCHITECTURE.md
```

## 12. Future Improvements

Potential improvements include expanded automated testing, enhanced restaurant recommendations, improved delivery tracking, and additional evaluation coverage for conversational ordering.
