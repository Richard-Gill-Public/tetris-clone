use axum::Router;
use std::net::SocketAddr;
use tower_http::services::ServeDir;

#[tokio::main]
async fn main() {
    let app = Router::new().fallback_service(
        ServeDir::new("static").append_index_html_on_directories(true),
    );

    let addr = SocketAddr::from(([127, 0, 0, 1], 3000));
    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    println!("Tetris running at http://{addr}");
    axum::serve(listener, app).await.unwrap();
}
