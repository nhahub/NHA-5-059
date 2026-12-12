# BIKIA ♻️

### Give Surplus Materials a Second Chance.

**A B2B Marketplace for Industrial Surplus Materials**

<p align="center">
  <img src="./doc/Infographic/Bikia_infographic.png" width="100%" alt="BIKIA Infographic"/>
</p>

<p align="center"> <b>Turning Industrial Surplus into Business Opportunities.</b> </p>

---

## 📌 About The Project

BIKIA is a Business-to-Business (B2B) marketplace designed to connect companies that have unused industrial materials with businesses looking to purchase and reuse them.

Many companies struggle with surplus inventory, fragmented sourcing, and increasing raw material costs. BIKIA provides a centralized digital marketplace where businesses can discover materials, publish listings, negotiate through fixed-price purchases or auctions, and manage transactions through an integrated business platform.

The platform supports the reuse of industrial resources while creating new commercial opportunities between businesses.

### 🎯 Project Objectives

- Connect industrial material suppliers with potential buyers.
- Reduce sourcing difficulties and make surplus materials easier to discover.
- Provide fixed-price purchasing and auction-based trading.
- Support verified company accounts and role-based access.
- Manage orders, payments, wallets, shipping, and business communication.
- Encourage industrial material reuse and circular trade.

---

## ✨ Key Features

### 🏢 Company Management & Authentication

- Company-based registration and onboarding.
- Email verification and password recovery.
- Company profile and document verification.
- Role-based authentication and authorization.
- Company members and invitation management.
- Secure access and refresh token management.

### ♻️ Industrial Marketplace

- Browse and discover industrial surplus materials.
- Create, edit, manage, and publish material listings.
- Support fixed-price and dynamic-quantity listings.
- Hierarchical material categories.
- Advanced search and filtering.
- Multiple images, videos, and document attachments.
- Material eligibility and listing moderation.

### 🔨 Auctions & Bidding

- Create and manage auctions.
- Scheduled and active auction sessions.
- Participant deposits and bidding.
- Automatic auction lifecycle management.
- Winner selection and payment deadlines.
- Anti-sniping bidding protection.
- Auction inspection requests.

### 💰 Wallet & Payments

- Integrated company wallets using SPX.
- Wallet funding through Paymob integration.
- Wallet-to-wallet transfers.
- Transaction history and financial ledger.
- Escrow-based order settlement.
- Platform commissions and transaction tracking.
- Payment callback and idempotency handling.

### 📦 Orders & Shipping

- Purchase request management.
- Seller approval and rejection workflows.
- Order status tracking.
- Shipping responsibility and fee calculation.
- Public order tracking using tracking tokens.
- Delivery confirmation and dispute handling.

### 💬 Communication & Support

- Real-time order conversations.
- Socket.IO-powered messaging.
- Support ticket management.
- User notifications.
- Reports and dispute resolution.
- Staff assignment and internal support notes.

### 🛡️ Administration

- Platform and company administration.
- User and company management.
- Company verification.
- Listing and auction moderation.
- Financial and wallet management.
- Category and shipping-rate configuration.
- Audit logs and dispute management.

### 🌍 User Experience

- Arabic and English interfaces.
- Right-to-left (RTL) and left-to-right (LTR) layouts.
- Responsive interface design.
- Role-specific dashboard experiences.
- Shared UI components and utilities.

---

## 👥 User Roles & Permissions

BIKIA uses role-based authorization to control access to platform features.

| Role         | Responsibilities                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------------- |
| OWNER        | Manage company profile, members, buying, selling, and wallet operations.                             |
| ADMIN        | Manage company operations and members, with buying and selling permissions.                          |
| BUYER        | Purchase materials, submit requests, participate in auctions, and manage eligible wallet operations. |
| SELLER       | Create listings, manage auctions, and respond to purchase requests.                                  |
| SITE_ADMIN   | Manage platform operations, finance, moderation, and disputes.                                       |
| SUPPORT_TEAM | Handle support tickets, investigations, reports, and escalations.                                    |

BUYER and SELLER permissions can be combined where supported by the role policy.

---

## 🏗️ System Architecture

BIKIA follows a Monorepo architecture that separates the frontend, backend, and shared packages.

### Project Structure

```text
BIKIA/
│
├── Client/
│   ├── apps/
│   │   ├── web/                  # Next.js application
│   │   └── Dashboard/            # Role-based dashboards
│   │
│   ├── packages/
│   │   ├── authorization/        # Shared authorization
│   │   ├── catalog/              # Catalog utilities
│   │   ├── i18n/                 # Localization
│   │   └── ui/                   # Shared UI components
│   │
│   └── package.json
│
├── Server/
│   ├── src/
│   │   ├── features/             # Business features
│   │   ├── middlewares/          # Authentication & validation
│   │   ├── socket/               # Real-time communication
│   │   └── config/               # Database & media setup
│   │
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.js
│   │
│   ├── test/
│   └── package.json
│
└── README.md
```

### Architecture Overview

| Layer           | Technology         | Responsibility                                        |
| --------------- | ------------------ | ----------------------------------------------------- |
| Frontend        | Next.js & React    | Application pages and user interface                  |
| Dashboards      | React              | Role-specific dashboard experiences                   |
| Shared Packages | React / JavaScript | Reusable UI, authorization, catalog, and localization |
| Backend         | Node.js & Express  | REST APIs and business logic                          |
| Database        | PostgreSQL         | Persistent application data                           |
| ORM             | Prisma             | Database access and migrations                        |
| Real-time       | Socket.IO          | Messaging and live events                             |
| Media Storage   | Cloudinary         | Media and document management                         |

---

## 🛠️ Technology Stack

### Frontend

- Next.js 16
- React 19
- JavaScript / JSX
- CSS Modules and custom CSS
- GSAP
- Three.js
- React Three Fiber
- Leaflet
- Socket.IO Client
- Zod

### Backend

- Node.js
- Express 5
- JavaScript (ES Modules)
- PostgreSQL
- Prisma ORM
- JSON Web Tokens (JWT)
- bcryptjs
- Zod
- Socket.IO
- Multer

### External Integrations

| Service               | Purpose                    |
| --------------------- | -------------------------- |
| Supabase / PostgreSQL | Database hosting           |
| Cloudinary            | Image and document storage |
| Paymob                | Payment processing         |
| Nodemailer            | Email delivery             |
| Socket.IO             | Real-time communication    |

---

## 🔐 Authentication & Security

BIKIA implements authentication and authorization mechanisms to protect company accounts and platform operations.

### Authentication

- User registration and email verification.
- Login using email and password.
- JWT-based authentication.
- Access and refresh token management.
- Password hashing using bcryptjs.
- Password reset functionality.
- Company invitation workflows.

### Authorization

- Role-based route protection.
- Company membership validation.
- Resource ownership verification.
- Permission checks within backend services.
- Restricted administrative operations.

### Security Measures

- Environment-based secret management.
- Zod request validation.
- API rate limiting.
- CORS configuration.
- Secure payment callback validation.
- Transactional database operations.
- File upload restrictions.

---

## 🔄 Core Business Workflows

### 1. Company Registration

1. A company submits its registration information.
2. The backend validates company and user details.
3. The initial company user receives the OWNER role.
4. An email verification token is generated.
5. Successful verification activates the user account.
6. Company verification documents can be submitted for staff review.

### 2. Fixed-Price Purchasing

1. A buyer discovers a published listing.
2. The buyer submits a purchase request.
3. The seller reviews the request.
4. The seller approves or rejects it.
5. Approval creates an order awaiting payment.
6. The buyer completes payment.
7. The order enters the escrow and shipping workflow.
8. Delivery confirmation and settlement complete the transaction.

### 3. Auction Workflow

1. A seller creates an auction listing.
2. The auction is scheduled or activated.
3. Eligible buyers join by paying the participation deposit.
4. Participants submit bids.
5. The auction lifecycle determines the winner.
6. The winner receives a payment deadline.
7. Successful payment moves the order into escrow.

### 4. Payment & Escrow

- SPX is the platform's internal wallet accounting unit.
- Coin purchases follow the application's 1 EGP = 1 SPX rule.
- Paymob handles configured payment operations.
- Wallet transactions are recorded in the financial ledger.
- Escrow manages eligible order settlements.
- Dispute workflows support transaction resolution.

---

## 🗄️ Database Design

BIKIA uses PostgreSQL with Prisma ORM.

The documented database schema contains:

- 37 Prisma models.
- 29 enums.
- 37 migration SQL files in the reviewed archive.

### Main Data Domains

| Domain         | Main Entities                           |
| -------------- | --------------------------------------- |
| Identity       | Company, User, Role, Address            |
| Marketplace    | MaterialCategory, Listing, ListingMedia |
| Auctions       | Auction, Bid, AuctionDeposit            |
| Purchasing     | PurchaseRequest, Order                  |
| Finance        | Wallet, WalletTransaction, CoinPurchase |
| Communication  | Conversation, ChatMessage               |
| Notifications  | UserNotification, AdminNotification     |
| Support        | SupportTicket, SupportTicketMessage     |
| Administration | AdminAuditLog, DisputeEvidence          |

---

## 🤖 AI Features & Integration Status

The project includes AI-related interfaces and integration points.

The current source documentation distinguishes between implemented functionality and external or incomplete integrations.

| Feature            | Current Implementation                           |
| ------------------ | ------------------------------------------------ |
| AI Chatbot         | Arabic/English interface with fallback responses |
| AI Listing Review  | Review states and manual staff review            |
| AI Recommendations | User interests and category preferences          |
| Voice Search       | External API integration contract                |
| Image Search       | Image upload endpoint and storage                |
| Text Search        | Backend database search and filters              |

**Important:** Complete AI model inference and the external AI service implementation are not established in the reviewed source. These integrations require their corresponding services and API contracts.

---

## ⚙️ Installation & Local Development

### Prerequisites

- Node.js
- npm
- PostgreSQL database
- Git

Use a Node.js release compatible with the project's locked dependencies and Prisma generated modules.

### 1. Clone the Repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd BIKIA
```

### 2. Setup the Backend

```bash
cd Server
npm ci
```

Configure the backend environment variables using the provided `.env.example`.

Generate Prisma Client:

```bash
npx prisma generate --config prisma7.config.ts
```

Apply database migrations:

```bash
npx prisma migrate deploy --config prisma7.config.ts
```

Optional database seeding:

```bash
npm run seed
```

Start the development server:

```bash
npm run dev
```

### 3. Setup the Frontend

Open another terminal:

```bash
cd Client
npm ci
npm run dev
```

The development setup script prepares the required frontend development environment configuration when needed.

### 4. Access the Application

| Service      | URL                                                                  |
| ------------ | -------------------------------------------------------------------- |
| Frontend     | [http://localhost:3001](http://localhost:3001)                       |
| Backend API  | [http://localhost:3000/api](http://localhost:3000/api)               |
| Health Check | [http://localhost:3000/api/health](http://localhost:3000/api/health) |

---

## 🔑 Environment Configuration

The application uses environment variables to configure database access, authentication, email, payments, and external services.

### Backend Variables

```env
DATABASE_URL=
DB_POOL_MAX=

PORT=
NODE_ENV=

ACCESS_TOKEN_SECRET_KEY=
REFRESH_TOKEN_SECRET_KEY=
MAIL_TOKEN_SECRET_KEY=

EMAIL_USER=
EMAIL_PASS=

BACKEND_URL=
CLIENT_URL=
FRONTEND_URL=

PLATFORM_COMPANY_ID=
SITE_ADMIN_EMAIL=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

PAYMOB_BASE_URL=
PAYMOB_SECRET_KEY=
PAYMOB_PUBLIC_KEY=
PAYMOB_HMAC_SECRET=
PAYMOB_CARD_INTEGRATION_ID=
PAYMOB_NOTIFICATION_URL=

PAYMENT_MODE=
```

### Frontend Variables

```env
AUTH_SESSION_SECRET=
BACKEND_API_URL=

NEXT_PUBLIC_API_URL=
NEXT_PUBLIC_AI_VOICE_SEARCH_URL=

NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=
ORDERS_API_URL=
```

**Security Notes:**

- Never commit `.env` files or sensitive credentials.
- Keep authentication and payment secrets server-side.
- Never expose private API keys through `NEXT_PUBLIC_` variables.
- Use mock payment mode only in development.

---

## 🧪 Testing

BIKIA includes automated frontend and backend test suites using Node.js's built-in test runner.

### Frontend Tests

```bash
cd Client
node --test apps/web/test/*.mjs
```

### Backend Tests

```bash
cd Server
npm test
```

### Observed Test Results

The project documentation records the following results from its source-review environment:

| Test Suite                   | Result                                                            |
| ---------------------------- | ----------------------------------------------------------------- |
| Frontend                     | 9 tests passed                                                    |
| Backend notification types   | 2 assertions passed                                               |
| Remaining backend test files | Execution blocked by missing dependencies / runtime compatibility |
| Full Browser E2E             | Not established                                                   |

These are observed review results, not a claim of complete test coverage or production readiness.

---

## 🚀 Production Requirements

Before deploying BIKIA to a production environment, the following should be completed and verified:

- Configure a production PostgreSQL database.
- Apply and verify all database migrations.
- Configure authentication secrets and secure environment variables.
- Connect a real email delivery service.
- Configure Paymob production credentials and callbacks.
- Verify Cloudinary storage and upload permissions.
- Configure the production frontend and backend URLs.
- Execute backend and frontend automated tests.
- Perform end-to-end transaction and auction testing.
- Verify authorization, payment, and database concurrency behavior.
- Complete security, accessibility, and performance reviews.
- Confirm external AI service integrations.

The development payment backend and local mock configurations must not be treated as production services.

---

## 📚 Documentation

For detailed technical information, refer to the project's complete documentation, which covers:

- System architecture and repository structure.
- Frontend and backend implementation.
- Authentication and company onboarding.
- Listings, categories, and marketplace search.
- Fixed-price purchasing.
- Auctions and bidding.
- Wallets, payments, and escrow.
- Orders, shipping, and inspections.
- Chat, notifications, and support.
- AI integration evidence and limitations.
- Database schema and relationships.
- Security and testing.
- Local setup and deployment.
- REST API inventory.
- Database data dictionary.

---

## 🌱 About BIKIA

BIKIA aims to make industrial surplus materials more accessible by connecting businesses through a unified digital marketplace.

Instead of allowing valuable unused materials to remain idle, BIKIA creates opportunities for companies to trade, reuse, and benefit from existing resources.

**BIKIA — Give Surplus Materials a Second Chance.**

---

<p align="center">
&#x20; <b>Built to Connect. Designed to Reuse. Made for Businesses.</b>
</p>
