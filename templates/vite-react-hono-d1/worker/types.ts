// Cloudflare Worker 바인딩 및 공용 도메인 타입 정의

export interface Env {
  DB: D1Database;
}

export interface ItemRow {
  id: string;
  title: string;
  done: number;
  created_at: string;
}
