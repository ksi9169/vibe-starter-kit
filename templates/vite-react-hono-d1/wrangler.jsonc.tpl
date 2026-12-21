{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "__SLUG__",
  "main": "./worker/index.ts",
  "compatibility_date": "__DATE__",
  "observability": {
    "enabled": true,
    "traces": {
      "enabled": true
    }
  },
  "assets": {
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*"]
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "__SLUG__-db",
      // 원격 배포 전 `npx wrangler d1 create __SLUG__-db` 실행 후 생성된 ID로 교체하세요
      "database_id": "00000000-0000-0000-0000-000000000000",
      "migrations_dir": "migrations"
    }
  ]
}
