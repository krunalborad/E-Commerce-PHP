<?php
declare(strict_types=1);

// ─── CORS ────────────────────────────────────────────────────────────────────
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

header('Content-Type: application/json');

// ─── Database ─────────────────────────────────────────────────────────────────
$dbPath = __DIR__ . '/data/shop.db';
if (!is_dir(__DIR__ . '/data')) mkdir(__DIR__ . '/data', 0755, true);
$db = new PDO('sqlite:' . $dbPath);
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$db->exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");

initSchema($db);

// ─── Helpers ──────────────────────────────────────────────────────────────────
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
    static $parsed = null;
    if ($parsed === null) {
        $raw = file_get_contents('php://input');
        $parsed = json_decode($raw ?: '{}', true) ?? [];
    }
    return $parsed;
}
function require_field(array $data, string $field): mixed {
    if (!isset($data[$field]) || $data[$field] === '') json_error("Missing field: $field", 400);
    return $data[$field];
}

function getCart(PDO $db, string $sessionId): array {
    $stmt = $db->prepare("
        SELECT ci.id, ci.product_id, ci.quantity, ci.price,
               p.name as product_name, p.image_url as product_image,
               p.stock as product_stock, p.discount_percent
        FROM cart_items ci
        JOIN products p ON p.id = ci.product_id
        WHERE ci.session_id = ?
        ORDER BY ci.created_at ASC
    ");
    $stmt->execute([$sessionId]);
    $rows = $stmt->fetchAll();

    $items = array_map(fn($r) => [
        'id'         => (int)$r['id'],
        'product_id' => (int)$r['product_id'],
        'quantity'   => (int)$r['quantity'],
        'price'      => (float)$r['price'],
        'product'    => [
            'name'             => $r['product_name'],
            'image_url'        => $r['product_image'],
            'stock'            => (int)$r['product_stock'],
            'discount_percent' => (float)$r['discount_percent'],
        ],
    ], $rows);

    $subtotal = array_sum(array_map(fn($i) => $i['price'] * $i['quantity'], $items));
    return [
        'session_id' => $sessionId,
        'items'      => $items,
        'item_count' => array_sum(array_column($items, 'quantity')),
        'subtotal'   => round($subtotal, 2),
        'total'      => round($subtotal, 2),
    ];
}

function formatProduct(array $row): array {
    return [
        'id'               => (int)$row['id'],
        'name'             => $row['name'],
        'description'      => $row['description'],
        'price'            => (float)$row['price'],
        'original_price'   => isset($row['original_price']) && $row['original_price'] ? (float)$row['original_price'] : null,
        'discount_percent' => (float)($row['discount_percent'] ?? 0),
        'category_id'      => $row['category_id'] ? (int)$row['category_id'] : null,
        'image_url'        => $row['image_url'] ?? '',
        'images'           => json_decode($row['images'] ?? '[]', true) ?: [],
        'stock'            => (int)$row['stock'],
        'featured'         => (bool)$row['featured'],
        'rating'           => round((float)$row['rating'], 1),
        'review_count'     => (int)$row['review_count'],
        'brand'            => $row['brand'] ?? '',
        'sizes'            => json_decode($row['sizes'] ?? '[]', true) ?: [],
        'colors'           => json_decode($row['colors'] ?? '[]', true) ?: [],
        'tags'             => json_decode($row['tags'] ?? '[]', true) ?: [],
        'created_at'       => $row['created_at'],
        'category'         => $row['cat_name'] ? [
            'id'          => (int)$row['category_id'],
            'name'        => $row['cat_name'],
            'slug'        => $row['cat_slug'],
            'description' => $row['cat_description'] ?? '',
            'image_url'   => $row['cat_image_url'] ?? '',
        ] : null,
    ];
}

function formatOrder(PDO $db, array $row): array {
    $itemStmt = $db->prepare("SELECT * FROM order_items WHERE order_id = ?");
    $itemStmt->execute([(int)$row['id']]);
    $items = array_map(fn($i) => [
        'id'            => (int)$i['id'],
        'product_id'    => (int)$i['product_id'],
        'product_name'  => $i['product_name'],
        'product_image' => $i['product_image'],
        'quantity'      => (int)$i['quantity'],
        'price'         => (float)$i['price'],
    ], $itemStmt->fetchAll());

    $tracking = orderTracking($row['status'], $row['created_at']);

    return [
        'id'                  => (int)$row['id'],
        'session_id'          => $row['session_id'],
        'status'              => $row['status'],
        'total'               => (float)$row['total'],
        'discount'            => (float)($row['discount'] ?? 0),
        'coupon_code'         => $row['coupon_code'] ?? null,
        'shipping_name'       => $row['shipping_name'],
        'shipping_address'    => $row['shipping_address'],
        'shipping_city'       => $row['shipping_city'],
        'shipping_postal_code'=> $row['shipping_postal_code'],
        'shipping_country'    => $row['shipping_country'],
        'payment_method'      => $row['payment_method'] ?? 'cod',
        'payment_status'      => $row['payment_status'] ?? 'pending',
        'tracking_number'     => $row['tracking_number'] ?? null,
        'estimated_delivery'  => $row['estimated_delivery'] ?? null,
        'items'               => $items,
        'tracking_steps'      => $tracking,
        'created_at'          => $row['created_at'],
    ];
}

function orderTracking(string $status, string $createdAt): array {
    $steps = [
        ['key' => 'confirmed',  'label' => 'Order Confirmed',  'icon' => 'check-circle'],
        ['key' => 'processing', 'label' => 'Processing',       'icon' => 'package'],
        ['key' => 'shipped',    'label' => 'Shipped',          'icon' => 'truck'],
        ['key' => 'delivered',  'label' => 'Delivered',        'icon' => 'home'],
    ];
    $order = ['pending' => 0, 'confirmed' => 1, 'processing' => 2, 'shipped' => 3, 'delivered' => 4, 'cancelled' => -1];
    $cur   = $order[$status] ?? 0;
    $base  = strtotime($createdAt);

    return array_map(function ($step, $idx) use ($cur, $base) {
        $done = $cur > $idx;
        $active = $cur === ($idx + 1);
        return [
            'key'       => $step['key'],
            'label'     => $step['label'],
            'icon'      => $step['icon'],
            'completed' => $done,
            'active'    => $active,
            'date'      => $done ? date('M d, Y', $base + ($idx * 86400)) : null,
        ];
    }, $steps, array_keys($steps));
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
            original_price REAL,
            discount_percent REAL DEFAULT 0,
            category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
            image_url TEXT DEFAULT '',
            images TEXT DEFAULT '[]',
            stock INTEGER DEFAULT 0,
            featured INTEGER DEFAULT 0,
            rating REAL DEFAULT 0,
            review_count INTEGER DEFAULT 0,
            brand TEXT DEFAULT '',
            sizes TEXT DEFAULT '[]',
            colors TEXT DEFAULT '[]',
            tags TEXT DEFAULT '[]',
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

        CREATE TABLE IF NOT EXISTS wishlist (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT NOT NULL,
            product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
            created_at TEXT DEFAULT (datetime('now')),
            UNIQUE(session_id, product_id)
        );
        CREATE INDEX IF NOT EXISTS idx_wishlist_session ON wishlist(session_id);

        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT,
            status TEXT DEFAULT 'pending',
            total REAL NOT NULL,
            discount REAL DEFAULT 0,
            coupon_code TEXT,
            shipping_name TEXT DEFAULT '',
            shipping_address TEXT DEFAULT '',
            shipping_city TEXT DEFAULT '',
            shipping_postal_code TEXT DEFAULT '',
            shipping_country TEXT DEFAULT '',
            payment_method TEXT DEFAULT 'cod',
            payment_status TEXT DEFAULT 'pending',
            tracking_number TEXT,
            estimated_delivery TEXT,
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
            verified INTEGER DEFAULT 0,
            helpful_count INTEGER DEFAULT 0,
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS coupons (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            code TEXT UNIQUE NOT NULL,
            description TEXT DEFAULT '',
            discount_type TEXT NOT NULL CHECK(discount_type IN ('percent','fixed')),
            discount_value REAL NOT NULL,
            min_order REAL DEFAULT 0,
            max_uses INTEGER DEFAULT 1000,
            used_count INTEGER DEFAULT 0,
            expires_at TEXT,
            active INTEGER DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS deals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
            label TEXT DEFAULT 'Deal of the Day',
            badge TEXT DEFAULT 'HOT',
            ends_at TEXT NOT NULL,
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

        CREATE TABLE IF NOT EXISTS seed_done (id INTEGER PRIMARY KEY);
    ");

    $check = $db->query("SELECT COUNT(*) FROM seed_done")->fetchColumn();
    if ((int)$check === 0) {
        seedData($db);
        $db->exec("INSERT INTO seed_done (id) VALUES (1)");
    }
}

function seedData(PDO $db): void {
    // Categories
    $cats = [
        ['Clothing',     'clothing',     'Fashion for every style',          'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80'],
        ['Electronics',  'electronics',  'Latest tech gadgets',              'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=800&q=80'],
        ['Watches',      'watches',      'Luxury & everyday timepieces',     'https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=800&q=80'],
        ['Shoes',        'shoes',        'Footwear for every occasion',      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80'],
        ['Accessories',  'accessories',  'Complete your look',               'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80'],
    ];
    $catStmt = $db->prepare("INSERT INTO categories (name, slug, description, image_url) VALUES (?, ?, ?, ?)");
    foreach ($cats as $c) $catStmt->execute($c);

    // Products [name, desc, price, original_price, discount_percent, category_id, image_url, images_json, stock, featured, rating, review_count, brand, sizes_json, colors_json, tags_json]
    $products = [
        // Clothing
        ['Classic White Oxford Shirt',
         'Premium cotton Oxford shirt with a timeless button-down collar, perfect for business casual or weekend wear. Made from 100% Egyptian cotton with a comfortable regular fit.',
         39.99, 49.99, 20, 1,
         'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80',
         '["https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80","https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=800&q=80","https://images.unsplash.com/photo-1603252109303-2751441dd157?w=800&q=80"]',
         120, 1, 4.5, 42, 'Ralph & Co', '["XS","S","M","L","XL","XXL"]', '["White","Blue","Grey"]', '["bestseller","formal","casual"]'],

        ['Slim Fit Chinos',
         'Modern slim-fit chinos in stretch fabric. Smart yet comfortable, these chinos transition seamlessly from office to weekend.',
         49.99, null, 0, 1,
         'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800&q=80',
         '["https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800&q=80","https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=800&q=80"]',
         85, 1, 4.3, 31, 'Moderno', '["28","30","32","34","36","38"]', '["Khaki","Navy","Olive","Black"]', '["formal","smart casual"]'],

        ['Premium Denim Jacket',
         'Washed denim jacket with a relaxed fit. A wardrobe staple for every season. Features two chest pockets and adjustable waist tabs.',
         89.99, null, 0, 1,
         'https://images.unsplash.com/photo-1551537482-f2075a1d41f2?w=800&q=80',
         '["https://images.unsplash.com/photo-1551537482-f2075a1d41f2?w=800&q=80","https://images.unsplash.com/photo-1556821840-3a63f15732ce?w=800&q=80"]',
         60, 0, 4.6, 28, 'Denim Republic', '["XS","S","M","L","XL"]', '["Light Blue","Dark Blue","Black"]', '["casual","outerwear"]'],

        ['Merino Wool Sweater',
         'Ultra-soft merino wool pullover. Lightweight, warm, and naturally odor-resistant. Perfect for layering or wearing solo.',
         89.99, 119.99, 25, 1,
         'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&q=80',
         '["https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&q=80","https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&q=80"]',
         45, 1, 4.7, 55, 'WoolCraft', '["XS","S","M","L","XL"]', '["Camel","Navy","Forest Green","Burgundy"]', '["winter","premium","cozy"]'],

        ['Floral Summer Dress',
         'Light and breezy midi dress with floral print. Perfect for warm-weather occasions. 100% rayon fabric with a flattering A-line silhouette.',
         64.99, 74.99, 13, 1,
         'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80',
         '["https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80","https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=800&q=80"]',
         70, 0, 4.4, 37, 'Bloom Studio', '["XS","S","M","L","XL"]', '["Pink Floral","Blue Floral","Yellow Floral"]', '["summer","feminine","casual"]'],

        // Electronics
        ['Wireless Noise-Cancelling Headphones',
         'Industry-leading noise cancellation with 30-hour battery life and premium sound quality. Foldable design with touch controls and multipoint pairing for two devices.',
         229.99, 299.99, 23, 2,
         'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80',
         '["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80","https://images.unsplash.com/photo-1484704849700-f032a568e944?w=800&q=80","https://images.unsplash.com/photo-1524678606370-a47ad25cb82a?w=800&q=80"]',
         40, 1, 4.8, 128, 'SoundElite', '[]', '["Midnight Black","Pearl White","Navy Blue"]', '["bestseller","premium","wfh"]'],

        ['4K Smart Speaker',
         'Compact smart speaker with room-filling 360° sound and built-in voice assistant. Controls your smart home and streams music from all major services.',
         149.99, null, 0, 2,
         'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=800&q=80',
         '["https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=800&q=80","https://images.unsplash.com/photo-1543512214-318c7553f230?w=800&q=80"]',
         55, 1, 4.5, 89, 'SoundElite', '[]', '["Charcoal","Glacier White","Sand"]', '["smart home","audio"]'],

        ['Portable Bluetooth Speaker',
         'Waterproof IPX7 speaker with 24-hour battery life. Loud, clear, and built to travel. With party connect to pair 100+ compatible speakers.',
         59.99, 79.99, 25, 2,
         'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=800&q=80',
         '["https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=800&q=80"]',
         90, 0, 4.3, 64, 'BeatWave', '[]', '["Red","Black","Blue","Green"]', '["outdoor","waterproof","travel"]'],

        ['True Wireless Earbuds',
         'Active noise-cancelling earbuds with 8-hour battery plus 24 more from the case. Customizable ear tips and a transparency mode for safe listening outdoors.',
         159.99, 199.99, 20, 2,
         'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=800&q=80',
         '["https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=800&q=80","https://images.unsplash.com/photo-1608156639585-b3a776ef2b57?w=800&q=80"]',
         75, 1, 4.6, 112, 'SoundElite', '[]', '["Glacier White","Midnight Black","Lavender"]', '["bestseller","anc","wireless"]'],

        ['Mechanical Keyboard',
         'Compact TKL mechanical keyboard with RGB backlight and tactile brown switches. Hot-swappable sockets, PBT keycaps, and USB-C connection. Built for gamers and typists.',
         129.99, null, 0, 2,
         'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&q=80',
         '["https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&q=80","https://images.unsplash.com/photo-1541140532154-b024d705b90a?w=800&q=80"]',
         35, 0, 4.7, 76, 'KeyForge', '[]', '["Space Grey","Arctic White","RGB Black"]', '["gaming","productivity","mechanical"]'],

        // Watches
        ['Minimalist Dress Watch',
         'Slim Swiss-made movement in a 40mm stainless steel case. Sapphire crystal glass, genuine leather strap, and water resistance to 50m.',
         279.99, 349.99, 20, 3,
         'https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=800&q=80',
         '["https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=800&q=80","https://images.unsplash.com/photo-1547996160-81dfa63595aa?w=800&q=80","https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=800&q=80"]',
         25, 1, 4.9, 43, 'Tempo Swiss', '[]', '["Silver/Black","Gold/Brown","Rose Gold/White"]', '["luxury","dress","swiss"]'],

        ['Sports Chronograph',
         'Water-resistant to 100m with a precision stopwatch, tachymeter bezel, and luminous hands. Stainless steel bracelet included.',
         249.99, null, 0, 3,
         'https://images.unsplash.com/photo-1509048191080-d2984bad6ae5?w=800&q=80',
         '["https://images.unsplash.com/photo-1509048191080-d2984bad6ae5?w=800&q=80","https://images.unsplash.com/photo-1461252225767-d7f4490c20d1?w=800&q=80"]',
         30, 1, 4.7, 38, 'ChronoX', '[]', '["Black/Red","Silver/Blue","Black/Orange"]', '["sports","chronograph","professional"]'],

        ['Smart Watch Pro',
         'Advanced health tracking with ECG, blood oxygen, GPS, NFC payments, and 7-day battery life. Works with iOS and Android.',
         349.99, 399.99, 13, 3,
         'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=800&q=80',
         '["https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=800&q=80","https://images.unsplash.com/photo-1544117519-31a4b719223d?w=800&q=80"]',
         50, 0, 4.5, 67, 'TechTime', '[]', '["Midnight Black","Silver","Starlight"]', '["smartwatch","fitness","tech"]'],

        ['Automatic Field Watch',
         'Rugged mechanical watch with automatic movement, a sapphire crystal, and vintage military aesthetic. No battery ever needed.',
         299.99, null, 0, 3,
         'https://images.unsplash.com/photo-1548171916-c8fd5d4b405f?w=800&q=80',
         '["https://images.unsplash.com/photo-1548171916-c8fd5d4b405f?w=800&q=80"]',
         20, 0, 4.6, 29, 'FieldMaster', '[]', '["Olive/Black","Brown/Tan","Black/Orange"]', '["automatic","vintage","durable"]'],

        // Shoes
        ['White Leather Sneakers',
         'Clean, minimalist leather sneakers that go with everything. Hand-stitched with full-grain leather upper and memory foam insole for all-day comfort.',
         99.99, 129.99, 23, 4,
         'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80',
         '["https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80","https://images.unsplash.com/photo-1584735175315-9d5df23be7be?w=800&q=80","https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&q=80"]',
         65, 1, 4.6, 93, 'PureStep', '["UK6","UK7","UK8","UK9","UK10","UK11","UK12"]', '["White","Cream","All White"]', '["bestseller","casual","leather"]'],

        ['Suede Chelsea Boots',
         'Sleek Chelsea boots in premium suede with elastic side panels and a leather pull tab. Rubber outsole for all-weather traction.',
         159.99, 179.99, 11, 4,
         'https://images.unsplash.com/photo-1608256246200-53e635b5b65f?w=800&q=80',
         '["https://images.unsplash.com/photo-1608256246200-53e635b5b65f?w=800&q=80","https://images.unsplash.com/photo-1544966503-7cc5ac882d5f?w=800&q=80"]',
         40, 1, 4.5, 57, 'Cobbler & Sons', '["UK6","UK7","UK8","UK9","UK10","UK11"]', '["Tan","Chelsea Brown","Dark Brown","Black"]', '["boots","formal","premium"]'],

        ['Trail Running Shoes',
         'Aggressive outsole with 4mm lugs for superior grip on any terrain. Breathable mesh upper with rock-plate protection. Responsive cushioning for long runs.',
         149.99, null, 0, 4,
         'https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=800&q=80',
         '["https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=800&q=80","https://images.unsplash.com/photo-1560769629-975ec94e6a86?w=800&q=80"]',
         80, 0, 4.4, 48, 'TrailBlaze', '["UK6","UK7","UK8","UK9","UK10","UK11","UK12"]', '["Black/Orange","Blue/Yellow","Grey/Red"]', '["running","outdoor","athletic"]'],

        ['Canvas Slip-Ons',
         'Relaxed canvas slip-ons with a padded collar and flexible vulcanised sole. Machine washable. The ultimate casual shoe for everyday wear.',
         39.99, 49.99, 20, 4,
         'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&q=80',
         '["https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&q=80"]',
         110, 0, 4.2, 34, 'Casuals Co', '["UK5","UK6","UK7","UK8","UK9","UK10","UK11"]', '["Navy","Black","Red","Olive","White"]', '["casual","comfortable","everyday"]'],

        // Accessories
        ['Full-Grain Leather Wallet',
         'Slim bifold wallet hand-crafted in full-grain Italian leather. Holds 8 cards, has a dedicated bill compartment and ID window. Ages beautifully with use.',
         54.99, 69.99, 21, 5,
         'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80',
         '["https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80","https://images.unsplash.com/photo-1627123424574-724758594e93?w=800&q=80"]',
         95, 1, 4.7, 88, 'LeatherCraft', '[]', '["Dark Brown","Black","Tan","Cognac"]', '["bestseller","leather","gift","slim"]'],

        ['Woven Canvas Belt',
         'Reversible woven belt in premium canvas. Adjustable sliding brass buckle fits any waist from 28–42". Pairs with casual and smart-casual looks equally well.',
         29.99, null, 0, 5,
         'https://images.unsplash.com/photo-1624222247344-550fb60583dc?w=800&q=80',
         '["https://images.unsplash.com/photo-1624222247344-550fb60583dc?w=800&q=80"]',
         150, 0, 4.3, 22, 'BeltWorks', '["One Size"]', '["Black/Brown","Navy/Tan","Olive/Brown"]', '["casual","reversible","adjustable"]'],

        ['Polarized Sunglasses',
         'Polarized UV400 lenses in a lightweight titanium frame. Scratch-resistant coating, spring hinges, and a genuine leather case included. Blocks 100% of UVA and UVB rays.',
         129.99, 159.99, 19, 5,
         'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=800&q=80',
         '["https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=800&q=80","https://images.unsplash.com/photo-1508296695146-257a814070b4?w=800&q=80"]',
         35, 1, 4.6, 51, 'OpticLux', '[]', '["Tortoise/Brown","Black/Grey","Gold/Green"]', '["summer","uv protection","premium"]'],

        ['Merino Wool Beanie',
         'Ribbed merino wool beanie that fits close without being too tight. Fine-knit construction for a sleek look that works under a helmet or on its own.',
         24.99, 29.99, 17, 5,
         'https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9?w=800&q=80',
         '["https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9?w=800&q=80"]',
         200, 0, 4.1, 19, 'WoolCraft', '["One Size"]', '["Charcoal","Navy","Black","Forest Green","Cream"]', '["winter","cozy","ski"]'],
    ];

    $pStmt = $db->prepare("INSERT INTO products (name, description, price, original_price, discount_percent, category_id, image_url, images, stock, featured, rating, review_count, brand, sizes, colors, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($products as $p) $pStmt->execute($p);

    // Reviews
    $reviews = [
        [1, 'Sarah M.', 5, 'Perfect fit, great quality fabric. My go-to for smart casual.', 1, 24],
        [1, 'James L.', 4, 'Very well made. Slightly runs large so I sized down.', 1, 18],
        [1, 'Priya K.', 5, 'Love this shirt! Wore it to my interview and got the job 😄', 0, 31],
        [6, 'Alex T.', 5, 'Best headphones I\'ve ever owned. The noise cancellation is remarkable.', 1, 67],
        [6, 'Maria K.', 5, 'Worth every penny. Sound quality is phenomenal.', 1, 45],
        [6, 'Ravi S.', 4, 'Great ANC, comfortable for long sessions. Slightly heavy though.', 1, 22],
        [11, 'David W.', 5, 'Stunning watch. Gets compliments everywhere I wear it.', 1, 38],
        [11, 'Claire B.', 5, 'The sapphire crystal is impressive. Looks twice the price.', 0, 15],
        [15, 'Emma R.', 5, 'These are the cleanest sneakers I\'ve owned. Incredibly comfortable too.', 1, 41],
        [15, 'Tom H.', 4, 'Look great, run slightly narrow. Go half a size up.', 0, 29],
        [19, 'Aisha O.', 5, 'Excellent leather quality. Very slim, fits in tight pockets easily.', 1, 52],
        [19, 'Ben C.', 5, 'Bought as a gift. The recipient absolutely loves it.', 1, 33],
        [9, 'Lily F.', 5, 'Crystal clear sound, great ANC. Best earbuds I\'ve tried.', 1, 44],
        [21, 'Omar P.', 5, 'Lenses are outstanding. No glare at all on bright days.', 0, 27],
        [4, 'Nina J.', 5, 'So soft and warm. Not itchy at all. Exactly what merino should feel like.', 1, 36],
    ];
    $rStmt = $db->prepare("INSERT INTO reviews (product_id, user_name, rating, comment, verified, helpful_count) VALUES (?, ?, ?, ?, ?, ?)");
    foreach ($reviews as $r) $rStmt->execute($r);

    // Coupons
    $coupons = [
        ['WELCOME10', 'Welcome discount for new customers', 'percent', 10, 0, 500, 0, date('Y-m-d', strtotime('+90 days')), 1],
        ['SAVE20',    'Save 20% on orders over $100',       'percent', 20, 100, 200, 0, date('Y-m-d', strtotime('+30 days')), 1],
        ['FLAT15',    '$15 off on any order',               'fixed',   15, 50,  300, 0, date('Y-m-d', strtotime('+60 days')), 1],
        ['LUXE50',    '$50 off premium orders over $300',   'fixed',   50, 300, 100, 0, date('Y-m-d', strtotime('+14 days')), 1],
    ];
    $cStmt = $db->prepare("INSERT INTO coupons (code, description, discount_type, discount_value, min_order, max_uses, used_count, expires_at, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($coupons as $c) $cStmt->execute($c);

    // Flash Deals (products with limited-time deeper discounts)
    $deals = [
        [6, 'Flash Sale', 'FLASH', date('Y-m-d H:i:s', strtotime('+1 day'))],
        [1, 'Deal of the Day', 'HOT',   date('Y-m-d H:i:s', strtotime('+6 hours'))],
        [15, 'Weekend Deal', 'DEAL',  date('Y-m-d H:i:s', strtotime('+3 days'))],
        [11, 'Limited Offer', 'NEW',  date('Y-m-d H:i:s', strtotime('+2 days'))],
        [19, 'Staff Pick', 'PICK',    date('Y-m-d H:i:s', strtotime('+5 days'))],
        [4, 'Weekend Sale', 'SALE',   date('Y-m-d H:i:s', strtotime('+2 days'))],
    ];
    $dStmt = $db->prepare("INSERT INTO deals (product_id, label, badge, ends_at) VALUES (?, ?, ?, ?)");
    foreach ($deals as $d) $dStmt->execute($d);

    // Admin user
    $db->prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)")
       ->execute(['Admin User', 'admin@shop.com', password_hash('admin123', PASSWORD_DEFAULT), 'admin']);

    // Sample orders (different statuses for tracking demo)
    $sampleOrders = [
        ['demo-session', 'delivered',  449.98, 0, null, 'John Doe',   '123 Main St',       'New York',      '10001', 'US', 'card', 'paid',    'TRK-2024-001', date('Y-m-d', strtotime('-2 days'))],
        ['demo-session', 'shipped',    229.99, 0, null, 'John Doe',   '123 Main St',       'New York',      '10001', 'US', 'upi',  'paid',    'TRK-2024-002', date('Y-m-d', strtotime('+1 day'))],
        ['demo-session', 'processing', 89.99,  0, null, 'John Doe',   '123 Main St',       'New York',      '10001', 'US', 'cod',  'pending', null,           date('Y-m-d', strtotime('+3 days'))],
    ];
    $oStmt = $db->prepare("INSERT INTO orders (session_id, status, total, discount, coupon_code, shipping_name, shipping_address, shipping_city, shipping_postal_code, shipping_country, payment_method, payment_status, tracking_number, estimated_delivery) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    $oiStmt = $db->prepare("INSERT INTO order_items (order_id, product_id, product_name, product_image, quantity, price) VALUES (?, ?, ?, ?, ?, ?)");
    foreach ($sampleOrders as $o) {
        $oStmt->execute($o);
        $orderId = $db->lastInsertId();
        $oiStmt->execute([$orderId, 6,  'Wireless Noise-Cancelling Headphones', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80', 1, 229.99]);
        if ($o[1] === 'delivered') {
            $oiStmt->execute([$orderId, 19, 'Full-Grain Leather Wallet', 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80', 2, 54.99]);
        }
    }
}

// ─── Router ───────────────────────────────────────────────────────────────────
$method = $_SERVER['REQUEST_METHOD'];
$uri    = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$path   = preg_replace('#^/api#', '', $uri);
$path   = rtrim($path, '/') ?: '/';
$params = [];

function routeMatch(string $pattern, string $path, array &$params): bool {
    $regex = preg_replace('#\{(\w+)\}#', '(?P<$1>[^/]+)', $pattern);
    if (preg_match('#^' . $regex . '$#', $path, $m)) {
        foreach ($m as $k => $v) if (is_string($k)) $params[$k] = $v;
        return true;
    }
    return false;
}

// ── Health ────────────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/healthz') json_ok(['status' => 'ok']);

// ── Auth ──────────────────────────────────────────────────────────────────────
if ($method === 'POST' && $path === '/auth/register') {
    $data  = body();
    $name  = trim(require_field($data, 'name'));
    $email = trim(require_field($data, 'email'));
    $pass  = require_field($data, 'password');

    $row = $db->prepare("SELECT id FROM users WHERE email = ?");
    $row->execute([$email]);
    if ($row->fetch()) json_error('Email already registered', 409);

    $hash = password_hash($pass, PASSWORD_DEFAULT);
    $db->prepare("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)")->execute([$name, $email, $hash]);
    $id = (int)$db->lastInsertId();
    $user  = ['id' => $id, 'name' => $name, 'email' => $email, 'role' => 'customer', 'created_at' => date('Y-m-d H:i:s')];
    $token = base64_encode(json_encode(['id' => $id, 'email' => $email, 'ts' => time()]));
    json_ok(['user' => $user, 'token' => $token], 201);
}

if ($method === 'POST' && $path === '/auth/login') {
    $data  = body();
    $email = trim(require_field($data, 'email'));
    $pass  = require_field($data, 'password');
    $stmt  = $db->prepare("SELECT * FROM users WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    if (!$user || !password_verify($pass, $user['password_hash'])) json_error('Invalid email or password', 401);
    unset($user['password_hash']);
    $token = base64_encode(json_encode(['id' => $user['id'], 'email' => $user['email'], 'ts' => time()]));
    json_ok(['user' => $user, 'token' => $token]);
}

if ($method === 'GET' && $path === '/auth/me') {
    $auth    = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    $token   = str_replace('Bearer ', '', $auth);
    $payload = json_decode(base64_decode($token ?: ''), true);
    if (!$payload || !isset($payload['id'])) json_error('Unauthorized', 401);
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
        FROM categories c LEFT JOIN products p ON p.category_id = c.id
        GROUP BY c.id ORDER BY c.name
    ")->fetchAll();
    json_ok(array_map(fn($r) => [
        'id' => (int)$r['id'], 'name' => $r['name'], 'slug' => $r['slug'],
        'description' => $r['description'], 'image_url' => $r['image_url'],
        'product_count' => (int)$r['product_count'],
    ], $rows));
}

if ($method === 'POST' && $path === '/categories') {
    $data = body();
    $name = trim(require_field($data, 'name'));
    $slug = trim(require_field($data, 'slug'));
    $db->prepare("INSERT INTO categories (name, slug, description, image_url) VALUES (?, ?, ?, ?)")
       ->execute([$name, $slug, $data['description'] ?? '', $data['image_url'] ?? '']);
    $id = (int)$db->lastInsertId();
    json_ok(['id' => $id, 'name' => $name, 'slug' => $slug, 'description' => $data['description'] ?? '', 'image_url' => $data['image_url'] ?? '', 'product_count' => 0], 201);
}

// ── Products ──────────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/products/featured') {
    $stmt = $db->prepare("SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.featured = 1 ORDER BY p.rating DESC LIMIT 8");
    $stmt->execute();
    json_ok(array_map('formatProduct', $stmt->fetchAll()));
}

if ($method === 'GET' && $path === '/products/search-suggestions') {
    $q = trim($_GET['q'] ?? '');
    if (strlen($q) < 2) json_ok([]);
    $stmt = $db->prepare("SELECT id, name, image_url, price, category_id FROM products WHERE name LIKE ? ORDER BY rating DESC, review_count DESC LIMIT 6");
    $stmt->execute(['%' . $q . '%']);
    $results = array_map(fn($r) => [
        'id' => (int)$r['id'], 'name' => $r['name'],
        'image_url' => $r['image_url'], 'price' => (float)$r['price'],
    ], $stmt->fetchAll());
    json_ok($results);
}

if ($method === 'GET' && $path === '/products') {
    $where = ['1=1'];
    $args  = [];

    if (!empty($_GET['category'])) {
        $catRow = $db->prepare("SELECT id FROM categories WHERE slug = ? OR id = ?");
        $catRow->execute([$_GET['category'], $_GET['category']]);
        $cat = $catRow->fetch();
        if ($cat) { $where[] = 'p.category_id = ?'; $args[] = $cat['id']; }
    }
    if (!empty($_GET['search'])) {
        $where[] = '(p.name LIKE ? OR p.description LIKE ? OR p.brand LIKE ?)';
        $q = '%' . $_GET['search'] . '%';
        $args[] = $q; $args[] = $q; $args[] = $q;
    }
    if (!empty($_GET['featured'])) { $where[] = 'p.featured = 1'; }
    if (!empty($_GET['brand']))    { $where[] = 'p.brand = ?'; $args[] = $_GET['brand']; }
    if (!empty($_GET['on_sale']))  { $where[] = 'p.discount_percent > 0'; }
    if (isset($_GET['min_price']) && $_GET['min_price'] !== '') { $where[] = 'p.price >= ?'; $args[] = (float)$_GET['min_price']; }
    if (isset($_GET['max_price']) && $_GET['max_price'] !== '') { $where[] = 'p.price <= ?'; $args[] = (float)$_GET['max_price']; }
    if (!empty($_GET['min_rating'])) { $where[] = 'p.rating >= ?'; $args[] = (float)$_GET['min_rating']; }

    $page    = max(1, (int)($_GET['page'] ?? 1));
    $limit   = min(50, max(1, (int)($_GET['limit'] ?? 12)));
    $offset  = ($page - 1) * $limit;
    $sortMap = ['price_asc' => 'p.price ASC', 'price_desc' => 'p.price DESC', 'rating' => 'p.rating DESC', 'name' => 'p.name ASC', 'discount' => 'p.discount_percent DESC', 'created_at' => 'p.created_at DESC'];
    $orderBy = $sortMap[$_GET['sort'] ?? ''] ?? 'p.created_at DESC';
    $whereStr = implode(' AND ', $where);

    $countStmt = $db->prepare("SELECT COUNT(*) FROM products p WHERE $whereStr");
    $countStmt->execute($args);
    $total = (int)$countStmt->fetchColumn();

    $argsPage = array_merge($args, [$limit, $offset]);
    $stmt = $db->prepare("SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE $whereStr ORDER BY $orderBy LIMIT ? OFFSET ?");
    $stmt->execute($argsPage);

    json_ok(['products' => array_map('formatProduct', $stmt->fetchAll()), 'total' => $total, 'page' => $page, 'limit' => $limit]);
}

if ($method === 'POST' && $path === '/products') {
    $data  = body();
    $name  = trim(require_field($data, 'name'));
    $price = (float)require_field($data, 'price');
    $stock = (int)require_field($data, 'stock');
    $db->prepare("INSERT INTO products (name, description, price, original_price, discount_percent, category_id, image_url, stock, featured, brand) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
       ->execute([$name, $data['description'] ?? '', $price, $data['original_price'] ?? null, $data['discount_percent'] ?? 0, $data['category_id'] ?? null, $data['image_url'] ?? '', $stock, (int)($data['featured'] ?? 0), $data['brand'] ?? '']);
    $id = (int)$db->lastInsertId();
    $row = $db->prepare("SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?");
    $row->execute([$id]);
    json_ok(formatProduct($row->fetch()), 201);
}

if ($method === 'GET' && routeMatch('/products/{id}/reviews', $path, $params)) {
    $stmt = $db->prepare("SELECT * FROM reviews WHERE product_id = ? ORDER BY helpful_count DESC, created_at DESC");
    $stmt->execute([(int)$params['id']]);
    json_ok(array_map(fn($r) => [
        'id' => (int)$r['id'], 'product_id' => (int)$r['product_id'],
        'user_name' => $r['user_name'], 'rating' => (int)$r['rating'],
        'comment' => $r['comment'], 'verified' => (bool)$r['verified'],
        'helpful_count' => (int)$r['helpful_count'], 'created_at' => $r['created_at'],
    ], $stmt->fetchAll()));
}

if ($method === 'POST' && routeMatch('/products/{id}/reviews', $path, $params)) {
    $productId = (int)$params['id'];
    $data = body();
    $userName = trim(require_field($data, 'user_name'));
    $rating   = (int)require_field($data, 'rating');
    $comment  = $data['comment'] ?? '';
    if ($rating < 1 || $rating > 5) json_error('Rating must be between 1 and 5', 400);
    $db->prepare("INSERT INTO reviews (product_id, user_name, rating, comment) VALUES (?, ?, ?, ?)")->execute([$productId, $userName, $rating, $comment]);
    $revId = (int)$db->lastInsertId();
    $db->prepare("UPDATE products SET rating = (SELECT AVG(rating) FROM reviews WHERE product_id = ?), review_count = (SELECT COUNT(*) FROM reviews WHERE product_id = ?) WHERE id = ?")->execute([$productId, $productId, $productId]);
    json_ok(['id' => $revId, 'product_id' => $productId, 'user_name' => $userName, 'rating' => $rating, 'comment' => $comment, 'verified' => false, 'helpful_count' => 0, 'created_at' => date('Y-m-d H:i:s')], 201);
}

if ($method === 'GET' && routeMatch('/products/{id}', $path, $params)) {
    $stmt = $db->prepare("SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?");
    $stmt->execute([(int)$params['id']]);
    $row = $stmt->fetch();
    if (!$row) json_error('Product not found', 404);
    json_ok(formatProduct($row));
}

if ($method === 'PATCH' && routeMatch('/products/{id}', $path, $params)) {
    $data = body(); $id = (int)$params['id'];
    $fields = []; $args = [];
    $allowed = ['name', 'description', 'price', 'original_price', 'discount_percent', 'category_id', 'image_url', 'stock', 'featured', 'brand'];
    foreach ($allowed as $f) { if (isset($data[$f])) { $fields[] = "$f = ?"; $args[] = $data[$f]; } }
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
    http_response_code(204); exit;
}

// ── Wishlist ──────────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/wishlist') {
    $sessionId = $_GET['session_id'] ?? 'guest';
    $stmt = $db->prepare("SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url FROM wishlist w JOIN products p ON p.id = w.product_id LEFT JOIN categories c ON c.id = p.category_id WHERE w.session_id = ? ORDER BY w.created_at DESC");
    $stmt->execute([$sessionId]);
    json_ok(array_map('formatProduct', $stmt->fetchAll()));
}

if ($method === 'POST' && $path === '/wishlist') {
    $data      = body();
    $sessionId = require_field($data, 'session_id');
    $productId = (int)require_field($data, 'product_id');
    $check = $db->prepare("SELECT id FROM products WHERE id = ?"); $check->execute([$productId]);
    if (!$check->fetch()) json_error('Product not found', 404);
    try {
        $db->prepare("INSERT INTO wishlist (session_id, product_id) VALUES (?, ?)")->execute([$sessionId, $productId]);
    } catch (\Exception $e) { /* already exists, that's fine */ }
    $stmt = $db->prepare("SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url FROM wishlist w JOIN products p ON p.id = w.product_id LEFT JOIN categories c ON c.id = p.category_id WHERE w.session_id = ? ORDER BY w.created_at DESC");
    $stmt->execute([$sessionId]);
    json_ok(array_map('formatProduct', $stmt->fetchAll()), 201);
}

if ($method === 'DELETE' && routeMatch('/wishlist/{productId}', $path, $params)) {
    $sessionId = $_GET['session_id'] ?? body()['session_id'] ?? 'guest';
    $db->prepare("DELETE FROM wishlist WHERE session_id = ? AND product_id = ?")->execute([$sessionId, (int)$params['productId']]);
    $stmt = $db->prepare("SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url FROM wishlist w JOIN products p ON p.id = w.product_id LEFT JOIN categories c ON c.id = p.category_id WHERE w.session_id = ? ORDER BY w.created_at DESC");
    $stmt->execute([$sessionId]);
    json_ok(array_map('formatProduct', $stmt->fetchAll()));
}

// ── Deals ─────────────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/deals') {
    $stmt = $db->prepare("
        SELECT d.id as deal_id, d.label, d.badge, d.ends_at,
               p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url
        FROM deals d
        JOIN products p ON p.id = d.product_id
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE d.ends_at > datetime('now')
        ORDER BY d.ends_at ASC
        LIMIT 8
    ");
    $stmt->execute();
    $rows = $stmt->fetchAll();
    $results = array_map(function ($r) {
        $prod = formatProduct($r);
        $prod['deal'] = [
            'id'      => (int)$r['deal_id'],
            'label'   => $r['label'],
            'badge'   => $r['badge'],
            'ends_at' => $r['ends_at'],
        ];
        return $prod;
    }, $rows);
    json_ok($results);
}

// ── Coupons ───────────────────────────────────────────────────────────────────
if ($method === 'POST' && $path === '/coupons/validate') {
    $data    = body();
    $code    = strtoupper(trim(require_field($data, 'code')));
    $subtotal = (float)($data['subtotal'] ?? 0);

    $stmt = $db->prepare("SELECT * FROM coupons WHERE code = ? AND active = 1");
    $stmt->execute([$code]);
    $coupon = $stmt->fetch();

    if (!$coupon)                                      json_error('Coupon not found', 404);
    if ($coupon['expires_at'] && $coupon['expires_at'] < date('Y-m-d')) json_error('Coupon has expired', 400);
    if ($coupon['used_count'] >= $coupon['max_uses'])  json_error('Coupon has reached its usage limit', 400);
    if ($subtotal < $coupon['min_order'])              json_error("Minimum order of \${$coupon['min_order']} required", 400);

    $discount = $coupon['discount_type'] === 'percent'
        ? round($subtotal * ($coupon['discount_value'] / 100), 2)
        : min((float)$coupon['discount_value'], $subtotal);

    json_ok([
        'code'          => $coupon['code'],
        'description'   => $coupon['description'],
        'discount_type' => $coupon['discount_type'],
        'discount_value'=> (float)$coupon['discount_value'],
        'discount'      => $discount,
        'final_total'   => round($subtotal - $discount, 2),
    ]);
}

// ── Payment ───────────────────────────────────────────────────────────────────
if ($method === 'POST' && $path === '/payment/process') {
    $data    = body();
    $orderId = (int)require_field($data, 'order_id');
    $method2 = require_field($data, 'payment_method'); // card | upi | netbanking | cod | wallet

    $stmt = $db->prepare("SELECT * FROM orders WHERE id = ?");
    $stmt->execute([$orderId]);
    $order = $stmt->fetch();
    if (!$order) json_error('Order not found', 404);

    // Mock payment validation
    if ($method2 === 'card') {
        $cardNum = preg_replace('/\s+/', '', $data['card_number'] ?? '');
        if (strlen($cardNum) < 13) json_error('Invalid card number', 400);
        if (empty($data['expiry']))  json_error('Card expiry required', 400);
        if (empty($data['cvv']))     json_error('CVV required', 400);
        if (empty($data['name_on_card'])) json_error('Name on card required', 400);
        // Simulate decline on test card
        if (str_starts_with($cardNum, '4000000000000002')) json_error('Card declined by issuer', 402);
    }
    if ($method2 === 'upi') {
        if (empty($data['upi_id'])) json_error('UPI ID required', 400);
        if (!str_contains($data['upi_id'], '@')) json_error('Invalid UPI ID format', 400);
    }
    if ($method2 === 'netbanking') {
        if (empty($data['bank_code'])) json_error('Bank selection required', 400);
    }

    // Generate reference
    $ref = strtoupper($method2) . '-' . date('YmdHis') . '-' . rand(1000, 9999);
    $tracking = 'TRK-' . date('Y') . '-' . str_pad((string)$orderId, 4, '0', STR_PAD_LEFT);
    $estimatedDelivery = date('Y-m-d', strtotime('+3 days'));

    $newStatus = $method2 === 'cod' ? 'confirmed' : 'processing';
    $payStatus = $method2 === 'cod' ? 'pending'   : 'paid';

    $db->prepare("UPDATE orders SET payment_method = ?, payment_status = ?, status = ?, tracking_number = ?, estimated_delivery = ? WHERE id = ?")
       ->execute([$method2, $payStatus, $newStatus, $tracking, $estimatedDelivery, $orderId]);

    // Update coupon usage if applied
    if ($order['coupon_code']) {
        $db->prepare("UPDATE coupons SET used_count = used_count + 1 WHERE code = ?")->execute([$order['coupon_code']]);
    }

    $stmt = $db->prepare("SELECT * FROM orders WHERE id = ?");
    $stmt->execute([$orderId]);
    json_ok([
        'success'    => true,
        'reference'  => $ref,
        'order'      => formatOrder($db, $stmt->fetch()),
        'message'    => $method2 === 'cod'
            ? 'Order confirmed! Pay on delivery.'
            : 'Payment successful! Your order is being processed.',
    ]);
}

// ── Cart ──────────────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/cart') {
    json_ok(getCart($db, $_GET['session_id'] ?? 'guest'));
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
    $quantity  = max(1, (int)($data['quantity'] ?? 1));
    $product   = $db->prepare("SELECT * FROM products WHERE id = ?");
    $product->execute([$productId]);
    $prod = $product->fetch();
    if (!$prod) json_error('Product not found', 404);
    // Use discounted price
    $price = $prod['discount_percent'] > 0
        ? round($prod['price'], 2)
        : (float)$prod['price'];
    $existing = $db->prepare("SELECT id, quantity FROM cart_items WHERE session_id = ? AND product_id = ?");
    $existing->execute([$sessionId, $productId]);
    $row = $existing->fetch();
    if ($row) {
        $db->prepare("UPDATE cart_items SET quantity = quantity + ? WHERE id = ?")->execute([$quantity, $row['id']]);
    } else {
        $db->prepare("INSERT INTO cart_items (session_id, product_id, quantity, price) VALUES (?, ?, ?, ?)")->execute([$sessionId, $productId, $quantity, $price]);
    }
    json_ok(getCart($db, $sessionId), 201);
}
if ($method === 'PATCH' && routeMatch('/cart/items/{id}', $path, $params)) {
    $data = body(); $itemId = (int)$params['id'];
    $quantity  = (int)require_field($data, 'quantity');
    $sessionId = $data['session_id'] ?? '';
    $row = $db->prepare("SELECT session_id FROM cart_items WHERE id = ?"); $row->execute([$itemId]);
    $item = $row->fetch();
    if (!$item) json_error('Cart item not found', 404);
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
    $row = $db->prepare("SELECT session_id FROM cart_items WHERE id = ?"); $row->execute([(int)$params['id']]);
    $item = $row->fetch();
    if (!$item) json_error('Cart item not found', 404);
    if ($sessionId && $item['session_id'] !== $sessionId) json_error('Forbidden', 403);
    $db->prepare("DELETE FROM cart_items WHERE id = ?")->execute([(int)$params['id']]);
    json_ok(getCart($db, $item['session_id']));
}

// ── Orders ────────────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/orders') {
    $sessionId = $_GET['session_id'] ?? '';
    if (!$sessionId) json_error('session_id required', 400);
    $stmt = $db->prepare("SELECT * FROM orders WHERE session_id = ? ORDER BY created_at DESC");
    $stmt->execute([$sessionId]);
    json_ok(array_map(fn($r) => formatOrder($db, $r), $stmt->fetchAll()));
}

if ($method === 'POST' && $path === '/orders') {
    $data      = body();
    $sessionId = require_field($data, 'session_id');
    $cart      = getCart($db, $sessionId);
    if (empty($cart['items'])) json_error('Cart is empty', 400);

    // Validate & apply coupon
    $discount   = 0;
    $couponCode = null;
    if (!empty($data['coupon_code'])) {
        $code = strtoupper(trim($data['coupon_code']));
        $cs = $db->prepare("SELECT * FROM coupons WHERE code = ? AND active = 1"); $cs->execute([$code]);
        $coupon = $cs->fetch();
        if ($coupon && $cart['subtotal'] >= $coupon['min_order'] && $coupon['used_count'] < $coupon['max_uses']) {
            $discount   = $coupon['discount_type'] === 'percent'
                ? round($cart['subtotal'] * $coupon['discount_value'] / 100, 2)
                : min((float)$coupon['discount_value'], $cart['subtotal']);
            $couponCode = $code;
        }
    }

    $total = round($cart['subtotal'] - $discount, 2);
    $db->prepare("INSERT INTO orders (session_id, status, total, discount, coupon_code, shipping_name, shipping_address, shipping_city, shipping_postal_code, shipping_country) VALUES (?, 'confirmed', ?, ?, ?, ?, ?, ?, ?, ?)")
       ->execute([$sessionId, $total, $discount, $couponCode, $data['shipping_name'] ?? '', $data['shipping_address'] ?? '', $data['shipping_city'] ?? '', $data['shipping_postal_code'] ?? '', $data['shipping_country'] ?? '']);
    $orderId = (int)$db->lastInsertId();

    $iStmt = $db->prepare("INSERT INTO order_items (order_id, product_id, product_name, product_image, quantity, price) VALUES (?, ?, ?, ?, ?, ?)");
    foreach ($cart['items'] as $item) {
        $iStmt->execute([$orderId, $item['product_id'], $item['product']['name'], $item['product']['image_url'], $item['quantity'], $item['price']]);
        $db->prepare("UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?")->execute([$item['quantity'], $item['product_id']]);
    }
    $db->prepare("DELETE FROM cart_items WHERE session_id = ?")->execute([$sessionId]);

    $row = $db->prepare("SELECT * FROM orders WHERE id = ?"); $row->execute([$orderId]);
    json_ok(formatOrder($db, $row->fetch()), 201);
}

if ($method === 'GET' && routeMatch('/orders/{id}', $path, $params)) {
    $stmt = $db->prepare("SELECT * FROM orders WHERE id = ?");
    $stmt->execute([(int)$params['id']]);
    $order = $stmt->fetch();
    if (!$order) json_error('Order not found', 404);
    json_ok(formatOrder($db, $order));
}

if ($method === 'GET' && routeMatch('/orders/{id}/tracking', $path, $params)) {
    $stmt = $db->prepare("SELECT * FROM orders WHERE id = ?");
    $stmt->execute([(int)$params['id']]);
    $order = $stmt->fetch();
    if (!$order) json_error('Order not found', 404);
    json_ok([
        'order_id'         => (int)$order['id'],
        'status'           => $order['status'],
        'tracking_number'  => $order['tracking_number'],
        'estimated_delivery'=> $order['estimated_delivery'],
        'steps'            => orderTracking($order['status'], $order['created_at']),
    ]);
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/dashboard/summary') {
    $productCount  = (int)$db->query("SELECT COUNT(*) FROM products")->fetchColumn();
    $categoryCount = (int)$db->query("SELECT COUNT(*) FROM categories")->fetchColumn();
    $orderCount    = (int)$db->query("SELECT COUNT(*) FROM orders")->fetchColumn();
    $totalRevenue  = (float)$db->query("SELECT COALESCE(SUM(total),0) FROM orders WHERE status != 'cancelled'")->fetchColumn();
    $recentRows    = $db->query("SELECT * FROM orders ORDER BY created_at DESC LIMIT 10")->fetchAll();
    $topRows       = $db->query("SELECT p.*, c.name as cat_name, c.slug as cat_slug, c.description as cat_description, c.image_url as cat_image_url FROM products p LEFT JOIN categories c ON c.id = p.category_id ORDER BY p.review_count DESC, p.rating DESC LIMIT 5")->fetchAll();
    json_ok([
        'product_count'   => $productCount,
        'category_count'  => $categoryCount,
        'order_count'     => $orderCount,
        'total_revenue'   => round($totalRevenue, 2),
        'recent_orders'   => array_map(fn($r) => formatOrder($db, $r), $recentRows),
        'top_products'    => array_map('formatProduct', $topRows),
    ]);
}

// ── 404 ───────────────────────────────────────────────────────────────────────
json_error("Not found: $method $path", 404);
