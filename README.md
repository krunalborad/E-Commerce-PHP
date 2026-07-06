# 🛒 LUXE MARKET — Premium Full Stack E-Commerce Platform

A modern production-style **Full Stack E-Commerce Web Application** built using **React + Vite** for the frontend and **PHP 8.3 + SQLite** for the backend. The application provides a complete online shopping experience including product browsing, shopping cart, wishlist, checkout, order management, flash deals, and an admin dashboard.

---

# 🚀 Features

## 👤 Customer Features

- Premium responsive UI
- Hero carousel with featured collections
- Browse products by category
- Search and filter products
- Product detail page
- Featured products
- Flash Deals section
- Wishlist management
- Shopping Cart
- Quantity update & remove items
- Checkout system
- Order confirmation
- Order history
- Order details
- Newsletter subscription section

---

## 🛒 Shopping Features

- Product Categories
- Product Images
- Product Ratings
- Product Reviews
- Discount Badges
- Stock Availability
- Add to Cart
- Remove from Cart
- Update Quantity
- Wishlist Support
- Session-based Shopping
- Price Calculation
- Responsive Product Cards

---

## 🛠 Admin Dashboard

- Dashboard Overview
- Revenue Statistics
- Product Statistics
- Order Statistics
- Recent Orders
- Top Selling Products
- Inventory Information
- Order Management

---

# ⚙ Backend Features

- REST API Architecture
- PHP 8.3 Backend
- SQLite Database
- PDO Database Connection
- Product APIs
- Category APIs
- Cart APIs
- Wishlist APIs
- Checkout APIs
- Order APIs
- Deals APIs
- Admin APIs
- OpenAPI Specification
- Typed API Client Generation

---

# 🧰 Tech Stack

## Frontend

- React 19
- Vite
- TypeScript
- Wouter
- TanStack React Query
- Tailwind CSS v4
- Framer Motion
- shadcn/ui
- Lucide React

---

## Backend

- PHP 8.3
- SQLite
- PHP PDO
- REST API

---

## API & Tooling

- OpenAPI
- Orval Code Generator
- TypeScript
- PNPM Workspace

---

# 📂 Project Structure

```
E-commerce-PHP/

├── artifacts/
│   ├── shop/                # React Frontend
│   └── api-server/          # PHP API Workflow
│
├── php-backend/
│   ├── index.php            # Complete REST API
│   └── data/
│       └── shop.db          # SQLite Database
│
├── lib/
│   ├── api-client-react/
│   ├── api-spec/
│   ├── api-zod/
│   └── db/
│
└── package.json
```

---

# 🔌 REST API

## Products

```
GET /api/products
GET /api/products/:id
```

## Categories

```
GET /api/categories
```

## Deals

```
GET /api/deals
```

## Wishlist

```
GET /api/wishlist
POST /api/wishlist
DELETE /api/wishlist/:id
```

## Cart

```
GET /api/cart
POST /api/cart
PATCH /api/cart/:id
DELETE /api/cart/:id
```

## Checkout

```
POST /api/checkout
```

## Orders

```
GET /api/orders
GET /api/orders/:id
```

## Admin

```
GET /api/admin/summary
```

---

# 🧪 Application Flow

1. User visits homepage
2. Browse product categories
3. Search & filter products
4. View product details
5. Add products to wishlist
6. Add products to cart
7. Update cart quantities
8. Proceed to checkout
9. Place order
10. View order history
11. Admin monitors orders and sales

---

# ▶️ Run Locally

## Clone Repository

```bash
git clone https://github.com/yourusername/LUXE-MARKET.git

cd LUXE-MARKET
```

---

## Install Dependencies

```bash
pnpm install
```

---

## Start PHP Backend

```bash
cd php-backend

php -S localhost:3001
```

Backend:

```
http://localhost:3001
```

---

## Start Frontend

```bash
cd artifacts/shop

pnpm install

pnpm dev
```

Frontend:

```
http://localhost:5173
```

---

# 📦 Code Generation

Whenever the OpenAPI specification changes:

```bash
pnpm --filter @workspace/api-spec run codegen
```

---

# 🗄 Database

- SQLite
- Auto-created on first run
- Seed data included
- Zero configuration required

Database location:

```
php-backend/data/shop.db
```

---

# ✨ UI Highlights

- Premium Hero Carousel
- Animated Product Cards
- Flash Deals Countdown
- Responsive Layout
- Smooth Page Transitions
- Wishlist Animation
- Modern Dashboard
- Mobile Friendly Design

---

# 🧠 Learning Outcomes

- Full Stack Web Development
- REST API Design
- React Query Data Fetching
- API Code Generation
- SQLite Database Integration
- Session Management
- Shopping Cart Logic
- Checkout Flow
- Admin Dashboard Development
- Component-Based Architecture
- Responsive UI Development
- Frontend–Backend Integration

---

# 🚀 Future Improvements

- JWT Authentication
- User Login & Registration
- Payment Gateway Integration (Stripe / Razorpay)
- Product Image Upload
- Email Notifications
- Order Tracking
- Product Reviews
- Coupon System
- Inventory Management
- Docker Deployment
- CI/CD Pipeline
- PostgreSQL Support

---

# 💡 Conclusion

**LUXE MARKET** is a production-style full stack e-commerce application that demonstrates modern web development practices using **React, TypeScript, PHP, SQLite, REST APIs, OpenAPI, and React Query**.

The project showcases complete shopping functionality including product browsing, wishlist, shopping cart, checkout, order management, flash deals, and an admin dashboard while following clean architecture and scalable development practices.

This project reflects hands-on experience in building an end-to-end e-commerce platform with frontend–backend integration, API-driven architecture, responsive UI design, and real-world application development.

---

# 🌐 Live Demo

**Frontend:** https://your-vercel-link.vercel.app

---

# 👨‍💻 Author

**Krunal Borad**

Full Stack Developer | React | TypeScript | PHP | REST API | SQLite | Tailwind CSS
