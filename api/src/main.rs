use axum::{
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    middleware,
    routing::{get, patch, post},
    Json, Router,
};
use argon2::{
    password_hash::{PasswordHash, PasswordVerifier},
    Argon2,
};
use jsonwebtoken::{
    decode, encode, DecodingKey, EncodingKey, Header, Validation,
};
use serde::{Deserialize, Serialize};
use sqlx::{PgPool, postgres::PgPoolOptions};
use std::{collections::HashMap, env, sync::Arc};
use uuid::Uuid;
use tower_http::cors::{Any, CorsLayer};

#[derive(Clone)]
struct AppState {
    db: Option<PgPool>,
    jwt_secret: Arc<String>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
struct Item {
    id: Uuid,
    title: String,
    slug: String,
    description: String,
    price_cents: i32,
    stock_qty: i32,
    image_url: String,
    badge: Option<String>,
    is_featured: bool,
    is_published: bool,
}

#[derive(Debug, Deserialize)]
struct ItemQuery {
    category: Option<String>,
    featured: Option<bool>,
    q: Option<String>,
}

#[derive(Debug, Deserialize)]
struct LoginRequest {
    email: String,
    password: String,
}

#[derive(Debug, Deserialize)]
struct CreateItemRequest {
    title: String,
    description: Option<String>,
    price_cents: i32,
    stock_qty: i32,
    category_id: Option<Uuid>,
    image_url: String,
    badge: Option<String>,
    is_featured: Option<bool>,
    is_published: Option<bool>,
}

#[derive(Debug, Deserialize)]
struct CreateOrderRequest {
    customer_email: String,
    total_cents: i32,
    items: Vec<CreateOrderItem>,
}

#[derive(Debug, Deserialize)]
struct CreateOrderItem {
    quantity: i32,
}

#[derive(Debug, Serialize)]
struct OrderConfirmation {
    id: Uuid,
    customer_email: String,
    total_cents: i32,
    status: String,
}

#[derive(Debug, Deserialize, Serialize)]
struct Claims {
    sub: String,
    role: String,
    exp: usize,
}

async fn health() -> Json<serde_json::Value> {
    Json(serde_json::json!({ "status": "ok", "service": "marketplace-api" }))
}

async fn list_items(
    State(state): State<AppState>,
    Query(query): Query<ItemQuery>,
) -> Result<Json<Vec<Item>>, StatusCode> {
    let Some(db) = state.db.as_ref() else {
        return Ok(Json(Vec::new()));
    };

    let featured = query.featured.unwrap_or(false);
    let search = format!("%{}%", query.q.unwrap_or_default());
    let items = sqlx::query_as::<_, Item>(
        r#"SELECT i.id, i.title, i.slug, i.description, i.price_cents, i.stock_qty,
                  i.image_url, i.badge, i.is_featured, i.is_published
           FROM items i
           LEFT JOIN categories c ON c.id = i.category_id
           WHERE i.is_published = TRUE
             AND ($1 = FALSE OR i.is_featured = TRUE)
             AND ($2 = '' OR c.slug = $2)
             AND ($3 = '%%' OR i.title ILIKE $3 OR i.description ILIKE $3)
           ORDER BY i.created_at DESC"#,
    )
    .bind(featured)
    .bind(query.category.unwrap_or_default())
    .bind(search)
    .fetch_all(db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(items))
}

async fn get_item(
    State(state): State<AppState>,
    Path(slug): Path<String>,
) -> Result<Json<Item>, StatusCode> {
    let db = state.db.as_ref().ok_or(StatusCode::NOT_FOUND)?;
    sqlx::query_as::<_, Item>(
        r#"SELECT id, title, slug, description, price_cents, stock_qty, image_url,
                  badge, is_featured, is_published
           FROM items WHERE slug = $1 AND is_published = TRUE"#,
    )
    .bind(slug)
    .fetch_optional(db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .map(Json)
    .ok_or(StatusCode::NOT_FOUND)
}

async fn login(
    State(state): State<AppState>,
    Json(body): Json<LoginRequest>,
) -> Result<(HeaderMap, Json<serde_json::Value>), StatusCode> {
    if body.email.is_empty() || body.password.is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }

    let verified = if let Some(db) = state.db.as_ref() {
        let row = sqlx::query_as::<_, (Uuid, String, String, String)>(
            "SELECT id, email, password_hash, display_name FROM admins WHERE email = $1",
        )
        .bind(&body.email)
        .fetch_optional(db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        match row {
            Some((id, _email, password_hash, display_name)) => {
                let parsed = PasswordHash::new(&password_hash)
                    .map_err(|_| StatusCode::UNAUTHORIZED)?;
                if Argon2::default()
                    .verify_password(body.password.as_bytes(), &parsed)
                    .is_err()
                {
                    return Err(StatusCode::UNAUTHORIZED);
                }
                Some((id, display_name))
            }
            None => None,
        }
    } else if body.email == "admin@monovault.local" && body.password == "admin123" {
        Some((Uuid::nil(), "Alex".into()))
    } else {
        None
    };

    let (id, display_name) = verified.ok_or(StatusCode::UNAUTHORIZED)?;
    let now = chrono::Utc::now().timestamp();
    let claims = Claims {
        sub: id.to_string(),
        role: "admin".into(),
        exp: (now + 60 * 60 * 8) as usize,
    };
    let token = encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(state.jwt_secret.as_bytes()),
    )
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let mut headers = HeaderMap::new();
    headers.insert(
        axum::http::header::SET_COOKIE,
        format!(
            "admin_token={token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800"
        )
        .parse()
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
    );
    Ok((
        headers,
        Json(serde_json::json!({
            "id": id,
            "email": body.email,
            "display_name": display_name
        })),
    ))
}

async fn logout() -> (HeaderMap, StatusCode) {
    let mut headers = HeaderMap::new();
    headers.insert(
        axum::http::header::SET_COOKIE,
        "admin_token=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0"
            .parse()
            .unwrap(),
    );
    (headers, StatusCode::NO_CONTENT)
}

async fn me() -> Json<serde_json::Value> {
    Json(serde_json::json!({ "authenticated": true }))
}

async fn admin_middleware(
    State(state): State<AppState>,
    headers: HeaderMap,
    request: axum::extract::Request,
    next: middleware::Next,
) -> Result<axum::response::Response, StatusCode> {
    let cookie = headers
        .get(axum::http::header::COOKIE)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("");
    let token = cookie
        .split(';')
        .find_map(|part| part.trim().strip_prefix("admin_token="));

    let token = token.ok_or(StatusCode::UNAUTHORIZED)?;
    let mut validation = Validation::default();
    validation.validate_exp = true;
    let claims = decode::<Claims>(
        token,
        &DecodingKey::from_secret(state.jwt_secret.as_bytes()),
        &validation,
    )
    .map_err(|_| StatusCode::UNAUTHORIZED)?
    .claims;

    if claims.role != "admin" {
        return Err(StatusCode::FORBIDDEN);
    }
    Ok(next.run(request).await)
}

#[tokio::main]
async fn main() {
    let database_url = env::var("DATABASE_URL").ok();
    let db = match database_url {
        Some(url) => PgPoolOptions::new()
            .max_connections(5)
            .connect(&url)
            .await
            .ok(),
        None => None,
    };
    let state = AppState {
        db,
        jwt_secret: Arc::new(env::var("JWT_SECRET").unwrap_or_else(|_| "development-only-secret".into())),
    };

    let public = Router::new()
        .route("/api/health", get(health))
        .route("/api/auth/login", post(login))
        .route("/api/items", get(list_items))
        .route("/api/items/{slug}", get(get_item))
        .route("/api/orders", post(create_order));

    let admin = Router::new()
        .route("/api/auth/logout", post(logout))
        .route("/api/auth/me", get(me))
        .route("/api/admin/metrics", get(metrics))
        .route("/api/admin/items", post(create_item))
        .route("/api/admin/items/{id}", patch(update_item).delete(delete_item))
        .route("/api/admin/upload-url", post(upload_url))
        .route_layer(middleware::from_fn_with_state(state.clone(), admin_middleware));

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_headers(Any)
        .allow_methods(Any);
    let app = public.merge(admin).with_state(state).layer(cors);
    let listener = tokio::net::TcpListener::bind("0.0.0.0:8787").await.unwrap();
    println!("Marketplace API listening on http://localhost:8787");
    axum::serve(listener, app).await.unwrap();
}

async fn metrics(State(state): State<AppState>) -> Json<serde_json::Value> {
    if let Some(db) = state.db.as_ref() {
        let revenue: (i64,) = sqlx::query_as(
            "SELECT COALESCE(SUM(total_cents), 0) FROM orders WHERE status != 'cancelled'",
        )
        .fetch_one(db)
        .await
        .unwrap_or((0,));
        let units: (i64,) = sqlx::query_as(
            "SELECT COALESCE(SUM(quantity), 0) FROM order_items",
        )
        .fetch_one(db)
        .await
        .unwrap_or((0,));
        let active: (i64,) = sqlx::query_as(
            "SELECT COUNT(*) FROM orders WHERE status IN ('pending', 'paid')",
        )
        .fetch_one(db)
        .await
        .unwrap_or((0,));
        return Json(serde_json::json!({
            "active_sales": active.0,
            "revenue_cents": revenue.0,
            "units_sold": units.0,
            "score": 84
        }));
    }
    Json(serde_json::json!({
        "active_sales": 24,
        "revenue_cents": 1842000,
        "units_sold": 186,
        "score": 84
    }))
}

async fn create_item(
    State(state): State<AppState>,
    Json(body): Json<CreateItemRequest>,
) -> Result<Json<Item>, StatusCode> {
    let db = state.db.as_ref();
    if db.is_none() {
        let slug = body.title.trim().to_lowercase().chars()
            .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
            .collect::<String>();
        return Ok(Json(Item {
            id: Uuid::new_v4(),
            title: body.title,
            slug,
            description: body.description.unwrap_or_default(),
            price_cents: body.price_cents,
            stock_qty: body.stock_qty,
            image_url: body.image_url,
            badge: body.badge,
            is_featured: body.is_featured.unwrap_or(false),
            is_published: body.is_published.unwrap_or(true),
        }));
    }
    let db = db.unwrap();
    let slug = body
        .title
        .trim()
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect::<String>();
    let item = sqlx::query_as::<_, Item>(
        r#"INSERT INTO items
           (category_id, title, slug, description, price_cents, stock_qty, image_url,
            badge, is_featured, is_published)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING id, title, slug, description, price_cents, stock_qty, image_url,
                     badge, is_featured, is_published"#,
    )
    .bind(body.category_id)
    .bind(body.title)
    .bind(slug)
    .bind(body.description.unwrap_or_default())
    .bind(body.price_cents)
    .bind(body.stock_qty)
    .bind(body.image_url)
    .bind(body.badge)
    .bind(body.is_featured.unwrap_or(false))
    .bind(body.is_published.unwrap_or(true))
    .fetch_one(db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(item))
}

async fn update_item(
    State(state): State<AppState>,
    Path(id): Path<Uuid>,
    Json(body): Json<serde_json::Value>,
) -> Result<StatusCode, StatusCode> {
    let db = state.db.as_ref();
    if db.is_none() {
        return Ok(StatusCode::OK);
    }
    let db = db.unwrap();
    let title = body.get("title").and_then(|v| v.as_str());
    let price = body.get("price_cents").and_then(|v| v.as_i64()).map(|v| v as i32);
    let stock = body.get("stock_qty").and_then(|v| v.as_i64()).map(|v| v as i32);
    let published = body.get("is_published").and_then(|v| v.as_bool());
    let featured = body.get("is_featured").and_then(|v| v.as_bool());
    sqlx::query(
        r#"UPDATE items SET
           title = COALESCE($1, title),
           price_cents = COALESCE($2, price_cents),
           stock_qty = COALESCE($3, stock_qty),
           is_published = COALESCE($4, is_published),
           is_featured = COALESCE($5, is_featured),
           updated_at = NOW()
           WHERE id = $6"#,
    )
    .bind(title)
    .bind(price)
    .bind(stock)
    .bind(published)
    .bind(featured)
    .bind(id)
    .execute(db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(StatusCode::OK)
}

async fn delete_item(State(state): State<AppState>, Path(id): Path<Uuid>) -> Result<StatusCode, StatusCode> {
    let db = state.db.as_ref();
    if db.is_none() {
        return Ok(StatusCode::NO_CONTENT);
    }
    let db = db.unwrap();
    sqlx::query("DELETE FROM items WHERE id = $1")
        .bind(id)
        .execute(db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(StatusCode::NO_CONTENT)
}

async fn create_order(
    State(state): State<AppState>,
    Json(body): Json<CreateOrderRequest>,
) -> Result<Json<OrderConfirmation>, StatusCode> {
    if body.customer_email.trim().is_empty() || body.total_cents < 0 {
        return Err(StatusCode::BAD_REQUEST);
    }
    if body.items.is_empty() || body.items.iter().any(|item| item.quantity <= 0) {
        return Err(StatusCode::BAD_REQUEST);
    }

    if let Some(db) = state.db.as_ref() {
        let order_id = sqlx::query_scalar::<_, Uuid>(
            "INSERT INTO orders (customer_email, total_cents) VALUES ($1, $2) RETURNING id",
        )
        .bind(&body.customer_email)
        .bind(body.total_cents)
        .fetch_one(db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        for item in body.items {
            sqlx::query(
                "INSERT INTO order_items (order_id, item_id, quantity) VALUES ($1, NULL, $2)",
            )
            .bind(order_id)
            .bind(item.quantity)
            .execute(db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        }

        return Ok(Json(OrderConfirmation {
            id: order_id,
            customer_email: body.customer_email,
            total_cents: body.total_cents,
            status: "pending".into(),
        }));
    }

    Ok(Json(OrderConfirmation {
        id: Uuid::new_v4(),
        customer_email: body.customer_email,
        total_cents: body.total_cents,
        status: "pending".into(),
    }))
}
async fn upload_url() -> Json<HashMap<String, String>> {
    let mut response = HashMap::new();
    response.insert("url".into(), "https://example.invalid/upload".into());
    response.insert("method".into(), "PUT".into());
    Json(response)
}
