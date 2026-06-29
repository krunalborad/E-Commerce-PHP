<?php
declare(strict_types=1);

// ─── CORS & Headers ──────────────────────────────────────────────────────────
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// ─── Database ────────────────────────────────────────────────────────────────
$dbPath = __DIR__ . '/data/shop.db';
if (!is_dir(__DIR__ . '/data')) {
    mkdir(__DIR__ . '/data', 0755, true);
}

$db = new PDO('sqlite:' . $dbPath);
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$db->exec('PRAGMA journal_mode=WAL');
$db->exec('PRAGMA foreign_keys=ON');

initSchema($db);

// ─── Helper functions ────────────────────────────────────────────────────────
function json_ok(mixed $data, int $status = 200): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_error(string $message, int $status = 400): never {
    http_response_code($status);
    echo json_encode(['error' => $message]);
    exit;
}

function body(): array {
    $raw = file_get_contents('php://input');
    if (empty($raw)) return [];
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function require_field(array $data, string $field): mixed {
    if (!isset($data[$field]) || $data[$field] === '') {
        json_error("Field '$field' is required", 400);
    }
    return $data[$field];
}

function getCart(PDO $db, string $sessionId): array {
    $items = $db->prepare("
        SELECT ci.id, ci.product_id, ci.quantity, ci.price,
               p.name as product_name, p.image_url as product_image, p.stock as product_stock
        FROM cart_items ci
        JOIN products p ON p.id = ci.product_id
        WHERE ci.session_id = ?
        ORDER BY ci.id
    ");
    $items->execute([$sessionId]);
    $rows = $items->fetchAll();

    $cartItems = [];
    $total = 0.0;
    $itemCount = 0;

    foreach ($rows as $row) {
        $cartItems[] = [
            'id' => (int)$row['id'],
            'product_id' => (int)$row['product_id'],
            'quantity' => (int)$row['quantity'],
            'price' => (float)$row['price'],
            'product' => [
                'id' => (int)$row['product_id'],
                'name' => $row['product_name'],
                'image_url' => $row['product_image'],
                'stock' => (int)$row['product_stock'],
                'price' => (float)$row['price'],
            ]
        ];
        $total += $row['price'] * $row['quantity'];
        $itemCount += (int)$row['quantity'];
    }

    return [
        'session_id' => $sessionId,
        'items' => $cartItems,
        'total' => round($total, 2),
        'item_count' => $itemCount,
    ];
}

function formatProduct(array $row): array {
    $p = [
        'id' => (int)$row['id'],
        'name' => $row['name'],
        'description' => $row['description'] ?? '',
        'price' => (float)$row['price'],
        'category_id' => $row['category_id'] ? (int)$row['category_id'] : null,
        'image_url' => $row['image_url'] ?? '',
        'stock' => (int)($row['stock'] ?? 0),
        'featured' => (int)($row['featured'] ?? 0),
        'rating' => (float)($row['rating'] ?? 0),
        'review_count' => (int)($row['review_count'] ?? 0),
        'created_at' => $row['created_at'] ?? '',
    ];
    if (!empty($row['cat_name'])) {
        $p['category'] = [
            'id' => (int)$row['category_id'],
            'name' => $row['cat_name'],
            'slug' => $row['cat_slug'] ?? '',
            'description' => $row['cat_description'] ?? '',
            'image_url' => $row['cat_image_url'] ?? '',
        ];
    }
    return $p;
}

function formatOrder(PDO $db, array $row): array {
    $items = $db->prepare("SELECT * FROM order_items WHERE order_id = ?");
    $items->execute([$row['id']]);
    $orderItems = [];
    foreach ($items->fetchAll() as $item) {
        $orderItems[] = [
            'id' => (int)$item['id'],
            'product_id' => (int)$item['product_id'],
            'product_name' => $item['product_name'],
            'product_image' => $item['product_image'] ?? '',
            'quantity' => (int)$item['quantity'],
            'price' => (float)$item['price'],
        ];
    }
    return [
        'id' => (int)$row['id'],
        'session_id' => $row['session_id'] ?? '',
        'status' => $row['status'],
        'total' => (float)$row['total'],
        'items' => $orderItems,
        'shipping_name' => $row['shipping_name'] ?? '',
        'shipping_address' => $row['shipping_address'] ?? '',
        'shipping_city' => $row['shipping_city'] ?? '',
        'shipping_postal_code' => $row['shipping_postal_code'] ?? '',
        'shipping_country' => $row['shipping_country'] ?? '',
        'created_at' => $row['created_at'],
    ];
}

// ─── Schema ───────────────────────────────────────────────────────────────────
function initSchema(PDO $db): void {
    $db->exec("
        CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            slug TEXT UNIQUE NOT NULL,
            description TEXT DEFAULT '',
            image_url TEXT DEFAULT '',
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT DEFAULT '',
            price REAL NOT NULL,
            category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
            image_url TEXT DEFAULT '',
            stock INTEGER DEFAULT 0,
            featured INTEGER DEFAULT 0,
            rating REAL DEFAULT 0,
            review_count INTEGER DEFAULT 0,
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS cart_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT NOT NULL,
            product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
            quantity INTEGER NOT NULL DEFAULT 1,
            price REAL NOT NULL,
            created_at TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_cart_session ON cart_items(session_id);

        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT,
            status TEXT DEFAULT 'pending',
            total REAL NOT NULL,
            shipping_name TEXT DEFAULT '',
            shipping_address TEXT DEFAULT '',
            shipping_city TEXT DEFAULT '',
            shipping_postal_code TEXT DEFAULT '',
            shipping_country TEXT DEFAULT '',
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS order_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
            product_id INTEGER NOT NULL,
            product_name TEXT NOT NULL,
            product_image TEXT DEFAULT '',
            quantity INTEGER NOT NULL,
            price REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
            user_name TEXT NOT NULL,
            rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
            comment TEXT DEFAULT '',
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT DEFAULT 'customer',
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS seed_done (
            id INTEGER PRIMARY KEY
        );
    ");

    // Seed data once
    $check = $db->query("SELECT COUNT(*) FROM seed_done")->fetchColumn();
    if ((int)$check === 0) {
        seedData($db);
        $db->exec("INSERT INTO seed_done (id) VALUES (1)");
    }
}

function seedData(PDO $db): void {
    // Categories
    $cats = [
        ['Clothing', 'clothing', 'Fashion for every style', 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80'],
        ['Electronics', 'electronics', 'Latest tech gadgets', 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=800&q=80'],
        ['Watches', 'watches', 'Luxury & everyday timepieces', 'https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=800&q=80'],
        ['Shoes', 'shoes', 'Footwear for every occasion', 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80'],
        ['Accessories', 'accessories', 'Complete your look', 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80'],
    ];
    $catStmt = $db->prepare("INSERT INTO categories (name, slug, description, image_url) VALUES (?, ?, ?, ?)");
    foreach ($cats as $c) $catStmt->execute($c);

    // Products
    $products = [
        // Clothing
        ['Classic White Oxford Shirt', 'Premium cotton Oxford shirt with a timeless button-down collar, perfect for business casual or weekend wear.', 49.99, 1, 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80', 120, 1, 4.5, 42],
        ['Slim Fit Chinos', 'Modern slim-fit chinos in stretch fabric, available in multiple colors. Smart yet comfortable.', 59.99, 1, 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800&q=80', 85, 1, 4.3, 31],
        ['Premium Denim Jacket', 'Washed denim jacket with a relaxed fit. A wardrobe staple for every season.', 89.99, 1, 'https://images.unsplash.com/photo-1551537482-f2075a1d41f2?w=800&q=80', 60, 0, 4.6, 28],
        ['Merino Wool Sweater', 'Ultra-soft merino wool pullover. Lightweight, warm, and naturally odor-resistant.', 119.99, 1, 'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&q=80', 45, 1, 4.7, 55],
        ['Floral Summer Dress', 'Light and breezy midi dress with floral print. Perfect for warm-weather occasions.', 74.99, 1, 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80', 70, 0, 4.4, 37],

        // Electronics
        ['Wireless Noise-Cancelling Headphones', 'Industry-leading noise cancellation with 30-hour battery life and premium sound quality.', 299.99, 2, 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80', 40, 1, 4.8, 128],
        ['4K Smart Home Speaker', 'Compact smart speaker with room-filling 360° sound and built-in voice assistant.', 149.99, 2, 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=800&q=80', 55, 1, 4.5, 89],
        ['Portable Bluetooth Speaker', 'Waterproof IPX7 speaker with 24-hour battery life. Loud, clear, and built to travel.', 79.99, 2, 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=800&q=80', 90, 0, 4.3, 64],
        ['True Wireless Earbuds', 'Active noise-cancelling earbuds with 8-hour battery plus 24 more from the case.', 199.99, 2, 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=800&q=80', 75, 1, 4.6, 112],
        ['Mechanical Keyboard', 'Compact TKL mechanical keyboard with RGB backlight and tactile switches. Built for gamers and typists.', 129.99, 2, 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&q=80', 35, 0, 4.7, 76],

        // Watches
        ['Minimalist Dress Watch', 'Slim Swiss-made movement in a 40mm stainless steel case. Sapphire crystal glass.', 349.99, 3, 'https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=800&q=80', 25, 1, 4.9, 43],
        ['Sports Chronograph', 'Water-resistant to 100m with a precision stopwatch, tachymeter bezel, and luminous hands.', 249.99, 3, 'https://images.unsplash.com/photo-1509048191080-d2984bad6ae5?w=800&q=80', 30, 1, 4.7, 38],
        ['Smart Watch Pro', 'Advanced health tracking, GPS, NFC payments, and 7-day battery life.', 399.99, 3, 'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=800&q=80', 50, 0, 4.5, 67],
        ['Automatic Field Watch', 'Rugged mechanical watch with automatic movement and a vintage military aesthetic.', 299.99, 3, 'https://images.unsplash.com/photo-1548171916-c8fd5d4b405f?w=800&q=80', 20, 0, 4.6, 29],

        // Shoes
        ['White Leather Sneakers', 'Clean, minimalist leather sneakers that go with everything. Handcrafted and padded for all-day comfort.', 129.99, 4, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80', 65, 1, 4.6, 93],
        ['Suede Chelsea Boots', 'Sleek Chelsea boots in premium suede with elastic side panels. Dresses up or down effortlessly.', 179.99, 4, 'https://images.unsplash.com/photo-1608256246200-53e635b5b65f?w=800&q=80', 40, 1, 4.5, 57],
        ['Trail Running Shoes', 'Aggressive outsole with 4mm lugs for superior grip. Breathable mesh upper and rock-plate protection.', 149.99, 4, 'https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=800&q=80', 80, 0, 4.4, 48],
        ['Canvas Slip-Ons', 'Relaxed canvas slip-ons with a padded collar and flexible sole. The ultimate casual shoe.', 49.99, 4, 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&q=80', 110, 0, 4.2, 34],

        // Accessories
        ['Full-Grain Leather Wallet', 'Slim bifold wallet in full-grain leather. Holds 8 cards and has a dedicated bill compartment.', 69.99, 5, 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80', 95, 1, 4.7, 88],
        ['Woven Canvas Belt', 'Reversible woven belt in black/brown. Fits waists 28–42", one size adjusts.', 34.99, 5, 'https://images.unsplash.com/photo-1624222247344-550fb60583dc?w=800&q=80', 150, 0, 4.3, 22],
        ['Premium Sunglasses', 'Polarized UV400 lenses in a lightweight titanium frame. Comes with a leather case.', 159.99, 5, 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=800&q=80', 35, 1, 4.6, 51],
        ['Wool Beanie', 'Ribbed merino wool beanie that fits close without being tight. One size, multiple colors.', 29.99, 5, 'https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9?w=800&q=80', 200, 0, 4.1, 19],
    ];

    $pStmt = $db->prepare("INSERT INTO products (name, description, price, category_id, image_url, stock, featured, rating, review_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($products as $p) $pStmt->execute($p);

    // Sample reviews
    $reviews = [
        [1, 'Sarah M.', 5, 'Perfect fit, great quality fabric. My go-to for smart casual.'],
        [1, 'James L.', 4, 'Very well made. Slightly runs large so I sized down.'],
        [6, 'Alex T.', 5, 'Best headphones I\'ve ever owned. The noise cancellation is remarkable.'],
        [6, 'Maria K.', 5, 'Worth every penny. Sound quality is phenomenal.'],
        [11, 'David W.', 5, 'Stunning watch. Gets compliments everywhere I wear it.'],
        [15, 'Emma R.', 5, 'These are the cleanest sneakers I\'ve owned. Incredibly comfortable too.'],
        [19, 'Tom H.', 5, 'Excellent leather quality. Very slim, fits in tight pockets easily.'],
    ];
    $rStmt = $db->prepare("INSERT INTO reviews (product_id, user_name, rating, comment) VALUES (?, ?, ?, ?)");
    foreach ($reviews as $r) $rStmt->execute($r);

    // Sample user
    $db->prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)")
       ->execute(['Admin User', 'admin@shop.com', password_hash('admin123', PASSWORD_DEFAULT), 'admin']);

    // Sample order
    $db->exec("INSERT INTO orders (session_id, status, total, shipping_name, shipping_address, shipping_city, shipping_postal_code, shipping_country) VALUES ('demo-session', 'delivered', 449.98, 'John Doe', '123 Main St', 'New York', '10001', 'US')");
    $orderId = $db->lastInsertId();
    $db->prepare("INSERT INTO order_items (order_id, product_id, product_name, product_image, quantity, price) VALUES (?, ?, ?, ?, ?, ?)")
       ->execute([$orderId, 6, 'Wireless Noise-Cancelling Headphones', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80', 1, 299.99]);
    $db->prepare("INSERT INTO order_items (order_id, product_id, product_name, product_image, quantity, price) VALUES (?, ?, ?, ?, ?, ?)")
       ->execute([$orderId, 19, 'Full-Grain Leather Wallet', 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80', 2, 69.99]);
}

// ─── Router ───────────────────────────────────────────────────────────────────
$method = $_SERVER['REQUEST_METHOD'];
$uri    = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$path   = preg_replace('#^/api#', '', $uri);
$path   = rtrim($path, '/') ?: '/';

// Match pattern helper
function routeMatch(string $pattern, string $path, array &$params): bool {
    $regex = preg_replace('#\{(\w+)\}#', '(?P<$1>[^/]+)', $pattern);
    $regex = '#^' . $regex . '$#';
    if (preg_match($regex, $path, $m)) {
        foreach ($m as $k => $v) {
            if (is_string($k)) $params[$k] = $v;
        }
        return true;
    }
    return false;
}

$params = [];

// ── Health ────────────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/healthz') {
    json_ok(['status' => 'ok']);
}

// ── Auth ──────────────────────────────────────────────────────────────────────
if ($method === 'POST' && $path === '/auth/register') {
    $data = body();
    $name  = trim(require_field($data, 'name'));
    $email = trim(require_field($data, 'email'));
    $pass  = require_field($data, 'password');

    $exists = $db->prepare("SELECT id FROM users WHERE email = ?")->execute([$email]);
    $row = $db->prepare("SELECT id FROM users WHERE email = ?");
    $row->execute([$email]);
    if ($row->fetch()) json_error('Email already registered', 409);

    $hash = password_hash($pass, PASSWORD_DEFAULT);
    $stmt = $db->prepare("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)");
    $stmt->execute([$name, $email, $hash]);
    $id = (int)$db->lastInsertId();

    $user = ['id' => $id, 'name' => $name, 'email' => $email, 'role' => 'customer', 'created_at' => date('Y-m-d H:i:s')];
    $token = base64_encode(json_encode(['id' => $id, 'email' => $email, 'ts' => time()]));
    json_ok(['user' => $user, 'token' => $token], 201);
}

if ($method === 'POST' && $path === '/auth/login') {
    $data  = body();
    $email = trim(require_field($data, 'email'));
    $pass  = require_field($data, 'password');

    $stmt = $db->prepare("SELECT * FROM users WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    if (!$user || !password_verify($pass, $user['password_hash'])) {
        json_error('Invalid email or password', 401);
    }
    unset($user['password_hash']);
    $token = base64_encode(json_encode(['id' => $user['id'], 'email' => $user['email'], 'ts' => time()]));
    json_ok(['user' => $user, 'token' => $token]);
}

if ($method === 'GET' && $path === '/auth/me') {
    $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (!$auth) json_error('Unauthorized', 401);
    $token = str_replace('Bearer ', '', $auth);
    $payload = json_decode(base64_decode($token), true);
    if (!$payload || !isset($payload['id'])) json_error('Invalid token', 401);

    $stmt = $db->prepare("SELECT id, name, email, role, created_at FROM users WHERE id = ?");
    $stmt->execute([$payload['id']]);
    $user = $stmt->fetch();
    if (!$user) json_error('User not found', 404);
    json_ok($user);
}

// ── Categories ────────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/categories') {
    $rows = $db->query("
        SELECT c.*, COUNT(p.id) as product_count
        FROM categories c
        LEFT JOIN products p ON p.category_id = c.id
        GROUP BY c.id
        ORDER BY c.name
    ")->fetchAll();

    $cats = array_map(fn($r) => [
        'id' => (int)$r['id'],
        'name' => $r['name'],
        'slug' => $r['slug'],
        'description' => $r['description'],
        'image_url' => $r['image_url'],
        'product_count' => (int)$r['product_count'],
    ], $rows);
    json_ok($cats);
}

if ($method === 'POST' && $path === '/categories') {
    $data = body();
    $name = trim(require_field($data, 'name'));
    $slug = trim(require_field($data, 'slug'));
    $desc = $data['description'] ?? '';
    $img  = $data['image_url'] ?? '';

    $stmt = $db->prepare("INSERT INTO categories (name, slug, description, image_url) VALUES (?, ?, ?, ?)");
    $stmt->execute([$name, $slug, $desc, $img]);
    $id = (int)$db->lastInsertId();
    json_ok(['id' => $id, 'name' => $name, 'slug' => $slug, 'description' => $desc, 'image_url' => $img, 'product_count' => 0], 201);
}

// ── Products ──────────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/products/featured') {
    $stmt = $db->prepare("
        SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE p.featured = 1
        ORDER BY p.rating DESC
        LIMIT 8
    ");
    $stmt->execute();
    json_ok(array_map('formatProduct', $stmt->fetchAll()));
}

if ($method === 'GET' && $path === '/products') {
    $where  = ['1=1'];
    $args   = [];

    if (!empty($_GET['category'])) {
        $catRow = $db->prepare("SELECT id FROM categories WHERE slug = ? OR id = ?");
        $catRow->execute([$_GET['category'], $_GET['category']]);
        $cat = $catRow->fetch();
        if ($cat) {
            $where[] = 'p.category_id = ?';
            $args[]  = $cat['id'];
        }
    }
    if (!empty($_GET['search'])) {
        $where[] = '(p.name LIKE ? OR p.description LIKE ?)';
        $q = '%' . $_GET['search'] . '%';
        $args[] = $q;
        $args[] = $q;
    }
    if (!empty($_GET['featured'])) {
        $where[] = 'p.featured = 1';
    }

    $page  = max(1, (int)($_GET['page'] ?? 1));
    $limit = min(50, max(1, (int)($_GET['limit'] ?? 12)));
    $offset = ($page - 1) * $limit;

    $sort = $_GET['sort'] ?? 'created_at';
    $sortMap = ['price_asc' => 'p.price ASC', 'price_desc' => 'p.price DESC', 'rating' => 'p.rating DESC', 'name' => 'p.name ASC', 'created_at' => 'p.created_at DESC'];
    $orderBy = $sortMap[$sort] ?? 'p.created_at DESC';

    $whereStr = implode(' AND ', $where);

    $countArgs = $args;
    $countStmt = $db->prepare("SELECT COUNT(*) FROM products p WHERE $whereStr");
    $countStmt->execute($countArgs);
    $total = (int)$countStmt->fetchColumn();

    $args[] = $limit;
    $args[] = $offset;
    $stmt = $db->prepare("
        SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE $whereStr
        ORDER BY $orderBy
        LIMIT ? OFFSET ?
    ");
    $stmt->execute($args);

    json_ok([
        'products' => array_map('formatProduct', $stmt->fetchAll()),
        'total' => $total,
        'page' => $page,
        'limit' => $limit,
    ]);
}

if ($method === 'POST' && $path === '/products') {
    $data  = body();
    $name  = trim(require_field($data, 'name'));
    $price = (float)require_field($data, 'price');
    $stock = (int)require_field($data, 'stock');
    $desc  = $data['description'] ?? '';
    $catId = isset($data['category_id']) ? (int)$data['category_id'] : null;
    $img   = $data['image_url'] ?? '';
    $feat  = (int)($data['featured'] ?? 0);

    $stmt = $db->prepare("INSERT INTO products (name, description, price, category_id, image_url, stock, featured) VALUES (?, ?, ?, ?, ?, ?, ?)");
    $stmt->execute([$name, $desc, $price, $catId, $img, $stock, $feat]);
    $id = (int)$db->lastInsertId();

    $row = $db->prepare("SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?");
    $row->execute([$id]);
    json_ok(formatProduct($row->fetch()), 201);
}

if ($method === 'GET' && routeMatch('/products/{id}/reviews', $path, $params)) {
    $id = (int)$params['id'];
    $stmt = $db->prepare("SELECT * FROM reviews WHERE product_id = ? ORDER BY created_at DESC");
    $stmt->execute([$id]);
    $reviews = array_map(fn($r) => [
        'id' => (int)$r['id'],
        'product_id' => (int)$r['product_id'],
        'user_name' => $r['user_name'],
        'rating' => (int)$r['rating'],
        'comment' => $r['comment'],
        'created_at' => $r['created_at'],
    ], $stmt->fetchAll());
    json_ok($reviews);
}

if ($method === 'POST' && routeMatch('/products/{id}/reviews', $path, $params)) {
    $productId = (int)$params['id'];
    $data = body();
    $userName = trim(require_field($data, 'user_name'));
    $rating   = (int)require_field($data, 'rating');
    $comment  = $data['comment'] ?? '';

    if ($rating < 1 || $rating > 5) json_error('Rating must be between 1 and 5', 400);

    $stmt = $db->prepare("INSERT INTO reviews (product_id, user_name, rating, comment) VALUES (?, ?, ?, ?)");
    $stmt->execute([$productId, $userName, $rating, $comment]);
    $revId = (int)$db->lastInsertId();

    // Update product rating aggregate
    $db->prepare("UPDATE products SET rating = (SELECT AVG(rating) FROM reviews WHERE product_id = ?), review_count = (SELECT COUNT(*) FROM reviews WHERE product_id = ?) WHERE id = ?")
       ->execute([$productId, $productId, $productId]);

    json_ok(['id' => $revId, 'product_id' => $productId, 'user_name' => $userName, 'rating' => $rating, 'comment' => $comment, 'created_at' => date('Y-m-d H:i:s')], 201);
}

if ($method === 'GET' && routeMatch('/products/{id}', $path, $params)) {
    $stmt = $db->prepare("SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?");
    $stmt->execute([(int)$params['id']]);
    $row = $stmt->fetch();
    if (!$row) json_error('Product not found', 404);
    json_ok(formatProduct($row));
}

if ($method === 'PATCH' && routeMatch('/products/{id}', $path, $params)) {
    $data = body();
    $id   = (int)$params['id'];

    $fields = [];
    $args   = [];
    $allowed = ['name', 'description', 'price', 'category_id', 'image_url', 'stock', 'featured'];
    foreach ($allowed as $f) {
        if (isset($data[$f])) {
            $fields[] = "$f = ?";
            $args[]   = $data[$f];
        }
    }
    if (empty($fields)) json_error('No fields to update', 400);
    $args[] = $id;
    $db->prepare("UPDATE products SET " . implode(', ', $fields) . " WHERE id = ?")->execute($args);

    $stmt = $db->prepare("SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?");
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) json_error('Product not found', 404);
    json_ok(formatProduct($row));
}

if ($method === 'DELETE' && routeMatch('/products/{id}', $path, $params)) {
    $db->prepare("DELETE FROM products WHERE id = ?")->execute([(int)$params['id']]);
    http_response_code(204);
    exit;
}

// ── Cart ──────────────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/cart') {
    $sessionId = $_GET['session_id'] ?? 'guest';
    json_ok(getCart($db, $sessionId));
}

if ($method === 'DELETE' && $path === '/cart') {
    $sessionId = $_GET['session_id'] ?? body()['session_id'] ?? 'guest';
    $db->prepare("DELETE FROM cart_items WHERE session_id = ?")->execute([$sessionId]);
    json_ok(getCart($db, $sessionId));
}

if ($method === 'POST' && $path === '/cart/items') {
    $data      = body();
    $sessionId = require_field($data, 'session_id');
    $productId = (int)require_field($data, 'product_id');
    $quantity  = (int)($data['quantity'] ?? 1);

    $product = $db->prepare("SELECT * FROM products WHERE id = ?");
    $product->execute([$productId]);
    $prod = $product->fetch();
    if (!$prod) json_error('Product not found', 404);

    $existing = $db->prepare("SELECT id, quantity FROM cart_items WHERE session_id = ? AND product_id = ?");
    $existing->execute([$sessionId, $productId]);
    $row = $existing->fetch();

    if ($row) {
        $db->prepare("UPDATE cart_items SET quantity = quantity + ? WHERE id = ?")->execute([$quantity, $row['id']]);
    } else {
        $db->prepare("INSERT INTO cart_items (session_id, product_id, quantity, price) VALUES (?, ?, ?, ?)")
           ->execute([$sessionId, $productId, $quantity, $prod['price']]);
    }
    json_ok(getCart($db, $sessionId), 201);
}

if ($method === 'PATCH' && routeMatch('/cart/items/{id}', $path, $params)) {
    $data      = body();
    $itemId    = (int)$params['id'];
    $quantity  = (int)require_field($data, 'quantity');
    $sessionId = $data['session_id'] ?? '';

    $row = $db->prepare("SELECT session_id FROM cart_items WHERE id = ?");
    $row->execute([$itemId]);
    $item = $row->fetch();
    if (!$item) json_error('Cart item not found', 404);
    // Validate session ownership if session_id provided
    if ($sessionId && $item['session_id'] !== $sessionId) json_error('Forbidden', 403);

    if ($quantity <= 0) {
        $db->prepare("DELETE FROM cart_items WHERE id = ?")->execute([$itemId]);
    } else {
        $db->prepare("UPDATE cart_items SET quantity = ? WHERE id = ?")->execute([$quantity, $itemId]);
    }
    json_ok(getCart($db, $item['session_id']));
}

if ($method === 'DELETE' && routeMatch('/cart/items/{id}', $path, $params)) {
    $sessionId = $_GET['session_id'] ?? body()['session_id'] ?? '';
    $row = $db->prepare("SELECT session_id FROM cart_items WHERE id = ?");
    $row->execute([(int)$params['id']]);
    $item = $row->fetch();
    if (!$item) json_error('Cart item not found', 404);
    // Validate session ownership if session_id provided
    if ($sessionId && $item['session_id'] !== $sessionId) json_error('Forbidden', 403);

    $db->prepare("DELETE FROM cart_items WHERE id = ?")->execute([(int)$params['id']]);
    json_ok(getCart($db, $item['session_id']));
}

// ── Orders ────────────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/orders') {
    $sessionId = $_GET['session_id'] ?? '';
    if ($sessionId) {
        $stmt = $db->prepare("SELECT * FROM orders WHERE session_id = ? ORDER BY created_at DESC");
        $stmt->execute([$sessionId]);
    } else {
        $stmt = $db->query("SELECT * FROM orders ORDER BY created_at DESC LIMIT 50");
    }
    json_ok(array_map(fn($r) => formatOrder($db, $r), $stmt->fetchAll()));
}

if ($method === 'POST' && $path === '/orders') {
    $data      = body();
    $sessionId = require_field($data, 'session_id');
    $cart      = getCart($db, $sessionId);

    if (empty($cart['items'])) json_error('Cart is empty', 400);

    $stmt = $db->prepare("INSERT INTO orders (session_id, status, total, shipping_name, shipping_address, shipping_city, shipping_postal_code, shipping_country) VALUES (?, 'pending', ?, ?, ?, ?, ?, ?)");
    $stmt->execute([
        $sessionId,
        $cart['total'],
        $data['shipping_name'] ?? '',
        $data['shipping_address'] ?? '',
        $data['shipping_city'] ?? '',
        $data['shipping_postal_code'] ?? '',
        $data['shipping_country'] ?? '',
    ]);
    $orderId = (int)$db->lastInsertId();

    $itemStmt = $db->prepare("INSERT INTO order_items (order_id, product_id, product_name, product_image, quantity, price) VALUES (?, ?, ?, ?, ?, ?)");
    foreach ($cart['items'] as $item) {
        $itemStmt->execute([
            $orderId,
            $item['product_id'],
            $item['product']['name'],
            $item['product']['image_url'],
            $item['quantity'],
            $item['price'],
        ]);
        // Decrement stock
        $db->prepare("UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?")->execute([$item['quantity'], $item['product_id']]);
    }

    // Clear cart
    $db->prepare("DELETE FROM cart_items WHERE session_id = ?")->execute([$sessionId]);

    $row = $db->prepare("SELECT * FROM orders WHERE id = ?");
    $row->execute([$orderId]);
    json_ok(formatOrder($db, $row->fetch()), 201);
}

if ($method === 'GET' && routeMatch('/orders/{id}', $path, $params)) {
    $stmt = $db->prepare("SELECT * FROM orders WHERE id = ?");
    $stmt->execute([(int)$params['id']]);
    $order = $stmt->fetch();
    if (!$order) json_error('Order not found', 404);
    json_ok(formatOrder($db, $order));
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/dashboard/summary') {
    $productCount  = (int)$db->query("SELECT COUNT(*) FROM products")->fetchColumn();
    $categoryCount = (int)$db->query("SELECT COUNT(*) FROM categories")->fetchColumn();
    $orderCount    = (int)$db->query("SELECT COUNT(*) FROM orders")->fetchColumn();
    $totalRevenue  = (float)$db->query("SELECT COALESCE(SUM(total), 0) FROM orders WHERE status != 'cancelled'")->fetchColumn();

    $recentRows = $db->query("SELECT * FROM orders ORDER BY created_at DESC LIMIT 5")->fetchAll();
    $recentOrders = array_map(fn($r) => formatOrder($db, $r), $recentRows);

    $topRows = $db->query("
        SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        ORDER BY p.review_count DESC, p.rating DESC
        LIMIT 5
    ")->fetchAll();
    $topProducts = array_map('formatProduct', $topRows);

    json_ok([
        'product_count' => $productCount,
        'category_count' => $categoryCount,
        'order_count' => $orderCount,
        'total_revenue' => round($totalRevenue, 2),
        'recent_orders' => $recentOrders,
        'top_products' => $topProducts,
    ]);
}

// ── 404 fallback ──────────────────────────────────────────────────────────────
json_error("Not found: $method $path", 404);
